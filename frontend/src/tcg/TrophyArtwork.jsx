import React from 'react';
import pokalLogo from '../assets/pokal_logo.png';
import ligaLogo from '../assets/logo.png';

/**
 * Trophäen- & Meisterschalen-Artworks exakt im geometrischen 2-Ton-Isometrie-Stil
 * von `logo.png` & `pokal_logo.png`:
 *  - Charakteristisches offenes Sechseck-Signet mit den feinen Kanten-Unterbrechungen
 *  - Klare isometrische 2-Ton-Blöcke (links hell, rechts abgedunkelt)
 *  - Exakte Liga-Farben (#0088e8 Liga 1, #ff6a00 Liga 2, #52c41a Liga 3) + echte Krone
 *  - Der Ligasystem-Pokal nutzt direkt euer echtes `pokal_logo.png`!
 */

// Exaktes offenes Hexagon-Signet (wie in logo.png & pokal_logo.png)
const BrokenHexCrest = ({ stroke = '#94a3b8' }) => (
  <g fill="none" stroke={stroke} strokeWidth="5.2" strokeLinecap="round" strokeLinejoin="round">
    {/* Obere Spitze (mit den beiden charakteristischen Lücken links & rechts der Spitze) */}
    <polyline points="84,26 110,11 136,26" />
    {/* Rechte Flanke */}
    <polyline points="148,33 196,61 196,134" />
    {/* Untere Spitze + linke untere Flanke */}
    <polyline points="196,149 196,161 110,210 24,161 24,149" />
    {/* Linke Flanke */}
    <polyline points="24,134 24,61 72,33" />
  </g>
);

// Exakte 3-Zacken-Krone im 2-Ton-Schnitt (wie oben auf logo.png & pokal_logo.png)
const KickbaseCrown = ({ light = '#0095f6', dark = '#0068b8', barColor, yOffset = 0 }) => (
  <g transform={`translate(0, ${yOffset})`}>
    {/* Linke helle Hälfte */}
    <polygon points="110,27 110,60 88,60 82,36 97,48" fill={light} />
    {/* Rechte dunkle Hälfte */}
    <polygon points="110,27 123,48 138,36 132,60 110,60" fill={dark} />
    {/* Charakteristischer Sockelbalken unter der Krone */}
    <rect x="88" y="64" width="22" height="5.5" fill={barColor || light} />
    <rect x="110" y="64" width="22" height="5.5" fill={barColor || dark} />
  </g>
);

const SCHALE_PALETTES = {
  liga1: {
    hexStroke: '#e2e8f0',
    // Liga-1-Blau & Meister-Gold im klaren 2-Ton-Blockstil
    rimTop: '#f8d568',
    rimLeft: '#eab308',
    rimRight: '#b88208',
    innerLeft: '#0096f6',
    innerRight: '#0066b3',
    stepTop: '#38b6ff',
    stepLeft: '#0088e8',
    stepRight: '#005b9e',
    gemLight: '#fff3b0',
    gemDark: '#eab308',
    crownLight: '#0096f6',
    crownDark: '#0062ad',
    tier: 1,
  },
  liga2: {
    hexStroke: '#cbd5e1',
    // Liga-2-Orange/Coral & Platin-Silber
    rimTop: '#f1f5f9',
    rimLeft: '#cbd5e1',
    rimRight: '#7e8da1',
    innerLeft: '#ff7d1a',
    innerRight: '#dc4500',
    stepTop: '#ff9233',
    stepLeft: '#ff6a00',
    stepRight: '#c93a00',
    gemLight: '#ffffff',
    gemDark: '#94a3b8',
    crownLight: '#ff7d1a',
    crownDark: '#d94300',
    tier: 2,
  },
  liga3: {
    hexStroke: '#cbd5e1',
    // Liga-3-Smaragdgrün & Bronze
    rimTop: '#f0c68c',
    rimLeft: '#d1924c',
    rimRight: '#8c5823',
    innerLeft: '#64d124',
    innerRight: '#299422',
    stepTop: '#7be038',
    stepLeft: '#4ec418',
    stepRight: '#207d1c',
    gemLight: '#fde6c4',
    gemDark: '#b87634',
    crownLight: '#64d124',
    crownDark: '#268a20',
    tier: 3,
  },
};

