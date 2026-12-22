import React from 'react';
import { Link, useLocation } from 'react-router-dom';
import { useAuth } from './AuthContext';
import { useTour } from './Tour';
import { Clock, CheckCircle2, Compass, Eye, Settings } from './ui/icons';
import PageHeader from './ui/PageHeader';
import StatusPill from './ui/StatusPill';
import { BRAND_ICONS } from './onboarding/brandIcons';
import { BTN_PRIMARY, BTN_SECONDARY, BTN_GHOST } from './onboarding/ui';
import { PreviewManagerCard } from './PreviewManagerControls';

// ============================================================================
// Gastmodus ("Schnuppern")
//
// Eingeloggte, aber noch nicht freigeschaltete Nutzer (status 'pending')
// sehen die App im Lesemodus statt eines Warte-Bildschirms. Freigegeben sind
// nur Bereiche, die mit öffentlichen Daten auskommen. Alles, was eine
// Freischaltung braucht (News mit Kommentaren, Account-Features, Admin,
// Advisor), wird NICHT gemountet, sondern durch einen Hinweis ersetzt –
// so laufen keine Firestore-Abfragen ins Leere.
// ============================================================================

const GUEST_ALLOWED = [
  (p) => p === '/',
  (p) => p.startsWith('/user/'),
  (p) => p.startsWith('/compare/'),
  (p) => p.startsWith('/archiv'),
  (p) => p === '/pokal' || p === '/pokal-rules',
  (p) => p === '/rules',
  (p) => p === '/live' || p === '/live-player',
  (p) => p.startsWith('/player/'),
];

const useIsGuest = () => {
  const { profile, isFirebaseConfigured } = useAuth();
  const tour = useTour();
  return Boolean(isFirebaseConfigured && profile?.status === 'pending' && !tour?.isActive);
};

const GuestAccount = () => {
  const { profile, signOut } = useAuth();
  const tour = useTour();
  const application = profile?.application;

  return (
    <div className="min-h-screen bg-[#000000] p-4 sm:p-10">
      <div className="max-w-xl mx-auto">
        <div className="mb-6 flex items-center justify-between gap-3">
          <PageHeader eyebrow="GASTMODUS" title="Account" />
          <Link
            to="/account/settings"
            aria-label="Einstellungen"
            title="Einstellungen"
            className="oct-sm inline-flex items-center justify-center w-9 h-9 rounded-xl bg-[#17181f] border border-white/15 hover:border-[#ff5c3e]/60 text-gray-200 hover:text-[#ff5c3e] transition-all active:scale-95 shrink-0 shadow-md"
          >
            <Settings size={17} />
          </Link>
        </div>

        <div className="card-surface rounded-2xl p-5 mb-4">
          <div className="flex items-center justify-between gap-3 mb-3">
            <div className="min-w-0">
              <div className="font-bold text-white truncate">{profile?.displayName || 'Gast'}</div>
              <div className="text-[11px] text-[#8b92a5] truncate">{profile?.email}</div>
            </div>
            {application
              ? <StatusPill icon={Clock} variant="yellow">Bewerbung läuft</StatusPill>
              : <StatusPill icon={Eye} variant="gray">Gast</StatusPill>}
          </div>
          <p className="text-xs text-[#a1a8b8] leading-relaxed">
            {application
              ? 'Deine Bewerbung ist bei den Admins. Sobald du freigeschaltet bist, öffnen sich News, Weekly, Manager-Rating und Push-Alarme automatisch.'
              : 'Du schaust dich gerade als Gast um. Wenn du mitspielen willst, bewirb dich über die Neulings-Tour, das dauert ein paar Minuten.'}
          </p>
          {application && (
            <div className="mt-3 flex items-center gap-1.5 text-[11px] text-emerald-300">
              <CheckCircle2 size={13} /> Eingegangen als „{application.kickbaseName}“
            </div>
          )}
        </div>

        <div className="mb-4">
          <PreviewManagerCard compact />
        </div>

        <button
          onClick={tour.start}
          className={`${BTN_PRIMARY} flex items-center justify-center gap-2 mb-3`}
        >
          <Compass size={14} strokeWidth={2.5} />
          {application ? 'Neulings-Tour ansehen' : 'Neulings-Tour & Bewerbung'}
        </button>
        <Link to="/rules" className={`${BTN_SECONDARY} block text-center mb-6`}>
          Regelkatalog
        </Link>
        <button onClick={signOut} className={`${BTN_GHOST} w-full`}>
          Abmelden
        </button>
      </div>
    </div>
  );
};

const GuestLocked = () => {
  const tour = useTour();
  const { profile } = useAuth();
  return (
    <div className="min-h-[80vh] bg-[#000000] flex items-center justify-center p-4">
      <div className="max-w-sm w-full text-center card-surface rounded-2xl p-7">
        <img src={BRAND_ICONS.liga} alt="" aria-hidden="true" className="w-16 h-16 mx-auto mb-4 object-contain" />
        <h1 className="text-base font-black uppercase text-white mb-2">Nur für Manager</h1>
        <p className="text-xs text-[#8b92a5] leading-relaxed mb-5">
          Dieser Bereich öffnet sich nach deiner Freischaltung. Als Gast kannst du Liga, Pokal und Live verfolgen.
        </p>
        {!profile?.application && (
          <button onClick={tour.startApply} className={`${BTN_PRIMARY} mb-2`}>
            Jetzt bewerben
          </button>
        )}
        <Link to="/" className={`${BTN_GHOST} block`}>Zur Liga</Link>
      </div>
    </div>
  );
};

// Ersetzt im Gastmodus nicht freigegebene Routen.
export const GuestRouteGuard = ({ children }) => {
  const isGuest = useIsGuest();
  const { pathname } = useLocation();
  if (!isGuest) return children;
  if (pathname === '/account/settings') return children;
  if (pathname.startsWith('/account')) return <GuestAccount />;
  if (GUEST_ALLOWED.some((test) => test(pathname))) return children;
  return <GuestLocked />;
};

// Dezentes Banner oben im Gastmodus.
export const GuestBanner = () => {
  const isGuest = useIsGuest();
  const { profile, isPreviewingManager } = useAuth();
  const tour = useTour();
  const { pathname } = useLocation();
  if (!isGuest || isPreviewingManager || pathname.startsWith('/account')) return null;
  const applied = Boolean(profile?.application);

  return (
    <div className="sticky top-0 z-30 px-3 pt-2">
      <div className="max-w-4xl mx-auto flex items-center gap-2 rounded-xl bg-[#171717]/90 backdrop-blur-xl border border-[#2e2e2e] px-3 py-2 oct-md">
        <Eye size={13} className="text-[#ff5c3e] shrink-0" />
        <span className="text-[10px] font-black uppercase tracking-widest text-gray-200 truncate">
          Gastmodus{applied ? ' · Bewerbung läuft' : ''}
        </span>
        {!applied && (
          <button onClick={tour.startApply} className="ml-auto shrink-0 text-[10px] font-black uppercase tracking-widest text-[#ff5c3e] hover:text-white cursor-pointer">
            Jetzt bewerben →
          </button>
        )}
      </div>
    </div>
  );
};
