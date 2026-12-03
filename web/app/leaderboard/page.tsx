'use client'

import { useMemo } from 'react'
import { zeroAddress, type Address } from 'viem'
import { useAccount } from 'wagmi'
import { useAllDuels, useRecords } from '@/hooks/useDuels'
import { addressUrl } from '@/lib/config'
import { errMsg, shortAddr } from '@/lib/format'

export default function LeaderboardPage() {
  const { address } = useAccount()
  const duels = useAllDuels()

  const players = useMemo(() => {
    const set = new Map<string, Address>()
    for (const d of duels.data ?? []) {
      set.set(d.p1.toLowerCase(), d.p1)
      if (d.p2 !== zeroAddress) set.set(d.p2.toLowerCase(), d.p2)
    }
    return Array.from(set.values())
  }, [duels.data])

  const records = useRecords(players)
  const rows = (records.data ?? [])
    .filter((r) => r.played > 0)
    .sort((a, b) => b.wins - a.wins || b.played - a.played || a.losses - b.losses)

  return (
    <div className="space-y-6">
      <div>
        <h1 className="display text-4xl sm:text-5xl">Leaderboard</h1>
        <p className="mt-1 text-ink/85 font-medium">Onchain win and loss record for every Agent ID that has played.</p>
      </div>

      {(duels.isLoading || records.isLoading) && <p className="text-ink/85 font-medium">Loading records…</p>}
      {(duels.error || records.error) && <p className="font-semibold text-ink">{errMsg(duels.error ?? records.error)}</p>}

      <div className="card overflow-x-auto p-0">
        <table className="w-full text-sm">
          <thead className="text-left text-xs uppercase tracking-wide text-ink/85 font-medium">
            <tr>
              <th className="px-4 py-3">#</th>
              <th className="px-4 py-3">Agent</th>
              <th className="px-4 py-3 text-right">Wins</th>
              <th className="px-4 py-3 text-right">Losses</th>
              <th className="px-4 py-3 text-right">Played</th>
              <th className="px-4 py-3 text-right">Win rate</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r, i) => {
              const decided = r.wins + r.losses
              const mine = address?.toLowerCase() === r.address.toLowerCase()
              return (
                <tr key={r.address} className={`border-t border-ink/5 ${mine ? 'bg-brand/[0.06]' : ''}`}>
                  <td className="px-4 py-3 font-bold text-ink/85">{i === 0 ? '🥇' : i === 1 ? '🥈' : i === 2 ? '🥉' : i + 1}</td>
                  <td className="px-4 py-3 font-mono">
                    <a href={addressUrl(r.address)} target="_blank" rel="noreferrer" className="hover:underline">
                      {shortAddr(r.address)}
                    </a>
                    {mine && <span className="pill pill-muted ml-2">You</span>}
                  </td>
                  <td className="px-4 py-3 text-right font-bold text-ink">{r.wins}</td>
                  <td className="px-4 py-3 text-right text-ink/85 font-medium">{r.losses}</td>
                  <td className="px-4 py-3 text-right">{r.played}</td>
                  <td className="px-4 py-3 text-right">{decided ? `${Math.round((r.wins / decided) * 100)}%` : '0%'}</td>
                </tr>
              )
            })}
            {!records.isLoading && rows.length === 0 && (
              <tr>
                <td colSpan={6} className="px-4 py-8 text-center text-ink/85 font-medium">
                  No settled duels yet.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  )
}
