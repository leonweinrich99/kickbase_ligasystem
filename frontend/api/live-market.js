// Live-Transfermarkt EINER Liga direkt aus der Kickbase-API
// (/v4/leagues/{leagueId}/market).
// Nur 1 einziger Kickbase-Call pro Liga, 2 Min. In-Memory-Cache + 5 Min.
// Vercel-Edge-Cache (alle Manager einer Liga teilen sich denselben Call).
import {
  API_BASE,
  loginAndFindLeague,
  getJson,
  setLiveCacheHeaders,
  sendRateLimitIfActive,
  isValidLeagueKey,
} from './_kickbaseClient.js';

const POS_CODE_TO_LABEL = { 1: 'TW', 2: 'ABW', 3: 'MF', 4: 'ST' };
const MARKET_CACHE_TTL_MS = 120 * 1000;
const marketCache = new Map(); // leagueKey -> { payload, expiresAt }

function normalizeLeagueKey(raw) {
  const s = String(raw || '').toUpperCase().trim();
  if (s === 'L1' || s === 'LIGA1') return 'L1';
  if (s === 'L2' || s === 'LIGA2') return 'L2';
  if (s === 'L3' || s === 'LIGA3') return 'L3';
  return s;
}

function getHoursUntilNext22Berlin(now = new Date()) {
  try {
    const parts = new Intl.DateTimeFormat('en-GB', {
      timeZone: 'Europe/Berlin',
      hour: '2-digit',
      minute: '2-digit',
      hour12: false,
    }).formatToParts(now);
    const hour = Number(parts.find((p) => p.type === 'hour')?.value ?? 0);
    const minute = Number(parts.find((p) => p.type === 'minute')?.value ?? 0);
    const currentHours = hour + minute / 60;
    const diff = currentHours < 22 ? 22 - currentHours : 24 - currentHours + 22;
    return Math.round(diff * 100) / 100;
  } catch {
    return 12;
  }
}

export default async function handler(req, res) {
  if (sendRateLimitIfActive(res)) return;

  const leagueKey = normalizeLeagueKey(req.query?.leagueKey);
  if (!isValidLeagueKey(leagueKey) || leagueKey === 'POKAL') {
    return res.status(400).json({ error: 'Gueltiger leagueKey (L1/L2/L3) ist erforderlich' });
  }

  const cached = marketCache.get(leagueKey);
  if (cached && cached.expiresAt > Date.now()) {
    setLiveCacheHeaders(res, { maxAge: 300, staleWhileRevalidate: 300 });
    return res.status(200).json(cached.payload);
  }

  const auth = await loginAndFindLeague(leagueKey);
  if (sendRateLimitIfActive(res)) return;
  if (!auth) {
    return res.status(502).json({ error: 'Login bei Kickbase fehlgeschlagen oder Liga nicht gefunden' });
  }
  const { token, leagueId } = auth;

  const raw = await getJson(`${API_BASE}/leagues/${leagueId}/market`, token);
  if (sendRateLimitIfActive(res)) return;
  if (!raw || !Array.isArray(raw.it)) {
    return res.status(502).json({ error: 'Transfermarkt konnte nicht geladen werden' });
  }

  const fetchedAtMs = Date.now();
  const hoursTo22 = getHoursUntilNext22Berlin(new Date(fetchedAtMs));
  const players = raw.it
    .map((p) => {
      const id = p.i ?? p.pi ?? p.id;
      if (id == null) return null;
      const exs = typeof p.exs === 'number' ? p.exs : null;
      const hoursToExpiry = exs != null ? Math.round((exs / 3600) * 100) / 100 : null;
      const expiresAtMs = exs != null ? fetchedAtMs + exs * 1000 : null;
      return {
        playerId: String(id),
        firstName: p.fn || null,
        name: p.n || p.ln || p.pn || null,
        position: POS_CODE_TO_LABEL[p.pos] || null,
        teamId: p.tid != null ? String(p.tid) : null,
        marketValue: typeof p.mv === 'number' ? p.mv : null,
        price: typeof p.prc === 'number' ? p.prc : null,
        changeYesterday: typeof p.tfhmvt === 'number' ? p.tfhmvt : null,
        mvTrendDir: typeof p.mvt === 'number' ? p.mvt : null,
        status: typeof p.st === 'number' ? p.st : 0,
        prob: typeof p.prob === 'number' ? p.prob : null,
        startElfProbability: typeof p.prob === 'number' ? p.prob : null,
        seasonPoints: typeof p.p === 'number' ? p.p : null,
        avgPoints: typeof p.ap === 'number' ? p.ap : null,
        totalValueChange: typeof p.mvgl === 'number' ? p.mvgl : null,
        teamOfTheWeek: Boolean(p.iotm),
        imagePath: p.pim || null,
        hoursToExpiry,
        expiresAtMs,
        expiringToday: hoursToExpiry != null ? hoursToExpiry < hoursTo22 : false,
        sellerId: p.u?.i != null ? String(p.u.i) : null,
        sellerName: p.u?.n || null,
        onMarket: true,
      };
    })
    .filter(Boolean);

  const payload = {
    leagueKey,
    fetchedAt: new Date(fetchedAtMs).toISOString(),
    count: players.length,
    players,
  };

  marketCache.set(leagueKey, { payload, expiresAt: Date.now() + MARKET_CACHE_TTL_MS });
  setLiveCacheHeaders(res, { maxAge: 300, staleWhileRevalidate: 300 });
  return res.status(200).json(payload);
}
