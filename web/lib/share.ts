import { type Duel } from './duel'
import { type CatalogEvent } from './events'
import { fmtAmount } from './format'
import { tokenByAddress } from './tokens'

// Server-safe text helpers shared by link previews.
export const outcomeText = (ev: CatalogEvent | undefined, code: number) =>
  ev?.outcomes.find((o) => o.code === code)?.label ?? `Outcome #${code}`

export function stakeText(d: Duel) {
  const t = tokenByAddress(d.token)
  return `${fmtAmount(d.stake, t?.decimals ?? 18)} ${t?.symbol ?? ''}`.trim()
}
