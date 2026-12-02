// AgentDuel bot simulation — tests the REAL bot end to end with no real money.
//
//   cd contracts && forge build        (once, so the compiled contracts exist)
//   cd ../bot && npm run sim
//
// What it does:
//   1. starts a local copy of BNB Chain mainnet (anvil fork: real Multicall3, real BNB/USD feed)
//   2. deploys AgentDuel with a mock Agent ID and a mock BTC price feed it can move
//   3. starts a fake football API (both providers) on localhost
//   4. six fresh fake players open 6 duels covering every path the bot handles
//   5. fast-forwards time and runs the real bot (`node src/index.js --once`) twice
//   6. checks every duel ended correctly and every BNB went to the right place
import { spawn } from 'node:child_process';
import { readFileSync, writeFileSync, mkdtempSync } from 'node:fs';
import { createServer } from 'node:http';
import { tmpdir, homedir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  createPublicClient, createTestClient, createWalletClient, formatEther, http, keccak256, parseEther, toBytes,
  zeroAddress,
} from 'viem';
import { generatePrivateKey, privateKeyToAccount } from 'viem/accounts';
import { bsc } from 'viem/chains';

const HERE = dirname(fileURLToPath(import.meta.url));
const BOT = join(HERE, '..');
const OUT = join(BOT, '..', 'contracts', 'out');
const FORK_URL = process.env.SIM_FORK_URL || 'https://bsc-dataseed.bnbchain.org';
const RPC_PORT = 8546;
const API_PORT = 8547;
const RPC = `http://127.0.0.1:${RPC_PORT}`;
const USDT = '0x55d398326f99059fF775485246999027B3197955';
const USDC = '0x8AC76a51cc950d9822D68b83fE1Ad97B32Cd580d';
const PHASE = 1n << 64n;
const STAKE = parseEther('0.01');

const artifact = (file, name) => {
  try {
    const j = JSON.parse(readFileSync(join(OUT, file, `${name}.json`), 'utf8'));
    return { abi: j.abi, bytecode: j.bytecode.object };
  } catch {
    console.error(`Missing ${file}/${name}.json — run "forge build" in contracts/ first.`);
    process.exit(1);
  }
};
const Duel = artifact('AgentDuel.sol', 'AgentDuel');
const Aid = artifact('Mocks.sol', 'MockAgentId');
const Feed = artifact('Mocks.sol', 'MockFeed');

let failures = 0;
const check = (ok, msg) => {
  console.log(`${ok ? '  PASS' : '  FAIL'}  ${msg}`);
  if (!ok) failures++;
};

// ------------------------------------------------------------------ local chain
function startAnvil() {
  const bin = process.platform === 'win32' ? join(homedir(), '.foundry', 'bin', 'anvil.exe') : 'anvil';
  const p = spawn(bin, ['--fork-url', FORK_URL, '--port', String(RPC_PORT), '--silent'], { stdio: 'ignore' });
  p.on('error', (e) => { console.error(`could not start anvil (${e.message}). Is Foundry installed?`); process.exit(1); });
  return p;
}

async function waitForRpc(pub) {
  for (let i = 0; i < 60; i++) {
    try { return await pub.getBlockNumber(); } catch { await new Promise((r) => setTimeout(r, 1000)); }
  }
  throw new Error('local chain did not start (check internet access to the BSC RPC)');
}

// ------------------------------------------------------------------ fake football APIs
// fixtures[id] = { af: {status, home, away}, fd: {status, home, away} }
const fixtures = {};
function startFakeApi() {
  const srv = createServer((req, res) => {
    const url = new URL(req.url, 'http://x');
    res.setHeader('content-type', 'application/json');
    if (url.pathname === '/af/fixtures') {
      const f = fixtures[url.searchParams.get('id')]?.af;
      return res.end(JSON.stringify({ response: f ? [{ fixture: { status: { short: f.status } }, score: { fulltime: { home: f.home, away: f.away } } }] : [] }));
    }
    const m = url.pathname.match(/^\/fd\/matches\/(.+)$/);
    if (m) {
      const f = fixtures[m[1]]?.fd;
      if (!f) { res.statusCode = 404; return res.end('{}'); }
      return res.end(JSON.stringify({ status: f.status, score: { fullTime: { home: f.home, away: f.away } } }));
    }
    res.statusCode = 404;
    res.end('{}');
  });
  return new Promise((r) => srv.listen(API_PORT, '127.0.0.1', () => r(srv)));
}