function MeisterschaleLogoSvg({ variant = 'liga1', className = '' }) {
  const p = SCHALE_PALETTES[variant] || SCHALE_PALETTES.liga1;

  return (
    <svg viewBox="0 0 220 222" className={className} role="img" aria-label={`Meisterschale ${variant}`}>
      {/* Äußeres offenes Sechseck-Signet – 1:1 wie logo.png */}
      <BrokenHexCrest stroke={p.hexStroke} />

      {/* Krone oben (identisch zu logo.png / pokal_logo.png) */}
      <KickbaseCrown light={p.crownLight} dark={p.crownDark} yOffset={-2} />

      {/* Plastische, geometrisch facettierte Meisterschale im 2-Ton-Isometrie-Stil */}
      {/* 1. Äußerer 8-eckiger Schalen-Rand (3D-Tiefe unten + helle/dunkle Facette) */}
      {/* Tiefen-Sockel der Schale */}
      <polygon points="44,126 62,162 110,184 110,194 58,170 40,134" fill={p.rimRight} />
      <polygon points="176,126 158,162 110,184 110,194 162,170 180,134" fill={p.rimRight} opacity="0.72" />

      {/* Haupt-Schalenkörper (linke helle Hälfte / rechte dunkle Hälfte) */}
      <polygon points="110,74 62,92 44,128 62,164 110,184" fill={p.rimLeft} />
      <polygon points="110,74 158,92 176,128 158,164 110,184" fill={p.rimRight} />
      {/* Obere Licht-Facette des Schalenrands */}
      <polygon points="110,74 62,92 71,100 110,85 149,100 158,92" fill={p.rimTop} />

      {/* 4 facettierte Plaketten-Steine auf dem Rand (N, O, S, W) */}
      <polygon points="110,79 116,85 110,91 104,85" fill={p.gemLight} />
      <polygon points="110,167 116,173 110,179 104,173" fill={p.gemDark} />
      <polygon points="55,122 61,128 55,134 49,128" fill={p.gemLight} />
      <polygon points="165,122 171,128 165,134 159,128" fill={p.gemDark} />

      {/* 2. Innerer weiß/dunkler Trennring (scharfe Kontur wie bei pokal_logo.png) */}
      <polygon points="110,92 146,105 159,128 146,151 110,164 74,151 61,128 74,105" fill="#090b12" />

      {/* 3. Farbiger Liga-Kern (linke helle / rechte dunkle Hälfte) */}
      <polygon points="110,97 78,108 67,128 78,148 110,159" fill={p.innerLeft} />
      <polygon points="110,97 142,108 153,128 142,148 110,159" fill={p.innerRight} />

      {/* 4. Isometrische Liga-Stufen im Zentrum (spiegeln logo.png wider!) */}
      {p.tier === 1 && (
        <g>
          {/* Liga 1: Erhabener Gold-Diamant-Podestblock */}
          <polygon points="110,108 136,121 110,134 84,121" fill={p.rimTop} />
          <polygon points="84,121 110,134 110,147 84,134" fill={p.rimLeft} />
          <polygon points="136,121 110,134 110,147 136,134" fill={p.rimRight} />
        </g>
      )}

      {p.tier === 2 && (
        <g>
          {/* Liga 2: Doppelte isometrische Aufstiegs-Stufe */}
          <polygon points="110,106 135,118 110,130 85,118" fill={p.rimTop} />
          <polygon points="85,118 110,130 110,138 85,126" fill={p.rimLeft} />
          <polygon points="135,118 110,130 110,138 135,126" fill={p.rimRight} />
          <polygon points="80,131 110,146 110,153 80,138" fill={p.rimTop} />
          <polygon points="140,131 110,146 110,153 140,138" fill={p.rimRight} />
        </g>
      )}

      {p.tier === 3 && (
        <g>
          {/* Liga 3: 3-stufige isometrische Basis-Pyramide */}
          <polygon points="110,105 128,114 110,123 92,114" fill={p.rimTop} />
          <polygon points="84,121 110,134 110,141 84,128" fill={p.rimLeft} />
          <polygon points="136,121 110,134 110,141 136,128" fill={p.rimRight} />
          <polygon points="78,133 110,149 110,155 78,139" fill={p.rimTop} />
          <polygon points="142,133 110,149 110,155 142,139" fill={p.rimRight} />
        </g>
      )}
    </svg>
  );
}

