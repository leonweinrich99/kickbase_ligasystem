import React, { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useLocation, Link } from 'react-router-dom';
import {
  getTabBarIntroState,
  setTabBarIntroMode,
  subscribeTabBarIntro,
} from './appLoadState';
import ligaLogo from './assets/logo.png';
import pokalLogo from './assets/pokal_logo.png';
import accountLogo from './assets/account_logo.png';
import newsLogo from './assets/news_logo.png';

// Live-Punkte-Tab (Owner-Wunsch 24.11.2026: "nur den pulsierenden Punkt und
// nicht das andere Icon") - der Punkt IST das Icon, kein zusaetzliches
// Symbol dahinter. Gleiche w-6 h-6-Box wie die anderen Tabs, damit Label und
// Abstand identisch bleiben; inaktiv ein gedaempfter grauer Punkt (passend
// zur grayscale/opacity-Behandlung der anderen Icons), aktiv ein pulsierender
// roter Punkt.
const LiveIcon = ({ active }) => (
  <div className="w-6 h-6 flex items-center justify-center">
    <span className="relative flex h-3 w-3">
      {active && (
        <span className="animate-ping absolute inline-flex h-full w-full rounded-full hex-beacon bg-red-500 opacity-75"></span>
      )}
      <span className={`relative inline-flex rounded-full hex-beacon h-3 w-3 ${active ? 'bg-red-500' : 'bg-[#8b92a5] opacity-50'}`}></span>
    </span>
  </div>
);

const LigaIcon = ({ active }) => (
  <img
    src={ligaLogo}
    alt="Liga"
    className="w-6 h-6 object-contain transition-all duration-200"
    style={active ? {} : { filter: 'grayscale(1)', opacity: 0.5 }}
  />
);

const PokalIcon = ({ active }) => (
  <img
    src={pokalLogo}
    alt="Pokal"
    className="w-6 h-6 object-contain transition-all duration-200"
    style={active ? {} : { filter: 'grayscale(1)', opacity: 0.5 }}
  />
);

const AccountIcon = ({ active }) => (
  <img
    src={accountLogo}
    alt="Account"
    className="w-6 h-6 object-contain transition-all duration-200"
    style={active ? {} : { filter: 'grayscale(1)', opacity: 0.5 }}
  />
);

// Owner-Wunsch 24.11.2026: "custom Tab-Bar-Icon im gleichen Stil wie
// Liga/Pokal/Account fuer News" - eigenes Hexagon-Icon (news_logo.svg) in
// derselben Bildsprache (Sechseck-Rahmen, Krone, blau-orange-gruene
// Farbstufen) statt des generischen Lucide-Zeitungssymbols.
const FeedIcon = ({ active }) => (
  <img
    src={newsLogo}
    alt="News"
    className="w-6 h-6 object-contain transition-all duration-200"
    style={active ? {} : { filter: 'grayscale(1)', opacity: 0.5 }}
  />
);

const TABS = [
  { to: '/feed', label: 'News', Icon: FeedIcon, tourId: 'tab-feed', match: (p) => p.startsWith('/feed') },
  { to: '/', label: 'Liga', Icon: LigaIcon, tourId: 'tab-liga', match: (p) => p === '/' || p.startsWith('/archiv') || p.startsWith('/user/') || p.startsWith('/compare/') },
  { to: '/live', label: 'Live', Icon: LiveIcon, tourId: 'tab-live', match: (p) => p.startsWith('/live') },
  { to: '/pokal', label: 'Pokal', Icon: PokalIcon, tourId: 'tab-pokal', match: (p) => p.startsWith('/pokal') },
  { to: '/account', label: 'Account', Icon: AccountIcon, tourId: 'tab-account', match: (p) => p.startsWith('/account') || p === '/admin' || p === '/rules' }
];

