// ============================================================================
// Offizielle Trophäen-Vitrine der Ligasystem-Sieger (freigestellte 3D-Pokale)
// Angezeigt auf der Account-Seite (ManagerHeroCard) und im Manager-Profil.
// ============================================================================

export const MANAGER_TROPHIES = [
  {
    id: 's1-liga1',
    kickbaseId: '3606931',
    managerName: 'Esel',
    title: 'Meister Liga 1',
    shortLabel: 'Liga 1 · S1',
    season: 'Season 1',
    accent: '#eab308',
    image: '/tcg/cutout-liga1.png',
  },
  {
    id: 's1-liga2',
    kickbaseId: '3792325',
    managerName: 'Stomping Tantrum',
    title: 'Meister Liga 2',
    shortLabel: 'Liga 2 · S1',
    season: 'Season 1',
    accent: '#ff5c3e',
    image: '/tcg/cutout-liga2.png',
  },
  {
    id: 's1-liga3',
    kickbaseId: '3646277',
    managerName: 'Geißbock',
    title: 'Meister Liga 3',
    shortLabel: 'Liga 3 · S1',
    season: 'Season 1',
    accent: '#22c55e',
    image: '/tcg/cutout-liga3.png',
  },
  {
    id: 's1-pokal',
    kickbaseId: '1630703',
    managerName: 'Ansgar Trinkmann',
    title: 'Pokalsieger',
    shortLabel: 'Pokal · S1',
    season: 'Season 1',
    accent: '#a855f7',
    image: '/tcg/cutout-pokal.png',
  },
];

export function getManagerTrophies(kickbaseId, managerName) {
  const idStr = kickbaseId != null ? String(kickbaseId).trim() : '';
  const nameNorm = managerName ? String(managerName).trim().toLowerCase() : '';
  if (!idStr && !nameNorm) return [];
  return MANAGER_TROPHIES.filter(
    (t) =>
      (idStr && t.kickbaseId === idStr) ||
      (nameNorm && t.managerName.toLowerCase() === nameNorm)
  );
}
