import React, { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Sparkles, X, Layers, Check } from '../ui/icons';
import HexFrame from '../ui/HexFrame';
import TrophyArtwork from './TrophyArtwork';
import { CARD_RARITY_META, POS_COLORS } from './tcgConfig';

// ============================================================================
// Kickbase Ligasystem Trading Card Component (Hybrid Editorial + Metallic Prism)
//
// 6 optisch unverwechselbare Varianten im 45°-Oktagon-Stil:
//  1. Standard-Spieler:  Heller Wrapped-Editorial-Look (#f2efe9 + Vereinsfarbe)
//  2. Star-Spieler:      Dunkles Brushed-Silver-Titan-Chrome mit Glanz-Sweep
//  3. Holo-Upgrade:      Schillerndes Regenbogen-Prism-Finish über jeder Spielerkarte
//  4. Vereinswappen:     Dunkles Foil-Crest-Medaillon in Vereinsfarbe
//  5. Manager-Karte:     Liga-Prism-Foil (Liga-1-Blau / Liga-2-Coral / Liga-3-Grün)
//  6. Trophäe / Special: Mythic 24k Gold / Amethyst 3D-Trophäen-Karte
// ============================================================================

const CARD_CHAMFER_SMALL =
  'polygon(8px 0, calc(100% - 8px) 0, 100% 8px, 100% calc(100% - 8px), calc(100% - 8px) 100%, 8px 100%, 0 calc(100% - 8px), 0 8px)';
const CARD_CHAMFER_LARGE =
  'polygon(14px 0, calc(100% - 14px) 0, 100% 14px, 100% calc(100% - 14px), calc(100% - 14px) 100%, 14px 100%, 0 calc(100% - 14px), 0 14px)';

const formatMarketMio = (mv) => {
  const n = Number(mv) || 0;
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(1).replace('.', ',')}M`;
  if (n >= 1_000) return `${Math.round(n / 1_000)}k`;
  return '—';
};

// Subtiles Hexagon-Muster als Karten-Hintergrund
const CardHexOverlay = ({ dark = false }) => (
  <svg
    aria-hidden="true"
    className="absolute inset-0 w-full h-full pointer-events-none"
    style={{ opacity: dark ? 0.075 : 0.06 }}
    xmlns="http://www.w3.org/2000/svg"
  >
    <defs>
      <pattern id={`tcg-hex-${dark ? 'd' : 'l'}`} width="28" height="24.2" patternUnits="userSpaceOnUse">
        <polygon
          points="14,1 26,7.8 26,21.2 14,28 2,21.2 2,7.8"
          fill="none"
          stroke={dark ? '#ffffff' : '#07080d'}
          strokeWidth="0.9"
        />
      </pattern>
    </defs>
    <rect width="100%" height="100%" fill={`url(#tcg-hex-${dark ? 'd' : 'l'})`} />
  </svg>
);

// Holo-Prism-Glanz-Overlay für Holo-Upgrades & Mythic-Karten
const HoloShimmerLayer = ({ strong = false }) => (
  <div
    aria-hidden="true"
    className="pointer-events-none absolute inset-0 z-20 overflow-hidden"
    style={{
      background: strong
        ? 'linear-gradient(125deg, rgba(255,92,62,0.16) 0%, rgba(244,197,66,0.22) 24%, rgba(56,189,248,0.22) 48%, rgba(168,85,247,0.24) 72%, rgba(52,211,153,0.18) 100%)'
        : 'linear-gradient(125deg, rgba(56,189,248,0.12) 0%, rgba(168,85,247,0.16) 36%, rgba(244,197,66,0.18) 68%, rgba(255,92,62,0.12) 100%)',
      mixBlendMode: 'screen',
    }}
  >
    <div
      className="kb-foil-sweep absolute inset-y-0 -left-1/3 w-1/2"
      style={{
        background:
          'linear-gradient(108deg, transparent 15%, rgba(255,255,255,0.45) 48%, rgba(255,246,196,0.3) 56%, transparent 82%)',
      }}
    />
  </div>
);

