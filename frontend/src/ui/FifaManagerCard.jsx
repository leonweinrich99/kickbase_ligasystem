import { useId, useState } from 'react';
import { useManagerImages } from '../useManagerImages';
import ligaLogo from '../assets/logo.png';
import { isOctagonUI } from './shapeTheme';

// Pixelgenaue FIFA/FC-Karten-Optik fuer das Manager Rating, umgesetzt als
// einzelnes SVG mit viewBox="0 0 484 632" - alle Koordinaten entsprechen 1:1
// der vorgegebenen Design-Spezifikation (Schild-Kontur, Namensband, Stats-
// Zeilen etc.), Skalierung passiert automatisch ueber die SVG-viewBox statt
// manueller px/%-Umrechnung.
//
// Slot-Zuordnung (Absprache siehe ManagerRatingPage-Historie):
// - rating        -> Gesamtscore
// - nationalityFlag -> unser Liga-Logo (ersetzt die Laenderflagge, kein
//   zusaetzliches Liga-Kuerzel als Text mehr - nur das Logo)
// - clubLogo      -> entfaellt (kein Vereinswappen-Aequivalent vorhanden)
// - playerImage   -> Manager-Profilbild (Kickbase-Bild > App-Profilbild > Buchstabe)
// - 6 Statistiken -> KAD/PKT/KON (links: Spieltag), PRO/EFF/DIS (rechts: Management)
// - bottomLogo    -> kleiner Ball statt Fussballschuh

const CARD_W = 484;
const CARD_H = 632;

// Metallic Prism v2 (Oktagon-Sammelkarten-Optik fuer das Oktagon-UI-Theme)
const PRISM_W = 340;
const PRISM_H = 490;
const PRISM_CARD_PATH = 'M 54,24 L 286,24 L 316,54 L 316,416 L 266,466 L 74,466 L 24,416 L 24,54 Z';
const PRISM_INNER_PATH = 'M 60,33 L 280,33 L 307,60 L 307,410 L 260,457 L 80,457 L 33,410 L 33,60 Z';
const PRISM_PORTRAIT_PATH = 'M 152,62 L 284,62 L 292,70 L 292,248 L 144,248 L 144,70 Z';
const PRISM_STAT_ROW_Y = [324, 356, 388];

// Exakte Aussenkontur laut Vorgabe (Schild-/Wappen-Form mit Einbuchtungen
// oben und Spitze unten).
const SHIELD_PATH = `
  M 104 64
  C 151 42, 207 36, 244 37
  C 294 37, 342 43, 378 66
  C 380 78, 380 87, 388 96
  C 397 105, 410 111, 426 113
  L 427 530
  C 427 550, 417 563, 400 570
  C 370 583, 332 588, 300 594
  C 278 598, 259 604, 243 628
  C 226 604, 207 598, 184 594
  C 150 589, 113 583, 84 570
  C 67 562, 57 549, 57 530
  L 57 113
  C 74 112, 88 106, 97 96
  C 104 88, 103 76, 104 64
  Z
`;

// Je Kartenstufe: Flaechen-Verlauf, Rahmenfarbe, Namensband-Verlauf +
// -Rahmen, sowie Text-/Sekundaertextfarbe - an echten FIFA-Karten orientiert.
const TIER_THEME = {
  bronze: {
    cardStops: [
      [0, '#e0935a'], [22, '#c06a35'], [50, '#8a4a22'], [78, '#c06a35'], [100, '#e0935a'],
    ],
    border: '#5c3115',
    bandStops: [[0, '#e3a06b'], [100, '#b4703a']],
    bandBorder: '#6b4420',
    text: '#4a2410',
    subtext: '#6b3a1a',
    divider: '#6b4420',
  },
  silver: {
    cardStops: [
      [0, '#f2f5f8'], [22, '#c7d1da'], [50, '#8f9aa6'], [78, '#c7d1da'], [100, '#f2f5f8'],
    ],
    border: '#5a6472',
    bandStops: [[0, '#f1f4f7'], [100, '#c4cdd6']],
    bandBorder: '#6b7480',
    text: '#2c333b',
    subtext: '#454e57',
    divider: '#6b7480',
  },
  gold: {
    cardStops: [
      [0, '#ffe694'], [22, '#f4c542'], [50, '#b8860b'], [78, '#f4c542'], [100, '#ffe694'],
    ],
    border: '#7a5a06',
    bandStops: [[0, '#e9c94e'], [100, '#d6b638']],
    bandBorder: '#8f711e',
    text: '#382313',
    subtext: '#4a2915',
    divider: '#8f711e',
  },
};

