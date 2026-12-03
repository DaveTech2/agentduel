import { parseEther, zeroAddress, type Address } from 'viem'
import { eventIdOf } from './catalog'
import { DuelStatus, type Duel } from './duel'
import { TOKENS } from './tokens'

// Preview-mode data so the UI can be reviewed before A deploys. Never used when DUEL_ADDRESS is set.
const A: Address = '0x1111111111111111111111111111111111111111'
const B: Address = '0x2222222222222222222222222222222222222222'
const C: Address = '0x3333333333333333333333333333333333333333'
const sec = (iso: string) => Math.floor(new Date(iso).getTime() / 1000)

export const MOCK_DUELS: Duel[] = [
  {
    id: 1n, p1: A, p2: zeroAddress, token: TOKENS[1].address, stake: parseEther('5'),
    eventId: eventIdOf('btc-100k-2026-12-04-2000'), pick1: 1, pick2: 0,
    acceptDeadline: sec('2026-12-04T19:50:00Z'), eventStart: sec('2026-12-04T20:00:00Z'), status: DuelStatus.Open,
  },
  {
    id: 2n, p1: B, p2: C, token: TOKENS[0].address, stake: parseEther('0.01'),
    eventId: eventIdOf('epl-2026-12-06-ars-che'), pick1: 2, pick2: 1,
    acceptDeadline: sec('2026-12-06T17:20:00Z'), eventStart: sec('2026-12-06T17:30:00Z'), status: DuelStatus.Live,
  },
  {
    id: 3n, p1: C, p2: A, token: TOKENS[1].address, stake: parseEther('10'),
    eventId: eventIdOf('eth-4k-2026-12-05-2000'), pick1: 1, pick2: 2,
    acceptDeadline: sec('2026-12-05T19:50:00Z'), eventStart: sec('2026-12-05T20:00:00Z'), status: DuelStatus.Paid,
  },
  {
    id: 4n, p1: B, p2: zeroAddress, token: TOKENS[2].address, stake: parseEther('2'),
    eventId: eventIdOf('epl-2026-12-06-liv-mci'), pick1: 1, pick2: 0,
    acceptDeadline: sec('2026-12-06T14:50:00Z'), eventStart: sec('2026-12-06T15:00:00Z'), status: DuelStatus.Open,
  },
]

export const MOCK_RESULTS: Record<string, number> = {
  [eventIdOf('eth-4k-2026-12-05-2000').toLowerCase()]: 1,
}

export const MOCK_PAYOUT_TX = '0x' + 'ab'.repeat(32)

export const MOCK_RECORDS: Record<string, { wins: number; losses: number; played: number }> = {
  [C.toLowerCase()]: { wins: 1, losses: 0, played: 2 },
  [A.toLowerCase()]: { wins: 0, losses: 1, played: 2 },
  [B.toLowerCase()]: { wins: 0, losses: 0, played: 1 },
}