export default function TradingCard({
  card,
  holo = false,
  size = 'slot', // 'slot' | 'medium' | 'showcase'
  count = 1,
  badgeText = null,
  onClick,
  className = '',
}) {
  if (!card) return null;

  const isCompact = size === 'slot';
  const isShowcase = size === 'showcase';
  const clip = isCompact ? CARD_CHAMFER_SMALL : CARD_CHAMFER_LARGE;
  const accent = card.accent || '#ff5c3e';

  // Hybrid-Logik: Standard-Spieler = Heller Wrapped-Editorial-Stil; alle anderen = Dunkler Metallic-Prism-Stil
  const isLightEditorial = card.type === 'standard' && !holo;

  let outerBorderBg = 'linear-gradient(135deg, rgba(7,8,13,0.22), rgba(7,8,13,0.10))';
  let innerBg = 'linear-gradient(160deg, #f7f4ee 0%, #ebe5da 100%)';

  if (card.type === 'standard' && holo) {
    outerBorderBg =
      'linear-gradient(135deg, #fde68a 0%, #38bdf8 34%, #c084fc 68%, #ff8269 100%)';
    innerBg = 'linear-gradient(155deg, #f8f5ef 0%, #e9e4f5 52%, #e4eef7 100%)';
  } else if (card.type === 'star') {
    outerBorderBg = holo
      ? 'linear-gradient(135deg, #fef08a 0%, #60a5fa 32%, #e879f9 68%, #34d399 100%)'
      : 'linear-gradient(135deg, #f8fafc 0%, #94a3b8 32%, #334155 56%, #e2e8f0 84%, #64748b 100%)';
    innerBg = 'linear-gradient(160deg, #161b29 0%, #090c14 58%, #131928 100%)';
  } else if (card.type === 'crest') {
    outerBorderBg = `linear-gradient(135deg, #ffffff 0%, ${accent} 38%, rgba(255,255,255,0.25) 68%, ${accent} 100%)`;
    innerBg = `radial-gradient(circle at 50% 42%, ${accent}42 0%, #0b0e17 68%, #06070c 100%)`;
  } else if (card.type === 'manager') {
    outerBorderBg = `linear-gradient(135deg, #ffffff 0%, ${accent} 34%, #1e2436 58%, ${accent} 100%)`;
    innerBg = `linear-gradient(155deg, ${accent}38 0%, #0c0e16 44%, #07080d 100%)`;
  } else if (card.type === 'trophy') {
    const sec = card.secondaryAccent || '#f4c542';
    outerBorderBg = `linear-gradient(135deg, #fff6c9 0%, ${accent} 32%, ${sec} 66%, #fff4bd 100%)`;
    innerBg = `radial-gradient(circle at 50% 38%, ${accent}34 0%, #0b0b12 62%, #050509 100%)`;
  }

  const posColor = POS_COLORS[card.pos] || '#525866';
  const showHoloEffect = holo || card.type === 'trophy' || card.type === 'crest';

  return (
    <div
      onClick={onClick}
      role={onClick ? 'button' : undefined}
      tabIndex={onClick ? 0 : undefined}
      onKeyDown={onClick ? (e) => (e.key === 'Enter' || e.key === ' ') && onClick() : undefined}
      className={`theme-dark-locked relative aspect-[5/7] w-full select-none transition-transform duration-200 ${
        onClick ? 'cursor-pointer active:scale-[0.97]' : ''
      } ${className}`}
      style={{
        padding: isCompact ? '1.5px' : '2px',
        background: outerBorderBg,
        clipPath: clip,
        filter: isShowcase
          ? 'drop-shadow(0 24px 44px rgba(0,0,0,0.68))'
          : 'drop-shadow(0 8px 18px rgba(0,0,0,0.28))',
      }}
    >
      <div
        className="relative w-full h-full overflow-hidden flex flex-col justify-between"
        style={{ background: innerBg, clipPath: clip }}
      >
        <CardHexOverlay dark={!isLightEditorial} />

        {/* Feiner seitlicher Vereins-/Liga-Akzentbalken */}
        <div
          aria-hidden="true"
          className="absolute left-0 top-0 bottom-0 z-10"
          style={{
            width: isCompact ? 3 : 4,
            background:
              card.type === 'trophy'
                ? `linear-gradient(180deg, ${accent}, ${card.secondaryAccent || '#f4c542'})`
                : accent,
          }}
        />

        {showHoloEffect && <HoloShimmerLayer strong={holo || card.type === 'trophy'} />}

        {/* KOPFZEILE: Nummer + Seltenheits-/Positions-Tag */}
        <div
          className={`relative z-10 flex items-center justify-between gap-1 ${
            isCompact ? 'px-2 pt-1.5 pl-2.5' : isShowcase ? 'px-4 pt-3.5 pl-5' : 'px-3 pt-2.5 pl-3.5'
          }`}
        >
          <span
            className={`font-black tabular-nums tracking-wider leading-none ${
              isCompact ? 'text-[7.5px]' : isShowcase ? 'text-[11px]' : 'text-[9px]'
            }`}
            style={{ color: isLightEditorial ? 'rgba(7,8,13,0.5)' : 'rgba(255,255,255,0.58)' }}
          >
            {card.code}
          </span>

          <div className="flex items-center gap-1 min-w-0">
            {holo && (card.type === 'standard' || card.type === 'star') && (
              <span
                className={`inline-flex items-center gap-0.5 font-black uppercase tracking-wider leading-none rounded-sm ${
                  isCompact ? 'text-[6.5px] px-1 py-0.5' : 'text-[8.5px] px-1.5 py-0.5'
                }`}
                style={{
                  background: 'linear-gradient(90deg, #f4c542, #38bdf8, #c084fc)',
                  color: '#07080d',
                }}
              >
                HOLO
              </span>
            )}
            {(card.type === 'standard' || card.type === 'star') ? (
              <span
                className={`font-black uppercase tracking-wider leading-none rounded-sm ${
                  isCompact ? 'text-[7px] px-1 py-0.5' : isShowcase ? 'text-[10px] px-2 py-0.5' : 'text-[8.5px] px-1.5 py-0.5'
                }`}
                style={{
                  backgroundColor: isLightEditorial ? `${posColor}1a` : `${posColor}33`,
                  color: isLightEditorial ? posColor : '#ffffff',
                }}
              >
                {card.posLabel}
              </span>
            ) : (
              <span
                className={`font-black uppercase tracking-wider leading-none rounded-sm ${
                  isCompact ? 'text-[6.5px] px-1 py-0.5' : isShowcase ? 'text-[10px] px-2 py-0.5' : 'text-[8px] px-1.5 py-0.5'
                }`}
                style={{
                  backgroundColor: `${accent}2b`,
                  color: card.type === 'trophy' ? '#fef08a' : '#ffffff',
                  border: `1px solid ${accent}66`,
                }}
              >
                {CARD_RARITY_META[card.type]?.short || card.type}
              </span>
            )}
          </div>
        </div>

        {/* HAUPT-MOTIV JE KARTENTYP */}
        {(card.type === 'standard' || card.type === 'star') && (
          <div className="relative z-10 flex-1 flex items-end justify-center overflow-hidden px-1">
            {/* Subtiles Vereins-Wappen als Wasserzeichen im Hintergrund */}
            {card.teamLogoUrl && (
              <img
                src={card.teamLogoUrl}
                alt=""
                aria-hidden="true"
                className={`absolute right-1.5 top-1 object-contain pointer-events-none ${
                  isCompact ? 'w-5 h-5' : isShowcase ? 'w-11 h-11 right-3 top-2' : 'w-7 h-7 right-2 top-1.5'
                }`}
                style={{ opacity: isLightEditorial ? 0.85 : 0.9 }}
              />
            )}
            {card.imageUrl ? (
              <img
                src={card.imageUrl}
                alt={card.name}
                loading="lazy"
                className="w-[86%] h-[96%] object-contain object-bottom drop-shadow-[0_6px_12px_rgba(0,0,0,0.32)]"
              />
            ) : (
              <div className="my-auto text-lg font-black opacity-30">
                {(card.shortName || '?').slice(0, 2).toUpperCase()}
              </div>
            )}
          </div>
        )}

        {card.type === 'crest' && (
          <div className="relative z-10 flex-1 flex items-center justify-center px-3">
            <div
              className="relative flex items-center justify-center"
              style={{
                width: isCompact ? 54 : isShowcase ? 136 : 86,
                height: isCompact ? 58 : isShowcase ? 148 : 94,
              }}
            >
              <svg viewBox="0 0 100 108" className="absolute inset-0 w-full h-full" aria-hidden="true">
                <polygon
                  points="50,2 96,28 96,80 50,106 4,80 4,28"
                  fill={`${accent}26`}
                  stroke={accent}
                  strokeWidth="2.4"
                />
                <polygon
                  points="50,9 89,31 89,77 50,99 11,77 11,31"
                  fill="rgba(7,8,13,0.72)"
                  stroke="rgba(255,255,255,0.24)"
                  strokeWidth="1"
                />
              </svg>
              {card.logoUrl && (
                <img
                  src={card.logoUrl}
                  alt={card.name}
                  loading="lazy"
                  className="relative z-10 w-[58%] h-[58%] object-contain drop-shadow-[0_6px_14px_rgba(0,0,0,0.65)]"
                />
              )}
            </div>
          </div>
        )}

        {card.type === 'manager' && (
          <div className="relative z-10 flex-1 flex flex-col items-center justify-center px-2">
            <div className="relative">
              <HexFrame
                style={{
                  width: isCompact ? 54 : isShowcase ? 132 : 84,
                  height: isCompact ? 54 : isShowcase ? 132 : 84,
                }}
                innerClassName="bg-[#151822]"
                ringColor={accent}
                ringWidth={isCompact ? 1.5 : 2.2}
                glowColor={isShowcase ? `${accent}88` : null}
              >
                {card.imageUrl ? (
                  <img src={card.imageUrl} alt={card.name} loading="lazy" className="w-full h-full object-cover" />
                ) : (
                  <span
                    className="font-black"
                    style={{ color: accent, fontSize: isCompact ? 18 : isShowcase ? 44 : 28 }}
                  >
                    {(card.name || '?').charAt(0).toUpperCase()}
                  </span>
                )}
              </HexFrame>
              {card.ratingScore != null && (
                <span
                  className={`absolute -bottom-1 -right-1 hex-beacon flex items-center justify-center font-black tabular-nums ${
                    isCompact ? 'w-5 h-5 text-[8px]' : isShowcase ? 'w-10 h-10 text-sm' : 'w-7 h-7 text-[11px]'
                  }`}
                  style={{ backgroundColor: accent, color: '#07080d' }}
                >
                  {card.ratingScore}
                </span>
              )}
            </div>
          </div>
        )}

        {card.type === 'trophy' && (
          <div className="relative z-10 flex-1 flex items-center justify-center px-1.5">
            <TrophyArtwork
              artKey={card.artKey}
              className={isCompact ? 'w-[76%] h-[76%]' : isShowcase ? 'w-[86%] h-[86%]' : 'w-[82%] h-[82%]'}
            />
          </div>
        )}

        {/* FUSSZEILE: Name, Club/Liga & Stat-Leiste */}
        <div
          className={`relative z-10 border-t ${
            isCompact ? 'px-2 py-1.5 pl-2.5' : isShowcase ? 'px-4 py-3.5 pl-5' : 'px-3 py-2.5 pl-3.5'
          }`}
          style={{
            backgroundColor: isLightEditorial ? 'rgba(255,253,249,0.92)' : 'rgba(7,8,13,0.84)',
            borderColor: isLightEditorial ? 'rgba(7,8,13,0.10)' : 'rgba(255,255,255,0.10)',
          }}
        >
          <div
            className={`font-black uppercase tracking-tight truncate leading-tight ${
              isCompact ? 'text-[9px]' : isShowcase ? 'text-base' : 'text-xs'
            }`}
            style={{ color: isLightEditorial ? '#07080d' : '#ffffff' }}
          >
            {card.shortName || card.name}
          </div>

          <div
            className={`font-bold truncate leading-tight mt-0.5 ${
              isCompact ? 'text-[7px]' : isShowcase ? 'text-[11px]' : 'text-[9px]'
            }`}
            style={{
              color:
                card.type === 'trophy'
                  ? accent
                  : isLightEditorial
                    ? '#525866'
                    : 'rgba(255,255,255,0.62)',
            }}
          >
            {card.type === 'standard' || card.type === 'star'
              ? card.teamName
              : card.type === 'manager'
                ? card.leagueName || 'Ligasystem'
                : card.type === 'crest'
                  ? 'Bundesliga'
                  : card.subtitle}
          </div>

          {/* Kompakter Kennzahlen-Balken */}
          {!isCompact && (
            <div
              className={`flex items-center justify-between gap-2 mt-2 pt-1.5 border-t tabular-nums ${
                isShowcase ? 'text-[11px]' : 'text-[9px]'
              }`}
              style={{
                borderColor: isLightEditorial ? 'rgba(7,8,13,0.10)' : 'rgba(255,255,255,0.10)',
              }}
            >
              {(card.type === 'standard' || card.type === 'star') && (
                <>
                  <span style={{ color: isLightEditorial ? '#525866' : '#9aa1b3' }}>
                    Ø <strong style={{ color: isLightEditorial ? '#07080d' : '#ffffff' }}>{card.avgPoints}</strong> Pkt
                  </span>
                  <span style={{ color: isLightEditorial ? '#525866' : '#9aa1b3' }}>
                    MW <strong style={{ color: accent }}>{formatMarketMio(card.marketValue)}</strong>
                  </span>
                </>
              )}
              {card.type === 'crest' && (
                <>
                  <span style={{ color: '#9aa1b3' }}>WAPPEN</span>
                  <span className="font-black" style={{ color: accent }}>FOIL</span>
                </>
              )}
              {card.type === 'manager' && (
                <>
                  <span style={{ color: '#9aa1b3' }}>
                    PLATZ <strong className="text-white">#{card.rank || '–'}</strong>
                  </span>
                  <span className="font-black" style={{ color: accent }}>
                    {card.ratingLevel ? card.ratingLevel.toUpperCase() : 'MANAGER'}
                  </span>
                </>
              )}
              {card.type === 'trophy' && (
                <>
                  <span style={{ color: '#9aa1b3' }}>
                    {card.statLeftLabel} <strong className="text-white">{card.statLeftValue}</strong>
                  </span>
                  <span className="font-black" style={{ color: accent }}>
                    {card.statRightValue}
                  </span>
                </>
              )}
            </div>
          )}
        </div>

        {/* Duplikat-Zähler oben rechts (z. B. ×3) */}
        {count > 1 && (
          <span
            className="absolute bottom-1.5 right-1.5 z-30 px-1.5 py-0.5 rounded-sm font-black tabular-nums leading-none shadow"
            style={{
              fontSize: isCompact ? 8 : 10,
              backgroundColor: '#07080d',
              color: '#ffffff',
              border: '1px solid rgba(255,255,255,0.22)',
            }}
          >
            ×{count}
          </span>
        )}

        {/* Optionales Reveal-Badge ("NEU", "HOLO-UPGRADE!", "DOPPELT") */}
        {badgeText && (
          <span
            className="absolute top-2 left-1/2 -translate-x-1/2 z-30 px-2 py-0.5 rounded-sm text-[9px] font-black uppercase tracking-widest shadow-lg whitespace-nowrap"
            style={{
              backgroundColor: badgeText.includes('HOLO')
                ? '#f4c542'
                : badgeText === 'NEU'
                  ? '#22c55e'
                  : '#07080d',
              color: badgeText === 'DOPPELT' ? '#e5e7eb' : '#07080d',
            }}
          >
            {badgeText}
          </span>
        )}
      </div>
    </div>
  );
}

