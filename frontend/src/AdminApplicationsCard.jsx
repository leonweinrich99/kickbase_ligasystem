import React, { useState } from 'react';
import { doc, updateDoc } from 'firebase/firestore';
import { db } from './firebase';
import { formatRelativeTime } from './articleEngagement';
import { buildWelcomeWhatsappText, normalizePhone, whatsappLink } from './onboarding/contact';
import { Check, X, CheckCircle2, XCircle, Clock } from './ui/icons';
import StatusPill from './ui/StatusPill';
import Toggle from './Toggle';

// Bewerbungen aus der Neulings-Reise (users/{uid}.application).
// Eigener Tab im Admin-Panel: offene Bewerbungen zuerst, mit Kontakt,
// Annehmen/Ablehnen und Haken "in WhatsApp-Gruppe aufgenommen".

const EXPERIENCE_LABELS = { new: 'Neu bei Kickbase', some: 'Schon mal gespielt', pro: 'Spielt jede Saison' };

// Bewerbung aus der Neulings-Reise (users/{uid}.application).
export const ApplicationCard = ({ application }) => {
  const [copiedPhone, setCopiedPhone] = useState(false);
  const submitted = application.submittedAt?.toDate ? application.submittedAt.toDate() : null;
  const normalizedPhone = application.phone ? normalizePhone(application.phone) : null;
  const welcomeText = buildWelcomeWhatsappText(application);
  const waHref = application.phone ? whatsappLink(application.phone, welcomeText) : null;
  const displayPhone = normalizedPhone || application.phone;

  const copyPhone = () => {
    if (!displayPhone || !navigator.clipboard?.writeText) return;
    navigator.clipboard.writeText(displayPhone).then(() => {
      setCopiedPhone(true);
      window.setTimeout(() => setCopiedPhone(false), 1800);
    }).catch(() => {});
  };

  const facts = [
    ['Kickbase', application.kickbaseName],
    ['Erfahrung', EXPERIENCE_LABELS[application.experience] || '–'],
    ['Regel-Check', application.quizTotal ? `${application.quizScore}/${application.quizTotal}` : '–'],
    ['Quelle', application.source || '–'],
  ];
  return (
    <div className="oct-md oct-bd-accent bg-[#ff5c3e]/5 border border-[#ff5c3e]/30 rounded-xl px-3.5 py-3">
      <div className="flex items-center justify-between gap-2 mb-2">
        <span className="text-[9px] font-black uppercase tracking-widest text-[#ff5c3e]">Bewerbung · {application.name}</span>
        {submitted && <span className="text-[9px] text-[#8b92a5] tabular-nums">{formatRelativeTime(submitted)}</span>}
      </div>
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-x-3 gap-y-1.5">
        {facts.map(([label, value]) => (
          <div key={label} className="min-w-0">
            <div className="text-[8px] font-bold uppercase tracking-widest text-[#626978]">{label}</div>
            <div className="text-[11px] font-bold text-gray-200 truncate">{value}</div>
          </div>
        ))}
      </div>
      {(application.email || application.phone) && (
        <div className="flex items-center gap-2 flex-wrap mt-2.5">
          {application.email && (
            <a href={`mailto:${application.email}`} className="oct-sm text-[10px] font-bold text-gray-200 bg-[#171717] border border-[#2e2e2e] hover:border-[#404040] rounded-lg px-2 py-1 truncate max-w-full">
              {application.email}
            </a>
          )}
          {application.phone && (
            <>
              <a
                href={waHref || `tel:${displayPhone}`}
                target={waHref ? '_blank' : undefined}
                rel={waHref ? 'noopener noreferrer' : undefined}
                className="oct-sm oct-bd-green text-[10px] font-bold text-emerald-300 bg-emerald-500/10 border border-emerald-500/30 hover:bg-emerald-500/20 rounded-lg px-2 py-1"
              >
                WhatsApp · {displayPhone}
              </a>
              <button
                type="button"
                onClick={copyPhone}
                className="oct-sm text-[10px] font-bold text-gray-300 bg-[#171717] border border-[#2e2e2e] hover:border-[#404040] rounded-lg px-2 py-1 cursor-pointer"
              >
                {copiedPhone ? 'Kopiert ✓' : 'Kopieren'}
              </button>
            </>
          )}
          {application.phone && (
            <span className={`text-[9px] font-black uppercase tracking-widest ${application.whatsappGroup ? 'text-emerald-400' : 'text-[#626978]'}`}>
              {application.whatsappGroup ? 'Will in die Gruppe' : 'Keine Gruppe gewünscht'}
            </span>
          )}
        </div>
      )}
      {application.message && (
        <p className="mt-2 text-[11px] text-[#a1a8b8] leading-snug whitespace-pre-line">„{application.message}“</p>
      )}
    </div>
  );
};


const STATUS = {
  pending: { label: 'Offen', variant: 'yellow', icon: Clock },
  approved: { label: 'Angenommen', variant: 'green', icon: CheckCircle2 },
  rejected: { label: 'Abgelehnt', variant: 'red', icon: XCircle },
};

const FILTERS = [
  { id: 'pending', label: 'Offen' },
  { id: 'approved', label: 'Angenommen' },
  { id: 'rejected', label: 'Abgelehnt' },
  { id: 'all', label: 'Alle' },
];

const submittedMs = (u) => {
  const t = u.application?.submittedAt;
  return t?.toMillis ? t.toMillis() : 0;
};

