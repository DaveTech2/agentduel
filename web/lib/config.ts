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

/** Chainlink USD feeds on BNB Chain (8 decimals). Price duels may only use these. */
export const FEEDS: Record<string, { symbol: string; address: string }> = {
  '0x264990fbd0a4796a3e3d8e37c4d5f87a3aca5ebf': { symbol: 'BTC', address: '0x264990fbd0A4796A3E3d8E37C4d5F87a3aCa5Ebf' },
  '0x9ef1b8c0e4f7dc8bf5719ea496883dc6401d5b2e': { symbol: 'ETH', address: '0x9ef1B8c0E4F7dc8bF5719Ea496883DC6401d5b2e' },
  '0x0567f2323251f0aab15c8dfb1967e4e8a7d42aee': { symbol: 'BNB', address: '0x0567F2323251f0Aab15c8dFb1967E4e8A7D42aeE' },
}
export const feedSymbol = (feed?: string) => (feed ? FEEDS[feed.toLowerCase()]?.symbol : undefined)

/** Public site address, for share links and preview images. */
export const SITE_URL =
  process.env.NEXT_PUBLIC_SITE_URL ||
  (process.env.VERCEL_PROJECT_PRODUCTION_URL ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}` : 'http://localhost:3000')
