import { zeroAddress, type Address, type Hex } from 'viem'

/** Same order as the contract's Status enum (0 = None means the duel doesn't exist). */
export enum DuelStatus {
  None = 0,
  Open = 1,
  Live = 2,
  Paid = 3,
  Refunded = 4,
  Cancelled = 5,
}

export type Duel = {
  id: bigint
  p1: Address
  p2: Address
  /** If set, only this address may accept. */
  opponent: Address
  token: Address
  stake: bigint
  eventId: Hex
  pick1: number
  pick2: number
  acceptDeadline: number // unix seconds
  eventStart: number // unix seconds
  status: DuelStatus
  /** Price duels only: Chainlink feed and threshold (feed units, 8 decimals for USD). */
  feed: Address
  threshold: bigint
  /** Set by the contract only when Paid. */
  winner: Address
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
    opponent: (get('opponent', 2) as Address) ?? zeroAddress,
    token: get('token', 3) as Address,
    stake: BigInt(get('stake', 4) as bigint),
    eventId: get('eventId', 5) as Hex,
    pick1: Number(get('pick1', 6)),
    pick2: Number(get('pick2', 7)),
    acceptDeadline: Number(get('acceptDeadline', 8)),
    eventStart: Number(get('eventStart', 9)),
    status: Number(get('status', 10)) as DuelStatus,
    feed: (get('feed', 11) as Address) ?? zeroAddress,
    threshold: BigInt((get('threshold', 12) as bigint) ?? 0n),
    winner: (get('winner', 13) as Address) ?? zeroAddress,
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
  if (d.winner && d.winner !== zeroAddress) return d.winner
  if (!result || result === RESULT_NEITHER) return null
  if (result === d.pick1) return d.p1
  if (result === d.pick2) return d.p2
  return null
}

/** Open to anyone (no reserved opponent). */
export const isOpenSeat = (d: Duel) => !d.opponent || d.opponent === zeroAddress

export const isPriceDuel = (d: Duel) => !!d.feed && d.feed !== zeroAddress

/** The outcome that won, worked out from the winner when no result was posted (price duels). */
export function winningPick(d: Duel, result: number | undefined): number | undefined {
  if (result) return result
  if (d.status !== DuelStatus.Paid || !d.winner || d.winner === zeroAddress) return undefined
  return d.winner.toLowerCase() === d.p1.toLowerCase() ? d.pick1 : d.pick2
}
