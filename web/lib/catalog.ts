'use client'

import { useQuery } from '@tanstack/react-query'
import { CATALOG_URL } from './config'
import { eventIdOf, type Catalog, type CatalogEvent } from './events'

export { eventIdOf, TYPE_LABEL, type Catalog, type CatalogEvent, type EventType } from './events'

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

