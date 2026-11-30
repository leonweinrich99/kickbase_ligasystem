// Neulings-Reise: Definition aller Schritte.
//
// Statt einer starren Liste wird die Reise aus den Antworten des Check-ins
// zusammengebaut (buildJourney). Jeder Schritt hat eine stabile `id`, damit
// der Fortschritt in localStorage gespeichert und nach einer Änderung der
// Antworten (=> andere Schrittliste) wiedergefunden werden kann.
//
// Schritt-Arten (`kind`):
//   welcome   – Begrüßungskarte
//   question  – Check-in-Frage mit Antwort-Kacheln (setzt answers[key])
//   info      – kurze Karte mit 2–3 Kacheln
//   rule      – eine Liga-Regel (Text live aus rulesConfig/Firestore) + optionales Quiz
//   pyramid   – 3-Ligen-Pyramide als Grafik
//   ruleDone  – Ergebnis des Regel-Checks
//   spot      – Spotlight auf ein echtes Element in der App
//   install   – PWA-Installation
//   apply     – Bewerbungsformular
//   finish    – Abschluss

export const CHAPTERS = [
  { id: 'checkin', label: 'Check-in' },
  { id: 'kickbase', label: 'Kickbase' },
  { id: 'rules', label: 'Regeln' },
  { id: 'app', label: 'App' },
  { id: 'apply', label: 'Bewerbung' },
];

export const QUESTIONS = {
  experience: {
    title: 'Wie gut kennst du Kickbase?',
    text: 'Damit wir dir nichts erklären, was du längst weißt.',
    options: [
      { value: 'new', label: 'Noch nie gespielt', hint: 'Erklär mir alles' },
      { value: 'some', label: 'Schon mal reingeschaut', hint: 'Kurze Auffrischung' },
      { value: 'pro', label: 'Spiele jede Saison', hint: 'Basics überspringen' },
    ],
  },
  goal: {
    title: 'Was führt dich her?',
    text: 'Die Reise passt sich deiner Antwort an.',
    options: [
      { value: 'join', label: 'Ich will mitspielen', hint: 'Am Ende kannst du dich bewerben' },
      { value: 'look', label: 'Erst mal reinschauen', hint: 'Regeln & App kennenlernen' },
      { value: 'member', label: 'Ich bin schon in der Liga', hint: 'Direkt zu den App-Features' },
    ],
  },
};

// Quiz-Fragen hängen an Regel-Schritten. `correct` ist der Index der richtigen Antwort.
const QUIZ = {
  deadline: {
    question: 'Freitag, 20:29 Uhr. Dein Kontostand: −2,1 Mio. €. Was passiert um 20:30?',
    options: ['Nichts, Hauptsache die Elf steht', 'Dein Team holt 0 Punkte', 'Kickbase verkauft automatisch'],
    correct: 1,
    explain: 'Unter 0 € zum Anpfiff gibt es 0 Punkte für den ganzen Spieltag. Also vorher verkaufen!',
  },
  'team-limits': {
    question: 'Du willst 3 Bayern-Spieler in deine Startelf stellen. Erlaubt?',
    options: ['Klar, passt', 'Nein, max. 2 in der Startelf'],
    correct: 1,
    explain: 'In der Startelf max. 2 pro Verein, im gesamten Kader bis zu 3.',
  },
  underpay: {
    question: 'Ein Spieler hat 8 Mio. Marktwert. Ein Mitspieler bietet ihn dir für 7,5 Mio. an.',
    options: ['Schnäppchen, zuschlagen', 'Verboten, unter Marktwert'],
    correct: 1,
    explain: 'Käufe unter Marktwert sind tabu. Beim ersten Mal Gelb, beim zweiten Mal Rot.',
  },
  loans: {
    question: 'Du leihst dir einen Spieler für 300k pro Spieltag. Okay?',
    options: ['Ja', 'Nein, zu wenig'],
    correct: 1,
    explain: 'Leihgebühren liegen bei mindestens 500k pro Spieltag.',
  },
  'top-three': {
    question: 'Dein Stürmer knallt 263 Punkte an einem Spieltag. Was passiert?',
    options: ['Bonus-Budget für dich', 'Er wird automatisch verkauft', 'Gar nichts'],
    correct: 1,
    explain: 'Ab 250 Punkten greift die MVP-Regel: Kickbase verkauft ihn automatisch an den Markt.',
  },
};

const step = (chapter, id, kind, extra = {}) => ({ chapter, id, kind, ...extra });

