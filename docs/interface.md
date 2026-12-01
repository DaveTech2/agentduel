# AgentDuel v2 — contract interface (Person A → B and C)

Source: [`contracts/src/AgentDuel.sol`](../contracts/src/AgentDuel.sol). ABI after build: `contracts/out/AgentDuel.sol/AgentDuel.json`.
Address: **TBD (posted in team channel after mainnet deploy)**.

**How players sign:** only the Binance Agentic Wallet holds the Agent ID, so every create/accept is sent by the agent with
`baw contract-call`. See [wallet-path.md](wallet-path.md). The website reads and displays; it does not sign.

## Rules the contract enforces

- Caller must hold an Agent ID (`balanceOf > 0` on the signer).
- **Minimum stake $1 per player**: USDT/USDC ≥ 1 token; BNB ≥ `minStake(address(0))`, priced live from Chainlink BNB/USD
  (≈ 0.00177 BNB on Dec 1). Reverts `StakeBelowMinimum(min)`. Read `minStake(token)` before building a create.
- `now < acceptDeadline <= eventStart`. Player 2 must pick a different outcome and send the same stake/token.
- No fee. Winner gets 2× stake. Result "neither" (255) or no result after 48h → both refunded.

## Changes vs the start-guide proposal

1. `createDuel` takes an extra **`eventStart`** argument (catalog `startsAt`, unix seconds), before `opponent`.
2. Price duels use **`createPriceDuel`** (feed + threshold + deadline stored in the duel; settlement is trustless).
3. Added **`cancel(duelId)`**: creator any time while Open; anyone after the accept deadline (the bot does it).
4. Added **`withdraw(token)`** for payouts that couldn't be pushed.
5. Added **`minStake(token)`** and the $1 minimum.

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

acceptDuel(uint256 duelId, uint8 myOutcome) payable
cancel(uint256 duelId)
postResult(bytes32 eventId, uint8 outcome)            // Results Poster only, once per event; 255 = neither
settle(uint256 duelId)                                // anyone, event duels
settlePrice(uint256 duelId, uint80 roundId)           // anyone, price duels
refundStale(uint256 duelId)                           // anyone, 48h after eventStart with no result
withdraw(address token)

getDuel(uint256) view returns (Duel)   recordOf(address) view returns (wins, losses, played)
resultOf(bytes32) view returns (uint8) duelCount() view   hasAgentId(address) view
minStake(address token) view returns (uint256)   claimable(address user, address token) view
```

`Duel` returned by `getDuel` (field order matters for decoding):
`p1, p2, opponent, token, stake, eventId, pick1, pick2, acceptDeadline, eventStart, status, feed, threshold, winner`

`status`: 0 None, 1 Open (waiting), 2 Live, 3 Paid, 4 Refunded, 5 Cancelled. `winner` is set only when Paid.

## Events

`DuelCreated(duelId, p1, eventId, token, stake, pick1, acceptDeadline, eventStart, opponent, feed, threshold)`,
`DuelAccepted(duelId, p2, pick2)`, `ResultPosted(eventId, outcome)`, `PriceResolved(duelId, roundId, price, outcome)`,
`DuelPaid(duelId, winner, token, amount)`, `DuelRefunded(duelId)`, `DuelCancelled(duelId)`,
`PayoutDeferred(to, token, amount)`, `Withdrawn(to, token, amount)`.

## Building agent commands (C, and B's "tell your agent" box)

`bot/src/cmd.js` prints ready-to-run `baw contract-call preview` commands with the right calldata and value:

```bash
cd bot && npm install          # DUEL_ADDRESS in .env
npm run cmd -- min-stake
npm run cmd -- check  --from 0xAgentWallet
npm run cmd -- create --from 0xAgentWallet --event epl-2026-12-06-ars-che --pick 1 --stake 0.002 --accept-by 2026-12-06T17:00:00Z
npm run cmd -- create-price --from 0x.. --event btc-100k-2026-12-04-2000 --feed btc --threshold 100000 \
                            --deadline 2026-12-04T20:00:00Z --pick 1 --stake 0.002 --accept-by 2026-12-04T18:00:00Z
npm run cmd -- accept --from 0x.. --duel 12 --pick 2
npm run cmd -- status --duel 12
```

With `CATALOG_URL` set, `--starts`, `--feed`, `--threshold` and `--deadline` are filled from the catalog.

## Gas (BNB Chain, ~0.05 gwei, BNB ≈ $565 — Dec 1)

| Action | Gas | Cost |
|---|---|---|
| createDuel | ~140k–150k | ≈ $0.004 |
| acceptDuel | ~66k | ≈ $0.002 |
| settle / postResult | paid by the bot | ≈ $0.003 / $0.001 |

## Addresses (BNB Chain mainnet, checked on-chain Dec 1)

| What | Address | Note |
|---|---|---|
| Agent ID (ERC-721 "SPACE ID Agent ID") | `0x60b9262456de011f7d15a54cdd8c48baaa8b022f` | `balanceOf(addr) > 0` = holder |
| USDT | `0x55d398326f99059fF775485246999027B3197955` | **18 decimals** |
| USDC | `0x8AC76a51cc950d9822D68b83fE1Ad97B32Cd580d` | **18 decimals** |
| Chainlink BTC/USD | `0x264990fbd0A4796A3E3d8E37C4d5F87a3aCa5Ebf` | 8 decimals |
| Chainlink ETH/USD | `0x9ef1B8c0E4F7dc8bF5719Ea496883DC6401d5b2e` | 8 decimals |
| Chainlink BNB/USD | `0x0567F2323251f0Aab15c8dFb1967E4e8A7D42aeE` | 8 decimals; also used for the $1 minimum |
| Multicall3 | `0xcA11bde05977b3631167028862bE2a173976CA11` | bot batching |

## Catalog convention the bot relies on (C)

- Football: outcome **1 = home win, 2 = away win**; draw → bot posts 255 → both refunded. Result = 90-minute score.
- `providerIds.apiFootball` (fixture id) and `providerIds.footballData` (match id) are both required; the bot only posts
  when both are FINAL and agree.
- Price events: `price.feed` = one of the feeds above, `price.threshold` in USD (×1e8 on-chain), `startsAt` = the deadline.

See [results-poster.md](results-poster.md) for the disclosure text the site and skill must show.