const STAT_ROW_Y = [458, 498, 538];

// Kleine Akzentfarbe je Kartenstufe - fuer UI-Elemente AUSSERHALB der Karte
// selbst (z.B. die Berechnungs-Erklaerkarten darunter), damit die Farbwelt
// konsistent bleibt, ohne das komplette TIER_THEME (Verlaeufe etc.) exportieren
// zu muessen.
const TIER_ACCENT = {
  bronze: '#c9793f',
  silver: '#9aa4ae',
  gold: '#e9c94e',
};

// Winziger, eigener Ball statt Fussballschuh (kein passendes Lucide-Icon
// vorhanden) - dezentes Pentagon-Muster in der Kartentextfarbe.
const BallGlyph = ({ cx, cy, r = 9, color }) => (
  <g stroke={color} strokeWidth="1.3" strokeLinejoin="round" strokeLinecap="round" fill="none">
    <circle cx={cx} cy={cy} r={r} />
    <path
      d={`M ${cx} ${cy - r * 0.55} l ${r * 0.55} ${r * 0.4} l -${r * 0.2} ${r * 0.65} h -${r * 0.7} l -${r * 0.2} -${r * 0.65} Z`}
    />
  </g>
);

// Facettiertes Hexagon-Ball-Emblem fuer die Metallic-Prism-Karte
const PrismHexBallGlyph = ({ cx, cy, color }) => (
  <g transform={`translate(${cx}, ${cy})`}>
    <polygon
      points="0,-11 9.5,-5.5 9.5,5.5 0,11 -9.5,5.5 -9.5,-5.5"
      fill="none"
      stroke={color}
      strokeWidth="1.55"
      strokeLinejoin="miter"
    />
    <polygon points="0,-5.4 5.1,-1.7 3.2,4.4 -3.2,4.4 -5.1,-1.7" fill={color} />
    <line x1="0" y1="-5.4" x2="0" y2="-11" stroke={color} strokeWidth="1.1" />
    <line x1="5.1" y1="-1.7" x2="9.5" y2="-3.2" stroke={color} strokeWidth="1.1" />
    <line x1="3.2" y1="4.4" x2="6.4" y2="7.6" stroke={color} strokeWidth="1.1" />
    <line x1="-3.2" y1="4.4" x2="-6.4" y2="7.6" stroke={color} strokeWidth="1.1" />
    <line x1="-5.1" y1="-1.7" x2="-9.5" y2="-3.2" stroke={color} strokeWidth="1.1" />
  </g>
);

