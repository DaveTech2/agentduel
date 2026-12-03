/**
 * AgentDuel v2 ABI, matching contracts/src/AgentDuel.sol and docs/interface.md in the team repo.
 * If the contract changes, replace this with the `abi` array from out/AgentDuel.sol/AgentDuel.json (keep `as const`).
 */
const duelTuple = {
  name: 'v',
  type: 'tuple',
  components: [
    { name: 'p1', type: 'address' },
    { name: 'p2', type: 'address' },
    { name: 'opponent', type: 'address' },
    { name: 'token', type: 'address' },
    { name: 'stake', type: 'uint256' },
    { name: 'eventId', type: 'bytes32' },
    { name: 'pick1', type: 'uint8' },
    { name: 'pick2', type: 'uint8' },
    { name: 'acceptDeadline', type: 'uint64' },
    { name: 'eventStart', type: 'uint64' },
    { name: 'status', type: 'uint8' },
    { name: 'feed', type: 'address' },
    { name: 'threshold', type: 'int256' },
    { name: 'winner', type: 'address' },
  ],
} as const

const duelIdIn = [{ name: 'duelId', type: 'uint256' }] as const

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
      { name: 'eventStart', type: 'uint64' },
      { name: 'opponent', type: 'address' },
    ],
    outputs: [{ name: 'id', type: 'uint256' }],
  },
  {
    type: 'function',
    name: 'createPriceDuel',
    stateMutability: 'payable',
    inputs: [
      { name: 'eventId', type: 'bytes32' },
      { name: 'feed', type: 'address' },
      { name: 'threshold', type: 'int256' },
      { name: 'deadline', type: 'uint64' },
      { name: 'myOutcome', type: 'uint8' },
      { name: 'token', type: 'address' },
      { name: 'stake', type: 'uint256' },
      { name: 'acceptDeadline', type: 'uint64' },
      { name: 'opponent', type: 'address' },
    ],
    outputs: [{ name: 'id', type: 'uint256' }],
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
  { type: 'function', name: 'cancel', stateMutability: 'nonpayable', inputs: duelIdIn, outputs: [] },
  { type: 'function', name: 'settle', stateMutability: 'nonpayable', inputs: duelIdIn, outputs: [] },
  {
    type: 'function',
    name: 'settlePrice',
    stateMutability: 'nonpayable',
    inputs: [
      { name: 'duelId', type: 'uint256' },
      { name: 'roundId', type: 'uint80' },
    ],
    outputs: [],
  },
  { type: 'function', name: 'refundStale', stateMutability: 'nonpayable', inputs: duelIdIn, outputs: [] },
  {
    type: 'function',
    name: 'withdraw',
    stateMutability: 'nonpayable',
    inputs: [{ name: 'token', type: 'address' }],
    outputs: [],
  },
  { type: 'function', name: 'getDuel', stateMutability: 'view', inputs: duelIdIn, outputs: [duelTuple] },
  {
    type: 'function',
    name: 'resultOf',
    stateMutability: 'view',
    inputs: [{ name: '', type: 'bytes32' }],
    outputs: [{ name: '', type: 'uint8' }],
  },
  {
    type: 'function',
    name: 'recordOf',
    stateMutability: 'view',
    inputs: [{ name: 'player', type: 'address' }],
    outputs: [
      { name: 'wins', type: 'uint64' },
      { name: 'losses', type: 'uint64' },
      { name: 'played', type: 'uint64' },
    ],
  },
  {
    type: 'function',
    name: 'minStake',
    stateMutability: 'view',
    inputs: [{ name: 'token', type: 'address' }],
    outputs: [{ name: '', type: 'uint256' }],
  },
  {
    type: 'function',
    name: 'claimable',
    stateMutability: 'view',
    inputs: [
      { name: '', type: 'address' },
      { name: '', type: 'address' },
    ],
    outputs: [{ name: '', type: 'uint256' }],
  },
  { type: 'function', name: 'duelCount', stateMutability: 'view', inputs: [], outputs: [{ name: '', type: 'uint256' }] },
  {
    type: 'function',
    name: 'hasAgentId',
    stateMutability: 'view',
    inputs: [{ name: 'player', type: 'address' }],
    outputs: [{ name: '', type: 'bool' }],
  },
  { type: 'function', name: 'resultsPoster', stateMutability: 'view', inputs: [], outputs: [{ name: '', type: 'address' }] },
  {
    type: 'event',
    name: 'DuelCreated',
    inputs: [
      { name: 'duelId', type: 'uint256', indexed: true },
      { name: 'p1', type: 'address', indexed: true },
      { name: 'eventId', type: 'bytes32', indexed: true },
      { name: 'token', type: 'address', indexed: false },
      { name: 'stake', type: 'uint256', indexed: false },
      { name: 'pick1', type: 'uint8', indexed: false },
      { name: 'acceptDeadline', type: 'uint64', indexed: false },
      { name: 'eventStart', type: 'uint64', indexed: false },
      { name: 'opponent', type: 'address', indexed: false },
      { name: 'feed', type: 'address', indexed: false },
      { name: 'threshold', type: 'int256', indexed: false },
    ],
  },
  {
    type: 'event',
    name: 'DuelAccepted',
    inputs: [
      { name: 'duelId', type: 'uint256', indexed: true },
      { name: 'p2', type: 'address', indexed: true },
      { name: 'pick2', type: 'uint8', indexed: false },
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
      { name: 'token', type: 'address', indexed: false },
      { name: 'amount', type: 'uint256', indexed: false },
    ],
  },
  { type: 'event', name: 'DuelRefunded', inputs: [{ name: 'duelId', type: 'uint256', indexed: true }] },
  { type: 'event', name: 'DuelCancelled', inputs: [{ name: 'duelId', type: 'uint256', indexed: true }] },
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
