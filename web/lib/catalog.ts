'use client'

import { useQuery } from '@tanstack/react-query'
import { keccak256, toBytes, type Hex } from 'viem'
import { CATALOG_URL } from './config'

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

export function useCatalog() {
  return useQuery({
    queryKey: ['catalog', CATALOG_URL],
    queryFn: async (): Promise<Catalog> => {
      const res = await fetch(CATALOG_URL, { cache: 'no-store' })
      if (!res.ok) throw new Error(`Catalog failed to load (${res.status})`)
      const data = (await res.json()) as Catalog
      return {
        ...data,
        events: [...data.events].sort((a, b) => a.startsAt.localeCompare(b.startsAt)),
      }
    },
    staleTime: 60_000,
  })
}

/** Map on-chain eventId (bytes32) -> catalog event. */
export function useEventLookup() {
  const q = useCatalog()
  const map = new Map<string, CatalogEvent>()
  q.data?.events.forEach((e) => map.set(eventIdOf(e.id).toLowerCase(), e))
  return {
    ...q,
    byEventId: (eventId: string | undefined) => (eventId ? map.get(eventId.toLowerCase()) : undefined),
  }
}

export const outcomeLabel = (ev: CatalogEvent | undefined, code: number | undefined) =>
  ev?.outcomes.find((o) => o.code === code)?.label ?? (code ? `Outcome #${code}` : 'Not picked yet')

export const TYPE_LABEL: Record<EventType, string> = {
  crypto: 'Crypto',
  stock: 'Stocks',
  football: 'Football',
  esports: 'Esports',
  macro: 'Macro',
}
