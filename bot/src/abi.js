import { parseAbi } from 'viem';

export const duelAbi = parseAbi([
  'struct Duel { address p1; address p2; address opponent; address token; uint256 stake; bytes32 eventId; uint8 pick1; uint8 pick2; uint64 acceptDeadline; uint64 eventStart; uint8 status; address feed; int256 threshold; address winner; }',
  'function duelCount() view returns (uint256)',
  'function getDuel(uint256 duelId) view returns (Duel)',
  'function resultOf(bytes32 eventId) view returns (uint8)',
  'function resultsPoster() view returns (address)',
  'function postResult(bytes32 eventId, uint8 outcome)',
  'function settle(uint256 duelId)',
  'function settlePrice(uint256 duelId, uint80 roundId)',
  'function refundStale(uint256 duelId)',
  'function cancel(uint256 duelId)',
]);

export const feedAbi = parseAbi([
  'function latestRoundData() view returns (uint80 roundId, int256 answer, uint256 startedAt, uint256 updatedAt, uint80 answeredInRound)',
  'function getRoundData(uint80 roundId) view returns (uint80 roundId, int256 answer, uint256 startedAt, uint256 updatedAt, uint80 answeredInRound)',
]);

export const multicall3Abi = parseAbi([
  'struct Call3 { address target; bool allowFailure; bytes callData; }',
  'struct Result { bool success; bytes returnData; }',
  'function aggregate3(Call3[] calls) payable returns (Result[] returnData)',
]);

export const MULTICALL3 = '0xcA11bde05977b3631167028862bE2a173976CA11';

// matches AgentDuel.Status
export const Status = { None: 0, Open: 1, Live: 2, Paid: 3, Refunded: 4, Cancelled: 5 };
export const NEITHER = 255;
export const STALE_AFTER = 48n * 3600n;
