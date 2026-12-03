'use client'

import { type Address } from 'viem'
import { fmtUsd, usePrice } from '@/hooks/usePrice'
import { feedSymbol } from '@/lib/config'

/** Live Chainlink price against a duel's target. */
export function PriceTicker({ feed, threshold, compact = false }: { feed: Address; threshold: number; compact?: boolean }) {
  const { price, isLoading } = usePrice(feed)
  const sym = feedSymbol(feed) ?? 'Price'
  if (isLoading && compact) return null
  const above = price !== undefined && price >= threshold
  const gap = price !== undefined ? ((price - threshold) / threshold) * 100 : 0
  if (compact) {
    return price === undefined ? null : (
      <span className="text-xs font-semibold text-ink/85">
        {sym} now {fmtUsd(price)} · {above ? 'above' : 'below'} target
      </span>
    )
  }
  return (
    <div className="card grid gap-3 text-sm sm:grid-cols-3">
      <div>
        <p className="label">{sym}/USD now (Chainlink)</p>
        <p className="font-semibold">{price === undefined ? (isLoading ? 'Loading…' : 'Unavailable') : fmtUsd(price)}</p>
      </div>
      <div>
        <p className="label">Target</p>
        <p className="font-semibold">{fmtUsd(threshold)}</p>
      </div>
      <div>
        <p className="label">Right now</p>
        <p className={`font-semibold ${above ? 'text-gold' : ''}`}>
          {price === undefined ? '—' : `${above ? 'At or above' : 'Below'} target (${gap >= 0 ? '+' : ''}${gap.toFixed(1)}%)`}
        </p>
      </div>
    </div>
  )
}
