import React, { useState } from 'react';
import { useAuth } from '../AuthContext';
import { BrandIcon } from './JourneyCards';
import { normalizePhone, isValidEmail } from './contact';

// Kontakt-Schritt – NUR auf dem Pfad "Ich will mitspielen", direkt nach dem
// Check-in. Die Daten bleiben bis zur Bewerbung lokal in der Reise
// (localStorage) und werden erst mit der Bewerbung am eigenen Profil
// gespeichert (lesbar nur für die Person selbst und Admins, siehe firestore.rules).

const inputClass = 'w-full bg-black/60 border border-[#2e2e2e] rounded-xl px-3 py-2.5 text-sm text-white placeholder-[#626978] outline-none focus:border-[#ff5c3e] transition-colors';
const labelClass = 'block text-[9px] font-black uppercase tracking-widest text-[#8b92a5] mb-1.5';

export default function ContactStep({ contact, onChange, onNext }) {
  const { user } = useAuth();
  const [touched, setTouched] = useState(false);
  const c = { name: '', email: user?.email || '', phone: '', whatsapp: false, ...contact };
  if (user?.email) c.email = user.email;

  const set = (key, value) => onChange({ ...c, [key]: value });
  const phoneDigits = normalizePhone(c.phone);
  const phoneOk = !c.phone.trim() || Boolean(phoneDigits);
  const valid = c.name.trim().length >= 2 && isValidEmail(c.email) && phoneOk;

  const submit = () => {
    setTouched(true);
    if (!valid) return;
    onChange({ ...c, name: c.name.trim(), email: c.email.trim(), whatsapp: Boolean(phoneDigits && c.whatsapp) });
    onNext();
  };

  return (
    <div>
      <div className="flex items-center gap-3 mb-2.5">
        <BrandIcon name="account" size={48} />
        <div className="min-w-0">
          <div className="text-[9px] font-black uppercase tracking-widest text-[#ff5c3e] mb-0.5">Check-in</div>
          <h3 className="text-lg font-black uppercase text-white leading-tight">Stark, du willst rein!</h3>
        </div>
      </div>
      <p className="text-[13px] text-[#a1a8b8] leading-relaxed mb-4">
        Wie erreichen wir dich? Dann können wir uns direkt nach deiner Bewerbung melden.
      </p>

      <div className="space-y-3">
        <div>
          <label className={labelClass}>Name</label>
          <input value={c.name} onChange={(e) => set('name', e.target.value)} maxLength={80} autoComplete="name" placeholder="Vor- und Nachname" className={inputClass} />
        </div>
        <div>
          <label className={labelClass}>E-Mail</label>
          <input
            type="email"
            value={c.email}
            onChange={(e) => set('email', e.target.value)}
            readOnly={Boolean(user?.email)}
            maxLength={120}
            autoComplete="email"
            placeholder="du@beispiel.de"
            className={`${inputClass} ${user?.email ? 'opacity-70' : ''} ${touched && !isValidEmail(c.email) ? 'border-red-500/60' : ''}`}
          />
        </div>
        <div>
          <label className={labelClass}>WhatsApp-Nummer <span className="normal-case tracking-normal font-semibold text-[#626978]">(optional)</span></label>
          <input
            type="tel"
            value={c.phone}
            onChange={(e) => onChange({ ...c, phone: e.target.value, whatsapp: e.target.value.trim() ? c.whatsapp : false })}
            maxLength={24}
            autoComplete="tel"
            inputMode="tel"
            placeholder="+49 151 …"
            className={`${inputClass} ${!phoneOk ? 'border-red-500/60' : ''}`}
          />
          {!phoneOk && <p className="text-[10px] text-red-400 mt-1">Bitte eine gültige Handynummer eingeben.</p>}
        </div>

        {phoneDigits && (
          <label className="flex items-start gap-2.5 cursor-pointer select-none rounded-xl bg-emerald-500/5 border border-emerald-500/25 px-3 py-2.5">
            <input type="checkbox" checked={Boolean(c.whatsapp)} onChange={(e) => set('whatsapp', e.target.checked)} className="mt-0.5 accent-emerald-500 w-4 h-4 shrink-0" />
            <span className="text-[11px] text-gray-200 leading-snug">
              <span className="font-black text-emerald-300">WhatsApp-Gruppe:</span> Fügt mich nach der Aufnahme zur Liga-Gruppe hinzu.
            </span>
          </label>
        )}

        <p className="text-[10px] text-[#626978] leading-snug">
          Nur die Admins sehen deine Kontaktdaten. Wir nutzen sie ausschließlich für die Liga.
        </p>
      </div>

      <button
        onClick={submit}
        disabled={touched && !valid}
        className="w-full mt-4 py-3 text-[11px] font-black uppercase tracking-widest text-white bg-[#ff5c3e] hover:bg-[#ff5c3e]/90 rounded-xl transition-colors cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
      >
        Weiter
      </button>
    </div>
  );
}
