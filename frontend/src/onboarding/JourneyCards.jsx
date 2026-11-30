import React from 'react';
import { motion as Motion } from 'framer-motion';
import { Check, X, Trophy, Users, RuleLoansIcon, RuleBudgetIcon, RuleArenaIcon, RuleFairplayIcon, MessageCircle, Flame, AlertTriangle, ArrowRight, Info, Clock, Sparkles } from '../ui/icons';
import { QUESTIONS } from './journey';

// Farbtöne: Tour-Töne (cyan/emerald/amber) + Regel-Farben aus rulesConfig (blue/green/orange).
const TONES = {
  cyan: { text: 'text-cyan-300', bg: 'bg-cyan-500/10', border: 'border-cyan-500/30', dot: 'bg-cyan-400' },
  blue: { text: 'text-blue-300', bg: 'bg-blue-500/10', border: 'border-blue-500/30', dot: 'bg-blue-400' },
  emerald: { text: 'text-emerald-300', bg: 'bg-emerald-500/10', border: 'border-emerald-500/30', dot: 'bg-emerald-400' },
  green: { text: 'text-emerald-300', bg: 'bg-emerald-500/10', border: 'border-emerald-500/30', dot: 'bg-emerald-400' },
  amber: { text: 'text-amber-300', bg: 'bg-amber-500/10', border: 'border-amber-500/30', dot: 'bg-amber-400' },
  orange: { text: 'text-orange-300', bg: 'bg-orange-500/10', border: 'border-orange-500/30', dot: 'bg-orange-400' },
  red: { text: 'text-red-300', bg: 'bg-red-500/10', border: 'border-red-500/30', dot: 'bg-red-400' },
  purple: { text: 'text-purple-300', bg: 'bg-purple-500/10', border: 'border-purple-500/30', dot: 'bg-purple-400' },
};
const tone = (t) => TONES[t] || { text: 'text-[#ff7a61]', bg: 'bg-[#ff5c3e]/10', border: 'border-[#ff5c3e]/30', dot: 'bg-[#ff5c3e]' };

const RULE_ICONS = {
  'team-limits': Users,
  loans: RuleLoansIcon,
  underpay: RuleBudgetIcon,
  'top-three': Flame,
  penalties: AlertTriangle,
  relegation: ArrowRight,
  promotion: Trophy,
  fairplay: RuleFairplayIcon,
  discussion: MessageCircle,
  arena: RuleArenaIcon,
  budget: RuleBudgetIcon,
  reward: Trophy,
};

export const Tag = ({ children, className = '' }) => (
  <div className={`text-[9px] font-black uppercase tracking-widest text-[#ff5c3e] mb-1.5 ${className}`}>{children}</div>
);
export const Title = ({ children }) => <h3 className="text-lg font-black uppercase text-white leading-tight mb-2">{children}</h3>;
export const Body = ({ children }) => <p className="text-[13px] text-[#a1a8b8] leading-relaxed whitespace-pre-line">{children}</p>;

const findRule = (rules, id, cup = false) => (cup ? rules?.cup : rules?.league)?.find((r) => r.id === id);

// ── Willkommen ────────────────────────────────────────────────────────
export const WelcomeCard = ({ seasonLabel }) => (
  <div className="text-center pt-1">
    <Motion.div
      initial={{ scale: 0.6, opacity: 0 }}
      animate={{ scale: 1, opacity: 1 }}
      transition={{ type: 'spring', stiffness: 260, damping: 18 }}
      className="flex items-end justify-center gap-1.5 h-16 mb-4"
    >
      {[{ h: 'h-10', c: 'bg-[#3b82f6]' }, { h: 'h-16', c: 'bg-[#ff5c3e]' }, { h: 'h-7', c: 'bg-[#22c55e]' }].map((b, i) => (
        <Motion.div
          key={i}
          initial={{ scaleY: 0 }}
          animate={{ scaleY: 1 }}
          transition={{ delay: 0.15 + i * 0.1, type: 'spring', stiffness: 200, damping: 16 }}
          style={{ originY: 1 }}
          className={`w-8 ${b.h} ${b.c} rounded-t-md oct-sm`}
        />
      ))}
    </Motion.div>
    <Tag>{seasonLabel || 'Kickbase Ligasystem'}</Tag>
    <Title>Willkommen im Ligasystem</Title>
    <Body>3 Ligen, Auf- und Abstieg, ein Pokal und eine Menge Ehrgeiz. In ein paar Minuten weißt du, wie bei uns gespielt wird.</Body>
    <div className="flex items-center justify-center gap-3 mt-4 text-[10px] font-bold text-[#626978]">
      <span className="flex items-center gap-1"><Clock size={11} /> ca. 3 Min.</span>
      <span>·</span>
      <span>Jederzeit pausierbar</span>
    </div>
  </div>
);

