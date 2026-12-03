# AgentDuel — web (Person B)

Next.js 15 + wagmi v2 + viem + Tailwind v4. Light minimal design (wide uppercase type, hairlines, pill buttons, glowing orb) in Binance yellow / black / white; colors live at the top of `app/globals.css`. Injected wallets only (Binance Wallet app browser, Binance Wallet extension, MetaMask). **No WalletConnect, no QR code.**

## Run it

```bash
cd web
cp env.example .env.local     # leave NEXT_PUBLIC_DUEL_ADDRESS empty for Preview mode
npm install
npm run dev                    # http://localhost:3000
```

**Preview mode** (no contract address): the event picker uses `public/mock-events.json`, the lobby, leaderboard and `/duel/1..4` show sample duels, and every stake button is turned off. Use it to review the UI before A deploys.

## Pages

| Route | What it does |
|---|---|
| `/` | Login / landing: hero with the animated network orb, connect wallet (injected only) → BNB Chain → Agent ID check → "Open a duel" |
| `/create` | Create: pick an event → outcome → token, stake (capped), accept deadline, optional opponent → Terms → approve exact amount → `createDuel` → redirect to the duel page |
| `/duel/[id]` | Shareable. VS board, status badge, countdowns, Accept for player 2 (Terms first), live payout screen with BscScan link, polled every 12s + event watch |
| `/lobby` | Open / Live / Settled duels, filter by event type, short addresses only |
| `/leaderboard` | `recordOf` for every address that has played |
| `/how-it-works` | Steps, Results Poster disclosure (what it can and can't do), terms |

## When A posts the contract

1. Put the address in `NEXT_PUBLIC_DUEL_ADDRESS`, plus `NEXT_PUBLIC_DEPLOY_BLOCK` and `NEXT_PUBLIC_FIRST_DUEL_ID`.
2. Replace `agentDuelAbi` in `lib/abi.ts` with the real ABI (`out/AgentDuel.sol/AgentDuel.json` → `abi`, keep `as const`).
3. Check these assumptions against the real contract:
   - `getDuel` field order and `Status` enum order (`lib/duel.ts`)
   - `createDuel` args. If A adds `eventStart`, add it to the args in `app/page.tsx` (take it from the catalog `startsAt`)
   - `duelId` is the first indexed arg of `DuelCreated`, `DuelPaid`, `DuelRefunded`
   - USDT/USDC decimals (the UI reads `decimals()` anyway)

## When C posts the catalog

Set `NEXT_PUBLIC_CATALOG_URL`. The host must allow CORS (GitHub Pages and Vercel static files do).

## Still to do

- [ ] Paste the **exact** terms wording from Build Plan v2 §2 into `lib/terms.ts` (C's skill should read the same text)
- [ ] Deep-link button, only if A's wallet-path test says it's needed
- [ ] `eth_getLogs`: the public BSC RPC may refuse log queries. If payout links don't appear on old duels, set `NEXT_PUBLIC_LOGS_RPC_URL` to a provider that allows them. Live payouts are caught while the page is open either way.
- [ ] Deploy to Vercel (root directory `web`), domain without "Binance"/"BNB", and test inside the Binance Wallet app browser on a phone
- [ ] Post the live URL + share format `/duel/<id>` for C
