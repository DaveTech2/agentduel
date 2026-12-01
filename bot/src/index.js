// AgentDuel results bot: every POLL_SECONDS
//  1. reads all duels from the contract
//  2. price duels past their deadline -> finds the first Chainlink round after it -> settlePrice
//  3. event duels whose event started -> both providers FINAL + agree -> postResult, then settle (Multicall3)
//     providers disagree -> do NOT post, alert the team
//  4. returns stakes automatically: cancel expired open duels, refundStale after 48h with no result
//  5. logs everything, alerts on errors (Telegram), daily distinct-address count
import 'dotenv/config';
import { readFile } from 'node:fs/promises';
import { createPublicClient, createWalletClient, encodeFunctionData, http, keccak256, toBytes } from 'viem';
import { privateKeyToAccount } from 'viem/accounts';
import { bsc } from 'viem/chains';
import { duelAbi, feedAbi, multicall3Abi, MULTICALL3, Status, STALE_AFTER } from './abi.js';
import { resolveEvent } from './providers.js';

const args = new Set(process.argv.slice(2));
const ONCE = args.has('--once');
const DRY = args.has('--dry-run');

const DUEL = process.env.DUEL_ADDRESS;
const POLL = Number(process.env.POLL_SECONDS || 60) * 1000;
if (!DUEL) throw new Error('DUEL_ADDRESS missing');

const transport = http(process.env.BSC_RPC_URL || 'https://bsc-dataseed.bnbchain.org');
const pub = createPublicClient({ chain: bsc, transport });
const account = process.env.POSTER_KEY ? privateKeyToAccount(process.env.POSTER_KEY) : null;
const wallet = account ? createWalletClient({ chain: bsc, transport, account }) : null;

const log = (...m) => console.log(new Date().toISOString(), ...m);
const alerted = new Set(); // avoid repeating the same alert every minute

async function alert(msg, key = msg) {
  log('ALERT', msg);
  if (alerted.has(key)) return;
  alerted.add(key);
  const { TELEGRAM_BOT_TOKEN: t, TELEGRAM_CHAT_ID: c } = process.env;
  if (!t || !c) return;
  await fetch(`https://api.telegram.org/bot${t}/sendMessage`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ chat_id: c, text: `[AgentDuel bot] ${msg}` }),
  }).catch((e) => log('telegram failed', e.message));
}

async function send(functionName, args, to = DUEL, abi = duelAbi, gas) {
  if (DRY || !wallet) {
    log(`[dry] ${functionName}(${args.map(String).join(', ')})`);
    return null;
  }
  // simulate first so a revert never costs gas
  const { request } = await pub.simulateContract({ account, address: to, abi, functionName, args, gas });
  const hash = await wallet.writeContract(request);
  const rcpt = await pub.waitForTransactionReceipt({ hash });
  log(`${functionName} -> ${hash} (${rcpt.status})`);
  if (rcpt.status !== 'success') await alert(`${functionName} reverted: ${hash}`);
  return hash;
}

/**
 * Batch many anyone-can-call txs (settle / settlePrice / cancel / refundStale) through Multicall3.
 * Each inner call is gas-estimated on its own first: calls that would revert are skipped, and the batch
 * gets an explicit gas limit. (Estimating aggregate3 as a whole with allowFailure=true under-estimates:
 * the outer call "succeeds" while inner calls silently run out of gas.)
 */
async function sendBatch(calls) {
  if (!calls.length) return;
  const ok = [];
  for (const c of calls) {
    const callData = encodeFunctionData({ abi: duelAbi, functionName: c.functionName, args: c.args });
    try {
      const gas = await pub.estimateGas({ account: account?.address, to: DUEL, data: callData });
      ok.push({ c, callData, gas });
      log(`queue ${c.functionName}(${c.args.map(String).join(', ')}) gas=${gas}`);
    } catch (e) {
      log(`skip ${c.functionName}(${c.args.map(String).join(', ')}): ${e.shortMessage || e.message}`);
    }
  }
  if (DRY || !wallet) return;
  for (let i = 0; i < ok.length; i += 30) {
    const chunk = ok.slice(i, i + 30);
    const gas = (chunk.reduce((t, x) => t + x.gas, 0n) * 13n) / 10n + 60_000n * BigInt(chunk.length) + 100_000n;
    const calls3 = chunk.map((x) => ({ target: DUEL, allowFailure: true, callData: x.callData }));
    await send('aggregate3', [calls3], MULTICALL3, multicall3Abi, gas);
  }
}

async function loadCatalog() {
  const src = process.env.CATALOG_URL;
  if (!src) return new Map();
  const text = src.startsWith('http') ? await (await fetch(src, { cache: 'no-store' })).text() : await readFile(src, 'utf8');
  const cat = JSON.parse(text);
  // eventId on-chain = keccak256(bytes(catalog id))
  return new Map(cat.events.map((e) => [keccak256(toBytes(e.id)), e]));
}

async function readAllDuels() {
  const count = await pub.readContract({ address: DUEL, abi: duelAbi, functionName: 'duelCount' });
  const ids = Array.from({ length: Number(count) }, (_, i) => BigInt(i + 1));
  const res = await pub.multicall({
    contracts: ids.map((id) => ({ address: DUEL, abi: duelAbi, functionName: 'getDuel', args: [id] })),
    allowFailure: false,
    batchSize: 4096,
  });
  return ids.map((id, i) => ({ id, ...res[i] }));
}

