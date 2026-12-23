import React, { useEffect } from 'react';
import { Link } from 'react-router-dom';
import { HelpCircle, ChevronRight, Settings, Wallet, Sparkles } from './ui/icons';
import { useAuth } from './AuthContext';
import { useTour } from './Tour';
import { useNextMatchday } from './useNextMatchday';
import { markInitialDataReady } from './appLoadState';
import accountLogo from './assets/account_logo.png';
import rulesLogo from './assets/rules_logo.png';
import pokalLogo from './assets/pokal_logo.png';
import archiveLogo from './assets/archive_logo.png';
import albumLogo from './assets/album_logo.png';
import remindersLogo from './assets/reminders_logo.png';
import advisorLogo from './assets/advisor_logo.png';
import adminLogo from './assets/admin_logo.png';
import { SeasonSnapshot } from './AccountStats';
import { PreviewManagerCard } from './PreviewManagerControls';
import EntryFeeCard from './EntryFeeCard';
import { ENTRY_FEE_CONFIG, getEntryFeeStatus, isEntryFeeExcluded } from './entryFeeConfig';
import TabPageHeader from './ui/TabPageHeader';
import { WRAPPED_CONFIG, canSeeWrapped } from './wrapped/wrappedConfig';
import { useUserAlbumCards } from './cardAlbum';
import { canSeeTcg } from './tcg/tcgConfig';

const BentoTile = ({ to, image, label, subtitle, accentBorder }) => (
  <Link
    to={to}
    className="card-surface oct-md rounded-2xl p-3.5 flex items-center gap-3 hover:bg-[#1d1e24] active:scale-[0.98] transition-all group min-w-0"
    style={accentBorder ? { borderColor: accentBorder, '--oct-bd': accentBorder } : undefined}
  >
    <div className="w-8 h-8 flex items-center justify-center shrink-0">
      <img src={image} alt="" className="w-7 h-7 object-contain group-hover:scale-105 transition-transform" />
    </div>
    <div className="min-w-0 flex-1">
      <div className="text-[13px] font-bold text-gray-100 leading-tight truncate">{label}</div>
      {subtitle && (
        <div className="text-[10px] font-medium text-[#7e8596] mt-0.5 truncate">{subtitle}</div>
      )}
    </div>
  </Link>
);

const getGreeting = () => {
  const hour = new Date().getHours();
  if (hour < 5) return 'Gute Nacht';
  if (hour < 11) return 'Guten Morgen';
  if (hour < 18) return 'Guten Tag';
  return 'Guten Abend';
};

