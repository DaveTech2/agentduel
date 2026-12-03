'use client'

import { zeroAddress, type Address } from 'viem'
import { useReadContracts } from 'wagmi'
import { bsc } from 'wagmi/chains'
import { agentDuelAbi } from '@/lib/abi'
import { DUEL_ADDRESS, PREVIEW } from '@/lib/config'
import { TOKENS, type Token } from '@/lib/tokens'

/** Payouts the contract couldn't push and is holding for `who` (withdraw to collect). */
export function useClaimable(who: Address | undefined) {
  const q = useReadContracts({
    contracts: TOKENS.map((t) => ({
      address: (DUEL_ADDRESS ?? zeroAddress) as Address,
      abi: agentDuelAbi,
      functionName: 'claimable' as const,
      args: [who ?? zeroAddress, t.address] as const,
      chainId: bsc.id,
    })),
    query: { enabled: !PREVIEW && !!who, refetchInterval: 60_000 },
  })
  const items: { token: Token; amount: bigint }[] = []
  q.data?.forEach((r, i) => {
    if (r.status === 'success' && typeof r.result === 'bigint' && r.result > 0n) items.push({ token: TOKENS[i], amount: r.result })
  })
  return { items, refetch: q.refetch }
}
