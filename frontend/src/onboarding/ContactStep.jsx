import React, { useEffect, useRef } from 'react';
import { motion as Motion } from 'framer-motion';
import { useAuth } from '../AuthContext';
import { BrandIcon } from './JourneyCards';
import { normalizePhone, isValidEmail } from './contact';
import { Check } from '../ui/icons';

// Kontakt-Schritte – NUR auf dem Pfad "Ich will mitspielen", direkt nach dem
// Check-in. Bewusst kleinteilig: eine Frage pro Karte (Name → Kickbase-Name
// → E-Mail → WhatsApp). Die Daten bleiben bis zur Bewerbung lokal in der
// Reise (localStorage) und werden erst mit der Bewerbung am eigenen Profil
// gespeichert (lesbar nur für die Person selbst und Admins, siehe firestore.rules).

const inputClass = 'w-full bg-black/60 border border-[#2e2e2e] rounded-xl px-4 py-3.5 text-base text-white placeholder-[#626978] outline-none focus:border-[#ff5c3e] transition-colors';
const primaryBtn = 'w-full mt-4 py-3 text-[11px] font-black uppercase tracking-widest text-white bg-[#ff5c3e] hover:bg-[#ff5c3e]/90 rounded-xl transition-colors cursor-pointer disabled:opacity-35 disabled:cursor-not-allowed';

const firstName = (name) => String(name || '').trim().split(/\s+/)[0] || '';

const CONTACT_FIELDS = {
  name: {
    icon: 'account',
    title: () => 'Wie heißt du?',
    text: () => 'Damit wir wissen, wer da an die Tür klopft.',
    placeholder: 'Vor- und Nachname',
    autoComplete: 'name',
    maxLength: 80,
    valid: (c) => String(c.name || '').trim().length >= 2,
  },
  kickbaseName: {
    icon: 'kader',
    title: (c) => `Und in Kickbase, ${firstName(c.name) || 'Manager'}?`,
    text: () => 'Dein Managername in der Kickbase-App. So ordnen wir dich in der Liga zu.',
    placeholder: 'z. B. TorfabrikFC',
    autoComplete: 'nickname',
    maxLength: 60,
    valid: (c) => String(c.kickbaseName || '').trim().length >= 2,
  },
  email: {
    icon: 'news',
    title: () => 'Wohin dürfen wir schreiben?',
    text: () => 'Für die Rückmeldung zu deiner Bewerbung. Kein Spam, versprochen.',
    placeholder: 'du@beispiel.de',
    type: 'email',
    autoComplete: 'email',
    maxLength: 120,
    valid: (c) => isValidEmail(c.email),
  },
};

