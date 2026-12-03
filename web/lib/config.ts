import { isAddress, type Address } from 'viem'

function addr(v: string | undefined): Address | undefined {
  return v && isAddress(v) ? (v as Address) : undefined
}

// NEXT_PUBLIC_* must be referenced literally so Next.js inlines them.
export const DUEL_ADDRESS = addr(process.env.NEXT_PUBLIC_DUEL_ADDRESS)
export const AGENT_ID_ADDRESS: Address =
  addr(process.env.NEXT_PUBLIC_AGENT_ID) ?? '0x60b9262456de011f7d15a54cdd8c48baaa8b022f'
export const CATALOG_URL = process.env.NEXT_PUBLIC_CATALOG_URL || '/mock-events.json'
export const RPC_URL = process.env.NEXT_PUBLIC_RPC_URL || 'https://bsc-dataseed.bnbchain.org'
export const LOGS_RPC_URL = process.env.NEXT_PUBLIC_LOGS_RPC_URL || RPC_URL
export const DEPLOY_BLOCK = process.env.NEXT_PUBLIC_DEPLOY_BLOCK
  ? BigInt(process.env.NEXT_PUBLIC_DEPLOY_BLOCK)
  : undefined
export const FIRST_DUEL_ID = Number(process.env.NEXT_PUBLIC_FIRST_DUEL_ID ?? '1')
export const REPO_URL = process.env.NEXT_PUBLIC_REPO_URL || 'https://github.com/DaveTech2/agentduel-web'

/** No contract address yet -> Preview mode: mock duels, all writes disabled. */
export const PREVIEW = !DUEL_ADDRESS

export const STAKE_CAPS: Record<string, string> = {
  BNB: process.env.NEXT_PUBLIC_CAP_BNB || '0.05',
  USDT: process.env.NEXT_PUBLIC_CAP_USDT || '20',
  USDC: process.env.NEXT_PUBLIC_CAP_USDC || '20',
}

export const BSCSCAN = 'https://bscscan.com'
export const txUrl = (hash: string) => `${BSCSCAN}/tx/${hash}`
export const addressUrl = (a: string) => `${BSCSCAN}/address/${a}`

/** Accepting closes this long before the event starts (default deadline). */
export const DEFAULT_DEADLINE_BUFFER_MIN = 10
/** refundStale is allowed this long after the event with no result. */
export const STALE_AFTER_SEC = 48 * 60 * 60
