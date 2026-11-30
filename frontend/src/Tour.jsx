import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { AnimatePresence, motion as Motion } from 'framer-motion';
import { buildJourney, CHAPTERS, quizStepIds } from './onboarding/journey';
import { subscribeToRules, DEFAULT_RULES } from './rulesConfig';
import { useAuth } from './AuthContext';
import InstallGuide from './onboarding/InstallGuide';
import ApplicationStep from './onboarding/ApplicationStep';
import { ContactFieldStep, WhatsappStep } from './onboarding/ContactStep';
import {
  WelcomeCard, QuestionCard, InfoCard, StationCard, RuleCard, PyramidCard, RuleDoneCard, FinishCard, BrandIcon,
} from './onboarding/JourneyCards';
import { Compass, ArrowRight } from './ui/icons';

// ============================================================================
// Neulings-Reise (ehemals "Neulings-Tour")
//
// Aufbau: Check-in (Fragen) → Kickbase-Basics → Liga-Regeln (mit Quiz) →
// App live (Spotlights auf echte Elemente) → Bewerbung → Abschluss.
// Welche Schritte vorkommen, hängt von den Check-in-Antworten ab
// (siehe onboarding/journey.js). Fortschritt + Antworten liegen in
// localStorage, ein Abbruch setzt beim nächsten Start an derselben Stelle fort.
//
// Öffentliche API (useTour) bleibt kompatibel: isActive, start, stop.
// ============================================================================

const STORAGE_KEY = 'kbl:onboarding:v2';
const MAX_ATTEMPTS = 70;
const OPTIONAL_MAX_ATTEMPTS = 8;
const SKIPPABLE_CHAPTERS = new Set(['kickbase', 'rules', 'app']);

const readSaved = () => {
  try {
    return JSON.parse(localStorage.getItem(STORAGE_KEY)) || null;
  } catch {
    return null;
  }
};
const writeSaved = (value) => {
  try {
    if (value) localStorage.setItem(STORAGE_KEY, JSON.stringify(value));
    else localStorage.removeItem(STORAGE_KEY);
  } catch { /* privater Modus o.ä. */ }
};

const TourContext = createContext(null);

