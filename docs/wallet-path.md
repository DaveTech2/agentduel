# Wallet path (Day-1 blocker test) — Person A

**Question:** can a Binance Agentic Wallet holding an Agent ID call our own contract with value?

**Status:** NOT TESTED YET — fill in below, then post in the team channel.

PingTest contract: `0x...` (BscScan: https://bscscan.com/address/0x...)
Agent ID contract: `0x60b9262456de011f7d15a54cdd8c48baaa8b022f`

## Results

| Path | Result | Tx hash | Signer address | `balanceOf(signer)` on Agent ID | Notes / screenshot |
|---|---|---|---|---|---|
| 1. Agent skill / Agentic Wallet CLI | ☐ works ☐ blocked | | | | Does it only allow swaps, limit orders, transfers to saved addresses? |
| 2. Binance Wallet dApp browser (`docs/blocker-test.html`) | ☐ works ☐ blocked | | | | |
| 3. Deep link (no QR) | ☐ works ☐ blocked | | | | |

## How to run each path

1. **Agentic Wallet CLI / skill:** ask the agent to call `ping("agent-cli")` on the PingTest address with 0.001 BNB.
   Calldata: `cast calldata "ping(string)" "agent-cli"`.
2. **dApp browser:** host `docs/blocker-test.html` (e.g. GitHub Pages), open it inside the Binance Wallet app browser,
   paste the PingTest address, Connect → Check Agent ID → Ping.
3. **Deep link:** WalletConnect-style link that opens the wallet app on the same phone. No QR anywhere.

Verify each tx: `cast logs --address <PingTest> "Pinged(address,uint256,uint256,string)" --rpc-url $BSC_RPC_URL`
— the `agentIdBalance` field must be > 0, otherwise the Agent ID sits on a different address than the signer.

Get your BNB back afterwards from the same wallet: call `sweep()`.

## Decision

- Path that works: …
- Consequence for B (web): …
- Consequence for C (skill): …
- If none work: asked in hackathon support whether Agent ID holders can use a normal wallet holding the same address — answer: …
