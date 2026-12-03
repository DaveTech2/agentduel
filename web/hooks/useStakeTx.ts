'use client'

import { useState } from 'react'
import { erc20Abi, zeroAddress, type Address, type Hex, type TransactionReceipt } from 'viem'
import { bsc } from 'viem/chains'
import { useAccount, usePublicClient, useWriteContract } from 'wagmi'
import { DUEL_ADDRESS } from '@/lib/config'
import { errMsg } from '@/lib/format'

export type TxStep = 'idle' | 'checking' | 'approving' | 'signing' | 'confirming' | 'done' | 'error'

/**
 * Stake flow: exact-amount approve (never unlimited) only if allowance is short,
 * then the duel call. BNB skips approve and sends value.
 */
export function useStakeTx() {
  const { address } = useAccount()
  const client = usePublicClient({ chainId: bsc.id })
  const { writeContractAsync } = useWriteContract()
  const [step, setStep] = useState<TxStep>('idle')
  const [error, setError] = useState<string | null>(null)
  const [hash, setHash] = useState<Hex | null>(null)

  async function checkFunds(token: Address, amount: bigint) {
    if (!client || !address) throw new Error('Connect your wallet first.')
    const bal =
      token === zeroAddress
        ? await client.getBalance({ address })
        : await client.readContract({ address: token, abi: erc20Abi, functionName: 'balanceOf', args: [address] })
    if (bal < amount) throw new Error('Not enough balance for this stake (keep a little BNB for gas too).')
  }

  async function approveIfNeeded(token: Address, amount: bigint) {
    if (token === zeroAddress) return
    const allowance = await client!.readContract({
      address: token,
      abi: erc20Abi,
      functionName: 'allowance',
      args: [address!, DUEL_ADDRESS!],
    })
    if (allowance >= amount) return
    setStep('approving')
    const h = await writeContractAsync({
      address: token,
      abi: erc20Abi,
      functionName: 'approve',
      args: [DUEL_ADDRESS!, amount], // exact amount only
      chainId: bsc.id,
    })
    await client!.waitForTransactionReceipt({ hash: h })
  }

  /** `send` performs the contract write and returns its hash. */
  async function run(
    token: Address,
    amount: bigint,
    send: () => Promise<Hex>,
  ): Promise<TransactionReceipt | null> {
    setError(null)
    setHash(null)
    try {
      if (!DUEL_ADDRESS) throw new Error('Contract not deployed yet (Preview mode).')
      setStep('checking')
      await checkFunds(token, amount)
      await approveIfNeeded(token, amount)
      setStep('signing')
      const h = await send()
      setHash(h)
      setStep('confirming')
      const receipt = await client!.waitForTransactionReceipt({ hash: h })
      if (receipt.status !== 'success') throw new Error('Transaction reverted on-chain.')
      setStep('done')
      return receipt
    } catch (e) {
      setError(errMsg(e))
      setStep('error')
      return null
    }
  }

  const reset = () => {
    setStep('idle')
    setError(null)
    setHash(null)
  }

  return { step, error, hash, run, reset, writeContractAsync, busy: ['checking', 'approving', 'signing', 'confirming'].includes(step) }
}

export const STEP_LABEL: Record<TxStep, string> = {
  idle: '',
  checking: 'Checking balance…',
  approving: 'Approve the exact stake in your wallet…',
  signing: 'Confirm the duel in your wallet…',
  confirming: 'Waiting for BNB Chain…',
  done: 'Done',
  error: '',
}
