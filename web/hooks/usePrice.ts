'use client'

import { formatUnits, type Address } from 'viem'
import { useReadContract } from 'wagmi'
import { bsc } from 'wagmi/chains'

const aggregatorAbi = [
  {
    type: 'function',
    name: 'latestRoundData',
    stateMutability: 'view',
    inputs: [],
    outputs: [
      { name: 'roundId', type: 'uint80' },
      { name: 'answer', type: 'int256' },
      { name: 'startedAt', type: 'uint256' },
      { name: 'updatedAt', type: 'uint256' },
      { name: 'answeredInRound', type: 'uint80' },
    ],
  },
] as const

/** Latest Chainlink USD price (8 decimals), refreshed every 30s. */
export function usePrice(feed: Address | undefined) {
  const q = useReadContract({
    address: feed,
    abi: aggregatorAbi,
    functionName: 'latestRoundData',
    chainId: bsc.id,
    query: { enabled: !!feed, refetchInterval: 30_000 },
  })
  const answer = q.data?.[1]
  return {
    price: answer !== undefined && answer > 0n ? Number(formatUnits(answer, 8)) : undefined,
    updatedAt: q.data ? Number(q.data[3]) : undefined,
    isLoading: q.isLoading,
  }
}

export const fmtUsd = (n: number) =>
  n.toLocaleString(undefined, { style: 'currency', currency: 'USD', maximumFractionDigits: n >= 100 ? 0 : 2 })
