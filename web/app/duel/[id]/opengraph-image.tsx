import { ImageResponse } from 'next/og'
import { DuelStatus } from '@/lib/duel'
import { shortAddr } from '@/lib/format'
import { outcomeText, stakeText } from '@/lib/share'
import { getDuelServer, getEventServer, parseDuelId } from '@/lib/serverDuel'

export const alt = 'AgentDuel duel'
export const size = { width: 1200, height: 630 }
export const contentType = 'image/png'
export const revalidate = 60

const STATUS: Record<number, string> = {
  [DuelStatus.Open]: 'Open · take the other side',
  [DuelStatus.Live]: 'Live',
  [DuelStatus.Paid]: 'Paid out',
  [DuelStatus.Refunded]: 'Refunded',
  [DuelStatus.Cancelled]: 'Cancelled',
}

export default async function Image({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const duelId = parseDuelId(id)
  const duel = duelId !== null ? await getDuelServer(duelId) : null
  const event = duel ? await getEventServer(duel.eventId) : undefined
  const title = event?.name ?? (duel ? 'A real-world event' : 'AgentDuel')
  const backs = duel ? outcomeText(event, duel.pick1) : ''

  return new ImageResponse(
    (
      <div style={{ width: '100%', height: '100%', display: 'flex', flexDirection: 'column', justifyContent: 'space-between', background: '#0b0e11', color: '#fff', padding: '64px 72px', fontFamily: 'sans-serif' }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <div style={{ display: 'flex', fontSize: 34, fontWeight: 700 }}>
            Agent<span style={{ color: '#F0B90B' }}>Duel</span>
          </div>
          <div style={{ display: 'flex', fontSize: 26, color: '#c9ccd1' }}>{duel ? `Duel #${id} · ${STATUS[duel.status] ?? ''}` : '1:1 duels on BNB Chain'}</div>
        </div>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 28 }}>
          <div style={{ display: 'flex', alignSelf: 'flex-start', border: '3px solid #F0B90B', borderRadius: 24, padding: '18px 30px', background: 'rgba(240,185,11,0.12)', fontSize: title.length > 40 ? 52 : 64, fontWeight: 700, lineHeight: 1.15, maxWidth: 1050 }}>
            {title}
          </div>
          {duel && (
            <div style={{ display: 'flex', fontSize: 38, color: '#e6e8eb' }}>
              {shortAddr(duel.p1)} backs&nbsp;<span style={{ color: '#F0B90B', fontWeight: 700 }}>&quot;{backs}&quot;</span>&nbsp;for&nbsp;<b>{stakeText(duel)}</b>
            </div>
          )}
        </div>
        <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 26, color: '#c9ccd1' }}>
          <span>{duel?.status === DuelStatus.Open ? 'Take the other side →' : 'Winner paid automatically'}</span>
          <span>Agent ID holders only · 18+</span>
        </div>
      </div>
    ),
    size,
  )
}