// ============================================================================
// Leerer Sammelheft-Slot (oder leuchtender "Einheften!"-Slot)
// ============================================================================
export function TradingCardEmptySlot({ card, readyToPaste = false, holo = false, onPaste }) {
  const accent = card.accent || '#ff5c3e';

  return (
    <button
      type="button"
      onClick={readyToPaste ? onPaste : undefined}
      disabled={!readyToPaste}
      className={`relative aspect-[5/7] w-full flex flex-col items-center justify-between p-2 text-center transition-all select-none ${
        readyToPaste
          ? 'cursor-pointer active:scale-95 hover:scale-[1.03]'
          : 'cursor-default opacity-60'
      }`}
      style={{
        clipPath: CARD_CHAMFER_SMALL,
        background: readyToPaste
          ? `linear-gradient(155deg, ${accent}26 0%, rgba(255,92,62,0.14) 100%)`
          : 'rgba(128, 134, 150, 0.08)',
        border: readyToPaste ? `1.5px solid ${accent}` : '1px dashed rgba(128, 134, 150, 0.32)',
      }}
    >
      <div className="w-full flex items-center justify-between">
        <span className="text-[7.5px] font-black tabular-nums text-[#8b92a5]">{card.code}</span>
        {readyToPaste && (
          <span className="w-2 h-2 rounded-full bg-[#ff5c3e] animate-pulse" />
        )}
      </div>

      <div className="flex flex-col items-center justify-center gap-1 px-0.5">
        {readyToPaste ? (
          <>
            <span
              className="w-7 h-7 hex-beacon flex items-center justify-center text-white shadow-md"
              style={{ backgroundColor: '#ff5c3e' }}
            >
              {holo ? <Sparkles size={13} /> : <Layers size={13} />}
            </span>
            <span className="text-[8px] font-black uppercase tracking-widest text-[#ff5c3e] mt-0.5">
              Einheften
            </span>
          </>
        ) : (
          <span className="text-[8px] font-black uppercase tracking-widest text-[#626978]">
            {CARD_RARITY_META[card.type]?.short || card.posLabel || 'SLOT'}
          </span>
        )}
      </div>

      <div className="w-full">
        <div className="text-[8.5px] font-extrabold text-gray-200 truncate leading-tight">
          {card.shortName || card.name}
        </div>
        <div className="text-[7px] font-semibold text-[#8b92a5] truncate">
          {card.teamName || card.leagueName || card.subtitle || ''}
        </div>
      </div>
    </button>
  );
}

