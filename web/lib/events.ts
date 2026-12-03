import { keccak256, toBytes, type Hex } from 'viem'

// Server-safe catalog types and helpers (no React). lib/catalog.ts re-exports these for client code.
export type EventType = 'crypto' | 'stock' | 'football' | 'esports' | 'macro'

export type CatalogEvent = {
  id: string
  type: EventType
  name: string
  startsAt: string
  outcomes: { code: number; label: string }[]
  source: string
  providerIds?: Record<string, string>
  /** Price events: Chainlink feed address and threshold in USD; startsAt is the price deadline. */
  price?: { feed: string; threshold: string | number }
}

export type Catalog = { version: number; updatedAt: string; events: CatalogEvent[] }

/** On-chain eventId = keccak256(bytes(catalogEventId)) */
export const eventIdOf = (id: string): Hex => keccak256(toBytes(id))

export const TYPE_LABEL: Record<EventType, string> = {
  crypto: 'Crypto',
  stock: 'Stocks',
  football: 'Football',
  esports: 'Esports',
  macro: 'Macro',
}