export function buildJourney(answers = {}) {
  const { experience, goal } = answers;
  const steps = [];

  // ── Kapitel 0: Check-in ────────────────────────────────────────────
  steps.push(step('checkin', 'welcome', 'welcome'));
  steps.push(step('checkin', 'q-experience', 'question', { key: 'experience' }));
  steps.push(step('checkin', 'q-goal', 'question', { key: 'goal' }));

  // Solange der Check-in nicht beantwortet ist, endet die Liste hier –
  // die Reise wächst erst mit den Antworten.
  if (!experience || !goal) return steps;

  // ── Kapitel 1: Kickbase-Basics (nicht für Profis) ──────────────────
  if (experience !== 'pro') {
    steps.push(step('kickbase', 'kb-basics', 'info', {
      tag: 'Kickbase in 60 Sekunden',
      title: 'Dein Team, echte Spiele',
      text: 'Kickbase ist ein Bundesliga-Manager. Du stellst eine Elf aus echten Spielern auf.',
      tiles: [
        { tone: 'cyan', label: 'Kader', text: 'Spieler am Transfermarkt kaufen & verkaufen.' },
        { tone: 'emerald', label: 'Punkte', text: 'Jede echte Aktion am Spieltag gibt Punkte.' },
        { tone: 'amber', label: 'Marktwerte', text: 'Ändern sich täglich um 22 Uhr. Clever traden = mehr Budget.' },
      ],
    }));
    steps.push(step('kickbase', 'kb-deadline', 'rule', {
      tag: 'Die wichtigste Uhrzeit',
      title: 'Freitag, 20:30 Uhr',
      text: 'Zum Anpfiff des Spieltags muss dein Kontostand bei mindestens 0 € liegen.',
      tone: 'red',
      quiz: QUIZ.deadline,
    }));
  }

  // ── Kapitel 2: Unsere Regeln (für Liga-Mitglieder überspringbar) ───
  if (goal !== 'member') {
    steps.push(step('rules', 'r-pyramid', 'pyramid', { ruleId: 'promotion' }));
    steps.push(step('rules', 'r-relegation', 'rule', { ruleId: 'relegation' }));
    steps.push(step('rules', 'r-team-limits', 'rule', { ruleId: 'team-limits', quiz: QUIZ['team-limits'] }));
    steps.push(step('rules', 'r-underpay', 'rule', { ruleId: 'underpay', quiz: QUIZ.underpay }));
    steps.push(step('rules', 'r-loans', 'rule', { ruleId: 'loans', quiz: QUIZ.loans }));
    steps.push(step('rules', 'r-mvp', 'rule', { ruleId: 'top-three', quiz: QUIZ['top-three'] }));
    steps.push(step('rules', 'r-penalties', 'rule', { ruleId: 'penalties' }));
    steps.push(step('rules', 'r-cup', 'info', {
      tag: 'Pokal',
      title: 'Alle gegen alle im K.-o.',
      text: 'Neben der Liga läuft ein Pokal über alle 3 Ligen hinweg.',
      tiles: [
        { tone: 'purple', label: 'Arena-Modus', ruleId: 'arena', cup: true },
        { tone: 'amber', label: '250 Mio. €', ruleId: 'budget', cup: true },
        { tone: 'emerald', label: 'Belohnung', ruleId: 'reward', cup: true },
      ],
    }));
    steps.push(step('rules', 'r-fairplay', 'info', {
      tag: 'Spirit',
      title: 'Fairplay first',
      text: 'Wir spielen ehrgeizig, aber unter Freunden.',
      tiles: [
        { tone: 'cyan', label: 'Fairplay', ruleId: 'fairplay' },
        { tone: 'amber', label: 'Diskussion', ruleId: 'discussion' },
      ],
    }));
    steps.push(step('rules', 'r-done', 'ruleDone'));
  }

  // ── Kapitel 3: Die App live ────────────────────────────────────────
  steps.push(step('app', 'app-intro', 'info', {
    tag: 'Die App',
    title: 'Jetzt wird’s live',
    text: 'Wir zeigen dir die echten Screens mit echten Daten. Bei jedem Spot kannst du auch selbst herumtippen und danach weitermachen.',
  }));
  steps.push(step('app', 'spot-table', 'spot', {
    path: '/',
    selector: '[data-tour="matchday-switcher"]',
    title: 'Tabelle & Spieltage',
    text: 'Wechsle zwischen Gesamttabelle und einzelnen Spieltagen. Am Wochenende laufen die Punkte live mit.',
  }));
  steps.push(step('app', 'spot-user-row', 'spot', {
    path: '/',
    selector: '[data-tour="user-row"]',
    title: 'Jeder Manager hat ein Profil',
    text: 'Tipp auf einen Namen für Kader, Punkteverlauf und Formkurve.',
    captureHrefAs: 'DYNAMIC_USER',
  }));
  steps.push(step('app', 'spot-user-stats', 'spot', {
    path: 'DYNAMIC_USER',
    selector: '[data-tour="user-stats"]',
    title: 'Schnitt, Bestwert, Form',
    text: 'So siehst du auf einen Blick, wer gerade heiß läuft.',
  }));
  steps.push(step('app', 'spot-live', 'spot', {
    path: '/live',
    selector: '[data-tour="live-mode-switch"]',
    title: 'Live am Wochenende',
    text: 'Mein Kader, Live-Ranking aller Ligen und alle Bundesliga-Partien. Am Spieltag startet die App direkt hier.',
  }));
  steps.push(step('app', 'spot-pokal', 'spot', {
    path: '/pokal',
    selector: '[data-tour="pokal-first-match"]',
    title: 'Der Pokalbaum',
    text: 'Jedes Duell ist antippbar. Hier siehst du, wer gegen wen spielt.',
    noAutoScroll: true,
    optional: true,
  }));
  steps.push(step('app', 'spot-feed', 'spot', {
    path: '/feed',
    selector: '[data-tour="feed-hero"]',
    title: 'News & dein Weekly',
    text: 'Spieltagsberichte, Trading Journal und jeden Montag ein persönliches Weekly mit Prognose für dich.',
    noAutoScroll: true,
    optional: true,
  }));
  if (goal === 'member') {
    steps.push(step('app', 'spot-account', 'spot', {
      path: '/account',
      selector: '[data-tour="account-menu"]',
      title: 'Dein Cockpit',
      text: 'Verknüpfe unter Profil deinen Kickbase-Account für Live-Kader, Rating & Weekly, und aktiviere Push-Alarme.',
    }));
  }
  steps.push(step('app', 'install', 'install'));

  // ── Kapitel 4: Bewerbung ───────────────────────────────────────────
  if (goal === 'join') {
    steps.push(step('apply', 'apply', 'apply'));
  }

  steps.push(step(goal === 'join' ? 'apply' : 'app', 'finish', 'finish'));
  return steps;
}

export const quizStepIds = (steps) => steps.filter((s) => s.quiz).map((s) => s.id);
