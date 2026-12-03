'use client'

import { useQuery } from '@tanstack/react-query'
import { useState } from 'react'
import { createPublicClient, http, type Address, type Hex } from 'viem'
import { bsc } from 'viem/chains'
import { usePublicClient, useReadContract, useWatchContractEvent } from 'wagmi'
import { agentDuelAbi } from '@/lib/abi'
import { DEPLOY_BLOCK, DUEL_ADDRESS, FIRST_DUEL_ID, LOGS_RPC_URL, PREVIEW } from '@/lib/config'
import { normalizeDuel, type Duel } from '@/lib/duel'
import { MOCK_DUELS, MOCK_PAYOUT_TX, MOCK_RECORDS, MOCK_RESULTS } from '@/lib/mock'

const POLL_MS = 12_000

/** One duel, polled every 12s so the page updates without refreshing. */
export function useDuel(id: bigint | undefined) {
  const q = useReadContract({
    address: DUEL_ADDRESS,
    abi: agentDuelAbi,
    functionName: 'getDuel',
    args: id !== undefined ? [id] : undefined,
    chainId: bsc.id,
    query: { enabled: !PREVIEW && id !== undefined, refetchInterval: POLL_MS },
  })
  if (PREVIEW) {
    const d = MOCK_DUELS.find((m) => m.id === id) ?? null
    return { duel: d, updatedAt: Date.now(), isLoading: false, error: null as Error | null, refetch: async () => {} }
  }
  return {
    duel: id !== undefined ? normalizeDuel(id, q.data) : null,
    updatedAt: q.dataUpdatedAt,
    isLoading: q.isLoading,
    error: q.error as Error | null,
    refetch: async () => {
      await q.refetch()
    },
  }
}

export function useResult(eventId: Hex | undefined, live: boolean) {
  const q = useReadContract({
    address: DUEL_ADDRESS,
    abi: agentDuelAbi,
    functionName: 'resultOf',
    args: eventId ? [eventId] : undefined,
    chainId: bsc.id,
    query: { enabled: !PREVIEW && !!eventId, refetchInterval: live ? POLL_MS : false },
  })
  if (PREVIEW) return eventId ? MOCK_RESULTS[eventId.toLowerCase()] ?? 0 : 0
  return q.data !== undefined ? Number(q.data) : undefined
}

/**
 * Payout/refund tx hash for a duel.
 * 1) Live: watches DuelPaid / DuelRefunded while the page is open (the demo moment).
 * 2) Later visits: searches logs from DEPLOY_BLOCK in chunks (needs an RPC that allows eth_getLogs).
 */
