'use client'

import { useState } from 'react'
import { type Address } from 'viem'
import { bsc } from 'viem/chains'
import { usePublicClient, useWriteContract } from 'wagmi'
import { useClaimable } from '@/hooks/useClaimable'
import { agentDuelAbi } from '@/lib/abi'
import { withdrawCall } from '@/lib/agentCmd'
import { DUEL_ADDRESS } from '@/lib/config'
import { errMsg, fmtAmount } from '@/lib/format'
import { AgentCommandBox } from './AgentCommandBox'

/**
 * If a payout couldn't be pushed (e.g. a smart-contract wallet refused it), the contract holds it.
 * Shows those balances with a withdraw button (connected wallet) and the agent command.
 */
export function WithdrawPanel({ who, canSign }: { who: Address | undefined; canSign: boolean }) {
  const { items, refetch } = useClaimable(who)
  const client = usePublicClient({ chainId: bsc.id })
  const { writeContractAsync } = useWriteContract()
  const [busy, setBusy] = useState<string | null>(null)
  const [err, setErr] = useState<string | null>(null)
  if (!items.length) return null

  async function withdraw(token: Address, symbol: string) {
    setBusy(symbol)
    setErr(null)
    try {
      const hash = await writeContractAsync({ address: DUEL_ADDRESS!, abi: agentDuelAbi, functionName: 'withdraw', args: [token], chainId: bsc.id })
      const rc = await client!.waitForTransactionReceipt({ hash })
      if (rc.status !== 'success') throw new Error('Transaction reverted on-chain.')
      await refetch()
    } catch (e) {
      setErr(errMsg(e))
    } finally {
      setBusy(null)
    }
  }

  return (
    <div className="space-y-3 rounded-2xl border border-brand/50 bg-brand/[0.08] p-4">
      <p className="font-bold">You have winnings waiting</p>
      <p className="text-sm font-medium text-ink/85">
        The contract couldn&apos;t send these automatically, so it&apos;s holding them for you. Only you can withdraw them.
      </p>
      <ul className="space-y-2">
        {items.map(({ token, amount }) => (
          <li key={token.symbol} className="flex flex-wrap items-center justify-between gap-2">
            <b>
              {fmtAmount(amount, token.decimals)} {token.symbol}
            </b>
            {canSign && (
              <button className="btn btn-primary" disabled={!!busy} onClick={() => withdraw(token.address, token.symbol)}>
                {busy === token.symbol ? 'Withdrawing…' : `Withdraw ${token.symbol}`}
              </button>
            )}
          </li>
        ))}
      </ul>
      {err && <p className="text-sm font-semibold text-ink">{err}</p>}
      <AgentCommandBox
        title="Withdraw with your agent"
        summary="Withdraw my AgentDuel winnings that the contract is holding for me."
        calls={items.map(({ token }) => withdrawCall(token.address, token.symbol))}
      />
    </div>
  )
}
