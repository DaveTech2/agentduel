'use client'

import Link from 'next/link'
import { useState } from 'react'
import { AgentLookup } from '@/components/AgentLookup'
import { DuelCard } from '@/components/DuelCard'
import { WithdrawPanel } from '@/components/WithdrawPanel'
import { useAllDuels, useRecords } from '@/hooks/useDuels'
import { useMe } from '@/hooks/useMe'
import { useNow } from '@/hooks/useNow'
import { useEventLookup } from '@/lib/catalog'
import { DuelStatus } from '@/lib/duel'
import { errMsg, fmtAmount, shortAddr } from '@/lib/format'
import { tokenByAddress } from '@/lib/tokens'

type Tab = 'open' | 'live' | 'done'

export default function MyDuelsPage() {
  const me = useMe()
  const now = useNow(5000)
  const duels = useAllDuels()
  const lookup = useEventLookup()
  const records = useRecords(me.address ? [me.address] : [])
  const [tab, setTab] = useState<Tab>('open')

  const mine = me.address
    ? (duels.data ?? [])
        .filter((d) => [d.p1, d.p2].some((p) => p.toLowerCase() === me.address!.toLowerCase()))
        .slice()
        .reverse()
    : []
  const groups: Record<Tab, typeof mine> = {
    open: mine.filter((d) => d.status === DuelStatus.Open),
    live: mine.filter((d) => d.status === DuelStatus.Live),
    done: mine.filter((d) => d.status >= DuelStatus.Paid),
  }

  // Net result per token from finished duels: +stake for a win, -stake for a loss.
  const net = new Map<string, bigint>()
  for (const d of groups.done) {
    if (d.status !== DuelStatus.Paid || !me.address) continue
    const won = d.winner.toLowerCase() === me.address.toLowerCase()
    const sym = tokenByAddress(d.token)?.symbol ?? '?'
    net.set(sym, (net.get(sym) ?? 0n) + (won ? d.stake : -d.stake))
  }
  const rec = records.data?.[0]

  return (
    <div className="space-y-6">
      <div>
        <h1 className="display text-4xl sm:text-5xl">My duels</h1>
        <p className="mt-1 font-medium text-ink/85">Your open, live and finished duels, and how you&apos;re doing.</p>
      </div>

      <div className="card max-w-xl">
        <AgentLookup />
      </div>

      {!me.address ? (
        <p className="font-medium text-ink/85">Add your Agentic Wallet address above, or connect a wallet, to see your duels.</p>
      ) : (
        <>
          <WithdrawPanel who={me.address} canSign={!!me.connected} />

          <div className="card grid gap-4 text-sm sm:grid-cols-4">
            <Stat label="Wins" value={rec ? String(rec.wins) : '—'} />
            <Stat label="Losses" value={rec ? String(rec.losses) : '—'} />
            <Stat label="Played" value={rec ? String(rec.played) : '—'} />
            <Stat
              label="Net result"
              value={
                net.size === 0
                  ? '—'
                  : Array.from(net.entries())
                      .map(([sym, v]) => `${v >= 0n ? '+' : '−'}${fmtAmount(v >= 0n ? v : -v, 18)} ${sym}`)
                      .join(' · ')
              }
            />
          </div>

          <div className="flex flex-wrap gap-2">
            {(
              [
                ['open', 'Waiting'],
                ['live', 'Live'],
                ['done', 'Finished'],
              ] as const
            ).map(([k, l]) => (
              <button key={k} className={`chip ${tab === k ? 'chip-on' : ''}`} onClick={() => setTab(k)}>
                {l} ({groups[k].length})
              </button>
            ))}
          </div>

          {duels.isLoading && <p className="font-medium text-ink/85">Loading duels…</p>}
          {duels.error && <p className="font-semibold text-ink">{errMsg(duels.error)}</p>}
          {!duels.isLoading && groups[tab].length === 0 && (
            <div className="card text-center font-medium text-ink/85">
              No duels here for {shortAddr(me.address)}.{' '}
              <Link href="/create" className="underline">
                Open one
              </Link>
              .
            </div>
          )}
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-4">
            {groups[tab].map((d) => (
              <DuelCard key={d.id.toString()} duel={d} event={lookup.byEventId(d.eventId)} now={now} />
            ))}
          </div>
        </>
      )}
    </div>
  )
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <p className="label">{label}</p>
      <p className="font-semibold">{value}</p>
    </div>
  )
}