export function usePayoutTx(id: bigint | undefined, settled: boolean, onSettled?: () => void) {
  const [watched, setWatched] = useState<{ hash: Hex; winner?: Address; amount?: bigint } | null>(null)

  useWatchContractEvent({
    address: DUEL_ADDRESS,
    abi: agentDuelAbi,
    eventName: 'DuelPaid',
    args: id !== undefined ? { duelId: id } : undefined,
    chainId: bsc.id,
    enabled: !PREVIEW && id !== undefined && !settled,
    poll: true,
    pollingInterval: POLL_MS,
    onError: () => {},
    onLogs: (logs) => {
      const l = logs[0]
      if (l?.transactionHash) {
        setWatched({ hash: l.transactionHash, winner: l.args.winner, amount: l.args.amount })
        onSettled?.()
      }
    },
  })
  useWatchContractEvent({
    address: DUEL_ADDRESS,
    abi: agentDuelAbi,
    eventName: 'DuelRefunded',
    args: id !== undefined ? { duelId: id } : undefined,
    chainId: bsc.id,
    enabled: !PREVIEW && id !== undefined && !settled,
    poll: true,
    pollingInterval: POLL_MS,
    onError: () => {},
    onLogs: (logs) => {
      const l = logs[0]
      if (l?.transactionHash) {
        setWatched({ hash: l.transactionHash })
        onSettled?.()
      }
    },
  })

  const history = useQuery({
    queryKey: ['payout', id?.toString()],
    enabled: !PREVIEW && settled && id !== undefined && !watched && !!DUEL_ADDRESS,
    staleTime: Infinity,
    retry: false,
    queryFn: async () => {
      const client = createPublicClient({ chain: bsc, transport: http(LOGS_RPC_URL) })
      const latest = await client.getBlockNumber()
      const start = DEPLOY_BLOCK ?? (latest > 200_000n ? latest - 200_000n : 0n)
      const CHUNK = 5_000n
      // Search newest-first; settlement is usually recent.
      for (let to = latest; to >= start; to -= CHUNK) {
        const from = to - CHUNK + 1n > start ? to - CHUNK + 1n : start
        const [paid, refunded] = await Promise.all([
          client.getContractEvents({ address: DUEL_ADDRESS!, abi: agentDuelAbi, eventName: 'DuelPaid', args: { duelId: id! }, fromBlock: from, toBlock: to }),
          client.getContractEvents({ address: DUEL_ADDRESS!, abi: agentDuelAbi, eventName: 'DuelRefunded', args: { duelId: id! }, fromBlock: from, toBlock: to }),
        ])
        if (paid[0]) return { hash: paid[0].transactionHash, winner: paid[0].args.winner, amount: paid[0].args.amount }
        if (refunded[0]) return { hash: refunded[0].transactionHash }
        if (from === start) break
      }
      return null
    },
  })

  if (PREVIEW) return settled ? { hash: MOCK_PAYOUT_TX as Hex } : null
  return watched ?? history.data ?? null
}

/**
 * Scans duels by id via Multicall3 until it hits an empty slot.
 * Needs no event logs and no counter function on the contract.
 */
export function useAllDuels() {
  const client = usePublicClient({ chainId: bsc.id })
  return useQuery({
    queryKey: ['allDuels', DUEL_ADDRESS],
    refetchInterval: 30_000,
    enabled: PREVIEW || !!client,
    queryFn: async (): Promise<Duel[]> => {
      if (PREVIEW) return MOCK_DUELS
      const out: Duel[] = []
      const BATCH = 50
      for (let start = FIRST_DUEL_ID; start < FIRST_DUEL_ID + 2_000; start += BATCH) {
        const ids = Array.from({ length: BATCH }, (_, i) => BigInt(start + i))
        const res = await client!.multicall({
          contracts: ids.map((id) => ({
            address: DUEL_ADDRESS!,
            abi: agentDuelAbi,
            functionName: 'getDuel' as const,
            args: [id] as const,
          })),
          allowFailure: true,
        })
        let ended = false
        res.forEach((r, i) => {
          if (ended) return
          const d = r.status === 'success' ? normalizeDuel(ids[i], r.result) : null
          if (d) out.push(d)
          else ended = true
        })
        if (ended) break
      }
      return out
    },
  })
}

export type PlayerRecord = { address: Address; wins: number; losses: number; played: number }

export function useRecords(addresses: Address[]) {
  const client = usePublicClient({ chainId: bsc.id })
  const key = addresses.map((a) => a.toLowerCase()).sort().join(',')
  return useQuery({
    queryKey: ['records', key],
    enabled: addresses.length > 0 && (PREVIEW || !!client),
    refetchInterval: 60_000,
    queryFn: async (): Promise<PlayerRecord[]> => {
      if (PREVIEW) {
        return addresses.map((a) => ({ address: a, ...(MOCK_RECORDS[a.toLowerCase()] ?? { wins: 0, losses: 0, played: 0 }) }))
      }
      const res = await client!.multicall({
        contracts: addresses.map((a) => ({
          address: DUEL_ADDRESS!,
          abi: agentDuelAbi,
          functionName: 'recordOf' as const,
          args: [a] as const,
        })),
        allowFailure: true,
      })
      return addresses.map((a, i) => {
        const r = res[i]
        if (r.status !== 'success') return { address: a, wins: 0, losses: 0, played: 0 }
        const [w, l, p] = r.result as readonly [bigint, bigint, bigint]
        return { address: a, wins: Number(w), losses: Number(l), played: Number(p) }
      })
    },
  })
}