// ============================================================================
// Interaktives 3D-Tilt-Inspektions-Modal für jede Sammelkarte
// ============================================================================
export function TradingCardInspectModal({
  card,
  entry,
  onClose,
  onRecycle,
  onPaste,
}) {
  const [tilt, setTilt] = useState({ rx: 0, ry: 0 });
  const [justRecycled, setJustRecycled] = useState(null);
  const stageRef = useRef(null);

  useEffect(() => {
    const onKey = (e) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  if (!card) return null;
  const extras = Math.max(0, (entry?.count || 1) - 1);
  const isHolo = Boolean(entry?.holo);
  const needsPaste = Boolean(entry && !entry.pasted);

  const handleMove = (e) => {
    const rect = stageRef.current?.getBoundingClientRect();
    if (!rect) return;
    const x = (e.clientX - rect.left) / rect.width - 0.5;
    const y = (e.clientY - rect.top) / rect.height - 0.5;
    setTilt({ rx: -y * 22, ry: x * 24 });
  };

  const modal = (
    <div
      className="theme-dark-locked fixed inset-0 z-[110] bg-black/85 backdrop-blur-md flex items-center justify-center p-4"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
    >
      <div
        className="w-full max-w-sm flex flex-col items-center gap-4"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="w-full flex items-center justify-between">
          <div>
            <div className="text-[10px] font-black uppercase tracking-[0.2em] text-[#ff5c3e]">
              {card.code} · {CARD_RARITY_META[card.type]?.label}
              {isHolo ? ' · HOLO' : ''}
            </div>
            <div className="text-lg font-black text-white leading-tight">{card.name}</div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Schließen"
            className="oct-sm w-9 h-9 bg-white/10 border border-white/15 text-white flex items-center justify-center hover:bg-white/20 cursor-pointer"
          >
            <X size={18} />
          </button>
        </div>

        {/* 3D-Tilt-Bühne */}
        <div
          ref={stageRef}
          onPointerMove={handleMove}
          onPointerLeave={() => setTilt({ rx: 0, ry: 0 })}
          className="w-[260px] sm:w-[290px] py-2"
          style={{ perspective: '1000px' }}
        >
          <div
            style={{
              transform: `rotateX(${tilt.rx}deg) rotateY(${tilt.ry}deg)`,
              transition: 'transform 120ms ease-out',
              transformStyle: 'preserve-3d',
            }}
          >
            <TradingCard card={card} holo={isHolo} size="showcase" count={entry?.count || 1} />
          </div>
        </div>

        {/* Aktions-Leiste */}
        <div className="w-full space-y-2">
          {needsPaste && onPaste && (
            <button
              type="button"
              onClick={() => {
                onPaste(card.id);
              }}
              className="oct-md w-full py-3 bg-[#ff5c3e] hover:bg-[#ff4b2b] text-white text-xs font-black uppercase tracking-widest flex items-center justify-center gap-2 cursor-pointer"
            >
              <Check size={14} />
              <span>Jetzt ins Sammelheft einheften</span>
            </button>
          )}

          {extras > 0 && onRecycle && (
            <button
              type="button"
              onClick={() => {
                const gain = onRecycle(card.id, 1);
                if (gain > 0) setJustRecycled(gain);
              }}
              className="oct-md w-full py-2.5 bg-white/10 hover:bg-white/15 border border-white/15 text-white text-[11px] font-bold flex items-center justify-center gap-2 cursor-pointer"
            >
              <span>1 Duplikat gegen Punkte eintauschen ({extras} übrig)</span>
            </button>
          )}

          {justRecycled != null && (
            <div className="text-center text-xs font-bold text-emerald-400">
              +{justRecycled} Punkte deinem Sammel-Konto gutgeschrieben!
            </div>
          )}

          <div className="text-center text-[10px] text-white/50">
            Bewege den Finger/Cursor über die Karte für den 3D-Glanz
          </div>
        </div>
      </div>
    </div>
  );

  return typeof document !== 'undefined' ? createPortal(modal, document.body) : modal;
}
