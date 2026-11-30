import React, { useEffect, useState } from 'react';
import { doc, serverTimestamp, updateDoc } from 'firebase/firestore';
import { db } from '../firebase';
import { useAuth } from '../AuthContext';
import { Check } from '../ui/icons';
import { BRAND_ICONS } from './brandIcons';
import { normalizePhone } from './contact';

// Bewerbung am Ende der Neulings-Reise.
//
// Gespeichert wird als Feld `application` am EIGENEN Nutzerprofil
// (users/{uid}). Das erlauben die bestehenden firestore.rules bereits
// (Self-Update ohne role/status-Änderung) – keine neue Collection, keine neue
// Vercel-Funktion. Admins sehen die Bewerbung im Admin-Panel unter
// "Ausstehend" und schalten wie gewohnt frei.
//
// Ohne Login kann nicht gespeichert werden: Das Formular wird zuerst
// ausgefüllt, danach meldet man sich an und die Bewerbung wird automatisch
// abgeschickt, sobald das Profil angelegt ist.

const EXPERIENCE_LABELS = { new: 'Neu bei Kickbase', some: 'Schon mal gespielt', pro: 'Spielt jede Saison' };
const SOURCES = ['Freunde / Liga-Mitglied', 'Arbeit / Uni', 'Social Media', 'Anders'];

const inputClass = 'w-full bg-black/60 border border-[#2e2e2e] rounded-xl px-3 py-2.5 text-sm text-white placeholder-[#626978] outline-none focus:border-[#ff5c3e] transition-colors';
const labelClass = 'block text-[9px] font-black uppercase tracking-widest text-[#8b92a5] mb-1.5';
const primaryBtn = 'w-full py-3 text-[11px] font-black uppercase tracking-widest text-white bg-[#ff5c3e] hover:bg-[#ff5c3e]/90 rounded-xl transition-colors cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed';

