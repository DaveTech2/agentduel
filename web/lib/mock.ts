import { parseEther, zeroAddress, type Address } from 'viem'
import { eventIdOf } from './events'
import { DuelStatus, type Duel } from './duel'
import { TOKENS } from './tokens'

// Preview-mode data so the UI can be reviewed before A deploys. Never used when DUEL_ADDRESS is set.
const A: Address = '0x1111111111111111111111111111111111111111'
const B: Address = '0x2222222222222222222222222222222222222222'
const C: Address = '0x3333333333333333333333333333333333333333'
const sec = (iso: string) => Math.floor(new Date(iso).getTime() / 1000)

const BTC_FEED: Address = '0x264990fbd0A4796A3E3d8E37C4d5F87a3aCa5Ebf'
const ETH_FEED: Address = '0x9ef1B8c0E4F7dc8bF5719Ea496883DC6401d5b2e'
const D = '0x4444444444444444444444444444444444444444' as Address
const E = '0x5555555555555555555555555555555555555555' as Address
const ev = (id: string, start: string) => ({
  eventId: eventIdOf(id),
  eventStart: sec(start),
  acceptDeadline: sec(start) - 600,
  opponent: zeroAddress,
  feed: zeroAddress,
  threshold: 0n,
  winner: zeroAddress,
})

export const MOCK_DUELS: Duel[] = [
  { id: 1n, p1: A, p2: zeroAddress, token: TOKENS[1].address, stake: parseEther('5'), pick1: 1, pick2: 0, status: DuelStatus.Open, ...ev('pm-btc-above-54k-2026-12-05', '2026-12-05T17:00:00Z'), feed: BTC_FEED, threshold: 54_000n * 10n ** 8n },
  { id: 2n, p1: B, p2: C, token: TOKENS[0].address, stake: parseEther('0.01'), pick1: 2, pick2: 1, status: DuelStatus.Live, ...ev('epl-2026-12-05-che-liv', '2026-12-05T12:30:00Z') },
  { id: 3n, p1: C, p2: A, token: TOKENS[1].address, stake: parseEther('10'), pick1: 1, pick2: 2, status: DuelStatus.Paid, ...ev('pm-eth-above-1500-2026-12-03', '2026-12-03T17:00:00Z'), winner: C, feed: ETH_FEED, threshold: 1_500n * 10n ** 8n },
  { id: 4n, p1: B, p2: zeroAddress, token: TOKENS[2].address, stake: parseEther('2'), pick1: 1, pick2: 0, status: DuelStatus.Open, ...ev('epl-2026-12-05-mun-cov', '2026-12-05T15:00:00Z') },
  { id: 5n, p1: D, p2: zeroAddress, token: TOKENS[1].address, stake: parseEther('15'), pick1: 2, pick2: 0, status: DuelStatus.Open, ...ev('pm-btc-reach-70k-2026-12-06', '2026-12-07T05:00:00Z') },
  { id: 6n, p1: E, p2: zeroAddress, token: TOKENS[0].address, stake: parseEther('0.02'), pick1: 1, pick2: 0, status: DuelStatus.Open, ...ev('pm-fed-no-change-2026-12', '2026-12-09T23:59:00Z') },
  { id: 7n, p1: A, p2: D, token: TOKENS[1].address, stake: parseEther('8'), pick1: 1, pick2: 2, status: DuelStatus.Live, ...ev('pm-furia-pgl-major-2026', '2026-12-15T04:59:00Z') },
  { id: 8n, p1: C, p2: zeroAddress, token: TOKENS[2].address, stake: parseEther('4'), pick1: 2, pick2: 0, status: DuelStatus.Open, ...ev('epl-2026-12-05-ast-cry', '2026-12-05T15:00:00Z') },
  { id: 9n, p1: E, p2: zeroAddress, token: TOKENS[1].address, stake: parseEther('6'), pick1: 1, pick2: 0, status: DuelStatus.Open, ...ev('pm-eth-reach-1800-2026-12-06', '2026-12-07T05:00:00Z') },
  { id: 10n, p1: D, p2: B, token: TOKENS[1].address, stake: parseEther('3'), pick1: 1, pick2: 2, status: DuelStatus.Refunded, ...ev('pm-btc-above-56k-2026-12-03', '2026-12-03T17:00:00Z'), feed: BTC_FEED, threshold: 56_000n * 10n ** 8n },
]

export const MOCK_RESULTS: Record<string, number> = {
  [eventIdOf('pm-eth-above-1500-2026-12-03').toLowerCase()]: 1,
  [eventIdOf('pm-btc-above-56k-2026-12-03').toLowerCase()]: 255,
}

export const MOCK_PAYOUT_TX = '0x' + 'ab'.repeat(32)

export const MOCK_RECORDS: Record<string, { wins: number; losses: number; played: number }> = {
  [C.toLowerCase()]: { wins: 1, losses: 0, played: 3 },
  [A.toLowerCase()]: { wins: 0, losses: 1, played: 3 },
  [B.toLowerCase()]: { wins: 0, losses: 0, played: 3 },
  [D.toLowerCase()]: { wins: 0, losses: 0, played: 3 },
  [E.toLowerCase()]: { wins: 0, losses: 0, played: 2 },
}
