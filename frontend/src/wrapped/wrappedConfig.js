// ============================================================================
// Zentrale Freigabe- & Kampagnen-Konfiguration für Hinrunde Wrapped (Saison 26/27)
//
// Solange `isPublic` auf `false` steht, sehen AUSSCHLIESSLICH Admins:
//  - die Spieler-Kachel auf der Account-Seite,
//  - das Start-Popup beim Öffnen der App,
//  - die Spieler-Route `/wrapped`.
//
// Zur Freischaltung für alle freigegebenen Manager genügt es, `isPublic` auf
// `true` zu setzen (und anschließend im Admin-Panel → Push die vorbereitete
// Hinrunde-Wrapped-Nachricht auszulösen).
// ============================================================================

export const WRAPPED_CONFIG = {
  isPublic: false,
  campaignId: 'hinrunde-26-27',
  route: '/wrapped',
  adminRoute: '/admin/wrapped',
  eyebrow: 'SAISON 26/27 · HINRUNDE',
  title: 'Dein Hinrunde Wrapped ist da',
  subtitle:
    '14 Spieltage im Rückblick: Deine MVP-Spieler, Transfer-Bilanz, xP-Wahrheit, Pokal-Weg & deine exklusive Manager-Karte.',
  ctaLabel: 'Wrapped jetzt öffnen',
  pushTitle: 'Dein Hinrunde Wrapped ist da!',
  pushBody:
    '14 Spieltage im Rückblick: Deine MVP-Spieler, Transfer-Bilanz, xP-Wahrheit & deine Manager-Karte warten auf dich.',
};

export const WRAPPED_MODAL_TEST_EVENT = 'kb:open-wrapped-modal';

export function canSeeWrapped({ isAdmin, isApproved, isFirebaseConfigured }) {
  if (isAdmin) return true;
  if (!WRAPPED_CONFIG.isPublic) return false;
  return !isFirebaseConfigured || Boolean(isApproved);
}

function getSeenKey(uid) {
  return `kb_wrapped_modal_seen:${WRAPPED_CONFIG.campaignId}:${uid || 'anon'}`;
}

function getSnoozeKey() {
  return `kb_wrapped_modal_snoozed:${WRAPPED_CONFIG.campaignId}`;
}

export function isWrappedModalSeen(uid) {
  if (typeof window === 'undefined') return false;
  try {
    return window.localStorage.getItem(getSeenKey(uid)) === '1';
  } catch {
    return false;
  }
}

export function markWrappedModalSeen(uid) {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(getSeenKey(uid), '1');
  } catch {
    // ignore storage errors
  }
}

export function isWrappedModalSnoozed() {
  if (typeof window === 'undefined') return false;
  try {
    return window.sessionStorage.getItem(getSnoozeKey()) === '1';
  } catch {
    return false;
  }
}

export function markWrappedModalSnoozed() {
  if (typeof window === 'undefined') return;
  try {
    window.sessionStorage.setItem(getSnoozeKey(), '1');
  } catch {
    // ignore storage errors
  }
}

export function resetWrappedModalState(uid) {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.removeItem(getSeenKey(uid));
    window.sessionStorage.removeItem(getSnoozeKey());
  } catch {
    // ignore storage errors
  }
}