export const TourProvider = ({ children }) => {
  const saved = useRef(readSaved()).current;
  const [isActive, setIsActive] = useState(false);
  const [stepId, setStepId] = useState(saved?.stepId || 'welcome');
  const [answers, setAnswers] = useState(saved?.answers || {});
  const [quiz, setQuiz] = useState(saved?.quiz || {});
  const [contact, setContact] = useState(saved?.contact || {});
  const [exploring, setExploring] = useState(false);
  const [dynamicPaths, setDynamicPaths] = useState({});
  const [deferredPrompt, setDeferredPrompt] = useState(null);
  const [rules, setRules] = useState(DEFAULT_RULES);
  const navigate = useNavigate();
  const location = useLocation();

  const steps = useMemo(() => buildJourney(answers), [answers]);
  const index = Math.max(0, steps.findIndex((s) => s.id === stepId));
  const step = isActive ? steps[index] : null;

  // Regeltexte live (Admin-Änderungen im Regelkatalog landen direkt in der Reise).
  useEffect(() => {
    if (!isActive) return undefined;
    return subscribeToRules(setRules);
  }, [isActive]);

  useEffect(() => {
    const handler = (e) => {
      e.preventDefault();
      setDeferredPrompt(e);
    };
    window.addEventListener('beforeinstallprompt', handler);
    return () => window.removeEventListener('beforeinstallprompt', handler);
  }, []);

  // Fortschritt speichern (nur solange die Reise läuft).
  useEffect(() => {
    if (isActive) writeSaved({ stepId, answers, quiz, contact });
  }, [isActive, stepId, answers, quiz, contact]);

  const start = useCallback(() => {
    const s = readSaved();
    const resumable = s?.stepId && s.stepId !== 'finish';
    setAnswers(resumable ? s.answers || {} : {});
    setQuiz(resumable ? s.quiz || {} : {});
    setContact(resumable ? s.contact || {} : {});
    setStepId(resumable ? s.stepId : 'welcome');
    setDynamicPaths({});
    setExploring(false);
    setIsActive(true);
  }, []);

  // Direkt zur Bewerbung (z.B. aus dem Gastmodus-Banner): bisherige Antworten
  // bleiben erhalten, nur das Ziel wird auf "mitspielen" gesetzt.
  const startApply = useCallback(() => {
    const s = readSaved();
    setAnswers({ experience: s?.answers?.experience || 'some', goal: 'join' });
    setQuiz(s?.quiz || {});
    setContact(s?.contact || {});
    setStepId(s?.contact?.name && s?.contact?.kickbaseName ? 'apply' : 'contact-name');
    setExploring(false);
    setIsActive(true);
  }, []);

  const restart = useCallback(() => {
    setAnswers({});
    setQuiz({});
    setContact({});
    setStepId('welcome');
    setExploring(false);
  }, []);

  const stop = useCallback(() => {
    setIsActive(false);
    setExploring(false);
  }, []);

  const finish = useCallback((path) => {
    // Kontaktdaten nicht länger als nötig auf dem Gerät liegen lassen.
    writeSaved({ stepId: 'finish', answers, quiz });
    setContact({});
    setIsActive(false);
    setExploring(false);
    if (path) navigate(path);
  }, [answers, quiz, navigate]);

  // Weiter: optional mit neuen Antworten, damit die neu berechnete Schrittliste
  // sofort zählt (sonst endete die Liste nach der letzten Check-in-Frage).
  const next = useCallback((nextAnswers) => {
    const list = nextAnswers ? buildJourney(nextAnswers) : steps;
    const i = list.findIndex((s) => s.id === stepId);
    const target = list[i + 1];
    if (target) setStepId(target.id);
    else finish();
  }, [steps, stepId, finish]);

  const prev = useCallback(() => {
    if (index > 0) setStepId(steps[index - 1].id);
  }, [steps, index]);

  const goTo = useCallback((id) => setStepId(id), []);

  const skipChapter = useCallback(() => {
    const current = steps[index];
    const target = steps.slice(index + 1).find((s) => s.chapter !== current.chapter);
    if (target) setStepId(target.id);
  }, [steps, index]);

  const answer = useCallback((key, value) => {
    const nextAnswers = { ...answers, [key]: value };
    setAnswers(nextAnswers);
    // kleiner Delay, damit die Auswahl sichtbar aufleuchtet
    setTimeout(() => next(nextAnswers), 220);
  }, [answers, next]);

  const chooseQuiz = useCallback((id, value) => setQuiz((q) => ({ ...q, [id]: value })), []);

  const captureHref = useCallback((key, href) => {
    if (!key || !href) return;
    setDynamicPaths((p) => (p[key] === href ? p : { ...p, [key]: href }));
  }, []);

  // Spotlight-Schritte navigieren zur passenden Seite.
  useEffect(() => {
    if (!step || step.kind !== 'spot' || exploring) return;
    let target = dynamicPaths[step.path] || step.path;
    if (target === 'DYNAMIC_USER') {
      target = document.querySelector('[data-tour="user-row"]')?.getAttribute('href') || '/';
    }
    if (target && location.pathname !== target) navigate(target);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [step?.id, exploring, dynamicPaths[step?.path]]);

  const quizIds = quizStepIds(steps);
  const quizScore = quizIds.filter((id) => quiz[id] === steps.find((s) => s.id === id).quiz.correct).length;

  const value = {
    isActive,
    exploring,
    step,
    steps,
    index,
    answers,
    quiz,
    quizScore,
    quizTotal: quizIds.length,
    rules,
    contact,
    setContact,
    deferredPrompt,
    start,
    startApply,
    restart,
    stop,
    finish,
    next,
    prev,
    goTo,
    skipChapter,
    answer,
    chooseQuiz,
    captureHref,
    setExploring,
    setAnswers,
  };

  return (
    <TourContext.Provider value={value}>
      {children}
      <TourOverlay />
    </TourContext.Provider>
  );
};

export const useTour = () => useContext(TourContext);

// ─────────────────────────────────────────────────────────────────────────
// Overlay
// ─────────────────────────────────────────────────────────────────────────

const getSafeBounds = () => {
  const safeTop = parseFloat(window.getComputedStyle(document.body).paddingTop) || 0;
  const tabBarEl = document.querySelector('[data-tabbar]');
  const safeBottom = tabBarEl ? tabBarEl.getBoundingClientRect().top : window.innerHeight;
  return { safeTop, safeBottom };
};

const CloseIcon = () => (
  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
    <line x1="18" y1="6" x2="6" y2="18" /><line x1="6" y1="6" x2="18" y2="18" />
  </svg>
);

// Kapitel-Leiste: nur Kapitel, die in dieser Reise vorkommen.
const ChapterBar = ({ tour }) => {
  const present = CHAPTERS.filter((c) => tour.steps.some((s) => s.chapter === c.id));
  const current = tour.step.chapter;
  const currentIdx = present.findIndex((c) => c.id === current);
  const inChapter = tour.steps.filter((s) => s.chapter === current);
  const posInChapter = inChapter.findIndex((s) => s.id === tour.step.id);
  return (
    <div className="flex gap-1 mb-4 pr-9">
      {present.map((c, i) => {
        const fill = i < currentIdx ? 1 : i > currentIdx ? 0 : (posInChapter + 1) / inChapter.length;
        return (
          <div key={c.id} className="flex-1 min-w-0">
            <div className="h-1 rounded-full bg-white/[0.08] overflow-hidden">
              <Motion.div className="h-full bg-[#ff5c3e] rounded-full" initial={false} animate={{ width: `${fill * 100}%` }} transition={{ duration: 0.35 }} />
            </div>
            <div className={`text-[8px] font-black uppercase tracking-wide mt-1 truncate ${i === currentIdx ? 'text-white' : 'text-[#626978]'}`}>{c.label}</div>
          </div>
        );
      })}
    </div>
  );
};

// Pausieren-Button sitzt IN der Karte (nicht fix in der Ecke), damit er
// keine Spotlights oben rechts (Top Elf, Vergleichen) verdeckt.
const PauseButton = ({ onClick }) => (
  <button
    onClick={onClick}
    className="absolute top-3 right-3 z-10 text-[#8b92a5] hover:text-white transition-colors bg-[#171717] border border-[#2e2e2e] rounded-full w-7 h-7 flex items-center justify-center cursor-pointer"
    aria-label="Reise pausieren"
    title="Pausieren – beim nächsten Start geht's hier weiter"
  >
    <CloseIcon />
  </button>
);

const btnPrimary = 'text-[11px] font-black uppercase tracking-widest text-white bg-[#ff5c3e] hover:bg-[#ff5c3e]/90 transition-colors px-5 py-2.5 rounded-xl cursor-pointer disabled:opacity-35 disabled:cursor-not-allowed';
const btnGhost = 'text-[10px] font-black uppercase tracking-widest text-[#8b92a5] hover:text-white transition-colors px-2 py-2 cursor-pointer';

// Karten-Schritte (alles außer Spotlights)
const JourneyCard = ({ tour }) => {
  const { step } = tour;
  const { profile } = useAuth();
  const applied = Boolean(profile?.application);

  let body = null;
  let footer = 'default'; // default | none | custom
  let nextDisabled = false;
  let nextLabel = 'Weiter';
  let customFooter = null;

  switch (step.kind) {
    case 'welcome':
      body = <WelcomeCard seasonLabel={tour.rules?.season} />;
      nextLabel = "Los geht's";
      break;
    case 'question':
      body = <QuestionCard questionKey={step.key} icon={step.icon} value={tour.answers[step.key]} onAnswer={(v) => tour.answer(step.key, v)} />;
      nextDisabled = !tour.answers[step.key];
      break;
    case 'info':
      body = <InfoCard step={step} rules={tour.rules} />;
      break;
    case 'station':
      body = <StationCard step={step} />;
      break;
    case 'rule':
      body = <RuleCard step={step} rules={tour.rules} chosen={tour.quiz[step.id]} onChoose={(v) => tour.chooseQuiz(step.id, v)} />;
      nextDisabled = Boolean(step.quiz) && tour.quiz[step.id] === undefined;
      break;
    case 'pyramid':
      body = <PyramidCard rules={tour.rules} />;
      break;
    case 'ruleDone':
      body = <RuleDoneCard score={tour.quizScore} total={tour.quizTotal} />;
      nextLabel = 'Zur App';
      break;
    case 'install':
      body = <InstallGuide deferredPrompt={tour.deferredPrompt} onDone={() => tour.next()} doneLabel="Weiter →" />;
      footer = 'none';
      break;
    case 'contactField':
      body = <ContactFieldStep field={step.field} contact={tour.contact} onChange={tour.setContact} onNext={() => tour.next()} />;
      footer = 'none';
      break;
    case 'whatsapp':
      body = <WhatsappStep contact={tour.contact} onChange={tour.setContact} onNext={() => tour.next()} />;
      footer = 'none';
      break;
    case 'apply':
      body = (
        <ApplicationStep
          answers={tour.answers}
          contact={tour.contact}
          onEditContact={() => tour.goTo('contact-name')}
          quizScore={tour.quizScore}
          quizTotal={tour.quizTotal}
          onDone={() => tour.next()}
        />
      );
      footer = 'none';
      break;
    case 'finish':
      body = <FinishCard goal={tour.answers.goal} applied={applied} />;
      footer = 'custom';
      customFooter = (
        <div className="space-y-2 mt-5">
          {tour.answers.goal === 'look' && (
            <button
              onClick={() => {
                tour.setAnswers({ ...tour.answers, goal: 'join' });
                tour.goTo(tour.contact?.name && tour.contact?.kickbaseName ? 'apply' : 'contact-name');
              }}
              className={`${btnPrimary} w-full`}
            >
              Jetzt bewerben
            </button>
          )}
          {tour.answers.goal === 'join' && !applied && (
            <button onClick={() => tour.goTo(tour.contact?.name && tour.contact?.kickbaseName ? 'apply' : 'contact-name')} className={`${btnPrimary} w-full`}>Zur Bewerbung</button>
          )}
          <button
            onClick={() => tour.finish('/')}
            className={tour.answers.goal === 'look' || (tour.answers.goal === 'join' && !applied)
              ? `${btnGhost} w-full`
              : `${btnPrimary} w-full`}
          >
            {tour.answers.goal === 'look' ? 'Erst mal nur schauen' : 'Zur Liga'}
          </button>
        </div>
      );
      break;
    default:
      body = null;
  }

  const canSkipChapter = SKIPPABLE_CHAPTERS.has(step.chapter) && step.kind !== 'ruleDone' && step.kind !== 'install';

  return (
    <>
      <ChapterBar tour={tour} />
      <AnimatePresence mode="wait" initial={false}>
        <Motion.div
          key={step.id}
          initial={{ opacity: 0, x: 24 }}
          animate={{ opacity: 1, x: 0 }}
          exit={{ opacity: 0, x: -24 }}
          transition={{ duration: 0.22, ease: 'easeOut' }}
        >
          {body}
        </Motion.div>
      </AnimatePresence>

      {footer === 'custom' && customFooter}
      {footer === 'default' && step.kind !== 'question' && (
        <div className="flex items-center gap-1 mt-5">
          {tour.index > 0 && <button onClick={tour.prev} className={btnGhost}>Zurück</button>}
          {canSkipChapter && <button onClick={tour.skipChapter} className={btnGhost} title="Kapitel überspringen">Überspringen</button>}
          <button onClick={() => tour.next()} disabled={nextDisabled} className={`${btnPrimary} ml-auto`}>{nextLabel}</button>
        </div>
      )}
      {footer === 'default' && step.kind === 'question' && tour.index > 0 && (
        <div className="flex items-center mt-4">
          <button onClick={tour.prev} className={btnGhost}>Zurück</button>
          {tour.answers[step.key] && <button onClick={() => tour.next()} className={`${btnPrimary} ml-auto`}>Weiter</button>}
        </div>
      )}
      {footer === 'none' && tour.index > 0 && (
        <div className="flex items-center mt-2">
          <button onClick={tour.prev} className={btnGhost}>Zurück</button>
        </div>
      )}
    </>
  );
};

// Spotlight auf echte App-Elemente (Logik aus der alten Tour übernommen).
const useSpotlight = (step, tour) => {
  const [rect, setRect] = useState(null);
  const [notFound, setNotFound] = useState(false);

  useEffect(() => {
    setRect(null);
    setNotFound(false);
    if (!step || step.kind !== 'spot') return undefined;

    let cancelled = false;
    let attempts = 0;
    let scrolled = false;
    window.scrollTo({ top: 0, behavior: 'auto' });

    const measure = (el) => {
      const r = el.getBoundingClientRect();
      setRect({ top: r.top, left: r.left, width: r.width, height: r.height });
    };

    const animateScrollTo = (el, onDone) => {
      const startY = window.scrollY;
      const r0 = el.getBoundingClientRect();
      const vh = window.innerHeight;
      let targetY = startY + r0.top - (vh - r0.height) / 2;
      targetY = Math.max(0, Math.min(targetY, document.documentElement.scrollHeight - vh));
      const distance = targetY - startY;
      if (Math.abs(distance) < 2) { onDone(); return; }
      const duration = Math.min(900, Math.max(350, Math.abs(distance) * 0.5));
      const t0 = performance.now();
      const frame = (now) => {
        if (cancelled) return;
        const t = Math.min(1, (now - t0) / duration);
        window.scrollTo(0, startY + distance * (1 - Math.pow(1 - t, 3)));
        measure(el);
        if (t < 1) requestAnimationFrame(frame); else onDone();
      };
      requestAnimationFrame(frame);
    };

    const locate = () => {
      if (cancelled) return;
      let found = null;
      document.querySelectorAll(step.selector).forEach((el) => {
        const r = el.getBoundingClientRect();
        if (!found && r.width > 0 && r.height > 0) found = el;
      });

      if (found) {
        if (step.captureHrefAs) {
          const href = found.getAttribute('href');
          if (href) tour.captureHref(step.captureHrefAs, href);
        }
        if (!scrolled) {
          scrolled = true;
          const el = found;
          setTimeout(() => {
            if (cancelled) return;
            const r0 = el.getBoundingClientRect();
            if (r0.left < 0 || r0.right > window.innerWidth) el.scrollIntoView({ inline: 'center', block: 'nearest' });
            const isFixed = window.getComputedStyle(el).position === 'fixed' || Boolean(el.closest('[data-tabbar]'));
            if (!isFixed && !step.noAutoScroll) animateScrollTo(el, () => !cancelled && measure(el));
            else measure(el);
          }, 220);
          return;
        }
        measure(found);
      } else if (attempts < (step.optional ? OPTIONAL_MAX_ATTEMPTS : MAX_ATTEMPTS)) {
        attempts += 1;
        setTimeout(locate, 100);
      } else if (step.optional) {
        tour.next();
      } else {
        setNotFound(true);
      }
    };

    locate();
    window.addEventListener('resize', locate);
    return () => {
      cancelled = true;
      window.removeEventListener('resize', locate);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [step?.id, tour.exploring]);

  return { rect, notFound };
};

const SpotTooltip = ({ tour, rect, notFound }) => {
  const { step } = tour;
  const pad = 8;
  const gap = 18;
  const width = 340;
  const { safeTop, safeBottom } = getSafeBounds();
  const vw = window.innerWidth;
  const estH = 200;

  let style;
  if (rect) {
    const below = safeBottom - (rect.top + rect.height + pad) - gap;
    const above = rect.top - pad - safeTop - gap;
    const left = Math.min(Math.max(rect.left + rect.width / 2, width / 2 + 12), vw - width / 2 - 12);
    if (below >= estH) style = { top: rect.top + rect.height + pad + gap, left, transform: 'translateX(-50%)' };
    else if (above >= estH) style = { top: rect.top - pad - gap, left, transform: 'translate(-50%, -100%)' };
    else style = { top: safeBottom - 16, left: Math.min(Math.max(vw / 2, width / 2 + 12), vw - width / 2 - 12), transform: 'translate(-50%, -100%)' };
  } else {
    style = { top: safeTop + (safeBottom - safeTop) / 2, left: '50%', transform: 'translate(-50%, -50%)' };
  }

  return (
    // Positionierung (inkl. transform) im äußeren div – framer-motion würde
    // ein transform im style der animierten Ebene überschreiben.
    <div className="absolute pointer-events-auto z-[215]" style={{ ...style, width, maxWidth: '92vw' }}>
    <Motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      className="relative card-surface rounded-2xl shadow-2xl p-4"
    >
      <PauseButton onClick={tour.stop} />
      <ChapterBar tour={tour} />
      {notFound ? (
        <>
          <h3 className="text-sm font-black uppercase text-white mb-1.5">Hoppla</h3>
          <p className="text-xs text-[#8b92a5] mb-4">Dieser Bereich ist gerade nicht verfügbar. Wir machen einfach weiter.</p>
          <button onClick={() => tour.next()} className={`${btnPrimary} w-full`}>Weiter</button>
        </>
      ) : (
        <>
          <div className="flex items-center gap-2.5 mb-1.5">
            {step.icon && <BrandIcon name={step.icon} size={34} />}
            <h3 className="text-[15px] font-black uppercase leading-tight" style={{ color: step.accent || '#ffffff' }}>{step.title}</h3>
          </div>
          <p className="text-[13px] text-[#a1a8b8] leading-relaxed">{step.text}</p>
          <div className="flex items-center gap-1 mt-4">
            <button onClick={tour.prev} className={btnGhost}>Zurück</button>
            <button onClick={() => tour.setExploring(true)} className={`${btnGhost} flex items-center gap-1`}>
              <Compass size={12} /> Ausprobieren
            </button>
            <button onClick={() => tour.next()} className={`${btnPrimary} ml-auto`}>Weiter</button>
          </div>
        </>
      )}
    </Motion.div>
    </div>
  );
};

// Schwebender Button im Entdecken-Modus.
const ResumePill = ({ tour }) => (
  <Motion.button
    initial={{ y: 30, x: '-50%', opacity: 0 }}
    animate={{ y: 0, x: '-50%', opacity: 1 }}
    onClick={() => tour.setExploring(false)}
    className="fixed left-1/2 z-[210] flex items-center gap-2 pl-4 pr-3 py-2.5 rounded-full bg-[#ff5c3e] text-white text-[11px] font-black uppercase tracking-widest shadow-[0_10px_30px_rgba(255,92,62,0.45)] cursor-pointer"
    style={{ bottom: 'calc(env(safe-area-inset-bottom, 0px) + 84px)' }}
  >
    Reise fortsetzen <ArrowRight size={14} strokeWidth={3} />
  </Motion.button>
);

const TourOverlay = () => {
  const tour = useContext(TourContext);
  const step = tour?.step;
  const { rect, notFound } = useSpotlight(step, tour);

  if (!tour?.isActive || !step) return null;
  if (tour.exploring) return <ResumePill tour={tour} />;

  const { safeTop } = getSafeBounds();
  const absorb = (e) => e.stopPropagation();
  const isSpot = step.kind === 'spot';
  const pad = 8;

  return (
    <div className="fixed inset-0 z-[200]">
      {isSpot && rect ? (
        <>
          <div className="absolute bg-black/50" style={{ top: 0, left: 0, right: 0, height: Math.max(0, rect.top - pad) }} onClick={absorb} />
          <div className="absolute bg-black/50" style={{ top: rect.top + rect.height + pad, left: 0, right: 0, bottom: 0 }} onClick={absorb} />
          <div className="absolute bg-black/50" style={{ top: rect.top - pad, left: 0, width: Math.max(0, rect.left - pad), height: rect.height + pad * 2 }} onClick={absorb} />
          <div className="absolute bg-black/50" style={{ top: rect.top - pad, left: rect.left + rect.width + pad, right: 0, height: rect.height + pad * 2 }} onClick={absorb} />
          <div
            className="absolute rounded-2xl ring-2 ring-[#ff5c3e] animate-pulse z-[205] cursor-pointer"
            style={{ top: rect.top - pad, left: rect.left - pad, width: rect.width + pad * 2, height: rect.height + pad * 2 }}
            onClick={(e) => { e.stopPropagation(); tour.next(); }}
            title="Weiter"
          />
        </>
      ) : (
        <div className={`absolute inset-0 ${isSpot ? 'bg-black/50' : 'bg-black/70 backdrop-blur-md'}`} onClick={absorb} />
      )}

      {isSpot ? (
        rect || notFound ? (
          <SpotTooltip tour={tour} rect={rect} notFound={notFound} />
        ) : (
          <div className="absolute left-1/2 -translate-x-1/2 bottom-[30%] flex items-center gap-2 px-4 py-2 rounded-full bg-[#171717] border border-[#2e2e2e] text-[10px] font-black uppercase tracking-widest text-[#8b92a5]">
            {step.icon ? <BrandIcon name={step.icon} size={22} /> : null}
            <span className="w-3 h-3 border-2 border-[#ff5c3e] border-t-transparent rounded-full animate-spin" />
            {step.title}
          </div>
        )
      ) : (
        <div className="absolute inset-0 flex items-center justify-center p-3 pointer-events-none">
          <Motion.div
            initial={{ opacity: 0, scale: 0.96, y: 12 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            className="relative card-surface rounded-3xl shadow-2xl p-5 sm:p-6 w-full max-w-[420px] max-h-[88vh] overflow-y-auto pointer-events-auto"
            style={{ marginTop: safeTop }}
          >
            <PauseButton onClick={tour.stop} />
            <JourneyCard tour={tour} />
          </Motion.div>
        </div>
      )}
    </div>
  );
};
