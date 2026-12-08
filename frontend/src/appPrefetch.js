import { saveCachedSnapshot } from './livePointsStore';
import { preloadManagerRatings } from './useManagerRatings';
import { preloadManagerImages } from './useManagerImages';

// Zentraler In-Memory-Prefetch- & Single-Flight-Cache für den App-Start:
// Startet parallel zu Firebase Auth ab 0 ms im Splash-Screen, sodass Startseite,
// Newsfeed, Pokal und Live-Rankings beim Verlassen der Animation sofort bereitstehen.
const DEFAULT_TTL_MS = 60 * 1000;
const jsonCache = new Map(); // url -> { data, fetchedAt, promise }

export function fetchJsonCached(url, { ttlMs = DEFAULT_TTL_MS, cache = 'no-cache', force = false } = {}) {
  const now = Date.now();
  const entry = jsonCache.get(url);

  if (!force && entry) {
    if (entry.promise) return entry.promise;
    if (entry.data !== undefined && now - entry.fetchedAt < ttlMs) {
      return Promise.resolve(entry.data);
    }
  }

  const promise = fetch(url, { cache })
    .then((res) => {
      if (!res.ok) throw new Error(`HTTP ${res.status} for ${url}`);
      return res.json();
    })
    .then((data) => {
      jsonCache.set(url, { data, fetchedAt: Date.now(), promise: null });
      return data;
    })
    .catch((err) => {
      jsonCache.delete(url);
      throw err;
    });

  jsonCache.set(url, { data: entry?.data, fetchedAt: entry?.fetchedAt || 0, promise });
  return promise;
}

const LIVE_LEAGUE_KEYS = ['L1', 'L2', 'L3'];
const PREFETCH_SOFT_TIMEOUT_MS = 4000;
let prefetchStarted = false;
let prefetchReady = false;
let prefetchPromise = null;

export function isPrefetchReady() {
  return prefetchReady;
}

export function prefetchAppData() {
  if (prefetchPromise) return prefetchPromise;
  if (typeof window === 'undefined') {
    prefetchReady = true;
    return Promise.resolve();
  }
  prefetchStarted = true;

  // 1. Kern-Daten der Startseite & global geteilte Caches (sofort ab 0 ms parallel zu Auth)
  const coreTasks = [
    fetchJsonCached('/history/index.json').catch(() => {}),
    fetchJsonCached('/data.json').catch(() => {}),
    preloadManagerRatings().catch(() => {}),
    preloadManagerImages().catch(() => {}),
    // 2. Live-Rankings der 3 Ligen direkt in den localStorage-Snapshot vorwärmen
    ...LIVE_LEAGUE_KEYS.map((key) =>
      fetch(`/api/live-ranking?leagueKey=${encodeURIComponent(key)}`)
        .then((res) => {
          if (!res.ok) return null;
          const ct = res.headers.get('content-type') || '';
          if (!ct.includes('application/json')) return null;
          return res.json();
        })
        .then((json) => {
          if (!Array.isArray(json?.ranking)) return;
          saveCachedSnapshot(`ranking:${key}`, {
            ranking: json.ranking,
            matchday: json.matchday ?? null,
          });
        })
        .catch(() => {})
    ),
    // 3. Weitere Haupt-Tabs (Newsfeed & Pokal) parallel mit vorwärmen
    fetchJsonCached('/feed-articles.json').catch(() => {}),
    fetchJsonCached('/history/market-ticker.json').catch(() => {}),
    fetchJsonCached('/pokal-data.json').catch(() => {}),
  ];

  // Großes Weekly-Archiv im Hintergrund mit anstoßen, ohne den Button auf langsamen Netzen zu blockieren
  fetchJsonCached('/weekly-summary.json').catch(() => {});

  const timeoutPromise = new Promise((resolve) => {
    window.setTimeout(resolve, PREFETCH_SOFT_TIMEOUT_MS);
  });

  prefetchPromise = Promise.race([
    Promise.allSettled(coreTasks),
    timeoutPromise,
  ]).then(() => {
    prefetchReady = true;
  });

  return prefetchPromise;
}

export function waitForPrefetchReady() {
  if (!prefetchStarted) return prefetchAppData();
  return prefetchPromise || Promise.resolve();
}
