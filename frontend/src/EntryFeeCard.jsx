import React, { useState } from 'react';
import { doc, serverTimestamp, updateDoc } from 'firebase/firestore';
import { db } from './firebase';
import { useAuth } from './AuthContext';
import {
  ENTRY_FEE_CONFIG,
  getEntryFeeStatus,
  isEntryFeeExcluded,
  resolveEntryFeeDisplayName,
} from './entryFeeConfig';
import { Wallet, ExternalLink, CheckCircle2, Clock, Check } from './ui/icons';
import StatusPill from './ui/StatusPill';

// Manager-Karte im Account-Tab für den freiwilligen PayPal-Startgeld-Pool.
// Speichert den Status direkt am eigenen Profil (users/{uid}.entryFee), was
// bestehende firestore.rules bereits für Self-Updates erlauben.
export default function EntryFeeCard() {
  const { user, profile, isApproved, isFirebaseConfigured } = useAuth();
  const [saving, setSaving] = useState(false);
  const [copiedHint, setCopiedHint] = useState(false);

  if (!isFirebaseConfigured || !user || !isApproved || isEntryFeeExcluded(profile)) return null;

  const status = getEntryFeeStatus(profile);
  // Sobald das Startgeld bestätigt ist, wird es platzsparend als kleine
  // Bento-Kachel im Abschnitt "Liga & Mehr" in Account.jsx angezeigt.
  if (status === 'confirmed') return null;

  const kickbaseHint = resolveEntryFeeDisplayName(profile);

  const copyHintBeforePaypal = () => {
    if (kickbaseHint && navigator.clipboard?.writeText) {
      navigator.clipboard.writeText(kickbaseHint).then(() => {
        setCopiedHint(true);
        window.setTimeout(() => setCopiedHint(false), 3500);
      }).catch(() => {});
    }
    // Zeitpunkt des PayPal-Pool-Klicks für die Gegenprüfung im Admin-Panel protokollieren
    updateDoc(doc(db, 'users', user.uid), {
      'entryFee.season': ENTRY_FEE_CONFIG.seasonKey,
      'entryFee.amountEur': ENTRY_FEE_CONFIG.amountEur,
      'entryFee.paypalClickedAt': serverTimestamp(),
      'entryFee.updatedAt': serverTimestamp(),
    }).catch(() => {});
  };

  const updateStatus = async (nextStatus) => {
    if (saving) return;
    setSaving(true);
    const existingFee = profile?.entryFee?.season === ENTRY_FEE_CONFIG.seasonKey ? profile.entryFee : {};
    try {
      await updateDoc(doc(db, 'users', user.uid), {
        entryFee: {
          ...existingFee,
          season: ENTRY_FEE_CONFIG.seasonKey,
          amountEur: ENTRY_FEE_CONFIG.amountEur,
          status: nextStatus,
          ...(nextStatus === 'claimed' ? { claimedAt: serverTimestamp() } : {}),
          updatedAt: serverTimestamp(),
        },
      });
    } catch (err) {
      console.error('Startgeld-Status konnte nicht gespeichert werden:', err);
    } finally {
      setSaving(false);
    }
  };

  const pill =
    status === 'confirmed'
      ? { label: 'Bestätigt', variant: 'green', icon: CheckCircle2 }
      : status === 'claimed'
        ? { label: 'Wird geprüft', variant: 'yellow', icon: Clock }
        : status === 'opted_out'
          ? { label: 'Ohne Einsatz', variant: 'neutral', icon: null }
          : { label: 'Offen', variant: 'accent', icon: null };

  return (
    <div className="mb-5">
      <div className="flex items-center justify-between mb-2.5 px-1">
        <span className="text-[10px] font-black uppercase tracking-[0.16em] text-[#626978]">
          Startgeld · {ENTRY_FEE_CONFIG.seasonLabel}
        </span>
        <StatusPill icon={pill.icon} variant={pill.variant}>{pill.label}</StatusPill>
      </div>

      <div
        className="card-surface oct-md rounded-2xl p-4"
        style={
          status === 'confirmed'
            ? { borderColor: 'rgba(16, 185, 129, 0.35)', '--oct-bd': 'rgba(16, 185, 129, 0.35)' }
            : status === 'claimed'
              ? { borderColor: 'rgba(234, 179, 8, 0.35)', '--oct-bd': 'rgba(234, 179, 8, 0.35)' }
              : undefined
        }
      >
        <div className="flex items-start gap-3">
          <div className={`oct-sm oct-bd-none w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${
            status === 'confirmed'
              ? 'bg-emerald-500/15 text-emerald-400'
              : status === 'claimed'
                ? 'bg-yellow-500/15 text-yellow-400'
                : 'bg-[#ff5c3e]/12 text-[#ff5c3e]'
          }`}>
            <Wallet size={17} strokeWidth={2.2} />
          </div>

          <div className="min-w-0 flex-1">
            <div className="text-[13px] font-bold text-gray-100 leading-tight">
              PayPal-Spendenpool ({ENTRY_FEE_CONFIG.amountEur} € · freiwillig)
            </div>

            {status === 'confirmed' ? (
              <p className="text-[11px] text-emerald-300/90 mt-1 leading-relaxed">
                Dein Einsatz von {ENTRY_FEE_CONFIG.amountEur} € wurde von den Admins bestätigt. Viel Erfolg in der Saison!
              </p>
            ) : status === 'claimed' ? (
              <p className="text-[11px] text-[#a1a8b8] mt-1 leading-relaxed">
                Danke! Deine Einzahlung ist gemeldet – ein Admin gleicht sie kurz mit dem PayPal-Pool ab und hakt dich ab.
              </p>
            ) : status === 'opted_out' ? (
              <p className="text-[11px] text-[#8b92a5] mt-1 leading-relaxed">
                Du spielst diese Saison ohne Einsatz mit. Du kannst dich jederzeit noch umentscheiden.
              </p>
            ) : (
              <p className="text-[11px] text-[#9aa1b3] mt-1 leading-relaxed">
                100 % gehen in den Preispool. Bitte schreib{' '}
                {kickbaseHint ? <span className="text-white font-bold">„{kickbaseHint}“</span> : 'deinen Kickbase-Namen'}{' '}
                in die PayPal-Nachricht und melde deine Zahlung danach kurz hier.
              </p>
            )}
          </div>
        </div>

        {status !== 'confirmed' && (
          <div className="mt-3.5 flex flex-wrap items-center gap-2">
            <a
              href={ENTRY_FEE_CONFIG.paypalPoolUrl}
              target="_blank"
              rel="noopener noreferrer"
              onClick={copyHintBeforePaypal}
              className="oct-sm oct-bd-none inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#ff5c3e] hover:bg-[#ff4b2b] text-white text-[10px] font-black uppercase tracking-widest transition-colors"
            >
              <span>Zum PayPal-Pool</span>
              <ExternalLink size={12} strokeWidth={2.5} />
            </a>

            {status !== 'claimed' ? (
              <button
                type="button"
                disabled={saving}
                onClick={() => updateStatus('claimed')}
                className="oct-sm oct-bd-green inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-xl bg-emerald-500/12 border border-emerald-500/35 text-emerald-300 hover:bg-emerald-500/20 text-[10px] font-black uppercase tracking-widest transition-colors cursor-pointer disabled:opacity-50"
              >
                <Check size={12} strokeWidth={3} />
                <span>Ich habe eingezahlt</span>
              </button>
            ) : (
              <button
                type="button"
                disabled={saving}
                onClick={() => updateStatus('open')}
                className="oct-sm px-3 py-2 rounded-xl bg-[#171717] border border-[#2e2e2e] text-[#8b92a5] hover:text-white text-[10px] font-bold uppercase tracking-widest transition-colors cursor-pointer disabled:opacity-50"
              >
                Zurückziehen
              </button>
            )}

            {status === 'open' && (
              <button
                type="button"
                disabled={saving}
                onClick={() => updateStatus('opted_out')}
                className="ml-auto text-[10px] font-bold text-[#626978] hover:text-[#a1a8b8] py-1.5 px-1 transition-colors cursor-pointer disabled:opacity-50"
              >
                Ohne Einsatz
              </button>
            )}
          </div>
        )}
        {copiedHint && (
          <p className="text-[10px] text-emerald-300 mt-2">
            „{kickbaseHint}“ wurde in deine Zwischenablage kopiert – einfach bei PayPal als Nachricht einfügen.
          </p>
        )}
      </div>
    </div>
  );
}
