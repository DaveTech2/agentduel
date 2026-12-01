#!/usr/bin/env node
// AgentDuel -> Binance Agentic Wallet command builder.
// Prints the exact `baw contract-call preview` command for each action, so an agent (or a human)
// can send it from the Agentic Wallet that holds the Agent ID. Read-only: it never signs or sends.
//
//   node src/cmd.js min-stake
//   node src/cmd.js create --from 0xAgentWallet --event epl-2026-12-06-ars-che --pick 1 --stake 0.002 \
//        --accept-by 2026-12-06T17:00:00Z [--starts 2026-12-06T17:30:00Z] [--opponent 0x..]
//   node src/cmd.js create-price --from 0x.. --event btc-100k-2026-12-04-2000 --feed btc --threshold 100000 \
//        --deadline 2026-12-04T20:00:00Z --pick 1 --stake 0.002 --accept-by 2026-12-04T18:00:00Z
//   node src/cmd.js accept --from 0x.. --duel 12 --pick 2      (stake read from chain)
//   node src/cmd.js cancel --from 0x.. --duel 12
//   node src/cmd.js withdraw --from 0x..
//   node src/cmd.js status --duel 12
//   node src/cmd.js check --from 0x..                          (Agent ID + balance check)
//
// --stake is in BNB (USDT/USDC: add --token usdt|usdc; prints approve + create, approve support in the
// Agentic Wallet is unconfirmed). If CATALOG_URL is set, --starts / threshold / feed are filled from the catalog.
import 'dotenv/config';
import { readFile } from 'node:fs/promises';
import {
  createPublicClient, encodeFunctionData, erc20Abi, formatEther, http, keccak256, parseAbi, parseEther,
  parseUnits, toBytes, zeroAddress,
} from 'viem';
import { bsc } from 'viem/chains';
import { duelAbi } from './abi.js';

const DUEL = process.env.DUEL_ADDRESS;
const pub = createPublicClient({ chain: bsc, transport: http(process.env.BSC_RPC_URL || 'https://bsc-dataseed.bnbchain.org') });

const TOKENS = {
  bnb: zeroAddress,
  usdt: '0x55d398326f99059fF775485246999027B3197955',
  usdc: '0x8AC76a51cc950d9822D68b83fE1Ad97B32Cd580d',
};
const FEEDS = {
  btc: '0x264990fbd0A4796A3E3d8E37C4d5F87a3aCa5Ebf',
  eth: '0x9ef1B8c0E4F7dc8bF5719Ea496883DC6401d5b2e',
  bnb: '0x0567F2323251f0Aab15c8dFb1967E4e8A7D42aeE',
};
const STATUS = ['None', 'Open (waiting for opponent)', 'Live', 'Paid', 'Refunded', 'Cancelled'];

const writeAbi = parseAbi([
  'function createDuel(bytes32 eventId, uint8 myOutcome, address token, uint256 stake, uint64 acceptDeadline, uint64 eventStart, address opponent) payable returns (uint256)',
  'function createPriceDuel(bytes32 eventId, address feed, int256 threshold, uint64 deadline, uint8 myOutcome, address token, uint256 stake, uint64 acceptDeadline, address opponent) payable returns (uint256)',
  'function acceptDuel(uint256 duelId, uint8 myOutcome) payable',
  'function cancel(uint256 duelId)',
  'function withdraw(address token)',
  'function minStake(address token) view returns (uint256)',
  'function claimable(address user, address token) view returns (uint256)',
  'function hasAgentId(address player) view returns (bool)',
]);

// ---------------------------------------------------------------- args
const [action, ...rest] = process.argv.slice(2);
const opt = {};
for (let i = 0; i < rest.length; i++) {
  if (rest[i].startsWith('--')) opt[rest[i].slice(2)] = rest[i + 1]?.startsWith('--') || rest[i + 1] === undefined ? true : rest[++i];
}
const die = (m) => { console.error(`error: ${m}`); process.exit(1); };
const need = (k) => opt[k] ?? die(`--${k} is required`);
const ts = (v) => {
  if (/^\d+$/.test(v)) return BigInt(v);
  const t = Date.parse(v);
  if (Number.isNaN(t)) die(`bad time: ${v} (use ISO like 2026-12-06T17:30:00Z or unix seconds)`);
  return BigInt(Math.floor(t / 1000));
};
const iso = (s) => new Date(Number(s) * 1000).toISOString();