const Account = () => {
  const {
    user,
    profile,
    isAdmin,
    isApproved,
    isFirebaseConfigured,
    isPreviewingManager,
    effectiveKickbaseId,
    effectiveKickbaseName,
    signOut,
  } = useAuth();
  const tour = useTour();
  const nextMatchday = useNextMatchday();
  const firstName = profile?.displayName?.split(' ')[0];
  const entryFeeConfirmed = Boolean(
    isFirebaseConfigured &&
    user &&
    isApproved &&
    !isEntryFeeExcluded(profile) &&
    getEntryFeeStatus(profile) === 'confirmed'
  );
  const showWrappedTile = canSeeWrapped({ isAdmin, isApproved, isFirebaseConfigured });
  const tcgEnabled = canSeeTcg({ isAdmin, isApproved, isFirebaseConfigured });
  const tcgOwnedCount = Object.keys(profile?.tcgState?.owned || {}).length;
  const savedAlbumCards = useUserAlbumCards(profile, user?.uid, effectiveKickbaseId);
  const showAlbumTile = showWrappedTile || tcgEnabled || savedAlbumCards.length > 0;

  useEffect(() => {
    markInitialDataReady();
  }, []);

  const eyebrow = nextMatchday
    ? `SEASON 2 · ST ${nextMatchday.number}`
    : 'SEASON 2 · 26/27';

  return (
    <div className="min-h-screen bg-[#000000] p-4 sm:p-10">
      <div className="max-w-lg mx-auto">
        {/* Top Header */}
        <div className="mb-4 sm:mb-6">
          <TabPageHeader
            logo={<img src={accountLogo} alt="Account Logo" className="w-full h-full object-contain" />}
            eyebrow={eyebrow}
            title={`${getGreeting()}${firstName ? `, ${firstName}` : ''}`}
            right={
              <Link
                to="/account/settings"
                aria-label="Einstellungen"
                title="Einstellungen"
                className="oct-sm inline-flex items-center justify-center w-9 h-9 rounded-xl bg-[#17181f] border border-white/15 hover:border-[#ff5c3e]/60 text-gray-200 hover:text-[#ff5c3e] transition-all active:scale-95 shrink-0 shadow-md"
              >
                <Settings size={17} />
              </Link>
            }
          />
        </div>

        {/* 1. Manager-Hero-Card + Pokal-Duell-Kachel (oder Spieler-Vorschau für neue Manager) */}
        {effectiveKickbaseId ? (
          <div>
            <SeasonSnapshot
              kickbaseId={effectiveKickbaseId}
              kickbaseName={effectiveKickbaseName}
              photoURL={isPreviewingManager ? null : user?.photoURL}
            />
          </div>
        ) : (
          <PreviewManagerCard showProfileLink />
        )}

        {/* 2. Startgeld-Pool (PayPal) */}
        <EntryFeeCard />

        {/* 2b. Hinrunde Wrapped Kachel (sichtbar für Admins im Preview-Modus, nach Freigabe für alle Manager) */}
        {showWrappedTile && (
          <div className="mb-5">
            <Link
              to={WRAPPED_CONFIG.route}
              className="card-surface kb-wrapped-tile oct-box rounded-2xl p-4 flex items-center gap-3.5 hover:bg-[#1d1e24] active:scale-[0.98] transition-all group min-w-0 relative overflow-hidden"
              style={{
                borderColor: 'rgba(255, 92, 62, 0.5)',
                '--oct-bd': 'rgba(255, 92, 62, 0.5)',
              }}
            >
              <div className="w-10 h-10 flex items-center justify-center shrink-0 relative">
                <div className="absolute inset-0 rounded-full bg-[#ff5c3e]/25 blur-md" />
                <img
                  src={archiveLogo}
                  alt=""
                  className="relative w-8 h-8 object-contain group-hover:scale-105 transition-transform"
                />
              </div>
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="text-[14px] font-black text-white leading-tight truncate">
                    Season 1 Wrapped
                  </span>
                  {WRAPPED_CONFIG.isPublic ? (
                    <span className="inline-flex items-center gap-1 text-[8px] font-black uppercase tracking-widest px-1.5 py-0.5 rounded bg-[#ff5c3e]/25 text-[#ff8a73] shrink-0">
                      <Sparkles size={9} />
                      Neu
                    </span>
                  ) : (
                    <span className="text-[8px] font-black uppercase tracking-widest px-1.5 py-0.5 rounded bg-purple-500/25 text-purple-200 shrink-0">
                      Admin-Preview
                    </span>
                  )}
                </div>
                <div className="text-[11px] font-medium text-[#b4bac9] mt-0.5 truncate">
                  Dein persönlicher Season-1-Rückblick (ST 1–14)
                </div>
              </div>
              <ChevronRight size={16} className="text-[#ff5c3e] shrink-0 group-hover:translate-x-0.5 transition-transform" />
            </Link>
          </div>
        )}

        {/* 3. 2x2 Bento-Grid: Liga & Mehr */}
        <div className="mb-5" data-tour="account-menu">
          <div className="text-[10px] font-black uppercase tracking-[0.16em] text-[#626978] mb-2.5 px-1">
            Liga & Mehr
          </div>
          <div className="grid grid-cols-2 gap-2.5">
            <BentoTile to="/rules" image={rulesLogo} label="Regelkatalog" subtitle="Liga-Regeln" />
            <BentoTile to="/pokal-rules" image={pokalLogo} label="Pokal-Regeln" subtitle="Modus & Ablauf" />
            <BentoTile to="/archiv" image={archiveLogo} label="Archiv" subtitle="Season 1 & Quali" />
            <BentoTile to="/account/reminders" image={remindersLogo} label="Push-Alarme" subtitle="Erinnerungen" />
            {showAlbumTile && (
              <Link
                to="/account/album"
                className="card-surface kb-album-tile oct-md rounded-2xl p-3.5 flex items-center gap-3 hover:bg-[#1d1e24] active:scale-[0.98] transition-all group min-w-0"
                style={{
                  borderColor: 'rgba(240, 194, 75, 0.36)',
                  '--oct-bd': 'rgba(240, 194, 75, 0.36)',
                }}
              >
                <div className="w-8 h-8 flex items-center justify-center shrink-0">
                  <img
                    src={albumLogo}
                    alt=""
                    className="w-7 h-7 object-contain group-hover:scale-105 transition-transform"
                  />
                </div>
                <div className="min-w-0 flex-1">
                  <div className="text-[13px] font-bold text-gray-100 leading-tight truncate">Sammelalbum</div>
                  <div className="text-[10px] font-bold text-[#e9c462] mt-0.5 truncate">
                    {tcgEnabled
                      ? tcgOwnedCount > 0
                        ? `${tcgOwnedCount} Karten · Store`
                        : 'Store & Heft'
                      : savedAlbumCards.length > 0
                        ? `${savedAlbumCards.length} ${savedAlbumCards.length === 1 ? 'Karte' : 'Karten'}`
                        : 'Deine Karten'}
                  </div>
                </div>
              </Link>
            )}
            {entryFeeConfirmed && (
              <a
                href={ENTRY_FEE_CONFIG.paypalPoolUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="card-surface oct-md rounded-2xl p-3.5 flex items-center gap-3 hover:bg-[#1d1e24] active:scale-[0.98] transition-all group min-w-0"
                style={{
                  borderColor: 'rgba(16, 185, 129, 0.32)',
                  '--oct-bd': 'rgba(16, 185, 129, 0.32)',
                }}
              >
                <div className="oct-sm oct-bd-none w-8 h-8 rounded-xl bg-emerald-500/15 text-emerald-400 flex items-center justify-center shrink-0">
                  <Wallet size={16} strokeWidth={2.2} />
                </div>
                <div className="min-w-0 flex-1">
                  <div className="text-[13px] font-bold text-gray-100 leading-tight truncate">Startgeld</div>
                  <div className="text-[10px] font-bold text-emerald-400 mt-0.5 truncate">
                    {ENTRY_FEE_CONFIG.amountEur} € bezahlt ✓
                  </div>
                </div>
              </a>
            )}
          </div>
        </div>

        {/* 3. Admin-Bento (nur für Admins sichtbar) */}
        {isAdmin && (
          <div className="mb-5">
            <div className="flex items-center justify-between mb-2.5 px-1">
              <span className="text-[10px] font-black uppercase tracking-[0.16em] text-[#626978]">Verwaltung</span>
              <span className="text-[9px] font-black uppercase tracking-[0.16em] text-purple-400">Admin</span>
            </div>
            <div className="grid grid-cols-2 gap-2.5">
              <BentoTile
                to="/admin/advisor"
                image={advisorLogo}
                label="Trading Advisor"
                subtitle="KI & Markt"
                accentBorder="rgba(167, 139, 250, 0.28)"
              />
              <BentoTile
                to="/admin"
                image={adminLogo}
                label="Admin Panel"
                subtitle="Steuerung"
                accentBorder="rgba(167, 139, 250, 0.28)"
              />
              <Link
                to="/admin/wrapped"
                className="col-span-2 card-surface kb-admin-wrapped-tile oct-md rounded-2xl p-3.5 flex items-center gap-3 hover:bg-[#1d1e24] active:scale-[0.98] transition-all group min-w-0"
                style={{
                  borderColor: 'rgba(255, 92, 62, 0.42)',
                  '--oct-bd': 'rgba(255, 92, 62, 0.42)',
                }}
              >
                <div className="w-8 h-8 flex items-center justify-center shrink-0">
                  <img src={archiveLogo} alt="" className="w-7 h-7 object-contain group-hover:scale-105 transition-transform" />
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2">
                    <span className="text-[13px] font-bold text-gray-100 leading-tight truncate">Wrapped Manager-Vorschau</span>
                    <span className="text-[8px] font-black uppercase tracking-widest px-1.5 py-0.5 rounded bg-purple-500/20 text-purple-300 shrink-0">
                      Admin
                    </span>
                  </div>
                  <div className="text-[10px] font-medium text-[#9aa1b3] mt-0.5 truncate">
                    Alle 26 Manager im Story-Format prüfen &amp; Start-Popup testen
                  </div>
                </div>
                <ChevronRight size={15} className="text-[#ff5c3e] shrink-0" />
              </Link>
            </div>
          </div>
        )}

        {/* 4. Kompakter Footer: App-Tutorial & Abmelden */}
        <div className="mt-6 pt-4 border-t border-white/[0.07] flex items-center justify-between gap-3 px-1">
          <button
            type="button"
            onClick={tour.start}
            className="inline-flex items-center gap-1.5 text-xs font-bold text-[#8b92a5] hover:text-white transition-colors py-1.5 cursor-pointer"
          >
            <HelpCircle size={14} strokeWidth={2.2} />
            <span>Neulings-Tour</span>
          </button>

          {isFirebaseConfigured && user && (
            <button
              type="button"
              onClick={signOut}
              className="text-[11px] font-extrabold uppercase tracking-widest text-red-400/75 hover:text-red-400 py-1.5 transition-colors cursor-pointer"
            >
              Abmelden
            </button>
          )}
        </div>
      </div>
    </div>
  );
};

export default Account;