// ── Check-in-Frage ────────────────────────────────────────────────────
export const QuestionCard = ({ questionKey, value, onAnswer }) => {
  const q = QUESTIONS[questionKey];
  return (
    <div>
      <Title>{q.title}</Title>
      <Body>{q.text}</Body>
      <div className="space-y-2 mt-4">
        {q.options.map((opt, i) => {
          const selected = value === opt.value;
          return (
            <Motion.button
              key={opt.value}
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.05 * i }}
              whileTap={{ scale: 0.97 }}
              onClick={() => onAnswer(opt.value)}
              className={`w-full text-left px-4 py-3 rounded-xl border flex items-center gap-3 transition-colors cursor-pointer oct-md ${selected ? 'bg-[#ff5c3e]/15 border-[#ff5c3e]' : 'bg-[#171717] border-[#2e2e2e] hover:border-[#ff5c3e]/60'}`}
            >
              <div className="min-w-0 flex-1">
                <div className="text-sm font-black text-white">{opt.label}</div>
                <div className="text-[11px] text-[#8b92a5]">{opt.hint}</div>
              </div>
              <span className={`w-5 h-5 rounded-full border flex items-center justify-center shrink-0 ${selected ? 'bg-[#ff5c3e] border-[#ff5c3e] text-white' : 'border-[#3a3a3a]'}`}>
                {selected && <Check size={12} strokeWidth={4} />}
              </span>
            </Motion.button>
          );
        })}
      </div>
    </div>
  );
};

// ── Kacheln (Info-Karten) ─────────────────────────────────────────────
const Tiles = ({ tiles, rules }) => (
  <div className="space-y-1.5 mt-4">
    {tiles.map((t, i) => {
      const c = tone(t.tone);
      const rule = t.ruleId ? findRule(rules, t.ruleId, t.cup) : null;
      const IconComp = t.ruleId ? RULE_ICONS[t.ruleId] : null;
      return (
        <Motion.div
          key={i}
          initial={{ opacity: 0, x: -10 }}
          animate={{ opacity: 1, x: 0 }}
          transition={{ delay: 0.08 * i + 0.1 }}
          className="rounded-xl bg-white/[0.04] border border-white/[0.07] px-3 py-2.5 oct-md"
        >
          <div className="flex items-center gap-1.5 mb-0.5">
            {IconComp ? <IconComp size={12} className={c.text} strokeWidth={2.5} /> : <span className={`w-1.5 h-1.5 rounded-full ${c.dot}`} />}
            <span className={`text-[11px] font-black uppercase tracking-wider ${c.text}`}>{t.label}</span>
          </div>
          <div className="text-[12px] text-gray-300 leading-snug whitespace-pre-line">{rule ? rule.text : t.text}</div>
        </Motion.div>
      );
    })}
  </div>
);

export const InfoCard = ({ step, rules }) => (
  <div>
    {step.tag && <Tag>{step.tag}</Tag>}
    <Title>{step.title}</Title>
    {step.text && <Body>{step.text}</Body>}
    {step.tiles && <Tiles tiles={step.tiles} rules={rules} />}
  </div>
);

