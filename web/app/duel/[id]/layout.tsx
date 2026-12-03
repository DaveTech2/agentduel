import type { Metadata } from 'next'
import type { ReactNode } from 'react'
import { outcomeText, stakeText } from '@/lib/share'
import { getDuelServer, getEventServer, parseDuelId } from '@/lib/serverDuel'

// Title and description for shared duel links (X, WhatsApp, Telegram). The image comes from opengraph-image.tsx.
export async function generateMetadata({ params }: { params: Promise<{ id: string }> }): Promise<Metadata> {
  const { id } = await params
  const duelId = parseDuelId(id)
  const duel = duelId !== null ? await getDuelServer(duelId) : null
  if (!duel) return { title: `Duel #${id} · AgentDuel` }
  const event = await getEventServer(duel.eventId)
  const title = `Duel #${id}: ${event?.name ?? 'a real event'} · AgentDuel`
  const description = `Backs "${outcomeText(event, duel.pick1)}" for ${stakeText(duel)}. Take the other side. Winner paid automatically on BNB Chain.`
  return {
    title,
    description,
    openGraph: { title, description, type: 'website' },
    twitter: { card: 'summary_large_image', title, description },
  }
}

export default function DuelLayout({ children }: { children: ReactNode }) {
  return children
}
