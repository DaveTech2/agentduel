# Deploy runbook — Person A

Everything here sends real transactions on BNB Chain mainnet. Run it yourself, from `contracts/`.

## 0. Wallets (three separate ones)

| Wallet | Holds | Key lives |
|---|---|---|
| Deployer | ~0.01 BNB for deploy gas | your machine, `contracts/.env` only |
| Results Poster (bot) | ~0.02 BNB for gas, nothing else | bot server env only |
| Your Agentic Wallet | ≥ 0.002 BNB per test duel ($1 min + gas) | Binance App |

## 1. Configure

```powershell
cd "C:\Users\USER\Binance Hackathon\agentduel\contracts"
copy .env.example .env      # then edit: DEPLOYER_KEY, RESULTS_POSTER (address), ETHERSCAN_API_KEY
```

The token and feed addresses in `.env.example` were checked on-chain on Dec 1 (see `docs/interface.md`).

## 2. Test

```powershell
$env:Path = "$HOME\.foundry\bin;$env:Path"
forge test
forge test --match-contract ForkTest --fork-url https://bsc-dataseed.bnbchain.org
```

All unit tests and the 4 fork tests must pass. Get a second person (B) to read `src/AgentDuel.sol`.

Bot, end to end, before anything is deployed (local BNB Chain copy, fake players and fake football APIs, no keys):

```powershell
forge build
cd ..\bot; npm install; npm run sim
```

It opens 6 duels (price win, football win, draw, providers disagree, never accepted, no result), fast-forwards time,
runs the real bot twice and checks every payout. Expect `ALL CHECKS PASSED`.

## 3. Deploy + verify (chain 56)

```powershell
Get-Content .env | ForEach-Object { if ($_ -match '^\s*([A-Z_]+)=([^#\s]+)') { Set-Item "env:$($matches[1])" $matches[2] } }
forge script script/Deploy.s.sol --rpc-url $env:BSC_RPC_URL --broadcast --verify --etherscan-api-key $env:ETHERSCAN_API_KEY --chain 56
```

Copy the printed `AgentDuel deployed at 0x...`. Check on BscScan that the source shows as verified.

## 4. Hand-off

Post in the team channel (and update the pinned message):
- contract address + BscScan link
- ABI: `contracts/out/AgentDuel.sol/AgentDuel.json`
- Results Poster address (for `docs/results-poster.md` and the site)

## 5. First real duel (from your Agentic Wallet)

```powershell
cd ..\bot
copy .env.example .env      # DUEL_ADDRESS = the new address
npm install
npm run cmd -- check --from <your agentic wallet>
npm run cmd -- create-price --from <your agentic wallet> --event btc-test --feed btc --threshold 100000 --deadline <ISO> --pick 1 --stake 0.002 --accept-by <ISO>
```

Give the printed `baw contract-call preview ...` to your agent, check the preview, then execute. Record the tx hash
in `docs/wallet-path.md`. A teammate with their own Agent ID accepts with `npm run cmd -- accept ...`.

## 6. Bot

Railway: new project from the GitHub repo, root directory `bot`, it uses `bot/Dockerfile` and `bot/railway.json`.
Set the variables from `bot/.env.example` in the Railway dashboard (POSTER_KEY there only). Check the logs show
`Results Poster 0x...` and `tick ok`. Locally first: `npm run dry` (reads only, sends nothing).
