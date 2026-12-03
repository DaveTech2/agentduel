import { formatUnits } from 'viem'

export const shortAddr = (a?: string) => (a ? `${a.slice(0, 6)}…${a.slice(-4)}` : '—')

export function fmtAmount(v: bigint, decimals: number, max = 6) {
  const s = formatUnits(v, decimals)
  const [i, f = ''] = s.split('.')
  const frac = f.slice(0, max).replace(/0+$/, '')
  return frac ? `${i}.${frac}` : i
}

export function fmtDate(d: Date | number) {
  const date = typeof d === 'number' ? new Date(d) : d
  const local = date.toLocaleString(undefined, {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  })
  const utc = date.toISOString().slice(11, 16)
  return `${local} · ${utc} UTC`
}

export function fmtCountdown(targetMs: number, nowMs: number) {
  let s = Math.max(0, Math.floor((targetMs - nowMs) / 1000))
  const d = Math.floor(s / 86400)
  s -= d * 86400
  const h = Math.floor(s / 3600)
  s -= h * 3600
  const m = Math.floor(s / 60)
  s -= m * 60
  if (d > 0) return `${d}d ${h}h ${m}m`
  if (h > 0) return `${h}h ${m}m`
  return `${m}m ${s}s`
}

/** datetime-local input value <-> Date, in the user's local zone */
export function toLocalInput(d: Date) {
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`
}

export function errMsg(e: unknown): string {
  const err = e as { shortMessage?: string; message?: string }
  const m = err?.shortMessage || err?.message || 'Something went wrong'
  if (/user rejected|denied/i.test(m)) return 'You cancelled the request in your wallet.'
  return m.length > 200 ? m.slice(0, 200) + '…' : m
}
