/**
 * AgentDuel v2 ABI — PROPOSED interface from the team start guide.
 * When Person A posts out/AgentDuel.sol/AgentDuel.json, replace `agentDuelAbi`
 * with its `abi` array (keep `as const`). Everything else in the app reads from here.
 *
 * Assumptions to confirm with A:
 *  - getDuel returns the Duel struct as a tuple (normalizeDuel also accepts a flat return)
 *  - Status enum order: Open, Live, Paid, Refunded, Cancelled
 *  - duelId is the first indexed arg of DuelCreated / DuelPaid / DuelRefunded
 */
export const agentDuelAbi = [
  {
    type: 'function',
    name: 'createDuel',
    stateMutability: 'payable',
    inputs: [
      { name: 'eventId', type: 'bytes32' },
      { name: 'myOutcome', type: 'uint8' },
      { name: 'token', type: 'address' },
      { name: 'stake', type: 'uint256' },
      { name: 'acceptDeadline', type: 'uint64' },
      { name: 'opponent', type: 'address' },
    ],
    outputs: [{ name: 'duelId', type: 'uint256' }],
  },
  {
    type: 'function',
    name: 'acceptDuel',
    stateMutability: 'payable',
    inputs: [
      { name: 'duelId', type: 'uint256' },
      { name: 'myOutcome', type: 'uint8' },
    ],
    outputs: [],
  },
  {
    type: 'function',
    name: 'settle',
    stateMutability: 'nonpayable',
    inputs: [{ name: 'duelId', type: 'uint256' }],
    outputs: [],
  },
  {
    type: 'function',
    name: 'refundStale',
    stateMutability: 'nonpayable',
    inputs: [{ name: 'duelId', type: 'uint256' }],
    outputs: [],
  },
  {
    type: 'function',
    name: 'getDuel',
    stateMutability: 'view',
    inputs: [{ name: 'duelId', type: 'uint256' }],
    outputs: [
      {
        name: '',
        type: 'tuple',
        components: [
          { name: 'p1', type: 'address' },
          { name: 'p2', type: 'address' },
          { name: 'token', type: 'address' },
          { name: 'stake', type: 'uint256' },
          { name: 'eventId', type: 'bytes32' },
          { name: 'pick1', type: 'uint8' },
          { name: 'pick2', type: 'uint8' },
          { name: 'acceptDeadline', type: 'uint64' },
          { name: 'eventStart', type: 'uint64' },
          { name: 'status', type: 'uint8' },
        ],
      },
    ],
  },
  {
    type: 'function',
    name: 'resultOf',
    stateMutability: 'view',
    inputs: [{ name: 'eventId', type: 'bytes32' }],
    outputs: [{ name: '', type: 'uint8' }],
  },
  {
    type: 'function',
    name: 'recordOf',
    stateMutability: 'view',
    inputs: [{ name: 'player', type: 'address' }],
    outputs: [
      { name: 'wins', type: 'uint256' },
      { name: 'losses', type: 'uint256' },
      { name: 'played', type: 'uint256' },
    ],
  },
  {
    type: 'function',
    name: 'resultsPoster',
    stateMutability: 'view',
    inputs: [],
    outputs: [{ name: '', type: 'address' }],
  },
  {
    type: 'event',
    name: 'DuelCreated',
    inputs: [
      { name: 'duelId', type: 'uint256', indexed: true },
      { name: 'p1', type: 'address', indexed: true },
      { name: 'eventId', type: 'bytes32', indexed: true },
    ],
  },
  {
    type: 'event',
    name: 'DuelAccepted',
    inputs: [
      { name: 'duelId', type: 'uint256', indexed: true },
      { name: 'p2', type: 'address', indexed: true },
    ],
  },
  {
    type: 'event',
    name: 'ResultPosted',
    inputs: [
      { name: 'eventId', type: 'bytes32', indexed: true },
      { name: 'outcome', type: 'uint8', indexed: false },
    ],
  },
  {
    type: 'event',
    name: 'DuelPaid',
    inputs: [
      { name: 'duelId', type: 'uint256', indexed: true },
      { name: 'winner', type: 'address', indexed: true },
      { name: 'amount', type: 'uint256', indexed: false },
    ],
  },
  {
    type: 'event',
    name: 'DuelRefunded',
    inputs: [{ name: 'duelId', type: 'uint256', indexed: true }],
  },
] as const

export const agentIdAbi = [
  {
    type: 'function',
    name: 'balanceOf',
    stateMutability: 'view',
    inputs: [{ name: 'owner', type: 'address' }],
    outputs: [{ name: '', type: 'uint256' }],
  },
] as const
