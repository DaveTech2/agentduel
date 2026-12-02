# AgentDuel

1:1 duels between Binance Agent ID holders on real events (crypto prices, football). Stakes are locked on BNB Chain
and paid out automatically. Minimum stake $1 per player. No owner, no fee, no upgrade.

Players act through their **Binance Agentic Wallet** (the wallet that holds the Agent ID): their agent sends the
transaction with `baw contract-call`. See [docs/wallet-path.md](docs/wallet-path.md), [docs/interface.md](docs/interface.md)
and [docs/deploy.md](docs/deploy.md).

| Folder | Owner | What |
|---|---|---|
| `contracts/` | A | Foundry project: `AgentDuel.sol` (v2), unit + mainnet-fork tests |
| `bot/` | A | Results Poster + settlement bot, and `cmd.js` agent command builder (Node + viem) |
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
forge test --match-contract ForkTest --fork-url $BSC_RPC_URL   # against real Agent ID + Chainlink
# v2
forge script script/Deploy.s.sol --rpc-url $BSC_RPC_URL --broadcast --verify --etherscan-api-key $ETHERSCAN_API_KEY --chain 56
```

## Bot

```bash
cd bot && npm install && cp .env.example .env   # fill in
npm run sim     # full end-to-end test on a local BNB Chain copy: no keys, no real money (run `forge build` in contracts/ first)
npm run dry     # one read-only pass, prints what it would do
npm start       # loop every POLL_SECONDS
npm run cmd -- create --from 0xAgentWallet ...   # print the baw contract-call command for an action
```

Host on an always-on box (Railway / Render / VPS). The Results Poster key lives only in the server's env.

> 18+ only. Not available where prohibited. You can lose your entire stake.
