// Hilfsfunktionen für Kontaktdaten aus der Neulings-Reise.

// Normalisiert eine (deutsche) Handynummer auf "+49…". Gibt null zurück,
// wenn die Nummer nicht plausibel ist (8–15 Ziffern).
export function normalizePhone(raw) {
  let s = String(raw || '').trim().replace(/[\s\-/().]/g, '');
  if (!s) return null;
  if (s.startsWith('00')) s = `+${s.slice(2)}`;
  else if (s.startsWith('0')) s = `+49${s.slice(1)}`;
  else if (!s.startsWith('+')) s = `+${s}`;
  const digits = s.slice(1);
  if (!/^\d{8,15}$/.test(digits)) return null;
  return s;
}

export const isValidEmail = (value) => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(String(value || '').trim());

export const whatsappLink = (phone) => {
  const normalized = normalizePhone(phone);
  return normalized ? `https://wa.me/${normalized.slice(1)}` : null;
};
