// Reine Hilfsfunktion fuer die Live-Pitch-Darstellung (ui/LiveLineupGrid.jsx)
// - eigene Datei statt in LiveLineupGrid.jsx selbst, weil eine .jsx-Datei mit
// react-refresh NUR Komponenten exportieren darf (sonst bricht Fast Refresh).

// Gibt null zurueck (= zeigt "–"), wenn ein Spieler am Spieltag nicht zum
// Einsatz kam oder sein Spiel noch nicht begonnen hat. Kickbase laesst bei
// ungespielten Spielern `points` weg bzw. liefert `0` ohne ein einziges Event
// (jeder eingesetzte Spieler hat mind. Startelf +5 oder Eingewechselt +2).
export const resolveLivePlayerPoints = (player) => {
  if (!player || typeof player.points !== 'number' || Number.isNaN(player.points)) {
    return null;
  }
  if (player.points === 0 && Array.isArray(player.events) && player.events.length === 0) {
    return null;
  }
  return player.points;
};

// Nutzt die offizielle Kickbase-Spieltagswertung (`officialPoints` = teamcenter.mdp),
// damit Sonderfaelle wie "Im Minus zum Spieltagsstart" (0 Pkt) oder leere Positionen
// (-100 Pkt/Slot) exakt mit Kickbase und dem Live-Ranking uebereinstimmen.
export const resolveOfficialLineupTotal = (data) => {
  if (!data) return null;
  if (typeof data.officialPoints === 'number' && !Number.isNaN(data.officialPoints)) {
    return data.officialPoints;
  }
  if (!Array.isArray(data.players) || data.players.length === 0) return null;
  return data.players.reduce((sum, p) => {
    const pts = resolveLivePlayerPoints(p);
    return sum + (typeof pts === 'number' ? pts : 0);
  }, 0);
};

// Fuellt die Startelf auf 11 Spieler auf (Flaschenhals-Positionsverteilung
// wie backend/squadRules.js: 1 TW, min. 3 ABW, min. 3 MF, min. 2 ST, Rest
// MF/ST) - Platzhalter zeigen "-" statt einer Zahl (siehe LivePlayerCircle).
export const buildLineupWithDummies = (players) => {
  const lineup = [...players];
  let twCount = lineup.filter((p) => p.position === 1).length;
  let awCount = lineup.filter((p) => p.position === 2).length;
  let mfCount = lineup.filter((p) => p.position === 3).length;
  let stCount = lineup.filter((p) => p.position === 4).length;

  let dummyIndex = 1;
  while (lineup.length < 11) {
    const dummy = { id: 'dummy-' + dummyIndex++, isDummy: true, name: 'Unbekannt', lastName: 'Unbekannt', points: null, imagePath: null };
    if (twCount < 1) { dummy.position = 1; twCount++; }
    else if (awCount < 3) { dummy.position = 2; awCount++; }
    else if (mfCount < 3) { dummy.position = 3; mfCount++; }
    else if (stCount < 2) { dummy.position = 4; stCount++; }
    else if (mfCount < 5) { dummy.position = 3; mfCount++; }
    else { dummy.position = 4; stCount++; }
    lineup.push(dummy);
  }
  return lineup;
};

// Vereinswappen je Team-ID aus all_players.json ableiten (jeder Spieler
// traegt tid [Team-ID] + tim [Wappen-SVG-Pfad seines EIGENEN Vereins] - ein
// Treffer pro Team reicht). Fuer die Spieler-Detailseite (PlayerLiveDetailPage),
// die "eigenes Wappen - Ergebnis - Gegner-Wappen" wie im Kickbase-Original
// zeigt (Owner-Vorlage 23.11.2026, Screenshot "Rômulo 181 Punkte").
export const buildTeamLogoMap = (allPlayers) => {
  const map = new Map();
  (allPlayers || []).forEach((p) => {
    if (p.tid != null && p.tim && !map.has(String(p.tid))) {
      map.set(String(p.tid), `https://kickbase.b-cdn.net/${p.tim}`);
    }
  });
  return map;
};