const ApplicationEntry = ({ u, onSetStatus }) => {
  const app = u.application;
  const st = STATUS[u.status] || STATUS.pending;
  const wantsGroup = Boolean(app.phone && app.whatsappGroup);

  const toggleWhatsappAdded = () => {
    updateDoc(doc(db, 'users', u.id), { 'application.whatsappAdded': !app.whatsappAdded });
  };

  return (
    <div className="card-surface oct-md rounded-xl p-3 space-y-2.5">
      <div className="flex items-center gap-2.5">
        <div className="w-8 h-8 rounded-full hex-beacon bg-[#1f1f1f] flex items-center justify-center font-black text-[#ff5c3e] text-xs shrink-0">
          {(app.name || u.displayName || '?').charAt(0).toUpperCase()}
        </div>
        <div className="min-w-0 flex-1">
          <div className="font-bold text-[13px] text-gray-100 truncate">{app.name || u.displayName}</div>
          <div className="text-[10px] text-[#8b92a5] truncate">Account: {u.email}</div>
        </div>
        <StatusPill icon={st.icon} variant={st.variant}>{st.label}</StatusPill>
      </div>

      <ApplicationCard application={app} />

      <div className="flex items-center gap-2 flex-wrap">
        {wantsGroup && (
          <div className="flex items-center gap-2">
            <Toggle checked={Boolean(app.whatsappAdded)} onChange={toggleWhatsappAdded} />
            <span className={`text-[10px] font-black uppercase tracking-widest ${app.whatsappAdded ? 'text-emerald-300' : 'text-[#8b92a5]'}`}>In Gruppe aufgenommen</span>
          </div>
        )}
        <div className="flex items-center gap-1.5 ml-auto">
          {u.status !== 'approved' && (
            <button
              type="button"
              onClick={() => onSetStatus(u.id, 'approved')}
              className="oct-sm oct-bd-green flex items-center gap-1 px-3 py-1.5 rounded-lg bg-green-500/10 text-green-400 border border-green-500/30 hover:bg-green-500/20 transition-colors text-[10px] font-black uppercase tracking-widest cursor-pointer"
            >
              <Check size={12} strokeWidth={3} /> Annehmen
            </button>
          )}
          {u.status !== 'rejected' && (
            <button
              type="button"
              onClick={() => onSetStatus(u.id, 'rejected')}
              className="oct-sm oct-bd-red flex items-center gap-1 px-3 py-1.5 rounded-lg bg-red-500/10 text-red-400 border border-red-500/30 hover:bg-red-500/20 transition-colors text-[10px] font-black uppercase tracking-widest cursor-pointer"
            >
              <X size={12} strokeWidth={3} /> Ablehnen
            </button>
          )}
        </div>
      </div>
    </div>
  );
};

export default function AdminApplicationsCard({ users, loading, onSetStatus }) {
  const [filter, setFilter] = useState('pending');
  const applicants = users.filter((u) => u.application).sort((a, b) => submittedMs(b) - submittedMs(a));
  const counts = {
    pending: applicants.filter((u) => u.status === 'pending').length,
    approved: applicants.filter((u) => u.status === 'approved').length,
    rejected: applicants.filter((u) => u.status === 'rejected').length,
    all: applicants.length,
  };
  const groupTodo = applicants.filter((u) => u.status === 'approved' && u.application.whatsappGroup && u.application.phone && !u.application.whatsappAdded).length;
  const shown = filter === 'all' ? applicants : applicants.filter((u) => u.status === filter);

  return (
    <div>
      {groupTodo > 0 && (
        <button
          type="button"
          onClick={() => setFilter('approved')}
          className="oct-md oct-bd-green w-full mb-4 flex items-center gap-2 rounded-xl bg-emerald-500/5 border border-emerald-500/30 px-3.5 py-2.5 text-left cursor-pointer hover:bg-emerald-500/10 transition-colors"
        >
          <span className="hex-beacon w-2 h-2 rounded-full bg-emerald-400 shrink-0" />
          <span className="text-[11px] font-bold text-emerald-200">
            {groupTodo} {groupTodo === 1 ? 'Person wartet' : 'Personen warten'} noch auf die WhatsApp-Gruppe
          </span>
        </button>
      )}

      <div className="flex gap-2 mb-4 overflow-x-auto">
        {FILTERS.map((f) => (
          <button
            key={f.id}
            type="button"
            onClick={() => setFilter(f.id)}
            className={`px-4 py-2 rounded-xl text-[10px] font-black uppercase tracking-widest whitespace-nowrap transition-all cursor-pointer ${filter === f.id ? 'bg-[#ff5c3e] text-white' : 'bg-[#171717] border border-[#2e2e2e] text-[#8b92a5] hover:text-white'}`}
          >
            {f.label} ({counts[f.id]})
          </button>
        ))}
      </div>

      {loading ? (
        <div className="text-center text-[#8b92a5] text-sm py-10">Lade Bewerbungen...</div>
      ) : shown.length === 0 ? (
        <div className="text-center text-[#8b92a5] text-sm py-10">
          {applicants.length === 0
            ? 'Noch keine Bewerbungen. Sie kommen über die Neulings-Tour („Ich will mitspielen“) rein.'
            : 'Keine Bewerbungen in dieser Ansicht.'}
        </div>
      ) : (
        <div className="flex flex-col gap-3">
          {shown.map((u) => <ApplicationEntry key={u.id} u={u} onSetStatus={onSetStatus} />)}
        </div>
      )}
    </div>
  );
}
