# Wallet path — Person A

**Decision: players use the Binance Agentic Wallet through its agent (`baw contract-call`).**
That is the only wallet that holds the Agent ID, and our contract checks the Agent ID on the address that signs.

## What we found (checked on BNB Chain mainnet, Dec 1)

| Wallet | Holds Agent ID | Account type | Can play? |
|---|---|---|---|
| Agentic Wallet (where the Agent ID is claimed) | **yes** | normal account (EOA) | **yes**, via the agent |
| Regular Binance Web3 Wallet (same app, different address) | no | normal account | no — rejected with `NoAgentId` |

- The Agentic Wallet and the regular Binance Wallet have **different addresses**. The Agent ID sits only on the Agentic Wallet.
- The Agent ID (`0x60B9…022F`, "SPACE ID Agent ID") is an ERC-721 that other builders report as soulbound, so it can't be moved to another wallet.
- So the Binance Wallet dApp browser (injected provider) and deep links sign with the wrong address. They are not a path for playing.
- The Agentic Wallet *can* call any contract: Binance's own skill has `baw contract-call` (preview → execute), unlocked by
  **Developer Mode** in the Binance App. Source: [binance-agentic-wallet SKILL.md](https://github.com/binance/binance-skills-hub/blob/main/skills/binance-web3/binance-agentic-wallet/SKILL.md).

## How a player sends a duel transaction

1. One-time: Binance App → Agentic Wallet → Settings (top right) → **Developer Mode** on → confirm the risk warning.
   (Lasts 7 days, extended by each use. Refused if the wallet balance is over the Developer Mode cap.)
2. The agent builds the call (our CLI prints it: `npm run cmd -- create ...` in `bot/`):
   ```
   baw contract-call preview --binanceChainId 56 --from <agentic wallet> --to <AgentDuel> --value <stake in wei> --inputData <calldata> --json
   ```
3. The agent shows the preview (parsedTx, risks) to the user, the user says yes, then:
   ```
   baw contract-call execute --requestId <requestId> --json
   ```
   If the result is `PENDING_CONFIRMATION`, the user approves it in the Binance App. No QR code anywhere.

## Consequences

- **Launch with BNB stakes.** One call, no `approve`. Whether the Agentic Wallet allows ERC-20 `approve` through
  contract-call isn't documented; USDT/USDC stay supported by the contract and the CLI prints approve + create, but treat
  them as untested until someone runs it.
- **Web (B):** the site cannot sign for the Agentic Wallet. It becomes the viewer: duel page, status, payout link,
  leaderboard, and a "tell your agent: accept duel #12" box with copy buttons. Drop the connect-wallet + Accept-button flow.
- **Skill (C):** the core product. It wraps `baw contract-call` with our calldata (see `bot/src/cmd.js` for the exact encoding).
- **Minimum stake $1 per player** (enforced on-chain). The player's Agentic Wallet needs the stake + a few cents of gas:
  at least ~0.002 BNB today for a BNB duel.

## Still to confirm on a real phone (once the contract is deployed)

- [ ] `baw contract-call preview` for `createDuel` is not blocked by Binance risk control (code `351803`). Verifying the
      contract on BscScan should help.
- [ ] Whether `execute` broadcasts directly or needs in-app approval (`PENDING_CONFIRMATION`).
- [ ] Whether `approve` on USDT is allowed (only matters if we add token stakes).

Record tx hashes here when done.
