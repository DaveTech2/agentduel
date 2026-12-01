# AgentDuel v2 — contract interface (Person A → B and C)

Source: [`contracts/src/AgentDuel.sol`](../contracts/src/AgentDuel.sol). ABI after build: `contracts/out/AgentDuel.sol/AgentDuel.json`.
Address: **TBD (posted in team channel after mainnet deploy)**.

## Changes vs the start-guide proposal (please read, B and C)

1. `createDuel` takes an extra **`eventStart`** argument (from the catalog `startsAt`, unix seconds), before `opponent`.
   The contract enforces `now < acceptDeadline <= eventStart`.
2. Price duels use a separate **`createPriceDuel`** (feed + threshold + deadline are stored in the duel, so settlement is trustless).
3. Added **`cancel(duelId)`**: creator can cancel while Open; anyone can after the accept deadline (the bot does it automatically).
4. Added **`withdraw(token)`** for payouts that could not be pushed (only if a winner's wallet rejects the transfer).

## Functions

```solidity
// eventId = keccak256(bytes(catalogEventId))     viem: keccak256(toBytes(id))
// token = address(0) for BNB (send value = stake), or USDT / USDC (approve EXACT stake first)
createDuel(bytes32 eventId, uint8 myOutcome, address token, uint256 stake,
           uint64 acceptDeadline, uint64 eventStart, address opponent) payable returns (uint256 duelId)

// outcome 1 = price >= threshold at deadline, 2 = below. threshold in feed units (USD feeds: 8 decimals)
createPriceDuel(bytes32 eventId, address feed, int256 threshold, uint64 deadline,
                uint8 myOutcome, address token, uint256 stake, uint64 acceptDeadline, address opponent)
                payable returns (uint256 duelId)

acceptDuel(uint256 duelId, uint8 myOutcome) payable   // different pick from player 1, same stake/token
cancel(uint256 duelId)
postResult(bytes32 eventId, uint8 outcome)            // Results Poster only, once per event; 255 = neither
settle(uint256 duelId)                                // anyone, event duels
settlePrice(uint256 duelId, uint80 roundId)           // anyone, price duels
refundStale(uint256 duelId)                           // anyone, 48h after eventStart with no result
withdraw(address token)

getDuel(uint256) view returns (Duel)   recordOf(address) view returns (wins, losses, played)
resultOf(bytes32) view returns (uint8) duelCount() view   hasAgentId(address) view
claimable(address user, address token) view
```

`Duel` struct (field order matters for decoding):
`p1, p2, opponent, token, stake, eventId, pick1, pick2, acceptDeadline, eventStart, status, feed, threshold, winner`

`status`: 0 None, 1 Open (waiting), 2 Live, 3 Paid, 4 Refunded, 5 Cancelled.

## Events

`DuelCreated(duelId, p1, eventId, token, stake, pick1, acceptDeadline, eventStart, opponent, feed, threshold)`,
`DuelAccepted(duelId, p2, pick2)`, `ResultPosted(eventId, outcome)`, `PriceResolved(duelId, roundId, price, outcome)`,
`DuelPaid(duelId, winner, token, amount)`, `DuelRefunded(duelId)`, `DuelCancelled(duelId)`,
`PayoutDeferred(to, token, amount)`, `Withdrawn(to, token, amount)`.

## Addresses (BNB Chain mainnet, checked on-chain Dec 1)

| What | Address | Note |
|---|---|---|
| Agent ID (ERC-721 "SPACE ID Agent ID") | `0x60b9262456de011f7d15a54cdd8c48baaa8b022f` | `balanceOf(addr) > 0` = holder |
| USDT | `0x55d398326f99059fF775485246999027B3197955` | **18 decimals** |
| USDC | `0x8AC76a51cc950d9822D68b83fE1Ad97B32Cd580d` | **18 decimals** |
| Chainlink BTC/USD | `0x264990fbd0A4796A3E3d8E37C4d5F87a3aCa5Ebf` | 8 decimals |
| Chainlink ETH/USD | `0x9ef1B8c0E4F7dc8bF5719Ea496883DC6401d5b2e` | 8 decimals |
| Chainlink BNB/USD | `0x0567F2323251f0Aab15c8dFb1967E4e8A7D42aeE` | 8 decimals |

## Catalog convention the bot relies on (C)

- Football: outcome **1 = home win, 2 = away win**; draw → bot posts 255 → both refunded. Result = 90-minute score.
- `providerIds.apiFootball` (fixture id) and `providerIds.footballData` (match id) are both required; the bot only posts
  when both are FINAL and agree.
- Price events: `price.feed` = one of the three feeds above, `price.threshold` in USD (B multiplies by 1e8 for the contract),
  `startsAt` = the price deadline.

## Results Poster disclosure (for the site, B)

The Results Poster is a fixed address set at deploy and can never be changed. It can only post one result per event,
once. It cannot move funds, change players, change stakes, or touch price duels (those settle from Chainlink directly).
If it never posts, anyone can refund both players 48 hours after the event starts.