function MilestoneLogoSvg({ variant = 's1-champion', className = '' }) {
  const styles = {
    's1-champion': { stroke: '#f4c542', l: '#0096f6', d: '#0062ad', accentL: '#f8d568', accentD: '#c89412', kind: 'crown' },
    's1-pokal': { stroke: '#c084fc', l: '#a855f7', d: '#6d28d9', accentL: '#f8d568', accentD: '#c89412', kind: 'pokal' },
    's1-trader': { stroke: '#4ade80', l: '#52c41a', d: '#288c22', accentL: '#f8d568', accentD: '#c89412', kind: 'bars' },
    's1-record': { stroke: '#ff7d5c', l: '#ff6a00', d: '#d94300', accentL: '#f8d568', accentD: '#c89412', kind: 'bolt' },
  };
  const s = styles[variant] || styles['s1-champion'];

  if (s.kind === 'pokal') {
    return (
      <div className={`relative flex items-center justify-center ${className}`}>
        <img
          src={pokalLogo}
          alt="Season 1 Pokalsieger"
          className="w-[88%] h-[88%] object-contain drop-shadow-[0_6px_16px_rgba(168,85,247,0.45)]"
        />
      </div>
    );
  }

  if (s.kind === 'crown') {
    return (
      <div className={`relative flex items-center justify-center ${className}`}>
        <img
          src={ligaLogo}
          alt="Season 1 Meister"
          className="w-[88%] h-[88%] object-contain drop-shadow-[0_6px_16px_rgba(244,197,66,0.45)]"
        />
      </div>
    );
  }

  return (
    <svg viewBox="0 0 220 222" className={className} role="img" aria-label={variant}>
      <BrokenHexCrest stroke={s.stroke} />
      {s.kind === 'bars' && (
        <g>
          {/* 3 isometrische 2-Ton-Trading-Säulen */}
          <polygon points="62,158 62,120 76,120 76,158" fill={s.l} />
          <polygon points="76,158 76,120 88,126 88,158" fill={s.d} />
          <polygon points="97,158 97,98 111,98 111,158" fill={s.l} />
          <polygon points="111,158 111,98 123,104 123,158" fill={s.d} />
          <polygon points="132,158 132,70 146,70 146,158" fill={s.accentL} />
          <polygon points="146,158 146,70 158,76 158,158" fill={s.accentD} />
          <polygon points="56,164 164,164 156,174 64,174" fill={s.d} />
        </g>
      )}
      {s.kind === 'bolt' && (
        <g>
          {/* Facettierter 2-Ton-Blitz im Ligasystem-Look */}
          <polygon points="122,48 70,118 106,118 96,174 114,150 114,104" fill={s.l} />
          <polygon points="122,48 114,104 150,104 96,174 106,118" fill={s.d} />
          <polygon points="122,48 114,104 106,118 118,104" fill={s.accentL} />
        </g>
      )}
    </svg>
  );
}

export default function TrophyArtwork({ artKey, className = 'w-full h-full' }) {
  if (artKey === 'pokal') {
    return (
      <div className={`relative flex items-center justify-center ${className}`}>
        <img
          src={pokalLogo}
          alt="Ligasystem-Pokal"
          className="w-[92%] h-[92%] object-contain drop-shadow-[0_8px_20px_rgba(168,85,247,0.45)]"
        />
      </div>
    );
  }
  if (artKey === 'liga1' || artKey === 'liga2' || artKey === 'liga3') {
    return <MeisterschaleLogoSvg variant={artKey} className={className} />;
  }
  return <MilestoneLogoSvg variant={artKey} className={className} />;
}