// Eine Frage mit einem großen Eingabefeld. Enter = weiter.
export function ContactFieldStep({ field, contact, onChange, onNext }) {
  const { user } = useAuth();
  const cfg = CONTACT_FIELDS[field];
  const inputRef = useRef(null);
  const lockedEmail = field === 'email' && Boolean(user?.email);
  const c = { ...contact, ...(lockedEmail ? { email: user.email } : {}) };
  const valid = cfg.valid(c);

  useEffect(() => {
    if (lockedEmail && contact.email !== user.email) onChange({ ...contact, email: user.email });
    const t = setTimeout(() => inputRef.current?.focus(), 250);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [field]);

  const next = () => {
    if (!valid) return;
    onChange({ ...c, [field]: String(c[field] || '').trim() });
    onNext();
  };

  return (
    <form onSubmit={(e) => { e.preventDefault(); next(); }}>
      <div className="flex flex-col items-center text-center mb-4">
        <BrandIcon name={cfg.icon} size={64} className="mb-2" />
        <div className="text-[9px] font-black uppercase tracking-widest text-[#ff5c3e] mb-1">Über dich</div>
        <h3 className="text-lg font-black uppercase text-white leading-tight mb-1.5">{cfg.title(c)}</h3>
        <p className="text-[13px] text-[#a1a8b8] leading-relaxed">{cfg.text(c)}</p>
      </div>
      <input
        ref={inputRef}
        type={cfg.type || 'text'}
        value={c[field] || ''}
        onChange={(e) => onChange({ ...c, [field]: e.target.value })}
        readOnly={lockedEmail}
        maxLength={cfg.maxLength}
        autoComplete={cfg.autoComplete}
        placeholder={cfg.placeholder}
        className={`${inputClass} ${lockedEmail ? 'opacity-70' : ''}`}
      />
      {lockedEmail && <p className="text-[10px] text-[#626978] mt-1.5">Aus deinem Login übernommen.</p>}
      <button type="submit" disabled={!valid} className={primaryBtn}>Weiter</button>
    </form>
  );
}

// WhatsApp-Gruppe: erst Ja/Nein, bei Ja die Nummer. "Ja" ist die aktive Einwilligung.
export function WhatsappStep({ contact, onChange, onNext }) {
  const inputRef = useRef(null);
  const wants = contact.whatsapp === true;
  const phoneOk = Boolean(normalizePhone(contact.phone));

  useEffect(() => {
    if (!wants) return undefined;
    const t = setTimeout(() => inputRef.current?.focus(), 200);
    return () => clearTimeout(t);
  }, [wants]);

  const choose = (yes) => {
    if (yes) {
      onChange({ ...contact, whatsapp: true });
    } else {
      onChange({ ...contact, whatsapp: false, phone: '' });
      setTimeout(onNext, 180);
    }
  };

  const option = (yes, label, hint) => {
    const selected = yes ? wants : contact.whatsapp === false;
    return (
      <Motion.button
        type="button"
        whileTap={{ scale: 0.97 }}
        onClick={() => choose(yes)}
        className={`w-full text-left px-4 py-3 rounded-xl border flex items-center gap-3 transition-colors cursor-pointer oct-md ${selected ? (yes ? 'bg-emerald-500/10 border-emerald-500/60' : 'bg-[#ff5c3e]/10 border-[#ff5c3e]') : 'bg-[#171717] border-[#2e2e2e] hover:border-[#ff5c3e]/60'}`}
      >
        <div className="min-w-0 flex-1">
          <div className="text-sm font-black text-white">{label}</div>
          <div className="text-[11px] text-[#8b92a5]">{hint}</div>
        </div>
        <span className={`w-5 h-5 rounded-full border flex items-center justify-center shrink-0 ${selected ? (yes ? 'bg-emerald-500 border-emerald-500 text-black' : 'bg-[#ff5c3e] border-[#ff5c3e] text-white') : 'border-[#3a3a3a]'}`}>
          {selected && <Check size={12} strokeWidth={4} />}
        </span>
      </Motion.button>
    );
  };

  return (
    <form onSubmit={(e) => { e.preventDefault(); if (wants && phoneOk) onNext(); }}>
      <div className="flex flex-col items-center text-center mb-4">
        <BrandIcon name="reminders" size={64} className="mb-2" />
        <div className="text-[9px] font-black uppercase tracking-widest text-[#ff5c3e] mb-1">Über dich</div>
        <h3 className="text-lg font-black uppercase text-white leading-tight mb-1.5">Bock auf die WhatsApp-Gruppe?</h3>
        <p className="text-[13px] text-[#a1a8b8] leading-relaxed">Dort läuft der Liga-Talk: Transfers, Sticheleien, Ankündigungen.</p>
      </div>

      <div className="space-y-2">
        {option(true, 'Ja, fügt mich hinzu', 'Nach deiner Aufnahme')}
        {option(false, 'Nein danke', 'Kannst du später jederzeit nachholen')}
      </div>

      {wants && (
        <Motion.div initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} className="mt-3">
          <input
            ref={inputRef}
            type="tel"
            inputMode="tel"
            autoComplete="tel"
            maxLength={24}
            value={contact.phone || ''}
            onChange={(e) => onChange({ ...contact, phone: e.target.value })}
            placeholder="Deine Handynummer, z. B. 0151 …"
            className={`${inputClass} ${contact.phone && !phoneOk ? 'border-red-500/60' : ''}`}
          />
          {contact.phone && !phoneOk && <p className="text-[10px] text-red-400 mt-1">Bitte eine gültige Handynummer eingeben.</p>}
          <button type="submit" disabled={!phoneOk} className={primaryBtn}>Weiter</button>
        </Motion.div>
      )}

      <p className="text-[10px] text-[#626978] leading-snug mt-3 text-center">
        Nur die Admins sehen deine Kontaktdaten. Wir nutzen sie ausschließlich für die Liga.
      </p>
    </form>
  );
}
