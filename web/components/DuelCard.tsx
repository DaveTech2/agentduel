'use client'

import Link from 'next/link'
import { outcomeLabel, type CatalogEvent } from '@/lib/catalog'
import { viewStatus, type Duel } from '@/lib/duel'
import { fmtAmount, fmtCountdown, shortAddr } from '@/lib/format'
import { tokenByAddress } from '@/lib/tokens'
import { StatusBadge } from './StatusBadge'

export function DuelCard({ duel, event, now }: { duel: Duel; event?: CatalogEvent; now: number }) {
  const t = tokenByAddress(duel.token)
  const status = viewStatus(duel, Math.floor(now / 1000))
  return (
    <Link href={`/duel/${duel.id}`} className="card block transition hover:border-ink/20">
      <div className="flex items-center justify-between gap-3">
        <p className="text-xs text-ink/85 font-medium">Duel #{duel.id.toString()}</p>
        <StatusBadge status={status} />
      </div>
      {/* Own full-width row so the event name stays on one line */}
      <p className="mt-3">
        <span className="glow-tab" title={event?.name}>{event?.name ?? 'Unknown event'}</span>
      </p>
      <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm">
        <span>
          <span className="text-ink/85 font-medium">Stake </span>
          <b>
            {fmtAmount(duel.stake, t?.decimals ?? 18)} {t?.symbol ?? '?'}
          </b>
        </span>
        <span className="font-mono text-ink/85 font-medium">{shortAddr(duel.p1)}</span>
        <span className="text-gold">backs {outcomeLabel(event, duel.pick1)}</span>
      </div>
      {status === 'waiting' && (
        <p className="mt-2 text-xs text-ink/85 font-medium">Accepting closes in {fmtCountdown(duel.acceptDeadline * 1000, now)}</p>
      )}
    </Link>
  )
}