// ── Quiz ──────────────────────────────────────────────────────────────
const Quiz = ({ quiz, chosen, onChoose }) => {
  const answered = chosen !== undefined && chosen !== null;
  const isRight = answered && chosen === quiz.correct;
  return (
    <div className="mt-4 rounded-xl border border-[#2e2e2e] bg-black/40 p-3 oct-md">
      <div className="flex items-center gap-1.5 text-[9px] font-black uppercase tracking-widest text-[#8b92a5] mb-1.5">
        <Sparkles size={11} className="text-[#ff5c3e]" /> Kurzer Check
      </div>
      <div className="text-[13px] font-bold text-white leading-snug mb-2.5">{quiz.question}</div>
      <div className={`grid gap-1.5 ${quiz.options.length === 2 ? 'grid-cols-2' : 'grid-cols-1'}`}>
        {quiz.options.map((opt, i) => {
          const isChosen = chosen === i;
          const showRight = answered && i === quiz.correct;
          const showWrong = answered && isChosen && !isRight;
          return (
            <Motion.button
              key={i}
              whileTap={answered ? undefined : { scale: 0.96 }}
              animate={showWrong ? { x: [0, -6, 6, -4, 4, 0] } : {}}
              transition={{ duration: 0.35 }}
              disabled={answered}
              onClick={() => onChoose(i)}
              className={`px-3 py-2 rounded-lg border text-[12px] font-bold text-left transition-colors flex items-center gap-1.5 ${
                showRight ? 'bg-emerald-500/15 border-emerald-500/60 text-emerald-200'
                  : showWrong ? 'bg-red-500/15 border-red-500/60 text-red-200'
                    : answered ? 'bg-[#171717] border-[#2e2e2e] text-[#626978]'
                      : 'bg-[#171717] border-[#2e2e2e] text-gray-200 hover:border-[#ff5c3e]/60 cursor-pointer'
              }`}
            >
              {showRight && <Check size={12} strokeWidth={4} className="shrink-0" />}
              {showWrong && <X size={12} strokeWidth={4} className="shrink-0" />}
              <span>{opt}</span>
            </Motion.button>
          );
        })}
      </div>
      {answered && (
        <Motion.div initial={{ opacity: 0, y: 4 }} animate={{ opacity: 1, y: 0 }} className={`mt-2.5 text-[11px] leading-snug ${isRight ? 'text-emerald-300' : 'text-amber-300'}`}>
          <span className="font-black">{isRight ? 'Richtig! ' : 'Fast. '}</span>{quiz.explain}
        </Motion.div>
      )}
    </div>
  );
};

// ── Regel-Karte ───────────────────────────────────────────────────────
export const RuleCard = ({ step, rules, chosen, onChoose }) => {
  const rule = step.ruleId ? findRule(rules, step.ruleId) : null;
  const c = tone(step.tone || rule?.color);
  const IconComp = RULE_ICONS[step.ruleId] || (step.id === 'kb-deadline' ? Clock : Info);
  return (
    <div>
      <div className="flex items-center gap-3 mb-3">
        <Motion.div
          initial={{ rotate: -12, scale: 0.7 }}
          animate={{ rotate: 0, scale: 1 }}
          transition={{ type: 'spring', stiffness: 260, damping: 15 }}
          className={`w-11 h-11 rounded-xl border flex items-center justify-center shrink-0 oct-md ${c.bg} ${c.border} ${c.text}`}
        >
          <IconComp size={20} strokeWidth={2.5} />
        </Motion.div>
        <div className="min-w-0">
          <Tag className="mb-0.5">{step.tag || rule?.section || 'Regel'}</Tag>
          <h3 className="text-lg font-black uppercase text-white leading-tight">{step.title || rule?.title}</h3>
        </div>
      </div>
      <Body>{step.text || rule?.text}</Body>
      {step.quiz && <Quiz quiz={step.quiz} chosen={chosen} onChoose={onChoose} />}
    </div>
  );
};

