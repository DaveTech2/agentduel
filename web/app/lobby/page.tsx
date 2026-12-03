'use client'

import Link from 'next/link'
import { useState } from 'react'
import { DuelCard } from '@/components/DuelCard'
import { useAllDuels } from '@/hooks/useDuels'
import { useNow } from '@/hooks/useNow'
import { TYPE_LABEL, useEventLookup, type EventType } from '@/lib/catalog'
import { DuelStatus, isOpenSeat } from '@/lib/duel'
import { errMsg } from '@/lib/format'

export default function LobbyPage() {
  const now = useNow(5000)
  const nowSec = Math.floor(now / 1000)
  const duels = useAllDuels()
  const lookup = useEventLookup()
  const [tab, setTab] = useState<'open' | 'live' | 'done'>('open')
  const [type, setType] = useState<EventType | 'all'>('all')

  const all = (duels.data ?? []).slice().reverse() // newest first
  const byTab = all.filter((d) => {
    if (tab === 'open') return d.status === DuelStatus.Open && isOpenSeat(d) && d.acceptDeadline > nowSec
    if (tab === 'live') return d.status === DuelStatus.Live
    return d.status === DuelStatus.Paid || d.status === DuelStatus.Refunded
  })
  const list = type === 'all' ? byTab : byTab.filter((d) => lookup.byEventId(d.eventId)?.type === type)

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="display text-4xl sm:text-5xl">Lobby</h1>
          <p className="mt-1 text-ink/85 font-medium">Open duels anyone with an Agent ID can accept.</p>
        </div>
        <Link href="/create" className="btn btn-primary">
          Open a duel
        </Link>
      </div>

      <div className="flex flex-wrap gap-2">
        {(
          [
            ['open', 'Open'],
            ['live', 'Live'],
            ['done', 'Settled'],
          ] as const
        ).map(([k, l]) => (
          <button key={k} className={`chip ${tab === k ? 'chip-on' : ''}`} onClick={() => setTab(k)}>
            {l}
          </button>
        ))}
        <span className="mx-1 w-px bg-ink/10" />
        {(['all', 'crypto', 'football', 'esports', 'macro'] as const).map((t) => (
          <button key={t} className={`chip ${type === t ? 'chip-on' : ''}`} onClick={() => setType(t)}>
            {t === 'all' ? 'All' : TYPE_LABEL[t]}
          </button>
        ))}
      </div>

      {duels.isLoading && <p className="text-ink/85 font-medium">Loading duels…</p>}
      {duels.error && <p className="font-semibold text-ink">{errMsg(duels.error)}</p>}
      {!duels.isLoading && list.length === 0 && (
        <div className="card text-center text-ink/85 font-medium">
          Nothing here yet.{' '}
          <Link href="/create" className="underline">
            Open the first one
          </Link>
          .
        </div>
      )}
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-4">
        {list.map((d) => (
          <DuelCard key={d.id.toString()} duel={d} event={lookup.byEventId(d.eventId)} now={now} />
        ))}
      </div>
    </div>
  )
}
