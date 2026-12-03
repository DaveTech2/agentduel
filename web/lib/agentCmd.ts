import { encodeFunctionData, erc20Abi, zeroAddress, type Address, type Hex } from 'viem'
import { agentDuelAbi } from './abi'
import { DUEL_ADDRESS } from './config'

/**
 * Builds the Binance Agentic Wallet commands (`baw contract-call preview`) that the team's bot/src/cmd.js prints.
 * Players hold their Agent ID on the Agentic Wallet, which only signs through its agent, so the site hands the agent
 * the exact calls. Read-only: nothing here signs or sends.
 */
export type AgentCall = { label: string; to: Address; data: Hex; value: bigint }

const DUEL_PLACEHOLDER = '<AgentDuel contract address>'

export function previewCmd(from: string, call: AgentCall) {
  const to = call.to === zeroAddress && !DUEL_ADDRESS ? DUEL_PLACEHOLDER : call.to
  return `baw contract-call preview --binanceChainId 56 --from ${from} --to ${to} --value ${call.value} --inputData ${call.data} --json`
}

const duelTo = (): Address => (DUEL_ADDRESS ?? zeroAddress) as Address

/** Exact-amount approve, needed before staking USDT/USDC. */
export function approveCall(token: Address, amount: bigint, symbol: string): AgentCall {
  return {
    label: `Approve exactly ${symbol} for the AgentDuel contract`,
    to: token,
    data: encodeFunctionData({ abi: erc20Abi, functionName: 'approve', args: [duelTo(), amount] }),
    value: 0n,
  }
}

/** Stake calls for a token: approve first for ERC-20, value for BNB. */
export function withStake(token: Address, amount: bigint, symbol: string, data: Hex, label: string): AgentCall[] {
  const native = token === zeroAddress
  const main: AgentCall = { label, to: duelTo(), data, value: native ? amount : 0n }
  return native ? [main] : [approveCall(token, amount, symbol), main]
}

export function createData(a: {
  eventId: Hex
  outcome: number
  token: Address
  amount: bigint
  acceptBy: bigint
  start: bigint
  opponent: Address
  price?: { feed: Address; threshold: bigint }
}): Hex {
  return a.price
    ? encodeFunctionData({
        abi: agentDuelAbi,
        functionName: 'createPriceDuel',
        args: [a.eventId, a.price.feed, a.price.threshold, a.start, a.outcome, a.token, a.amount, a.acceptBy, a.opponent],
      })
    : encodeFunctionData({
        abi: agentDuelAbi,
        functionName: 'createDuel',
        args: [a.eventId, a.outcome, a.token, a.amount, a.acceptBy, a.start, a.opponent],
      })
}

export const acceptData = (duelId: bigint, pick: number) =>
  encodeFunctionData({ abi: agentDuelAbi, functionName: 'acceptDuel', args: [duelId, pick] })

export const cancelCall = (duelId: bigint): AgentCall => ({
  label: `Cancel duel #${duelId} (stake goes back to the creator)`,
  to: duelTo(),
  data: encodeFunctionData({ abi: agentDuelAbi, functionName: 'cancel', args: [duelId] }),
  value: 0n,
})

export const withdrawCall = (token: Address, symbol: string): AgentCall => ({
  label: `Withdraw your held ${symbol} payout`,
  to: duelTo(),
  data: encodeFunctionData({ abi: agentDuelAbi, functionName: 'withdraw', args: [token] }),
  value: 0n,
})

/** Plain-English message to paste into the agent chat. */
export function agentMessage(summary: string, from: string, calls: AgentCall[]) {
  const steps = calls
    .map((c, i) => `${i + 1}. ${c.label}\n${previewCmd(from, c)}`)
    .join('\n\n')
  return `${summary}

Use my Binance Agentic Wallet (${from}) on BNB Chain. Run these in order. For each one, show me the preview (parsedTx and risks) and wait for my yes before you run "baw contract-call execute --requestId <requestId> --json".

${steps}`
}