// ------------------------------------------------------------------ run the real bot
function runBot(env) {
  return new Promise((resolve) => {
    const p = spawn(process.execPath, [join(BOT, 'src', 'index.js'), '--once'], { cwd: BOT, env: { ...process.env, ...env } });
    let out = '';
    p.stdout.on('data', (d) => { out += d; });
    p.stderr.on('data', (d) => { out += d; });
    p.on('close', () => resolve(out));
  });
}

// ------------------------------------------------------------------ main
async function main() {
  console.log('Starting local BNB Chain fork...');
  const anvil = startAnvil();
  const api = await startFakeApi();
  const transport = http(RPC);
  const pub = createPublicClient({ chain: bsc, transport });
  const test = createTestClient({ chain: bsc, transport, mode: 'anvil' });
  try {
    await waitForRpc(pub);

    // fresh keys (the well-known anvil keys are swept on mainnet, so never use them on a fork)
    const mk = async (name) => {
      const key = generatePrivateKey();
      const account = privateKeyToAccount(key);
      await test.setBalance({ address: account.address, value: parseEther('10') });
      return { name, key, account, wallet: createWalletClient({ chain: bsc, transport, account }) };
    };
    const [deployer, poster, alice, bob, carol, dave, erin, frank] = await Promise.all(
      ['deployer', 'poster', 'alice', 'bob', 'carol', 'dave', 'erin', 'frank'].map(mk),
    );
    const players = [alice, bob, carol, dave, erin, frank];
    const T = (await pub.getBlock()).timestamp;

    const deploy = async (art, args = []) => {
      const hash = await deployer.wallet.deployContract({ abi: art.abi, bytecode: art.bytecode, args });
      return (await pub.waitForTransactionReceipt({ hash })).contractAddress;
    };
    const tx = async (who, address, abi, functionName, args, value) => {
      const hash = await who.wallet.writeContract({ address, abi, functionName, args, value });
      const r = await pub.waitForTransactionReceipt({ hash });
      if (r.status !== 'success') throw new Error(`${who.name} ${functionName} reverted`);
      return r;
    };

    // contracts: mock Agent ID, mock BTC feed (we control its rounds), mock BNB/USD for the $1 minimum
    const aid = await deploy(Aid);
    const btcFeed = await deploy(Feed);
    const bnbFeed = await deploy(Feed);
    await tx(deployer, bnbFeed, Feed.abi, 'setRound', [1n, 600n * 10n ** 8n, T]);
    await tx(deployer, btcFeed, Feed.abi, 'setRound', [PHASE | 10n, 99_000n * 10n ** 8n, T - 60n]);
    const duel = await deploy(Duel, [aid, poster.account.address, USDT, USDC, bnbFeed, [btcFeed, bnbFeed]]);
    for (const p of players) await tx(deployer, aid, Aid.abi, 'give', [p.account.address]);
    console.log(`AgentDuel deployed locally at ${duel}\n`);

    // catalog + fake provider data
    const ev = (id, af, fd, startsAt) => {
      fixtures[`af-${id}`] = { af };
      fixtures[`fd-${id}`] = { fd };
      return {
        id, type: 'football', name: id, startsAt: new Date(Number(startsAt) * 1000).toISOString(),
        outcomes: [{ code: 1, label: 'Home win' }, { code: 2, label: 'Away win' }],
        providerIds: { apiFootball: `af-${id}`, footballData: `fd-${id}` },
      };
    };
    const START = T + 3600n;
    const ACCEPT = T + 1800n;
    const events = [
      ev('sim-agree', { status: 'FT', home: 2, away: 1 }, { status: 'FINISHED', home: 2, away: 1 }, START),
      ev('sim-draw', { status: 'FT', home: 1, away: 1 }, { status: 'FINISHED', home: 1, away: 1 }, START),
      ev('sim-disagree', { status: 'FT', home: 2, away: 0 }, { status: 'FINISHED', home: 0, away: 1 }, START),
      ev('sim-nodata', { status: 'NS', home: null, away: null }, { status: 'SCHEDULED', home: null, away: null }, START),
    ];
    const dir = mkdtempSync(join(tmpdir(), 'agentduel-sim-'));
    const catalogPath = join(dir, 'events.json');
    writeFileSync(catalogPath, JSON.stringify({ version: 1, updatedAt: new Date().toISOString(), events }, null, 2));
    const eid = (id) => keccak256(toBytes(id));

    // duels
    const create = (who, id, pick) =>
      tx(who, duel, Duel.abi, 'createDuel', [eid(id), pick, zeroAddress, STAKE, ACCEPT, START, zeroAddress], STAKE);
    const accept = (who, n, pick) => tx(who, duel, Duel.abi, 'acceptDuel', [n, pick], STAKE);

    console.log('Opening 6 duels (0.01 BNB each side):');
    await tx(alice, duel, Duel.abi, 'createPriceDuel',
      [eid('sim-btc-100k'), btcFeed, 100_000n * 10n ** 8n, START, 1, zeroAddress, STAKE, ACCEPT, zeroAddress], STAKE);
    await accept(bob, 1n, 2);
    console.log('  #1 price duel  BTC >= $100k: alice says yes, bob says no');
    await create(carol, 'sim-agree', 1); await accept(dave, 2n, 2);
    console.log('  #2 football    both APIs say 2-1 home: carol (home) vs dave (away)');
    await create(erin, 'sim-draw', 1); await accept(frank, 3n, 2);
    console.log('  #3 football    both APIs say 1-1 draw: erin vs frank');
    await create(alice, 'sim-disagree', 1); await accept(carol, 4n, 2);
    console.log('  #4 football    APIs DISAGREE (2-0 vs 0-1): alice vs carol');
    await create(bob, 'sim-agree', 1);
    console.log('  #5 open duel   nobody accepts before the deadline: bob');
    await create(dave, 'sim-nodata', 1); await accept(erin, 6n, 2);
    console.log('  #6 football    APIs never report a final score: dave vs erin\n');

    const env = {
      BSC_RPC_URL: RPC, DUEL_ADDRESS: duel, POSTER_KEY: poster.key, CATALOG_URL: catalogPath,
      API_FOOTBALL_KEY: 'sim', FOOTBALL_DATA_KEY: 'sim',
      API_FOOTBALL_URL: `http://127.0.0.1:${API_PORT}/af`, FOOTBALL_DATA_URL: `http://127.0.0.1:${API_PORT}/fd`,
      TELEGRAM_BOT_TOKEN: '', TELEGRAM_CHAT_ID: '',
    };
    const bal = (p) => pub.getBalance({ address: p.account.address });
    const status = async (n) => (await pub.readContract({ address: duel, abi: Duel.abi, functionName: 'getDuel', args: [n] })).status;
    const NAMES = ['None', 'Open', 'Live', 'Paid', 'Refunded', 'Cancelled'];

    // ---- phase 1: one hour later, after kickoff/deadline; the BTC feed prints $101,000
    await test.increaseTime({ seconds: 3700 });
    await test.mine({ blocks: 1 });
    const now1 = (await pub.getBlock()).timestamp;
    await tx(deployer, btcFeed, Feed.abi, 'setRound', [PHASE | 11n, 101_000n * 10n ** 8n, now1 - 30n]);
    const before1 = Object.fromEntries(await Promise.all(players.map(async (p) => [p.name, await bal(p)])));

    console.log('=== Bot run 1: one hour later (BTC printed $101,000, matches finished) ===');
    const log1 = await runBot(env);
    console.log(log1.split('\n').filter(Boolean).map((l) => `    | ${l}`).join('\n'));
    const after1 = Object.fromEntries(await Promise.all(players.map(async (p) => [p.name, await bal(p)])));
    const gain = (n) => after1[n] - before1[n];

    console.log('\nChecks after run 1:');
    check((await status(1n)) === 3 && gain('alice') >= 2n * STAKE, `#1 price duel paid alice 2x (status ${NAMES[await status(1n)]}, +${formatEther(gain('alice'))} BNB)`);
    check((await status(2n)) === 3, `#2 result posted and carol paid (status ${NAMES[await status(2n)]}, carol +${formatEther(gain('carol'))} BNB)`);
    check((await status(3n)) === 4 && gain('frank') === STAKE, `#3 draw refunded both (status ${NAMES[await status(3n)]}, frank +${formatEther(gain('frank'))} BNB)`);
    check((await status(4n)) === 2 && /DISAGREE/.test(log1), `#4 disagreement NOT posted, alert raised (status ${NAMES[await status(4n)]})`);
    check((await status(5n)) === 5 && gain('bob') === STAKE, `#5 expired open duel cancelled, bob refunded (status ${NAMES[await status(5n)]})`);
    check((await status(6n)) === 2, `#6 no final score yet, still waiting (status ${NAMES[await status(6n)]})`);
    const r2 = await pub.readContract({ address: duel, abi: Duel.abi, functionName: 'resultOf', args: [eid('sim-agree')] });
    check(r2 === 1, `result for sim-agree on-chain = ${r2} (1 = home win)`);
    const r4 = await pub.readContract({ address: duel, abi: Duel.abi, functionName: 'resultOf', args: [eid('sim-disagree')] });
    check(r4 === 0, `no result posted for sim-disagree (${r4})`);

    // ---- phase 2: 48 hours later, nothing ever resolved #4 and #6 -> bot refunds them
    await test.increaseTime({ seconds: 48 * 3600 });
    await test.mine({ blocks: 1 });
    const before2 = Object.fromEntries(await Promise.all(players.map(async (p) => [p.name, await bal(p)])));
    console.log('\n=== Bot run 2: 48 hours later (no result ever arrived for #4 and #6) ===');
    const log2 = await runBot(env);
    console.log(log2.split('\n').filter(Boolean).map((l) => `    | ${l}`).join('\n'));
    const after2 = Object.fromEntries(await Promise.all(players.map(async (p) => [p.name, await bal(p)])));

    console.log('\nChecks after run 2:');
    check((await status(4n)) === 4 && after2.alice - before2.alice === STAKE, `#4 refunded to both after 48h (status ${NAMES[await status(4n)]})`);
    check((await status(6n)) === 4 && after2.dave - before2.dave === STAKE, `#6 refunded to both after 48h (status ${NAMES[await status(6n)]})`);
    const left = await pub.getBalance({ address: duel });
    check(left === 0n, `contract holds nothing at the end (${formatEther(left)} BNB) — every stake went back out`);
    const [w, l, played] = await pub.readContract({ address: duel, abi: Duel.abi, functionName: 'recordOf', args: [alice.account.address] });
    check(w === 1n && played === 2n, `alice's on-chain record: ${w} win, ${l} losses, ${played} played`);

    console.log(failures ? `\n${failures} CHECK(S) FAILED` : '\nALL CHECKS PASSED — the bot works end to end.');
  } finally {
    api.close();
    anvil.kill();
  }
  process.exit(failures ? 1 : 0);
}

main().catch((e) => { console.error(e); process.exit(1); });