async function catalogEvent(id) {
  const src = process.env.CATALOG_URL;
  if (!src) return null;
  const text = src.startsWith('http') ? await (await fetch(src)).text() : await readFile(src, 'utf8');
  return JSON.parse(text).events.find((e) => e.id === id) ?? null;
}

function preview(from, data, value = 0n, to = DUEL) {
  return `baw contract-call preview --binanceChainId 56 --from ${from} --to ${to} --value ${value} --inputData ${data} --json`;
}

function print(title, lines) {
  console.log(`\n# ${title}`);
  for (const l of lines) console.log(l);
  console.log('\n# then, after checking the preview (parsedTx, risks), run:\n# baw contract-call execute --requestId <requestId from preview> --json');
}

async function stakeFor(tokenKey) {
  const token = TOKENS[tokenKey] ?? die(`--token must be bnb, usdt or usdc`);
  const stake = tokenKey === 'bnb' ? parseEther(String(need('stake'))) : parseUnits(String(need('stake')), 18);
  const min = await pub.readContract({ address: DUEL, abi: writeAbi, functionName: 'minStake', args: [token] });
  if (stake < min) die(`stake below the $1 minimum: min is ${formatEther(min)} ${tokenKey.toUpperCase()}`);
  return { token, stake };
}

function approveLine(from, token, stake) {
  const data = encodeFunctionData({ abi: erc20Abi, functionName: 'approve', args: [DUEL, stake] });
  return preview(from, data, 0n, token);
}