export default function ApplicationStep({ answers, contact = {}, onEditContact, quizScore, quizTotal, onDone }) {
  const { user, profile, isApproved, signInWithGoogle, signInWithEmail, signUpWithEmail, authError } = useAuth();
  const existing = profile?.application;

  const [form, setForm] = useState(() => ({
    kickbaseName: existing?.kickbaseName || '',
    source: existing?.source || '',
    message: existing?.message || '',
    rulesAccepted: Boolean(existing?.rulesAccepted),
  }));
  const [view, setView] = useState(existing ? 'sent' : 'form'); // form | auth | sending | sent
  const [pendingSubmit, setPendingSubmit] = useState(false);
  const [emailMode, setEmailMode] = useState('signup'); // signup | signin
  const [email, setEmail] = useState(contact.email || '');
  const [password, setPassword] = useState('');
  const [error, setError] = useState(null);

  const set = (key) => (e) => setForm((f) => ({ ...f, [key]: e.target.type === 'checkbox' ? e.target.checked : e.target.value }));
  const name = (contact.name || existing?.name || profile?.displayName || '').trim();
  const phone = normalizePhone(contact.phone) || existing?.phone || null;
  const contactEmail = user?.email || contact.email || existing?.email || null;
  const isValid = name.length >= 2 && form.kickbaseName.trim().length >= 2 && form.rulesAccepted;

  // Abschicken, sobald Login + Profil-Dokument vorhanden sind (das Profil
  // wird vom AuthContext beim ersten Login als 'pending' angelegt).
  useEffect(() => {
    if (!pendingSubmit || !user || !profile) return;
    let cancelled = false;
    (async () => {
      setView('sending');
      try {
        await updateDoc(doc(db, 'users', user.uid), {
          application: {
            name: name.slice(0, 80),
            email: (contactEmail || '').slice(0, 120) || null,
            phone,
            whatsappGroup: Boolean(phone && (contact.phone ? contact.whatsapp : existing?.whatsappGroup)),
            kickbaseName: form.kickbaseName.trim().slice(0, 60),
            experience: answers?.experience || null,
            source: form.source || null,
            message: form.message.trim().slice(0, 600),
            rulesAccepted: true,
            quizScore,
            quizTotal,
            submittedAt: serverTimestamp(),
          },
        });
        if (!cancelled) setView('sent');
      } catch (e) {
        console.error('Bewerbung konnte nicht gespeichert werden:', e);
        if (!cancelled) {
          setError('Bewerbung konnte nicht gespeichert werden. Bitte versuch es nochmal.');
          setView('form');
        }
      } finally {
        if (!cancelled) setPendingSubmit(false);
      }
    })();
    return () => { cancelled = true; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pendingSubmit, user, profile]);

  const submit = () => {
    setError(null);
    if (!isValid) return;
    setPendingSubmit(true);
    if (!user) setView('auth');
  };

  const handleGoogle = async () => {
    setError(null);
    try { await signInWithGoogle(); } catch { /* authError wird angezeigt */ }
  };

  const handleEmail = async (e) => {
    e.preventDefault();
    setError(null);
    try {
      if (emailMode === 'signup') await signUpWithEmail(email, password, name);
      else await signInWithEmail(email, password);
    } catch { /* authError wird angezeigt */ }
  };

  if (isApproved) {
    return (
      <div className="text-center py-2">
        <img src={BRAND_ICONS.liga} alt="" aria-hidden="true" className="w-16 h-16 mx-auto mb-3 object-contain" />
        <h3 className="text-base font-black uppercase text-white mb-1.5">Du bist schon dabei</h3>
        <p className="text-xs text-[#8b92a5] leading-relaxed mb-5">Dein Account ist bereits freigeschaltet, eine Bewerbung brauchst du nicht.</p>
        <button onClick={onDone} className={primaryBtn}>Weiter</button>
      </div>
    );
  }

  if (view === 'sent' || view === 'sending') {
    return (
      <div className="text-center py-2">
        <div className="relative w-16 h-16 mx-auto mb-3">
          <img src={BRAND_ICONS.account} alt="" aria-hidden="true" className="w-full h-full object-contain" />
          <span className="absolute -bottom-1 -right-1 w-6 h-6 rounded-full bg-[#111] border border-[#ff5c3e]/50 text-[#ff5c3e] flex items-center justify-center">
            {view === 'sending' ? <span className="w-3 h-3 border-2 border-current border-t-transparent rounded-full animate-spin" /> : <Check size={13} strokeWidth={3.5} />}
          </span>
        </div>
        <h3 className="text-base font-black uppercase text-white mb-1.5">{view === 'sending' ? 'Wird gesendet …' : 'Bewerbung ist raus'}</h3>
        <p className="text-xs text-[#8b92a5] leading-relaxed mb-5">
          Die Admins schauen sie sich an und schalten dich frei. Bis dahin kannst du im Gastmodus Liga, Pokal und Live verfolgen.
        </p>
        {view === 'sent' && (
          <div className="space-y-2">
            <button onClick={onDone} className={primaryBtn}>Weiter</button>
            <button onClick={() => setView('form')} className="w-full py-2 text-[10px] font-black uppercase tracking-widest text-[#8b92a5] hover:text-white cursor-pointer">
              Angaben bearbeiten
            </button>
          </div>
        )}
      </div>
    );
  }

  if (view === 'auth') {
    return (
      <div>
        <h3 className="text-base font-black uppercase text-white mb-1">Letzter Schritt: Login</h3>
        <p className="text-xs text-[#8b92a5] leading-relaxed mb-4">Damit wir dich erreichen und später freischalten können. Deine Bewerbung wird danach automatisch abgeschickt.</p>

        {user && !profile ? (
          <div className="text-center text-xs text-[#8b92a5] py-6">Profil wird angelegt …</div>
        ) : (
          <>
            <button onClick={handleGoogle} className="w-full flex items-center justify-center gap-2 py-3 rounded-xl bg-white text-black text-[11px] font-black uppercase tracking-widest hover:bg-gray-200 transition-colors cursor-pointer mb-3">
              Mit Google fortfahren
            </button>
            <div className="flex items-center gap-2 my-3 text-[9px] font-bold uppercase tracking-widest text-[#626978]">
              <span className="flex-1 h-px bg-[#2e2e2e]" />oder per E-Mail<span className="flex-1 h-px bg-[#2e2e2e]" />
            </div>
            <form onSubmit={handleEmail} className="space-y-2">
              <input type="email" required autoComplete="email" placeholder="E-Mail" value={email} onChange={(e) => setEmail(e.target.value)} className={inputClass} />
              <input type="password" required minLength={6} autoComplete={emailMode === 'signup' ? 'new-password' : 'current-password'} placeholder="Passwort" value={password} onChange={(e) => setPassword(e.target.value)} className={inputClass} />
              <button type="submit" className={primaryBtn}>{emailMode === 'signup' ? 'Account anlegen & bewerben' : 'Einloggen & bewerben'}</button>
            </form>
            <button
              onClick={() => setEmailMode((m) => (m === 'signup' ? 'signin' : 'signup'))}
              className="w-full mt-2 py-1.5 text-[10px] font-bold text-[#8b92a5] hover:text-white cursor-pointer"
            >
              {emailMode === 'signup' ? 'Ich habe schon einen Account' : 'Neuen Account anlegen'}
            </button>
          </>
        )}
        {(authError || error) && <p className="text-[11px] text-red-400 mt-2 text-center">{error || authError}</p>}
        <button onClick={() => { setPendingSubmit(false); setView('form'); }} className="w-full mt-2 py-1.5 text-[10px] font-black uppercase tracking-widest text-[#626978] hover:text-white cursor-pointer">
          ← Zurück zum Formular
        </button>
      </div>
    );
  }

  return (
    <div>
      <div className="flex items-center gap-3 mb-4">
        <img src={BRAND_ICONS.account} alt="" aria-hidden="true" className="w-12 h-12 object-contain shrink-0" />
        <div className="min-w-0">
          <h3 className="text-base font-black uppercase text-white leading-tight">Deine Bewerbung</h3>
          <p className="text-xs text-[#8b92a5] leading-relaxed">Kurz & schmerzlos. Die Admins melden sich bei dir.</p>
        </div>
      </div>

      <div className="space-y-3">
        <div className="flex items-center gap-2 rounded-xl bg-white/[0.04] border border-white/[0.07] px-3 py-2.5">
          <div className="min-w-0 flex-1">
            <div className="text-[13px] font-bold text-white truncate">{name || 'Name fehlt'}</div>
            <div className="text-[11px] text-[#8b92a5] truncate">{contactEmail || 'E-Mail fehlt'}</div>
            {phone && (
              <div className="text-[11px] text-[#8b92a5] truncate">
                {phone}{(contact.phone ? contact.whatsapp : existing?.whatsappGroup) && <span className="text-emerald-300"> · WhatsApp-Gruppe ✓</span>}
              </div>
            )}
          </div>
          {onEditContact && (
            <button type="button" onClick={onEditContact} className="text-[10px] font-black uppercase tracking-widest text-[#ff5c3e] hover:text-white cursor-pointer shrink-0">
              Ändern
            </button>
          )}
        </div>
        <div>
          <label className={labelClass}>Dein Kickbase-Name</label>
          <input value={form.kickbaseName} onChange={set('kickbaseName')} maxLength={60} placeholder="So heißt du in der Kickbase-App" className={inputClass} />
        </div>
        <div>
          <label className={labelClass}>Woher kennst du uns?</label>
          <div className="grid grid-cols-2 gap-1.5">
            {SOURCES.map((s) => (
              <button
                key={s}
                type="button"
                onClick={() => setForm((f) => ({ ...f, source: f.source === s ? '' : s }))}
                className={`px-2.5 py-2 rounded-lg text-[11px] font-bold border transition-colors cursor-pointer ${form.source === s ? 'bg-[#ff5c3e]/15 border-[#ff5c3e] text-white' : 'bg-[#171717] border-[#2e2e2e] text-[#8b92a5] hover:text-white'}`}
              >
                {s}
              </button>
            ))}
          </div>
        </div>
        <div>
          <label className={labelClass}>Noch was? <span className="normal-case tracking-normal font-semibold text-[#626978]">(optional)</span></label>
          <textarea value={form.message} onChange={set('message')} maxLength={600} rows={2} placeholder="Lieblingsverein, Kampfansage, …" className={`${inputClass} resize-none`} />
        </div>

        {answers?.experience && (
          <div className="text-[10px] text-[#626978]">Erfahrung: <span className="text-[#a1a8b8] font-bold">{EXPERIENCE_LABELS[answers.experience]}</span>{quizTotal > 0 && <> · Regel-Check: <span className="text-[#a1a8b8] font-bold">{quizScore}/{quizTotal}</span></>}</div>
        )}

        <label className="flex items-start gap-2.5 cursor-pointer select-none">
          <input type="checkbox" checked={form.rulesAccepted} onChange={set('rulesAccepted')} className="mt-0.5 accent-[#ff5c3e] w-4 h-4 shrink-0" />
          <span className="text-[11px] text-[#a1a8b8] leading-snug">Ich habe die Liga-Regeln gelesen und halte mich dran.</span>
        </label>
      </div>

      {error && <p className="text-[11px] text-red-400 mt-3">{error}</p>}
      <button onClick={submit} disabled={!isValid} className={`${primaryBtn} mt-4`}>
        {user ? 'Bewerbung abschicken' : 'Weiter zum Login'}
      </button>
    </div>
  );
}