/** First round with updatedAt >= deadline, whose previous round is < deadline. null if not there yet. */
async function firstRoundAfter(feed, deadline) {
  const [latestId, , , latestUpdated] = await pub.readContract({ address: feed, abi: feedAbi, functionName: 'latestRoundData' });
  if (latestUpdated < deadline) return null;
  const phase = latestId >> 64n;
  let id = latestId;
  // walk back (feeds update every ~minutes to hours; 500 steps is plenty for a few days)
  for (let i = 0; i < 500; i++) {
    if ((id & ((1n << 64n) - 1n)) <= 1n) return null; // phase start: contract can't prove it, refundStale covers it
    const [, , , prevUpdated] = await pub.readContract({ address: feed, abi: feedAbi, functionName: 'getRoundData', args: [id - 1n] });
    if (prevUpdated < deadline) return id;
    id -= 1n;
    if (id >> 64n !== phase) return null;
  }
  return null;
}

let lastDaily = '';
async function tick() {
  const now = (await pub.getBlock()).timestamp; // chain time, same clock the contract checks
  const [catalog, duels] = await Promise.all([loadCatalog(), readAllDuels()]);
  const batch = [];

  // --- open duels past their accept deadline: return the creator's stake
  for (const d of duels.filter((d) => d.status === Status.Open && now >= d.acceptDeadline)) {
    batch.push({ functionName: 'cancel', args: [d.id] });
  }

  const live = duels.filter((d) => d.status === Status.Live);

  // --- price duels
  const roundCache = new Map();
  for (const d of live.filter((d) => d.feed !== '0x0000000000000000000000000000000000000000')) {
    if (now < d.eventStart) continue;
    const key = `${d.feed}:${d.eventStart}`;
    if (!roundCache.has(key)) roundCache.set(key, await firstRoundAfter(d.feed, d.eventStart));
    const round = roundCache.get(key);
    if (round) batch.push({ functionName: 'settlePrice', args: [d.id, round] });
    else if (now >= d.eventStart + STALE_AFTER) batch.push({ functionName: 'refundStale', args: [d.id] });
  }

  // --- event duels, grouped by eventId
  const byEvent = new Map();
  for (const d of live.filter((d) => d.feed === '0x0000000000000000000000000000000000000000')) {
    if (!byEvent.has(d.eventId)) byEvent.set(d.eventId, []);
    byEvent.get(d.eventId).push(d);
  }
  for (const [eventId, ds] of byEvent) {
    let result = await pub.readContract({ address: DUEL, abi: duelAbi, functionName: 'resultOf', args: [eventId] });
    const ev = catalog.get(eventId);
    const start = ds[0].eventStart;

    if (result === 0 && ev && now >= start) {
      const r = await resolveEvent(ev);
      if (r.post !== undefined) {
        log(`event ${ev.id}: posting result ${r.post} — ${r.detail}`);
        await send('postResult', [eventId, r.post]);
        result = r.post;
      } else if (r.disagree) {
        await alert(`Providers DISAGREE on ${ev.id}: ${r.disagree}. Not posting.`, `disagree:${ev.id}`);
      } else {
        log(`event ${ev.id}: waiting (${r.wait})`);
      }
    } else if (result === 0 && !ev && now >= start) {
      await alert(`Live duels on eventId ${eventId} not found in catalog`, `missing:${eventId}`);
    }

    for (const d of ds) {
      if (result !== 0) batch.push({ functionName: 'settle', args: [d.id] });
      else if (now >= d.eventStart + STALE_AFTER) batch.push({ functionName: 'refundStale', args: [d.id] });
    }
  }

  await sendBatch(batch);

  // --- daily distinct addresses
  const today = new Date().toISOString().slice(0, 10);
  if (today !== lastDaily) {
    lastDaily = today;
    const addrs = new Set();
    for (const d of duels) {
      addrs.add(d.p1.toLowerCase());
      if (d.status >= Status.Live && d.status !== Status.Cancelled) addrs.add(d.p2.toLowerCase());
    }
    addrs.delete('0x0000000000000000000000000000000000000000');
    await alert(`Daily: ${duels.length} duels, ${addrs.size} distinct addresses`, `daily:${today}`);
  }
  log(`tick ok: ${duels.length} duels, ${live.length} live, ${batch.length} actions`);
}

async function main() {
  if (account) {
    const poster = await pub.readContract({ address: DUEL, abi: duelAbi, functionName: 'resultsPoster' });
    if (poster.toLowerCase() !== account.address.toLowerCase())
      throw new Error(`POSTER_KEY is ${account.address} but contract Results Poster is ${poster}`);
    log('Results Poster', account.address, DRY ? '(dry run)' : '');
  } else log('No POSTER_KEY: read-only dry run');

  do {
    try {
      await tick();
    } catch (e) {
      await alert(`tick failed: ${e.shortMessage || e.message}`, `err:${e.shortMessage || e.message}`);
    }
    if (!ONCE) await new Promise((r) => setTimeout(r, POLL));
  } while (!ONCE);
}

main();
