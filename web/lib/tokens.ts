import { zeroAddress, type Address } from 'viem'

export type Token = {
  symbol: 'BNB' | 'USDT' | 'USDC'
  address: Address
  /** Fallback only. The UI reads decimals() on-chain for ERC-20s. */
  decimals: number
  native: boolean
}

// BNB Chain mainnet. USDT/USDC here use 18 decimals (Person A to confirm via decimals()).
export const TOKENS: Token[] = [
  { symbol: 'BNB', address: zeroAddress, decimals: 18, native: true },
  { symbol: 'USDT', address: '0x55d398326f99059fF775485246999027B3197955', decimals: 18, native: false },
  { symbol: 'USDC', address: '0x8AC76a51cc950d9822D68b83fE1Ad97B32Cd580d', decimals: 18, native: false },
]

export function tokenByAddress(a: string | undefined): Token | undefined {
  if (!a) return undefined
  return TOKENS.find((t) => t.address.toLowerCase() === a.toLowerCase())
}
