// Zentrale Konfiguration für den freiwilligen PayPal-Startgeld-Spendenpool.
// Der kanonische Link verzichtet bewusst auf E-Mail-Tracking-Parameter.
export const ENTRY_FEE_CONFIG = {
  seasonKey: '2026-27',
  seasonLabel: 'Saison 26/27',
  amountEur: 5,
  paypalPoolUrl: 'https://www.paypal.com/pool/9v5DZl4boT',
};

// Liest den aktuellen Startgeld-Status eines Nutzer-Dokuments für die aktive Saison.
// Mögliche Werte: 'open' | 'claimed' | 'confirmed' | 'opted_out'
export function getEntryFeeStatus(userDoc, seasonKey = ENTRY_FEE_CONFIG.seasonKey) {
  const fee = userDoc?.entryFee;
  if (!fee || fee.season !== seasonKey) return 'open';
  if (fee.status === 'confirmed' || fee.status === 'claimed' || fee.status === 'opted_out') {
    return fee.status;
  }
  return 'open';
}
