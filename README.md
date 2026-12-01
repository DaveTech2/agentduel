# AgentDuel

1:1 duels between Binance Agent ID holders on real events (crypto prices, football). Stakes are locked on BNB Chain
and paid out automatically. No owner, no fee, no upgrade.

| Folder | Owner | What |
|---|---|---|
| `contracts/` | A | Foundry project: `AgentDuel.sol` (v2), `PingTest.sol` (Day-1 wallet test) |
| `bot/` | A | Results Poster + settlement bot (Node + viem) |
| `web/` | B | Next.js site |
| `catalog/` | C | `events.json` + generator |
| `skill/` | C | Agent skill (`SKILL.md` + CLI) |
| `docs/` | all | [`interface.md`](docs/interface.md), [`wallet-path.md`](docs/wallet-path.md), disclosures, submission |

## Contracts

```bash
git clone --recurse-submodules https://github.com/preciousadepoju/agentduel.git
cd agentduel/contracts
cp .env.example .env    # fill in
forge test -vvv
# Day-1 blocker test contract
forge script script/DeployPing.s.sol --rpc-url $BSC_RPC_URL --broadcast --verify --etherscan-api-key $ETHERSCAN_API_KEY --chain 56
# v2
forge script script/Deploy.s.sol --rpc-url $BSC_RPC_URL --broadcast --verify --etherscan-api-key $ETHERSCAN_API_KEY --chain 56
```

## Bot

```bash
cd bot && npm install && cp .env.example .env   # fill in
npm run dry     # one read-only pass, prints what it would do
npm start       # loop every POLL_SECONDS
```

Host on an always-on box (Railway / Render / VPS). The Results Poster key lives only in the server's env.

> 18+ only. Not available where prohibited. You can lose your entire stake.
