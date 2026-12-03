import { createPublicClient, http } from 'viem'
import { bsc } from 'viem/chains'
import mockCatalog from '@/public/mock-events.json'
import { agentDuelAbi } from './abi'
import { CATALOG_URL, DUEL_ADDRESS, PREVIEW, RPC_URL } from './config'
import { normalizeDuel, type Duel } from './duel'
import { eventIdOf, type Catalog, type CatalogEvent } from './events'
import { MOCK_DUELS } from './mock'

/** Server-side reads for link previews (Open Graph). Never throws: a preview just falls back to generic text. */
export async function getDuelServer(id: bigint): Promise<Duel | null> {
  if (PREVIEW) return MOCK_DUELS.find((d) => d.id === id) ?? null
  try {
    const client = createPublicClient({ chain: bsc, transport: http(RPC_URL) })
    const raw = await client.readContract({ address: DUEL_ADDRESS!, abi: agentDuelAbi, functionName: 'getDuel', args: [id] })
    return normalizeDuel(id, raw)
  } catch {
    return null
  }
}

export async function getEventServer(eventId: string): Promise<CatalogEvent | undefined> {
  let catalog = mockCatalog as unknown as Catalog
  if (CATALOG_URL.startsWith('http')) {
    try {
      const res = await fetch(CATALOG_URL, { next: { revalidate: 300 } })
      if (res.ok) catalog = (await res.json()) as Catalog
    } catch {
      /* fall back to the bundled catalog */
    }
  }
  return catalog.events.find((e) => eventIdOf(e.id).toLowerCase() === eventId.toLowerCase())
}

export function parseDuelId(raw: string): bigint | null {
  return /^\d{1,12}$/.test(raw) ? BigInt(raw) : null
}
