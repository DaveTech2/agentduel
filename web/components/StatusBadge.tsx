import type { ViewStatus } from '@/lib/duel'

const STYLE: Record<ViewStatus, { label: string; cls: string }> = {
  waiting: { label: 'Waiting for opponent', cls: 'pill-warn' },
  expired: { label: 'Expired', cls: 'pill-muted' },
  live: { label: 'Live', cls: 'pill-live' },
  paid: { label: 'Paid', cls: 'pill-ok' },
  refunded: { label: 'Refunded', cls: 'pill-muted' },
  cancelled: { label: 'Cancelled', cls: 'pill-muted' },
}

export function StatusBadge({ status }: { status: ViewStatus }) {
  const s = STYLE[status]
  return <span className={`pill ${s.cls}`}>{s.label}</span>
}