// Erkennt besondere Spielaktionen (Tor, Vorlage, Elfmeter gehalten) aus den
// Kickbase-Events (deutsch & englisch). WICHTIG: Niemals blind ueber eine
// reine Punktzahl-Schwelle (z.B. >= 70) raten - sonst werden Korrektur-Buchungen
// wie eine zurueckgenommene Rote Karte (+100/+150 Pkt.) faelschlich als Tor
// gewertet!
export const classifyHighlightEvent = (ev) => {
  if (!ev || typeof ev.points !== 'number' || ev.points <= 0) return null;
  const label = String(ev.label || '').trim().toLowerCase();
  if (!label || label === 'aktion') return null;

  // Korrekturen, Stornierungen, Karten & Boni duerfen nie als Highlight zaehlen
  const isCorrectionOrCard =
    /(korrektur|zurückgenommen|zurueckgenommen|storniert|revoked|cancelled|canceled|rote karte|gelb-rot|gelb\/rot|gelbe karte|platzverweis|red card|yellow card|second yellow|startelf|sieg-?bonus|zu-?null-?bonus|minuten-?bonus|unentschieden|eingewechselt|ausgewechselt)/i;
  if (isCorrectionOrCard.test(label)) return null;

  // 1. Elfmeter gehalten (TW)
  const isPenaltySave =
    ev.points >= 30 &&
    (/(elfmeter|strafstoß|strafstoss|penalty).*(gehalten|pariert|abgewehrt|saved)/.test(label) ||
      /(gehalten|pariert|saved).*(elfmeter|strafstoß|strafstoss|penalty)/.test(label));
  if (isPenaltySave) return 'penalty_save';

  // 2. Tor (ausschliesslich ueber eindeutige Tor-Bezeichnungen, NIE nur ueber Punkte)
  const excludedGoal =
    /(gegentor|kassiert|eigentor|conceded|own goal|vorlage|assist|parade|gehalten|saved|torschuss|schuss|abgewehrt|verhindert|zu null|clean sheet|torwart|torhüter|torhueter|torlinie|geklärt|geklaert|block|herausgeholt|verursacht|verschossen|vergeben|abseits|foul)/i;
  const matchesGoal =
    /(\btor\b|tor erzielt|elfmetertor|freistoßtor|freistosstor|kopfballtor|weitschusstor|fallrückziehertor|fallrueckziehertor|\bgoal\b|goal scored|penalty scored|penalty goal)/i;
  if (ev.points >= 40 && !excludedGoal.test(label) && matchesGoal.test(label)) {
    return 'goal';
  }

  // 3. Torvorlage
  const excludedAssist = /(torschussvorlage|schussvorlage|shot assist|gegentor|eigentor)/i;
  const matchesAssist = /(torvorlage|\bvorlage\b|\bassist\b)/i;
  if (ev.points >= 20 && !excludedAssist.test(label) && matchesAssist.test(label)) {
    return 'assist';
  }

  return null;
};

// Filtert stornierte/zurueckgenommene Ereignisse (z.B. VAR-Tor aberkannt: +100
// und -100 mit gleichem eti/Label, oder zurueckgenommene Rote Karte: -150 und +150)
// heraus, bevor die verbleibenden Events klassifiziert werden.
export const extractNetHighlightEvents = (events) => {
  if (!Array.isArray(events) || events.length === 0) return [];

  const normKey = (ev) => {
    if (ev?.eti != null) return `eti:${ev.eti}`;
    return `lbl:${String(ev?.label || '').trim().toLowerCase()}`;
  };

  // Negative Events zaehlen, die ein positives Gegenstueck mit identischer
  // Punktzahl & Event-Typ aufheben (z.B. VAR-Korrektur).
  const cancelledIndices = new Set();
  const negIndices = [];
  for (let i = 0; i < events.length; i += 1) {
    if (typeof events[i]?.points === 'number' && events[i].points < 0) {
      negIndices.push(i);
    }
  }

  for (const negIdx of negIndices) {
    const neg = events[negIdx];
    const negKey = normKey(neg);
    const targetPts = -neg.points;

    let matchIdx = -1;
    let bestMinDiff = Infinity;
    for (let j = 0; j < events.length; j += 1) {
      if (cancelledIndices.has(j)) continue;
      const cand = events[j];
      if (!cand || cand.points !== targetPts) continue;
      if (normKey(cand) !== negKey) continue;
      const diff = Math.abs((cand.minute || 0) - (neg.minute || 0));
      if (diff < bestMinDiff) {
        bestMinDiff = diff;
        matchIdx = j;
      }
    }

    if (matchIdx !== -1) {
      cancelledIndices.add(negIdx);
      cancelledIndices.add(matchIdx);
    }
  }

  const results = [];
  for (let i = 0; i < events.length; i += 1) {
    if (cancelledIndices.has(i)) continue;
    const ev = events[i];
    const type = classifyHighlightEvent(ev);
    if (type) {
      results.push({ type, ev });
    }
  }
  return results;
};

export const HIGHLIGHT_ACCENT_COLOR = {
  goal: '#22c55e',
  assist: '#38bdf8',
  penalty_save: '#f59e0b',
};

export const HIGHLIGHT_ICON = {
  goal: '⚽',
  assist: '👟',
  penalty_save: '🧤',
};

export const HIGHLIGHT_PRIORITY = {
  goal: 3,
  penalty_save: 2,
  assist: 1,
};