// ---------------------------------------------------------------- actions
const actions = {
  async 'min-stake'() {
    for (const k of ['bnb', 'usdt', 'usdc']) {
      const m = await pub.readContract({ address: DUEL, abi: writeAbi, functionName: 'minStake', args: [TOKENS[k]] });
      console.log(`${k.toUpperCase().padEnd(4)} min stake: ${formatEther(m)}  (wei ${m})`);
    }
  },

  async check() {
    const from = need('from');
    const [has, bal] = await Promise.all([
      pub.readContract({ address: DUEL, abi: writeAbi, functionName: 'hasAgentId', args: [from] }),
      pub.getBalance({ address: from }),
    ]);
    console.log(`Agent ID: ${has ? 'yes' : 'NO - this address cannot create or accept duels'}`);
    console.log(`BNB balance: ${formatEther(bal)}`);
  },

  async create() {
    const from = need('from');
    const id = need('event');
    const ev = await catalogEvent(id);
    const starts = opt.starts ? ts(opt.starts) : ev ? ts(ev.startsAt) : die('--starts is required (or set CATALOG_URL)');
    const acceptBy = ts(need('accept-by'));
    if (acceptBy > starts) die('--accept-by must be at or before the event start');
    const { token, stake } = await stakeFor(opt.token || 'bnb');
    const args = [keccak256(toBytes(id)), Number(need('pick')), token, stake, acceptBy, starts, opt.opponent || zeroAddress];
    const data = encodeFunctionData({ abi: writeAbi, functionName: 'createDuel', args });
    const lines = token === zeroAddress ? [preview(from, data, stake)] : [approveLine(from, token, stake), preview(from, data)];
    print(`create duel on "${ev?.name ?? id}" pick ${args[1]}, stake ${need('stake')} ${(opt.token || 'bnb').toUpperCase()}, accept by ${iso(acceptBy)}, starts ${iso(starts)}`, lines);
  },

  async 'create-price'() {
    const from = need('from');
    const id = need('event');
    const ev = await catalogEvent(id);
    const feedKey = opt.feed ?? (ev?.price?.feed && Object.keys(FEEDS).find((k) => FEEDS[k].toLowerCase() === ev.price.feed.toLowerCase()));
    const feed = FEEDS[feedKey] ?? die('--feed must be btc, eth or bnb');
    const thresholdUsd = opt.threshold ?? ev?.price?.threshold ?? die('--threshold (USD) is required');
    const threshold = parseUnits(String(thresholdUsd), 8);
    const deadline = opt.deadline ? ts(opt.deadline) : ev ? ts(ev.startsAt) : die('--deadline is required');
    const acceptBy = ts(need('accept-by'));
    const pick = Number(need('pick'));
    if (pick !== 1 && pick !== 2) die('--pick must be 1 (at or above) or 2 (below)');
    const { token, stake } = await stakeFor(opt.token || 'bnb');
    const args = [keccak256(toBytes(id)), feed, threshold, deadline, pick, token, stake, acceptBy, opt.opponent || zeroAddress];
    const data = encodeFunctionData({ abi: writeAbi, functionName: 'createPriceDuel', args });
    const lines = token === zeroAddress ? [preview(from, data, stake)] : [approveLine(from, token, stake), preview(from, data)];
    print(`price duel: ${feedKey.toUpperCase()}/USD ${pick === 1 ? '>=' : '<'} $${thresholdUsd} at ${iso(deadline)}, stake ${need('stake')}`, lines);
  },

  async accept() {
    const from = need('from');
    const duelId = BigInt(need('duel'));
    const d = await pub.readContract({ address: DUEL, abi: duelAbi, functionName: 'getDuel', args: [duelId] });
    if (d.status !== 1) die(`duel ${duelId} is ${STATUS[d.status]}, not open`);
    const pick = Number(need('pick'));
    if (pick === d.pick1) die(`player 1 already picked ${pick}; pick a different outcome`);
    const data = encodeFunctionData({ abi: writeAbi, functionName: 'acceptDuel', args: [duelId, pick] });
    const lines = d.token === zeroAddress ? [preview(from, data, d.stake)] : [approveLine(from, d.token, d.stake), preview(from, data)];
    print(`accept duel ${duelId}: stake ${formatEther(d.stake)} ${d.token === zeroAddress ? 'BNB' : 'token'}, your pick ${pick}, accept by ${iso(d.acceptDeadline)}`, lines);
  },

  async cancel() {
    const data = encodeFunctionData({ abi: writeAbi, functionName: 'cancel', args: [BigInt(need('duel'))] });
    print(`cancel duel ${opt.duel}`, [preview(need('from'), data)]);
  },

  async withdraw() {
    const from = need('from');
    const tokenKey = opt.token || 'bnb';
    const amt = await pub.readContract({ address: DUEL, abi: writeAbi, functionName: 'claimable', args: [from, TOKENS[tokenKey]] });
    if (amt === 0n) die(`nothing to withdraw in ${tokenKey.toUpperCase()}`);
    const data = encodeFunctionData({ abi: writeAbi, functionName: 'withdraw', args: [TOKENS[tokenKey]] });
    print(`withdraw ${formatEther(amt)} ${tokenKey.toUpperCase()}`, [preview(from, data)]);
  },

  async status() {
    const duelId = BigInt(need('duel'));
    const d = await pub.readContract({ address: DUEL, abi: duelAbi, functionName: 'getDuel', args: [duelId] });
    if (d.status === 0) die(`duel ${duelId} does not exist`);
    const tok = d.token === zeroAddress ? 'BNB' : Object.keys(TOKENS).find((k) => TOKENS[k].toLowerCase() === d.token.toLowerCase())?.toUpperCase();
    console.log(JSON.stringify({
      duel: String(duelId), status: STATUS[d.status], stake: `${formatEther(d.stake)} ${tok}`,
      player1: d.p1, pick1: d.pick1, player2: d.p2 === zeroAddress ? null : d.p2, pick2: d.pick2 || null,
      acceptBy: iso(d.acceptDeadline), eventStart: iso(d.eventStart),
      priceDuel: d.feed !== zeroAddress ? { feed: d.feed, threshold: Number(d.threshold) / 1e8 } : null,
      winner: d.status === 3 ? d.winner : null,
    }, null, 2));
  },
};

if (!actions[action]) {
  console.log('usage: node src/cmd.js <min-stake|check|create|create-price|accept|cancel|withdraw|status> [--options]');
  process.exit(action ? 1 : 0);
}
if (!DUEL) die('set DUEL_ADDRESS (the deployed AgentDuel address) in bot/.env');
actions[action]().catch((e) => die(e.shortMessage || e.message));