// "Liquid Glass"-Tabbar (Apple-Designsprache seit iOS 26, WWDC 2025, Owner-
// Wunsch 23.11.2026): statt der frueheren randstaendigen, blickdichten Leiste
// jetzt eine freischwebende, abgerundete Kapsel mit Abstand zum Bildschirmrand.
// echte optische Lichtbrechung ("Refraction") kann CSS/backdrop-filter nicht
// nachbilden (das macht nur SwiftUIs natives .glassEffect()) - angenaehert
// ueber die ueblichen Web-Bausteine dieses Looks: starker backdrop-blur +
// -saturate, sehr helle, durchscheinende Fuellung, ein heller Rand (Kante
// des "Glases") und ein eingeschriebener heller Hoehen-Glanz oben
// (inset-Shadow) kombiniert mit einem weichen Tiefen-Schatten darunter, der
// die Kapsel vom Inhalt abhebt. Aktiver Tab bekommt eine eigene kleine
// Glas-Kapsel in der App-Akzentfarbe dahinter (wie Apples eigener
// "Glass-Capsule"-Indikator fuer den selektierten Tab).
// Exakte Lande-Verzögerungen je Tab (News → Liga → Live → Pokal → Account),
// synchron zur gestaffelten Flugkurve aus LoadingScreen.jsx (0..360ms + ~620ms Flug)
const TAB_LANDING_DELAYS_MS = [620, 710, 800, 890, 980];

// Zwei exakt symmetrische Hälften des 8-eckigen Oktagon-Rands (1px Innen-Inset,
// exakt parallel zur .oct-tabbar clip-path-Fase): starten oben in der Mitte und
// schließen sich sauber unten in der Mitte zusammen.
const buildTabBarSymmetricOctPaths = (w, h, c = 14) => {
  const o = 1;
  const ch = Math.min(c + o * 0.414, w / 4, h / 2);
  const mx = w / 2;
  const right = `M ${mx} ${o} L ${w - ch} ${o} L ${w - o} ${ch} L ${w - o} ${h - ch} L ${w - ch} ${h - o} L ${mx} ${h - o}`;
  const left = `M ${mx} ${o} L ${ch} ${o} L ${o} ${ch} L ${o} ${h - ch} L ${ch} ${h - o} L ${mx} ${h - o}`;
  return { left, right };
};

