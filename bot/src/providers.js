// Result providers. Each returns { final: boolean, outcome?: number } using the catalog convention
// for football: outcome 1 = home win, 2 = away win, draw => 255 (NEITHER => refund).
import { NEITHER } from './abi.js';

// Base URLs are overridable so the simulation (sim/simulate.js) can point the bot at a local fake API.
const API_FOOTBALL_URL = () => process.env.API_FOOTBALL_URL || 'https://v3.football.api-sports.io';
const FOOTBALL_DATA_URL = () => process.env.FOOTBALL_DATA_URL || 'https://api.football-data.org/v4';

function footballOutcome(home, away) {
  if (home > away) return 1;
  if (away > home) return 2;
  return NEITHER;
}

/** API-Football (api-sports.io). providerIds.apiFootball = fixture id */
export async function apiFootball(fixtureId) {
  const key = process.env.API_FOOTBALL_KEY;
  if (!key || !fixtureId) return { final: false, error: 'missing key or id' };
  const r = await fetch(`${API_FOOTBALL_URL()}/fixtures?id=${fixtureId}`, {
    headers: { 'x-apisports-key': key },
  });
  if (!r.ok) return { final: false, error: `HTTP ${r.status}` };
  const j = await r.json();
  const fx = j.response?.[0];
  if (!fx) return { final: false, error: 'not found' };
  // FT = full time. AET/PEN are excluded on purpose: duels are on the 90-minute result.
  if (fx.fixture.status.short !== 'FT') return { final: false, status: fx.fixture.status.short };
  const { home, away } = fx.score.fulltime;
  if (home == null || away == null) return { final: false, error: 'no score' };
  return { final: true, outcome: footballOutcome(home, away), score: `${home}-${away}` };
}

/** football-data.org v4. providerIds.footballData = match id */
export async function footballData(matchId) {
  const key = process.env.FOOTBALL_DATA_KEY;
  if (!key || !matchId) return { final: false, error: 'missing key or id' };
  const r = await fetch(`${FOOTBALL_DATA_URL()}/matches/${matchId}`, {
    headers: { 'X-Auth-Token': key },
  });
  if (!r.ok) return { final: false, error: `HTTP ${r.status}` };
  const m = await r.json();
  if (m.status !== 'FINISHED') return { final: false, status: m.status };
  // regularTime exists when the match went to extra time; otherwise fullTime is the 90-minute score
  const s = m.score?.regularTime ?? m.score?.fullTime;
  if (s?.home == null || s?.away == null) return { final: false, error: 'no score' };
  return { final: true, outcome: footballOutcome(s.home, s.away), score: `${s.home}-${s.away}` };
}

/**
 * Cross-check an event. Returns { post: outcome } only when BOTH sources are final and agree,
 * { wait: reason } when not final yet, or { disagree: details } which must alert the team.
 */
export async function resolveEvent(ev) {
  if (ev.type !== 'football') return { wait: `no resolver for type ${ev.type}` };
  const [a, b] = await Promise.all([
    apiFootball(ev.providerIds?.apiFootball).catch((e) => ({ final: false, error: e.message })),
    footballData(ev.providerIds?.footballData).catch((e) => ({ final: false, error: e.message })),
  ]);
  if (!a.final || !b.final) return { wait: `apiFootball=${JSON.stringify(a)} footballData=${JSON.stringify(b)}` };
  if (a.outcome !== b.outcome) return { disagree: `apiFootball ${a.score} vs footballData ${b.score}` };
  return { post: a.outcome, detail: `${a.score} (both sources)` };
}
