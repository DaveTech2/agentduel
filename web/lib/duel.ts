import { zeroAddress, type Address, type Hex } from 'viem'

export enum DuelStatus {
  Open = 0,
  Live = 1,
  Paid = 2,
  Refunded = 3,
  Cancelled = 4,
}

export type Duel = {
  id: bigint
  p1: Address
  p2: Address
  token: Address
  stake: bigint
  eventId: Hex
  pick1: number
  pick2: number
  acceptDeadline: number // unix seconds
  eventStart: number // unix seconds
  status: DuelStatus
}

/** Accepts a tuple/object return OR a flat array return from getDuel. */
export function normalizeDuel(id: bigint, raw: unknown): Duel | null {
  if (!raw) return null
  const r = raw as Record<string, unknown> & unknown[]
  const get = (k: string, i: number) => (r[k] !== undefined ? r[k] : r[i])
  const p1 = get('p1', 0) as Address
  if (!p1 || p1 === zeroAddress) return null
  return {
    id,
    p1,
    p2: (get('p2', 1) as Address) ?? zeroAddress,
    token: get('token', 2) as Address,
    stake: BigInt(get('stake', 3) as bigint),
    eventId: get('eventId', 4) as Hex,
    pick1: Number(get('pick1', 5)),
    pick2: Number(get('pick2', 6)),
    acceptDeadline: Number(get('acceptDeadline', 7)),
    eventStart: Number(get('eventStart', 8)),
    status: Number(get('status', 9)) as DuelStatus,
  }
}

export type ViewStatus = 'waiting' | 'expired' | 'live' | 'paid' | 'refunded' | 'cancelled'

export function viewStatus(d: Duel, nowSec: number): ViewStatus {
  switch (d.status) {
    case DuelStatus.Open:
      return nowSec >= d.acceptDeadline ? 'expired' : 'waiting'
    case DuelStatus.Live:
      return 'live'
    case DuelStatus.Paid:
      return 'paid'
    case DuelStatus.Refunded:
      return 'refunded'
    default:
      return 'cancelled'
  }
}

/** Result codes: 0 = not posted, 255 = neither (draw etc.) */
export const RESULT_NONE = 0
export const RESULT_NEITHER = 255

export function winnerOf(d: Duel, result: number | undefined): Address | null {
  if (!result || result === RESULT_NEITHER) return null
  if (result === d.pick1) return d.p1
  if (result === d.pick2) return d.p2
  return null
}

export const isOpenSeat = (d: Duel) => d.p2 === zeroAddress