const TabBar = () => {
  const { pathname } = useLocation();
  const [intro, setIntro] = useState(() => getTabBarIntroState());
  const [navSize, setNavSize] = useState(null);
  const navRef = useRef(null);
  const timerRef = useRef(null);

  useEffect(() => {
    const clearTimer = () => {
      if (timerRef.current) {
        window.clearTimeout(timerRef.current);
        timerRef.current = null;
      }
    };

    const handleState = (next) => {
      setIntro(next);
      clearTimer();

      if (next.mode === 'frame') {
        const rect = navRef.current?.getBoundingClientRect();
        if (rect && rect.width > 0 && rect.height > 0) {
          setNavSize({ w: rect.width, h: rect.height });
        }
        timerRef.current = window.setTimeout(() => {
          setTabBarIntroMode('normal');
        }, 2500);
      } else if (next.mode === 'landing') {
        // Sicherheits-Fallback, falls der Splash vorzeitig endet
        timerRef.current = window.setTimeout(() => {
          setTabBarIntroMode('frame');
        }, 2400);
      } else if (next.mode === 'armed') {
        timerRef.current = window.setTimeout(() => {
          setTabBarIntroMode('normal');
        }, 24000);
      }
    };

    const unsub = subscribeTabBarIntro(handleState);
    return () => {
      unsub();
      clearTimer();
    };
  }, []);

  const isArmed = intro.mode === 'armed';
  const isLanding = intro.mode === 'landing';
  const isFraming = intro.mode === 'frame';
  const isBare = isArmed || isLanding;

  const bar = (
    <div
      className="fixed inset-x-0 z-40 flex justify-center pointer-events-none"
      style={{
        bottom: 'calc(env(safe-area-inset-bottom, 0px) + 8px)',
      }}
    >
      <div
        className={isBare ? 'pointer-events-none' : 'pointer-events-auto'}
        style={{
          filter: 'drop-shadow(0 18px 34px rgba(0, 0, 0, 0.85))',
        }}
      >
      <nav
        ref={navRef}
        data-tabbar="true"
        className={`oct-tabbar relative overflow-hidden flex items-stretch gap-1 px-2 py-1.5 rounded-full bg-[#15151a]/92 border border-white/22 backdrop-blur-2xl backdrop-saturate-[1.35] shadow-[inset_0_1px_0_rgba(255,255,255,0.22)] ${
          isBare ? 'oct-tabbar-bare' : isFraming ? 'oct-tabbar-frame-in' : ''
        }`}
      >
        {isFraming && (
          <>
            {/* 1. Symmetrischer Titan-Lichtlauf: zieht sich von oben-Mitte über alle 45°-Ecken nach unten-Mitte */}
            {navSize && (() => {
              const { left, right } = buildTabBarSymmetricOctPaths(navSize.w, navSize.h);
              const gradId = `tabbar-metal-grad-${intro.seq}`;
              return (
                <svg
                  key={`trace-${intro.seq}`}
                  width={navSize.w}
                  height={navSize.h}
                  viewBox={`0 0 ${navSize.w} ${navSize.h}`}
                  className="pointer-events-none absolute inset-0 z-30"
                  aria-hidden="true"
                >
                  <defs>
                    <linearGradient id={gradId} x1="0%" y1="0%" x2="100%" y2="100%">
                      <stop offset="0%" stopColor="#d8e2f0" stopOpacity="0.95" />
                      <stop offset="45%" stopColor="#ffffff" stopOpacity="1" />
                      <stop offset="72%" stopColor="#ffbaa3" stopOpacity="0.92" />
                      <stop offset="100%" stopColor="#dce6f5" stopOpacity="0.95" />
                    </linearGradient>
                  </defs>
                  {/* Weicher optischer Kanten-Bloom */}
                  <path
                    d={left}
                    pathLength={1}
                    fill="none"
                    stroke={`url(#${gradId})`}
                    strokeWidth="3.5"
                    strokeLinecap="round"
                    strokeLinejoin="miter"
                    className="tabbar-frame-bloom"
                  />
                  <path
                    d={right}
                    pathLength={1}
                    fill="none"
                    stroke={`url(#${gradId})`}
                    strokeWidth="3.5"
                    strokeLinecap="round"
                    strokeLinejoin="miter"
                    className="tabbar-frame-bloom"
                  />
                  {/* Gestochen scharfer gebürsteter Titan-Kern */}
                  <path
                    d={left}
                    pathLength={1}
                    fill="none"
                    stroke={`url(#${gradId})`}
                    strokeWidth="1.25"
                    strokeLinecap="round"
                    strokeLinejoin="miter"
                    className="tabbar-frame-trace"
                  />
                  <path
                    d={right}
                    pathLength={1}
                    fill="none"
                    stroke={`url(#${gradId})`}
                    strokeWidth="1.25"
                    strokeLinecap="round"
                    strokeLinejoin="miter"
                    className="tabbar-frame-trace"
                  />
                </svg>
              );
            })()}
            {/* 2. Direkt beim Schließen läuft der doppelte Liquid-Titanium-Schimmer am 8-eckigen Rand ab */}
            <span key={`sheen-${intro.seq}`} className="tabbar-metallic-sheen" aria-hidden="true" />
            <span key={`rim-${intro.seq}`} className="tabbar-metallic-rim" aria-hidden="true" />
          </>
        )}
        {TABS.map((tab, idx) => {
          const active = tab.match(pathname);
          const showActiveCapsule = active && !isBare;
          return (
            <Link
              key={tab.to}
              to={tab.to}
              data-tour={tab.tourId}
              className={`oct-tab relative flex flex-col items-center justify-center gap-0.5 min-w-[54px] sm:min-w-[66px] px-2.5 sm:px-3.5 py-1.5 rounded-full active:scale-95 transition-[background-color,color,transform] duration-200 touch-manipulation select-none ${
                showActiveCapsule ? 'oct-tab-active bg-[#ff5c3e]/15 shadow-[inset_0_1px_0_rgba(255,255,255,0.25)]' : ''
              } ${isLanding ? 'tabbar-item-land' : ''}`}
              style={
                isArmed
                  ? { opacity: 0, transform: 'scale(0.84)' }
                  : isLanding
                    ? { animationDelay: `${TAB_LANDING_DELAYS_MS[idx] ?? 750}ms` }
                    : undefined
              }
            >
              <span className={active ? 'text-[#ff5c3e]' : 'text-[#8b92a5]'}>
                {React.createElement(tab.Icon, { active })}
              </span>
              <span className={`text-[8px] font-semibold uppercase tracking-widest ${active ? 'text-white' : 'text-[#8b92a5]'}`}>
                {tab.label}
              </span>
            </Link>
          );
        })}
      </nav>
      </div>
    </div>
  );

  return typeof document !== 'undefined' ? createPortal(bar, document.body) : bar;
};

export default TabBar;