// ── 3-Ligen-Pyramide ──────────────────────────────────────────────────
export const PyramidCard = ({ rules }) => {
  const rule = findRule(rules, 'promotion');
  const tiers = [
    { label: 'Liga 1', w: '62%', c: '#ff5c3e' },
    { label: 'Liga 2', w: '81%', c: '#3b82f6' },
    { label: 'Liga 3', w: '100%', c: '#22c55e' },
  ];
  return (
    <div>
      <Tag>Das System</Tag>
      <Title>3 Ligen. Rauf oder runter.</Title>
      <div className="my-4 flex flex-col items-center gap-1.5">
        {tiers.map((t, i) => (
          <Motion.div
            key={t.label}
            initial={{ opacity: 0, scaleX: 0.4 }}
            animate={{ opacity: 1, scaleX: 1 }}
            transition={{ delay: 0.12 * i, type: 'spring', stiffness: 180, damping: 18 }}
            className="relative h-10 rounded-lg flex items-center justify-between px-3 oct-md"
            style={{ width: t.w, background: `${t.c}22`, border: `1px solid ${t.c}66` }}
          >
            <span className="text-[10px] font-black text-emerald-400">{i > 0 ? '▲ 1–2' : ''}</span>
            <span className="text-xs font-black uppercase tracking-widest text-white">{t.label}</span>
            <span className="text-[10px] font-black text-red-400">{i < 2 ? '▼ 8–9' : ''}</span>
          </Motion.div>
        ))}
      </div>
      <Body>{rule?.text}</Body>
      <p className="text-[11px] text-[#626978] mt-2">Jede Halbserie zählt als eigene Saison.</p>
    </div>
  );
};

// ── Regel-Check-Ergebnis ──────────────────────────────────────────────
export const RuleDoneCard = ({ score, total }) => {
  const perfect = total > 0 && score === total;
  return (
    <div className="text-center pt-1">
      <Motion.div
        initial={{ scale: 0, rotate: -30 }}
        animate={{ scale: 1, rotate: 0 }}
        transition={{ type: 'spring', stiffness: 220, damping: 12 }}
        className="w-16 h-16 mx-auto mb-3 rounded-2xl bg-[#ff5c3e]/15 border border-[#ff5c3e]/40 text-[#ff5c3e] flex items-center justify-center oct-md"
      >
        <Trophy size={30} strokeWidth={2.3} />
      </Motion.div>
      <Tag>Regel-Check</Tag>
      <div className="text-4xl font-black text-white tabular-nums mb-1">{score}<span className="text-[#626978]">/{total}</span></div>
      <Title>{perfect ? 'Regelfest!' : score >= total / 2 ? 'Gut dabei' : 'Das wird schon'}</Title>
      <Body>
        {perfect
          ? 'Du kennst die wichtigsten Regeln. Den kompletten Katalog findest du jederzeit im Account-Tab.'
          : 'Kein Stress: Der komplette Regelkatalog ist jederzeit im Account-Tab nachlesbar.'}
      </Body>
    </div>
  );
};

// ── Abschluss ─────────────────────────────────────────────────────────
export const FinishCard = ({ goal, applied }) => {
  const content = goal === 'join'
    ? applied
      ? { title: 'Du bist auf der Liste', text: 'Deine Bewerbung ist eingegangen. Bis zur Freischaltung kannst du im Gastmodus Tabelle, Pokal und Live verfolgen.' }
      : { title: 'Fast geschafft', text: 'Deine Bewerbung fehlt noch. Du kannst sie jederzeit über die Neulings-Tour im Account nachholen.' }
    : goal === 'look'
      ? { title: 'Lust bekommen?', text: 'Wenn du mitspielen willst, bewirb dich direkt hier. Zum Weiter-Schnuppern reicht ein Login.' }
      : { title: 'Viel Erfolg!', text: 'Du kannst die Neulings-Tour jederzeit im Account-Tab neu starten.' };
  return (
    <div className="text-center pt-1">
      <Motion.div
        initial={{ y: 20, opacity: 0 }}
        animate={{ y: 0, opacity: 1 }}
        transition={{ type: 'spring', stiffness: 200, damping: 16 }}
        className="text-5xl mb-3"
        aria-hidden="true"
      >
        ⚽
      </Motion.div>
      <Title>{content.title}</Title>
      <Body>{content.text}</Body>
    </div>
  );
};
