// Hilfsfunktionen für Kontaktdaten aus der Neulings-Reise.

// Normalisiert eine (deutsche) Handynummer auf "+49…". Gibt null zurück,
// wenn die Nummer nicht plausibel ist (8–15 Ziffern).
export function normalizePhone(raw) {
  let s = String(raw || '')
    .trim()
    .replace(/[\u200e\u200f\u202a-\u202e\u2066-\u2069\ufeff]/g, '')
    .replace(/[\s\-–—/().]/g, '');
  if (!s) return null;
  if (s.startsWith('00')) s = `+${s.slice(2)}`;
  else if (s.startsWith('0')) s = `+49${s.slice(1)}`;
  else if (!s.startsWith('+')) {
    // Deutsche Mobilfunknummer ohne führende 0 oder +49 (z. B. "151...", "176...")
    if (/^1[567]\d{7,9}$/.test(s)) s = `+49${s}`;
    else s = `+${s}`;
  }
  // Häufiger Eingabefehler: "+49 (0) 151..." / "+49 0151..." -> führende 0 nach DACH-Vorwahl entfernen
  s = s.replace(/^\+(49|43|41)0+/, '+$1');
  const digits = s.slice(1);
  if (!/^\d{8,15}$/.test(digits)) return null;
  return s;
}

export const isValidEmail = (value) => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(String(value || '').trim());

export const whatsappLink = (phone) => {
  const normalized = normalizePhone(phone);
  return normalized ? `https://wa.me/${normalized.slice(1)}` : null;
};
