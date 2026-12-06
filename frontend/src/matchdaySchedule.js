// Gemeinsame Zeitsteuerung fuer Liga-Tab (Gesamt vs. Spieltag) und Live-Tab
// (Mein Kader vs. Live) auf Basis der deutschen Ortszeit (Europe/Berlin):
//   - Wochen-Fenster (Di 00:00 – Fr 17:59): Liga -> Gesamt, Live -> Mein Kader
//   - Spieltags-Fenster (Fr 18:00 – Mo 23:59): Liga -> Spieltag, Live -> Live

export function getBerlinClockParts(now = new Date()) {
  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Europe/Berlin',
    weekday: 'short',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).formatToParts(now);

  const get = (type) => parts.find((p) => p.type === type)?.value;
  return {
    weekday: get('weekday'), // 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'
    year: Number(get('year')),
    month: Number(get('month')),
    day: Number(get('day')),
    hour: Number(get('hour') ?? 0),
    minute: Number(get('minute') ?? 0),
  };
}

/**
 * true  = Freitag 18:00 Uhr bis einschl. Montag 23:59 Uhr (Europe/Berlin)
 * false = Dienstag 00:00 Uhr bis Freitag 17:59 Uhr (Europe/Berlin)
 */
export function isMatchdayWindowBerlin(now = new Date()) {
  const { weekday, hour } = getBerlinClockParts(now);
  if (weekday === 'Sat' || weekday === 'Sun' || weekday === 'Mon') return true;
  if (weekday === 'Fri' && hour >= 18) return true;
  return false;
}

/**
 * Prueft, ob eine Pokalrunde anhand ihres Spieltags-Datums (Samstag "DD.MM.YYYY")
 * oder des aktuellen Bundesliga-Spieltags gerade im Live-Fenster
 * (Fr 18:00 bis einschl. Mo 23:59 Europe/Berlin) liegt.
 */
export function isPokalRoundLiveWindow(schedule, currentMatchday = null, now = new Date()) {
  if (
    currentMatchday != null &&
    schedule?.matchday != null &&
    Number(currentMatchday) === Number(schedule.matchday) &&
    isMatchdayWindowBerlin(now)
  ) {
    return true;
  }
  if (!schedule?.date || typeof schedule.date !== 'string') return false;
  const parts = schedule.date.split('.').map(Number);
  if (parts.length !== 3 || parts.some((n) => !Number.isFinite(n))) return false;
  const [satDay, satMonth, satYear] = parts;
  const berlin = getBerlinClockParts(now);
  const todayUtc = Date.UTC(berlin.year, berlin.month - 1, berlin.day);
  const satUtc = Date.UTC(satYear, satMonth - 1, satDay);
  const diffDays = Math.round((todayUtc - satUtc) / 86_400_000);
  if (diffDays === -1) return berlin.hour >= 18;
  return diffDays >= 0 && diffDays <= 2;
}
