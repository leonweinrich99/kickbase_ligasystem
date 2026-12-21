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

export default function FifaManagerCard({ rating, photoURL, variant = 'default' }) {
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

  // Exklusive "Player of the Year"-Sonderkarte (Royal Sapphire Blue + 24K Molten Gold)
  // fuer das Hinrunde Wrapped Finale.
  if (isPoty) {
    return (
      <div className="w-full flex justify-center py-2">
        <div
          className="relative"
          style={{
            width: 'min(340px, calc(100vw - 2rem))',
            aspectRatio: `${PRISM_W} / ${PRISM_H}`,
            filter:
              'drop-shadow(0 0 18px rgba(245, 200, 76, 0.5)) drop-shadow(0 12px 32px rgba(29, 78, 216, 0.48))',
          }}
        >
          <svg
            viewBox={`0 0 ${PRISM_W} ${PRISM_H}`}
            className="w-full h-full block"
            style={{ fontFamily: "'Inter', system-ui, -apple-system, sans-serif" }}
          >
            <defs>
              {/* Tiefer Royal-Sapphire-Kartenkoerper */}
              <linearGradient id={`poty-bg-${uid}`} x1="8%" y1="0%" x2="92%" y2="100%">
                <stop offset="0%" stopColor="#071236" />
                <stop offset="28%" stopColor="#122d7a" />
                <stop offset="52%" stopColor="#0a1b52" />
                <stop offset="78%" stopColor="#173896" />
                <stop offset="100%" stopColor="#050b24" />
              </linearGradient>

              {/* Elektrisch-blauer Spotlight hinter Portrait & Wappen */}
              <radialGradient id={`poty-glow-${uid}`} cx="62%" cy="32%" r="54%">
                <stop offset="0%" stopColor="#3b82f6" stopOpacity="0.62" />
                <stop offset="45%" stopColor="#1d4ed8" stopOpacity="0.26" />
                <stop offset="100%" stopColor="#050b24" stopOpacity="0" />
              </radialGradient>

              {/* Goldener Sonnenstrahl-Schimmer im oberen Zentrum */}
              <radialGradient id={`poty-gold-aura-${uid}`} cx="50%" cy="22%" r="48%">
                <stop offset="0%" stopColor="#ffe58f" stopOpacity="0.32" />
                <stop offset="55%" stopColor="#f4c542" stopOpacity="0.09" />
                <stop offset="100%" stopColor="#f4c542" stopOpacity="0" />
              </radialGradient>

              {/* 24K Molten-Gold-Verlauf fuer Rahmen, Score & Ornamente */}
              <linearGradient id={`poty-gold-${uid}`} x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" stopColor="#fff6c8" />
                <stop offset="22%" stopColor="#f7cc54" />
                <stop offset="46%" stopColor="#b97d10" />
                <stop offset="68%" stopColor="#ffe794" />
                <stop offset="86%" stopColor="#c88a14" />
                <stop offset="100%" stopColor="#fff3b8" />
              </linearGradient>

              {/* Vertikaler Gold-Verlauf fuer Score-Ziffer */}
              <linearGradient id={`poty-score-${uid}`} x1="0%" y1="0%" x2="0%" y2="100%">
                <stop offset="0%" stopColor="#fff9db" />
                <stop offset="45%" stopColor="#f8cf58" />
                <stop offset="100%" stopColor="#c98b14" />
              </linearGradient>

              {/* Dunkles Royal-Gold-Namensband */}
              <linearGradient id={`poty-band-${uid}`} x1="0%" y1="0%" x2="100%" y2="0%">
                <stop offset="0%" stopColor="#07102e" />
                <stop offset="22%" stopColor="#102561" />
                <stop offset="50%" stopColor="#173380" />
                <stop offset="78%" stopColor="#102561" />
                <stop offset="100%" stopColor="#07102e" />
              </linearGradient>

              {/* Goldener horizontaler Rahmen-Glanz */}
              <linearGradient id={`poty-gold-h-${uid}`} x1="0%" y1="0%" x2="100%" y2="0%">
                <stop offset="0%" stopColor="#9e6b0c" />
                <stop offset="22%" stopColor="#ffe89e" />
                <stop offset="50%" stopColor="#f5c443" />
                <stop offset="78%" stopColor="#ffe89e" />
                <stop offset="100%" stopColor="#9e6b0c" />
              </linearGradient>

              {/* Diagonaler holografischer Glanzstreifen */}
              <linearGradient id={`poty-glint-${uid}`} x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="26%" stopColor="#ffffff" stopOpacity="0" />
                <stop offset="44%" stopColor="#93c5fd" stopOpacity="0.14" />
                <stop offset="50%" stopColor="#fff6cc" stopOpacity="0.24" />
                <stop offset="56%" stopColor="#60a5fa" stopOpacity="0.12" />
                <stop offset="72%" stopColor="#ffffff" stopOpacity="0" />
              </linearGradient>

              {/* Weicher unterer Portrait-Fade ins Namensband */}
              <linearGradient id={`poty-portrait-fade-${uid}`} x1="0%" y1="0%" x2="0%" y2="100%">
                <stop offset="68%" stopColor="#0a1847" stopOpacity="0" />
                <stop offset="100%" stopColor="#081236" stopOpacity="0.92" />
              </linearGradient>

              {/* Subtiles Diamant-Gitter im Hintergrund */}
              <pattern id={`poty-grid-${uid}`} width="24" height="24" patternUnits="userSpaceOnUse">
                <path d="M 12 0 L 24 12 L 12 24 L 0 12 Z" fill="none" stroke="#93c5fd" strokeOpacity="0.09" strokeWidth="0.7" />
              </pattern>

              <clipPath id={`clip-poty-${uid}`}>
                <path d={PRISM_CARD_PATH} />
              </clipPath>
              <clipPath id={`clip-poty-portrait-${uid}`}>
                <path d={PRISM_PORTRAIT_PATH} />
              </clipPath>
            </defs>

            <g clipPath={`url(#clip-poty-${uid})`}>
              {/* 1. Grundflaeche Royal Sapphire + Spotlights */}
              <path d={PRISM_CARD_PATH} fill={`url(#poty-bg-${uid})`} />
              <rect x="0" y="0" width={PRISM_W} height={PRISM_H} fill={`url(#poty-glow-${uid})`} />
              <rect x="0" y="0" width={PRISM_W} height={PRISM_H} fill={`url(#poty-gold-aura-${uid})`} />
              <rect x="0" y="0" width={PRISM_W} height={PRISM_H} fill={`url(#poty-grid-${uid})`} />

              {/* 2. Ikonische POTY/TOTY-Kristallfacetten & goldene Lichtstrahlen */}
              <polygon points="24,24 198,24 124,248 24,174" fill="#3b82f6" opacity="0.16" />
              <polygon points="198,24 316,24 316,204 140,248" fill="#60a5fa" opacity="0.09" />
              <polygon points="24,296 170,248 316,296 316,466 24,466" fill="#04091e" opacity="0.44" />
              <polygon points="24,352 170,308 316,352 316,466 24,466" fill="#1d4ed8" opacity="0.14" />

              {/* Goldene Sunburst-Strahlen vom oberen Zentrum */}
              <g opacity="0.22">
                <polygon points="170,148 72,24 110,24" fill={`url(#poty-gold-${uid})`} />
                <polygon points="170,148 230,24 268,24" fill={`url(#poty-gold-${uid})`} />
                <polygon points="170,148 316,74 316,112" fill={`url(#poty-gold-${uid})`} />
                <polygon points="170,148 24,84 24,116" fill={`url(#poty-gold-${uid})`} />
              </g>

              {/* Symmetrische goldene Seiten-Filigran-Fluegel (POTY-Signatur) */}
              <g fill="none" stroke={`url(#poty-gold-${uid})`} strokeOpacity="0.6">
                <polyline points="35,96 47,108 47,232 35,244" strokeWidth="1.3" />
                <polyline points="305,96 293,108 293,232 305,244" strokeWidth="1.3" />
                <polyline points="37,310 47,320 47,398 76,427" strokeWidth="1.2" />
                <polyline points="303,310 293,320 293,398 264,427" strokeWidth="1.2" />
              </g>

              {/* Dezente goldene Funken/Sterne im oberen Saphir-Feld */}
              <g fill="#fff2b2">
                <polygon points="52,66 53.5,70 57.5,71.5 53.5,73 52,77 50.5,73 46.5,71.5 50.5,70" opacity="0.85" />
                <polygon points="288,74 289.2,77.2 292.4,78.4 289.2,79.6 288,82.8 286.8,79.6 283.6,78.4 286.8,77.2" opacity="0.75" />
                <polygon points="132,126 133,128.5 135.5,129.5 133,130.5 132,133 131,130.5 128.5,129.5 131,128.5" opacity="0.7" />
                <circle cx="118" cy="68" r="1.3" opacity="0.7" />
                <circle cx="298" cy="146" r="1.2" opacity="0.6" />
                <circle cx="44" cy="198" r="1.4" opacity="0.6" />
                <circle cx="136" cy="216" r="1.1" opacity="0.55" />
                <circle cx="276" cy="414" r="1.3" opacity="0.5" />
                <circle cx="64" cy="414" r="1.3" opacity="0.5" />
              </g>

              {/* 3. Obere POTY-Kronen-Leiste */}
              <g>
                <line x1="66" y1="45" x2="104" y2="45" stroke={`url(#poty-gold-h-${uid})`} strokeOpacity="0.75" strokeWidth="1" />
                <line x1="236" y1="45" x2="274" y2="45" stroke={`url(#poty-gold-h-${uid})`} strokeOpacity="0.75" strokeWidth="1" />
                <polygon points="109,45 112,42 115,45 112,48" fill="#ffe694" />
                <polygon points="225,45 228,42 231,45 228,48" fill="#ffe694" />
                <text
                  x="170"
                  y="45.5"
                  textAnchor="middle"
                  dominantBaseline="central"
                  fontSize="8.3"
                  fontWeight="900"
                  letterSpacing="2.3"
                  fill="#ffe89c"
                >
                  PLAYER OF THE YEAR
                </text>
              </g>

              {/* 4. Links oben: Gesamtscore in 24K Gold + Ligasystem-Wappen */}
              <text
                x="88"
                y="107"
                textAnchor="middle"
                dominantBaseline="central"
                fontSize="54"
                fontWeight="900"
                letterSpacing="-2"
                fill="#04091e"
                opacity="0.65"
                transform="translate(0, 2.5)"
              >
                {rating.score}
              </text>
              <text
                x="88"
                y="107"
                textAnchor="middle"
                dominantBaseline="central"
                fontSize="54"
                fontWeight="900"
                letterSpacing="-2"
                fill={`url(#poty-score-${uid})`}
              >
                {rating.score}
              </text>
              <text
                x="88"
                y="138"
                textAnchor="middle"
                dominantBaseline="central"
                fontSize="9"
                fontWeight="900"
                letterSpacing="2.6"
                fill="#f4c542"
              >
                POTY
              </text>
              <line x1="60" y1="150" x2="116" y2="150" stroke={`url(#poty-gold-h-${uid})`} strokeOpacity="0.85" strokeWidth="1.2" />
              <circle cx="88" cy="189" r="30" fill="#1d4ed8" opacity="0.22" />
              <image href={ligaLogo} x="60" y="161" width="56" height="56" preserveAspectRatio="xMidYMid meet" />

              {/* 5. Rechts oben: Manager-Portrait mit goldenem Rahmen-Akzent & weichem Verlauf */}
              {photoUrl ? (
                <g clipPath={`url(#clip-poty-portrait-${uid})`}>
                  <path d={PRISM_PORTRAIT_PATH} fill="#0c1d52" opacity="0.55" />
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
                  <path d={PRISM_PORTRAIT_PATH} fill="#0a194a" opacity="0.68" />
                  <text
                    x="218"
                    y="156"
                    textAnchor="middle"
                    dominantBaseline="central"
                    fontSize="66"
                    fontWeight="800"
                    fill={`url(#poty-score-${uid})`}
                    opacity="0.72"
                  >
                    {rating.name?.charAt(0)?.toUpperCase() || '?'}
                  </text>
                </>
              )}
              <path
                d={PRISM_PORTRAIT_PATH}
                fill="none"
                stroke={`url(#poty-gold-${uid})`}
                strokeOpacity="0.48"
                strokeWidth="1.15"
              />

              {/* 6. Namensleiste in Royal-Navy + doppeltem 24K-Gold-Rahmen */}
              <rect x="24" y="248" width="292" height="48" fill={`url(#poty-band-${uid})`} />
              <line x1="24" y1="248.5" x2="316" y2="248.5" stroke={`url(#poty-gold-h-${uid})`} strokeWidth="2" />
              <line x1="24" y1="295.5" x2="316" y2="295.5" stroke={`url(#poty-gold-h-${uid})`} strokeWidth="2" />
              <polygon points="40,272 44,268 48,272 44,276" fill="#f4c542" opacity="0.85" />
              <polygon points="292,272 296,268 300,272 296,276" fill="#f4c542" opacity="0.85" />
              <text
                x="170"
                y="273"
                textAnchor="middle"
                dominantBaseline="central"
                fontSize={prismNameFontSize}
                fontWeight="900"
                letterSpacing="1.6"
                fill="#fff9e6"
              >
                {rating.name?.toUpperCase()}
              </text>

              {/* 7. Goldene Trennlinien & Diamant-Knoten ueber den Statistiken */}
              <line x1="60" y1="303" x2="280" y2="303" stroke={`url(#poty-gold-h-${uid})`} strokeOpacity="0.55" strokeWidth="1" />
              <polygon points="170,299.5 173.5,303 170,306.5 166.5,303" fill="#ffe694" />
              <line x1="170" y1="312" x2="170" y2="404" stroke={`url(#poty-gold-${uid})`} strokeOpacity="0.55" strokeWidth="1.2" />

              {/* Statistiken links (Spieltag): KAD / PKT / KON */}
              {[['KAD', rating.kad], ['PKT', rating.pkt], ['KON', rating.kon]].map(([label, value], i) => (
                <text key={label} x="72" y={PRISM_STAT_ROW_Y[i]} textAnchor="start" dominantBaseline="central" fill="#ffffff">
                  <tspan fontSize="23.5" fontWeight="900" letterSpacing="-0.4">{value}</tspan>
                  <tspan dx="8" fontSize="13" fontWeight="800" letterSpacing="1.4" fill="#f4c542">{label}</tspan>
                </text>
              ))}

              {/* Statistiken rechts (Management): PRO / EFF / DIS */}
              {[['PRO', rating.pro], ['EFF', rating.eff], ['DIS', rating.dis]].map(([label, value], i) => (
                <text key={label} x="198" y={PRISM_STAT_ROW_Y[i]} textAnchor="start" dominantBaseline="central" fill="#ffffff">
                  <tspan fontSize="23.5" fontWeight="900" letterSpacing="-0.4">{value}</tspan>
                  <tspan dx="8" fontSize="13" fontWeight="800" letterSpacing="1.4" fill="#f4c542">{label}</tspan>
                </text>
              ))}

              {/* 8. Goldene Lorbeer-/Flanken-Akzente + Hexagon-Ball-Emblem unten */}
              <line x1="118" y1="434" x2="148" y2="434" stroke={`url(#poty-gold-h-${uid})`} strokeOpacity="0.6" strokeWidth="1" />
              <line x1="192" y1="434" x2="222" y2="434" stroke={`url(#poty-gold-h-${uid})`} strokeOpacity="0.6" strokeWidth="1" />
              <PrismHexBallGlyph cx={170} cy={434} color="#f6cc55" />

              {/* Holografischer Glanzstreifen ueber die gesamte Karte */}
              <rect x="0" y="0" width={PRISM_W} height={PRISM_H} fill={`url(#poty-glint-${uid})`} />
            </g>

            {/* Doppelter 24K-Gold-Rahmen (innerer feiner Lichtrahmen + massiver Aussenrahmen) */}
            <path
              d={PRISM_INNER_PATH}
              fill="none"
              stroke={`url(#poty-gold-${uid})`}
              strokeOpacity="0.62"
              strokeWidth="1.25"
              strokeLinejoin="miter"
            />
            <path
              d={PRISM_CARD_PATH}
              fill="none"
              stroke={`url(#poty-gold-${uid})`}
              strokeWidth="3.8"
              strokeLinejoin="miter"
            />
            <path
              d={PRISM_CARD_PATH}
              fill="none"
              stroke="#fff8d6"
              strokeOpacity="0.45"
              strokeWidth="0.9"
              strokeLinejoin="miter"
            />
          </svg>
        </div>
      </div>
    );
  }

  if (isOctagonUI) {
    return (
      <div className="w-full flex justify-center py-2">
        <div
          className="relative"
          style={{
            width: 'min(340px, calc(100vw - 2rem))',
            aspectRatio: `${PRISM_W} / ${PRISM_H}`,
            filter: isElite ? 'drop-shadow(0 0 16px rgba(244, 197, 66, 0.65))' : undefined,
          }}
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
