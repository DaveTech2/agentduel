'use client'

import { useAccount, useReadContract } from 'wagmi'
import { bsc } from 'wagmi/chains'
import { agentIdAbi } from '@/lib/abi'
import { AGENT_ID_ADDRESS } from '@/lib/config'

/** Reads balanceOf(address) on the Agent ID contract for the connected (signing) address. */
export function useAgentId() {
  const { address, isConnected } = useAccount()
  const q = useReadContract({
    address: AGENT_ID_ADDRESS,
    abi: agentIdAbi,
    functionName: 'balanceOf',
    args: address ? [address] : undefined,
    chainId: bsc.id,
    query: { enabled: !!address, staleTime: 60_000 },
  })
  return {
    address,
    isConnected,
    isLoading: q.isLoading,
    hasAgentId: (q.data ?? 0n) > 0n,
    error: q.error,
    refetch: q.refetch,
  }
}
