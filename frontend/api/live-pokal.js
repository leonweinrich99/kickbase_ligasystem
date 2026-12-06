// Live-Punkte fuer laufende Pokal-Duelle (gpm=4, wo /ranking leer bleibt):
// Ruft pro angefragtem Pokal-Manager den 25s-gecachten teamcenter-Endpunkt
// (perUser: true) in 4er-Batches ab und liefert den aktuellen Spieltagsstand.
import {
  loginAndFindLeague,
  resolveMatchday,
  getTeamCenterCached,
  mapInBatches,
  setLiveCacheHeaders,
  sendRateLimitIfActive,
  isNumericId,
} from './_kickbaseClient.js';

export default async function handler(req, res) {
  if (sendRateLimitIfActive(res)) return;

  const { userIds, dayNumber } = req.query;
  if (dayNumber != null && dayNumber !== '' && !isNumericId(String(dayNumber))) {
    return res.status(400).json({ error: 'Ungueltige dayNumber' });
  }

  const parsedIds = typeof userIds === 'string'
    ? [...new Set(userIds.split(',').map((s) => s.trim()).filter((s) => /^\d+$/.test(s)))].slice(0, 32)
    : [];
  if (parsedIds.length === 0) {
    return res.status(400).json({ error: 'Mindestens eine gueltige userId ist erforderlich' });
  }

  const auth = await loginAndFindLeague('POKAL');
  if (sendRateLimitIfActive(res)) return;
  if (!auth) {
    return res.status(502).json({ error: 'Login bei Kickbase fehlgeschlagen oder Pokal-Liga nicht gefunden' });
  }
  const { token, leagueId } = auth;

  const day = await resolveMatchday(leagueId, token, dayNumber);
  if (sendRateLimitIfActive(res)) return;
  if (!day) {
    return res.status(502).json({ error: 'Aktueller Spieltag konnte nicht ermittelt werden' });
  }

  const entries = await mapInBatches(
    parsedIds,
    async (uid) => {
      const tc = await getTeamCenterCached(leagueId, uid, day, token, { perUser: true });
      if (!tc) return [uid, null];
      const myEntry = (tc?.us || []).find((u) => String(u.i) === String(uid)) || tc?.us?.[0] || null;
      const rawSlots = Array.isArray(myEntry?.lp) ? myEntry.lp : [];
      const hasLineup = rawSlots.some(Boolean) || (Array.isArray(tc?.lp) && tc.lp.length > 0);
      let livePoints = typeof myEntry?.mdp === 'number' ? myEntry.mdp : null;
      if (livePoints == null && Array.isArray(tc?.lp) && tc.lp.length > 0) {
        livePoints = tc.lp.reduce((sum, p) => sum + (typeof p?.p === 'number' ? p.p : 0), 0);
      }
      return [uid, { livePoints, hasLineup }];
    },
    4,
    60
  );

  if (sendRateLimitIfActive(res)) return;

  const scores = {};
  for (const [uid, info] of entries) {
    if (info) scores[uid] = info;
  }

  setLiveCacheHeaders(res, { maxAge: 30, staleWhileRevalidate: 30 });
  return res.status(200).json({ matchday: day, scores });
}