export default function FifaManagerCard({ rating, photoURL, variant = 'default', fitContainer = false }) {
  const isPoty = variant === 'poty';
  const theme = TIER_THEME[rating.cardTier] || TIER_THEME.bronze;
  const uid = useId().replace(/[:]/g, '');
  const images = useManagerImages();
  const [photoFailed, setPhotoFailed] = useState(false);
  // Prioritaet wie beim normalen ManagerAvatar: echtes Kickbase-Profilbild
  // (ueber alle Kickbase-Accounts eingesammelt) > eigenes App-Profilbild
  // (photoURL, nur fuer den eingeloggten Account selbst verfuegbar) > Buchstabe.
  const photoUrl = !photoFailed ? (images[rating.name] || photoURL || null) : null;

  // Elite-Manager (oberste der 5 zugrundeliegenden Stufen) bekommen einen
  // dezenten goldenen Glow um die Karte, statt eine eigene 4. Kartenfarbe.
  const isElite = rating.level === 'Elite';

  // Sicherheitsnetz fuer sehr lange, leerzeichenlose Kickbase-Namen: das
  // Namensband ist knapp 76% der Kartenbreite breit, bei ~19 Zeichen wird es
  // eng - lieber etwas kleinere Schrift als ein am Kartenrand abgeschnittener
  // Name (SVG-Text bricht nicht automatisch um).
  const nameLength = rating.name?.length || 0;
  const nameFontSize = nameLength > 18 ? 22 : nameLength > 14 ? 29 : 34;
  const prismNameFontSize = nameLength > 18 ? 16 : nameLength > 14 ? 20 : 24;

  // Minimalistische "Player of the Year"-Sonderkarte (Royal Sapphire Blue + 24K Champagner-Gold)
  // exklusiv fuer das Hinrunde Wrapped & das Sammelalbum.
  if (isPoty) {
    return (
      <div className={fitContainer ? 'w-full h-full flex items-center justify-center' : 'w-full flex justify-center py-2'}>
        <div
          className="relative"
          style={
            fitContainer
              ? { width: '100%', height: '100%' }
              : {
                  width: 'min(340px, calc(100vw - 2rem))',
                  aspectRatio: `${PRISM_W} / ${PRISM_H}`,
                }
          }
        >
          <svg
            viewBox={`0 0 ${PRISM_W} ${PRISM_H}`}
            className="w-full h-full block"
            style={{ fontFamily: "'Inter', system-ui, -apple-system, sans-serif" }}
          >
            <defs>
              {/* Ruhiger, tiefer Royal-Sapphire-Satin-Verlauf */}
              <linearGradient id={`poty-bg-${uid}`} x1="12%" y1="0%" x2="88%" y2="100%">
                <stop offset="0%" stopColor="#071130" />
                <stop offset="42%" stopColor="#122b72" />
                <stop offset="76%" stopColor="#0b1c50" />
                <stop offset="100%" stopColor="#050b21" />
              </linearGradient>

              {/* Sanfter blauer Lichtakzent hinter dem Portrait */}
              <radialGradient id={`poty-glow-${uid}`} cx="64%" cy="32%" r="52%">
                <stop offset="0%" stopColor="#3b82f6" stopOpacity="0.42" />
                <stop offset="55%" stopColor="#1d4ed8" stopOpacity="0.14" />
                <stop offset="100%" stopColor="#050b21" stopOpacity="0" />
              </radialGradient>

              {/* Edler 24K-Champagner-Gold-Verlauf */}
              <linearGradient id={`poty-gold-${uid}`} x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" stopColor="#fff3bd" />
                <stop offset="30%" stopColor="#f0c24b" />
                <stop offset="65%" stopColor="#c28918" />
                <stop offset="100%" stopColor="#fae084" />
              </linearGradient>

              <linearGradient id={`poty-score-${uid}`} x1="0%" y1="0%" x2="0%" y2="100%">
                <stop offset="0%" stopColor="#fff9db" />
                <stop offset="50%" stopColor="#f4c74e" />
                <stop offset="100%" stopColor="#c58b18" />
              </linearGradient>

              <linearGradient id={`poty-band-${uid}`} x1="0%" y1="0%" x2="100%" y2="0%">
                <stop offset="0%" stopColor="#060e26" />
                <stop offset="50%" stopColor="#122968" />
                <stop offset="100%" stopColor="#060e26" />
              </linearGradient>

              <linearGradient id={`poty-gold-h-${uid}`} x1="0%" y1="0%" x2="100%" y2="0%">
                <stop offset="0%" stopColor="#9c6c12" />
                <stop offset="50%" stopColor="#f9dd86" />
                <stop offset="100%" stopColor="#9c6c12" />
              </linearGradient>

              {/* Zarter diagonaler Seiden-Glanz */}
              <linearGradient id={`poty-glint-${uid}`} x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="32%" stopColor="#ffffff" stopOpacity="0" />
                <stop offset="50%" stopColor="#fff7d6" stopOpacity="0.14" />
                <stop offset="68%" stopColor="#ffffff" stopOpacity="0" />
              </linearGradient>

              {/* Weicher Portrait-Uebergang ins Namensband */}
              <linearGradient id={`poty-portrait-fade-${uid}`} x1="0%" y1="0%" x2="0%" y2="100%">
                <stop offset="70%" stopColor="#081438" stopOpacity="0" />
                <stop offset="100%" stopColor="#07102c" stopOpacity="0.9" />
              </linearGradient>

              <clipPath id={`clip-poty-${uid}`}>
                <path d={PRISM_CARD_PATH} />
              </clipPath>
              <clipPath id={`clip-poty-portrait-${uid}`}>
                <path d={PRISM_PORTRAIT_PATH} />
              </clipPath>
            </defs>

            <g clipPath={`url(#clip-poty-${uid})`}>
              {/* 1. Ruhige Royal-Sapphire-Grundflaeche + 2 dezente Kristall-Facetten */}
              <path d={PRISM_CARD_PATH} fill={`url(#poty-bg-${uid})`} />
              <rect x="0" y="0" width={PRISM_W} height={PRISM_H} fill={`url(#poty-glow-${uid})`} />
              <polygon points="24,24 196,24 120,248 24,178" fill="#60a5fa" opacity="0.08" />
              <polygon points="24,296 316,296 316,466 24,466" fill="#030718" opacity="0.34" />

              {/* 2. Dezente Kopfzeile: PLAYER OF THE YEAR */}
              <text
                x="170"
                y="45"
                textAnchor="middle"
                dominantBaseline="central"
                fontSize="8.2"
                fontWeight="800"
                letterSpacing="2.6"
                fill="#e9c462"
              >
                PLAYER OF THE YEAR
              </text>

              {/* 3. Links oben: Gesamtscore in Gold + Ligasystem-Logo */}
              <text
                x="88"
                y="106"
                textAnchor="middle"
                dominantBaseline="central"
                fontSize="53"
                fontWeight="900"
                letterSpacing="-2"
                fill={`url(#poty-score-${uid})`}
              >
                {rating.score}
              </text>
              <text
                x="88"
                y="137"
                textAnchor="middle"
                dominantBaseline="central"
                fontSize="8.5"
                fontWeight="800"
                letterSpacing="2.6"
                fill="#e9c462"
                opacity="0.9"
              >
                POTY
              </text>
              <line x1="64" y1="149" x2="112" y2="149" stroke="#e9c462" strokeOpacity="0.45" strokeWidth="1" />
              <image href={ligaLogo} x="61" y="162" width="54" height="54" preserveAspectRatio="xMidYMid meet" />

              {/* 4. Rechts oben: Manager-Portrait */}
              {photoUrl ? (
                <g clipPath={`url(#clip-poty-portrait-${uid})`}>
                  <image
                    href={photoUrl}
                    x="144"
                    y="62"
                    width="148"
                    height="186"
                    preserveAspectRatio="xMidYMin slice"
                    onError={() => setPhotoFailed(true)}
                  />
                  <rect x="144" y="62" width="148" height="186" fill={`url(#poty-portrait-fade-${uid})`} />
                </g>
              ) : (
                <>
                  <path d={PRISM_PORTRAIT_PATH} fill="#08153c" opacity="0.6" />
                  <text
                    x="218"
                    y="156"
                    textAnchor="middle"
                    dominantBaseline="central"
                    fontSize="64"
                    fontWeight="800"
                    fill={`url(#poty-score-${uid})`}
                    opacity="0.65"
                  >
                    {rating.name?.charAt(0)?.toUpperCase() || '?'}
                  </text>
                </>
              )}

              {/* 5. Schlichtes Royal-Navy-Namensband mit feinen Gold-Linien */}
              <rect x="24" y="248" width="292" height="48" fill={`url(#poty-band-${uid})`} />
              <line x1="24" y1="248.5" x2="316" y2="248.5" stroke={`url(#poty-gold-h-${uid})`} strokeOpacity="0.88" strokeWidth="1.25" />
              <line x1="24" y1="295.5" x2="316" y2="295.5" stroke={`url(#poty-gold-h-${uid})`} strokeOpacity="0.88" strokeWidth="1.25" />
              <text
                x="170"
                y="273"
                textAnchor="middle"
                dominantBaseline="central"
                fontSize={prismNameFontSize}
                fontWeight="900"
                letterSpacing="1.5"
                fill="#fff9e8"
              >
                {rating.name?.toUpperCase()}
              </text>

              {/* 6. Minimalistische Stat-Trennlinie */}
              <line x1="170" y1="312" x2="170" y2="404" stroke="#e9c462" strokeOpacity="0.32" strokeWidth="1" />

              {/* Statistiken links (Spieltag): KAD / PKT / KON */}
              {[['KAD', rating.kad], ['PKT', rating.pkt], ['KON', rating.kon]].map(([label, value], i) => (
                <text key={label} x="72" y={PRISM_STAT_ROW_Y[i]} textAnchor="start" dominantBaseline="central" fill="#ffffff">
                  <tspan fontSize="23" fontWeight="900" letterSpacing="-0.4">{value}</tspan>
                  <tspan dx="8" fontSize="13" fontWeight="800" letterSpacing="1.3" fill="#e9c462">{label}</tspan>
                </text>
              ))}

              {/* Statistiken rechts (Management): PRO / EFF / DIS */}
              {[['PRO', rating.pro], ['EFF', rating.eff], ['DIS', rating.dis]].map(([label, value], i) => (
                <text key={label} x="198" y={PRISM_STAT_ROW_Y[i]} textAnchor="start" dominantBaseline="central" fill="#ffffff">
                  <tspan fontSize="23" fontWeight="900" letterSpacing="-0.4">{value}</tspan>
                  <tspan dx="8" fontSize="13" fontWeight="800" letterSpacing="1.3" fill="#e9c462">{label}</tspan>
                </text>
              ))}

              {/* 7. Dezentes goldenes Hexagon-Ball-Emblem unten */}
              <PrismHexBallGlyph cx={170} cy={434} color="#e9c462" />

              {/* Zarter Seiden-Glanz */}
              <rect x="0" y="0" width={PRISM_W} height={PRISM_H} fill={`url(#poty-glint-${uid})`} />
            </g>

            {/* Klarer, edler 24K-Gold-Rahmen (ohne Überladung) */}
            <path
              d={PRISM_INNER_PATH}
              fill="none"
              stroke={`url(#poty-gold-${uid})`}
              strokeOpacity="0.38"
              strokeWidth="0.95"
              strokeLinejoin="miter"
            />
            <path
              d={PRISM_CARD_PATH}
              fill="none"
              stroke={`url(#poty-gold-${uid})`}
              strokeWidth="2.8"
              strokeLinejoin="miter"
            />
          </svg>
        </div>
      </div>
    );
  }

  if (isOctagonUI) {
    return (
      <div className={fitContainer ? 'w-full h-full flex items-center justify-center' : 'w-full flex justify-center py-2'}>
        <div
          className="relative"
          style={
            fitContainer
              ? {
                  width: '100%',
                  height: '100%',
                  filter: isElite ? 'drop-shadow(0 0 12px rgba(244, 197, 66, 0.55))' : undefined,
                }
              : {
                  width: 'min(340px, calc(100vw - 2rem))',
                  aspectRatio: `${PRISM_W} / ${PRISM_H}`,
                  filter: isElite ? 'drop-shadow(0 0 16px rgba(244, 197, 66, 0.65))' : undefined,
                }
          }
        >
          <svg
            viewBox={`0 0 ${PRISM_W} ${PRISM_H}`}
            className="w-full h-full block"
            style={{ fontFamily: "'Inter', system-ui, -apple-system, sans-serif" }}
          >
            <defs>
              <linearGradient id={`grad-card-${uid}`} x1="0%" y1="0%" x2="65%" y2="100%">
                {theme.cardStops.map(([offset, color]) => (
                  <stop key={offset} offset={`${offset}%`} stopColor={color} />
                ))}
              </linearGradient>
              <linearGradient id={`grad-band-${uid}`} x1="0%" y1="0%" x2="0%" y2="100%">
                {theme.bandStops.map(([offset, color]) => (
                  <stop key={offset} offset={`${offset}%`} stopColor={color} />
                ))}
              </linearGradient>
              <linearGradient id={`grad-glint-${uid}`} x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="34%" stopColor="#fff" stopOpacity="0" />
                <stop offset="48%" stopColor="#fff" stopOpacity="0.42" />
                <stop offset="62%" stopColor="#fff" stopOpacity="0" />
              </linearGradient>
              <pattern id={`pattern-dots-${uid}`} width="10" height="10" patternUnits="userSpaceOnUse">
                <circle cx="2" cy="2" r="0.55" fill="#fff" opacity="0.55" />
              </pattern>
              <clipPath id={`clip-prism-${uid}`}>
                <path d={PRISM_CARD_PATH} />
              </clipPath>
              <clipPath id={`clip-portrait-${uid}`}>
                <path d={PRISM_PORTRAIT_PATH} />
              </clipPath>
            </defs>

            <g clipPath={`url(#clip-prism-${uid})`}>
              {/* Metallische Grundflaeche */}
              <path d={PRISM_CARD_PATH} fill={`url(#grad-card-${uid})`} />

              {/* Low-Poly Prism-Facetten */}
              <polygon points="24,24 192,24 118,248 24,180" fill="#ffffff" opacity="0.14" />
              <polygon points="192,24 316,24 316,220 118,248" fill="#000000" opacity="0.08" />
              <polygon points="24,335 316,270 316,466 24,466" fill="#000000" opacity="0.07" />

              {/* Feines Muster + diagonaler Lichtglanz */}
              <rect x="0" y="0" width={PRISM_W} height={PRISM_H} fill={`url(#pattern-dots-${uid})`} opacity="0.14" />
              <rect x="0" y="0" width={PRISM_W} height={PRISM_H} fill={`url(#grad-glint-${uid})`} />

              {/* Links oben: Gesamtscore + Ligasystem-Logo */}
              <text
                x="86"
                y="96"
                textAnchor="middle"
                dominantBaseline="central"
                fontSize="52"
                fontWeight="800"
                letterSpacing="-1.8"
                fill={theme.text}
              >
                {rating.score}
              </text>
              <line x1="62" y1="130" x2="110" y2="130" stroke={theme.text} strokeOpacity="0.28" strokeWidth="1.4" />
              <image href={ligaLogo} x="58" y="144" width="56" height="56" preserveAspectRatio="xMidYMid meet" />

              {/* Rechts oben: Manager-Portrait im dezenten Chamfer-Ausschnitt */}
              {photoUrl ? (
                <g clipPath={`url(#clip-portrait-${uid})`}>
                  <image
                    href={photoUrl}
                    x="144"
                    y="62"
                    width="148"
                    height="186"
                    preserveAspectRatio="xMidYMin slice"
                    onError={() => setPhotoFailed(true)}
                  />
                </g>
              ) : (
                <>
                  <path d={PRISM_PORTRAIT_PATH} fill="#000000" opacity="0.1" />
                  <text
                    x="218"
                    y="156"
                    textAnchor="middle"
                    dominantBaseline="central"
                    fontSize="66"
                    fontWeight="700"
                    fill={theme.subtext}
                    opacity="0.52"
                  >
                    {rating.name?.charAt(0)?.toUpperCase() || '?'}
                  </text>
                </>
              )}

              {/* Namensleiste Ton-in-Ton metallisch wie in der bisherigen Karte */}
              <rect x="24" y="248" width="292" height="48" fill={`url(#grad-band-${uid})`} />
              <line x1="24" y1="248.5" x2="316" y2="248.5" stroke={theme.bandBorder} strokeWidth="1" />
              <line x1="24" y1="295.5" x2="316" y2="295.5" stroke={theme.bandBorder} strokeWidth="1" />
              <text
                x="170"
                y="273"
                textAnchor="middle"
                dominantBaseline="central"
                fontSize={prismNameFontSize}
                fontWeight="800"
                letterSpacing="1.4"
                fill={theme.subtext}
              >
                {rating.name?.toUpperCase()}
              </text>

              {/* Trennlinie ueber den Statistiken */}
              <line x1="62" y1="296" x2="278" y2="296" stroke={theme.text} strokeWidth="1.8" />

              {/* Vertikale Trennlinie zwischen den Stat-Spalten */}
              <line x1="170" y1="308" x2="170" y2="404" stroke={theme.divider} strokeOpacity="0.65" strokeWidth="1.1" />

              {/* Statistiken links (Spieltag): KAD / PKT / KON */}
              {[['KAD', rating.kad], ['PKT', rating.pkt], ['KON', rating.kon]].map(([label, value], i) => (
                <text key={label} x="72" y={PRISM_STAT_ROW_Y[i]} textAnchor="start" dominantBaseline="central" fill={theme.text}>
                  <tspan fontSize="23" fontWeight="800" letterSpacing="-0.4">{value}</tspan>
                  <tspan dx="8" fontSize="13.5" fontWeight="700" letterSpacing="1.2" fill={theme.subtext}>{label}</tspan>
                </text>
              ))}

              {/* Statistiken rechts (Management): PRO / EFF / DIS */}
              {[['PRO', rating.pro], ['EFF', rating.eff], ['DIS', rating.dis]].map(([label, value], i) => (
                <text key={label} x="198" y={PRISM_STAT_ROW_Y[i]} textAnchor="start" dominantBaseline="central" fill={theme.text}>
                  <tspan fontSize="23" fontWeight="800" letterSpacing="-0.4">{value}</tspan>
                  <tspan dx="8" fontSize="13.5" fontWeight="700" letterSpacing="1.2" fill={theme.subtext}>{label}</tspan>
                </text>
              ))}

              {/* Facettiertes Hexagon-Ball-Emblem unten */}
              <PrismHexBallGlyph cx={170} cy={434} color={theme.subtext} />
            </g>

            {/* Feiner innerer Lichtrahmen + scharfer Aussenrahmen */}
            <path d={PRISM_INNER_PATH} fill="none" stroke="#ffffff" strokeOpacity="0.34" strokeWidth="1" strokeLinejoin="miter" />
            <path d={PRISM_CARD_PATH} fill="none" stroke={theme.border} strokeWidth="2.6" strokeLinejoin="miter" />
          </svg>
        </div>
      </div>
    );
  }

  return (
    <div className="w-full flex justify-center py-2">
      <div
        className="relative"
        style={{
          width: 'min(340px, calc(100vw - 2rem))',
          aspectRatio: `${CARD_W} / ${CARD_H}`,
          filter: isElite ? 'drop-shadow(0 0 14px rgba(244, 197, 66, 0.65))' : undefined,
        }}
      >
        <svg viewBox={`0 0 ${CARD_W} ${CARD_H}`} className="w-full h-full block" style={{ fontFamily: "'Inter', system-ui, -apple-system, sans-serif" }}>
          <defs>
            <linearGradient id={`grad-card-${uid}`} x1="0%" y1="0%" x2="65%" y2="100%">
              {theme.cardStops.map(([offset, color]) => (
                <stop key={offset} offset={`${offset}%`} stopColor={color} />
              ))}
            </linearGradient>
            <linearGradient id={`grad-band-${uid}`} x1="0%" y1="0%" x2="0%" y2="100%">
              {theme.bandStops.map(([offset, color]) => (
                <stop key={offset} offset={`${offset}%`} stopColor={color} />
              ))}
            </linearGradient>
            <linearGradient id={`grad-glint-${uid}`} x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="35%" stopColor="#fff" stopOpacity="0" />
              <stop offset="48%" stopColor="#fff" stopOpacity="0.55" />
              <stop offset="62%" stopColor="#fff" stopOpacity="0" />
            </linearGradient>
            <pattern id={`pattern-dots-${uid}`} width="10" height="10" patternUnits="userSpaceOnUse">
              <circle cx="2" cy="2" r="0.6" fill="#fff" opacity="0.6" />
            </pattern>
            <clipPath id={`clip-shield-${uid}`}>
              <path d={SHIELD_PATH} />
            </clipPath>
          </defs>

          <g clipPath={`url(#clip-shield-${uid})`}>
            {/* Grundflaeche */}
            <path d={SHIELD_PATH} fill={`url(#grad-card-${uid})`} />
            {/* Musterschicht + Glanzstreifen */}
            <rect x="0" y="0" width={CARD_W} height={CARD_H} fill={`url(#pattern-dots-${uid})`} opacity="0.15" />
            <rect x="0" y="0" width={CARD_W} height={CARD_H} fill={`url(#grad-glint-${uid})`} />

            {/* Portrait */}
            {photoUrl ? (
              <image
                href={photoUrl}
                x="183" y="109" width="190" height="247"
                preserveAspectRatio="xMidYMin slice"
                onError={() => setPhotoFailed(true)}
              />
            ) : (
              <>
                <rect x="183" y="109" width="190" height="247" fill="#00000022" />
                <text x="278" y="232" textAnchor="middle" dominantBaseline="central" fontSize="81" fontWeight="600" fill={theme.subtext} opacity="0.5">
                  {rating.name?.charAt(0)?.toUpperCase() || '?'}
                </text>
              </>
            )}

            {/* Namensband */}
            <rect x="58" y="354" width="369" height="65" fill={`url(#grad-band-${uid})`} />
            <line x1="58" y1="354.5" x2="427" y2="354.5" stroke={theme.bandBorder} strokeWidth="1" />
            <line x1="58" y1="418.5" x2="427" y2="418.5" stroke={theme.bandBorder} strokeWidth="1" />
            <text x="242.5" y="388" textAnchor="middle" dominantBaseline="central" fontSize={nameFontSize} fontWeight="700" fill={theme.subtext}>
              {rating.name?.toUpperCase()}
            </text>

            {/* Gesamtscore */}
            <text x="131" y="118" textAnchor="middle" dominantBaseline="central" fontSize="52" fontWeight="600" fill={theme.text}>
              {rating.score}
            </text>

            {/* Liga-Logo (Nation-Slot) - ohne Liga-Kuerzel-Text darunter,
                dafuer etwas groesser und mittig unter dem Score */}
            <image href={ligaLogo} x="99" y="168" width="64" height="64" preserveAspectRatio="xMidYMid meet" />

            {/* Trennlinie ueber den Statistiken */}
            <line x1="101" y1="418" x2="383" y2="418" stroke={theme.text} strokeWidth="2" />

            {/* Statistiken links (Spieltag): KAD / PKT / KON */}
            {[['KAD', rating.kad], ['PKT', rating.pkt], ['KON', rating.kon]].map(([label, value], i) => (
              <text key={label} x="113" y={STAT_ROW_Y[i]} textAnchor="start" dominantBaseline="central" fill={theme.text}>
                <tspan fontSize="31" fontWeight="600">{value}</tspan>
                <tspan dx="9" fontSize="21" fontWeight="500" fill={theme.subtext}>{label}</tspan>
              </text>
            ))}

            {/* Statistiken rechts (Management): PRO / EFF / DIS */}
            {[['PRO', rating.pro], ['EFF', rating.eff], ['DIS', rating.dis]].map(([label, value], i) => (
              <text key={label} x="288" y={STAT_ROW_Y[i]} textAnchor="start" dominantBaseline="central" fill={theme.text}>
                <tspan fontSize="31" fontWeight="600">{value}</tspan>
                <tspan dx="9" fontSize="21" fontWeight="500" fill={theme.subtext}>{label}</tspan>
              </text>
            ))}

            {/* Vertikale Trennlinie zwischen den Stat-Spalten */}
            <line x1="247" y1="425" x2="247" y2="536" stroke={theme.divider} strokeWidth="1" />

            {/* Fusszeile: Ball statt Fussballschuh */}
            <BallGlyph cx="243" cy="577" r="9" color={theme.subtext} />
          </g>

          {/* Aussenkontur zuletzt gezeichnet, damit der Rahmen sauber ueber
              allen Layern (Foto, Band etc.) liegt */}
          <path d={SHIELD_PATH} fill="none" stroke={theme.border} strokeWidth="2" strokeLinejoin="round" />
        </svg>
      </div>
    </div>
  );
}

export { PRISM_CARD_PATH, SHIELD_PATH, TIER_ACCENT, TIER_THEME };
