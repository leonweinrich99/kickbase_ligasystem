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
//   contactField – eine Kontaktfrage (Name, Kickbase-Name, E-Mail; nur Pfad "mitspielen")
//   whatsapp  – WhatsApp-Gruppe ja/nein + Nummer (nur Pfad "mitspielen")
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
  steps.push(step('checkin', 'q-experience', 'question', { key: 'experience', icon: 'kader' }));
  steps.push(step('checkin', 'q-goal', 'question', { key: 'goal', icon: 'liga' }));

  // Solange der Check-in nicht beantwortet ist, endet die Liste hier –
  // die Reise wächst erst mit den Antworten.
  if (!experience || !goal) return steps;

  // Kontaktdaten NUR für Leute, die wirklich mitspielen wollen.
  // Eine Frage pro Karte: Name → Kickbase-Name → E-Mail → WhatsApp.
  if (goal === 'join') {
    steps.push(step('checkin', 'contact-name', 'contactField', { field: 'name' }));
    steps.push(step('checkin', 'contact-kickbase', 'contactField', { field: 'kickbaseName' }));
    steps.push(step('checkin', 'contact-email', 'contactField', { field: 'email' }));
    steps.push(step('checkin', 'contact-whatsapp', 'whatsapp'));
  }

  // ── Kapitel 1: Kickbase-Basics (nicht für Profis) ──────────────────
  if (experience !== 'pro') {
    steps.push(step('kickbase', 'kb-basics', 'info', {
      icon: 'kader',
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
      icon: 'spielplan',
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
      icon: 'pokal',
      accent: '#8b5cf6',
      tag: 'Pokal',
      title: 'Alle gegen alle im K.-o.',
      text: 'Neben der Liga läuft ein Pokal über alle 3 Ligen hinweg.',
      tiles: [
        { tone: 'purple', label: 'Arena-Modus', ruleId: 'arena', cup: true },
        { tone: 'purple', label: '250 Mio. €', ruleId: 'budget', cup: true },
        { tone: 'purple', label: 'Belohnung', ruleId: 'reward', cup: true },
      ],
    }));
    steps.push(step('rules', 'r-fairplay', 'info', {
      icon: 'rules',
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

  // ── Kapitel 3: Die App live – 7 Stationen ──────────────────────────
  // Jede Station: Intro-Karte mit unserem Brand-Icon + Feature-Kacheln,
  // danach Spotlights auf die echten Elemente.
  steps.push(step('app', 'app-intro', 'info', {
    icon: 'app',
    tag: 'Die App',
    title: 'Jetzt wird’s live',
    text: 'Wir gehen in 7 Stationen durch die echte App mit echten Daten. Bei jedem Spot kannst du selbst herumtippen und danach weitermachen.',
    tiles: [
      { icon: 'liga', label: 'Liga & Profile' },
      { icon: 'spielplan', label: 'Live & Spieler' },
      { icon: 'pokal', label: 'Pokal' },
      { icon: 'news', label: 'News & Weekly' },
      { icon: 'account', label: 'Dein Cockpit' },
    ],
    compactTiles: true,
  }));

  // Station 1: Liga
  steps.push(step('app', 'st-liga', 'station', {
    icon: 'liga', station: 1,
    title: 'Die Liga',
    text: 'Dein Startbildschirm: alle 3 Ligen untereinander.',
    tiles: [
      { tone: 'emerald', label: 'Zonen', text: 'Farbige Ränder zeigen Aufstieg, Relegation und Abstieg.' },
      { tone: 'red', label: 'Live-Punkte', text: 'Am Wochenende laufen die Punkte automatisch mit.' },
      { tone: 'amber', label: 'Rating-Badge', text: 'Das Hexagon am Avatar ist das Manager-Rating.' },
    ],
  }));
  steps.push(step('app', 'spot-table', 'spot', {
    icon: 'liga',
    path: '/',
    selector: '[data-tour="matchday-switcher"]',
    title: 'Gesamt, Spieltage & Wahre Tabelle',
    text: 'Mit den Pfeilen blätterst du durch einzelne Spieltage. Nach „Gesamt“ kommt die Wahre Tabelle: alle Manager aller 3 Ligen in einem Ranking.',
  }));
  steps.push(step('app', 'spot-top-elf', 'spot', {
    icon: 'liga',
    path: '/',
    selector: '[data-tour="optimal-team-button"]',
    title: 'Top Elf',
    text: 'Die bestmögliche Elf des Spieltags. Wer hätte die meisten Punkte geholt?',
    optional: true,
  }));
  steps.push(step('app', 'spot-user-row', 'spot', {
    icon: 'liga',
    path: '/',
    selector: '[data-tour="user-row"]',
    title: 'Jeder Manager hat ein Profil',
    text: 'Tipp auf einen Namen. Wir schauen uns das gleich gemeinsam an.',
    captureHrefAs: 'DYNAMIC_USER',
  }));

  // Station 2: Manager-Profil
  steps.push(step('app', 'spot-user-stats', 'spot', {
    icon: 'kader',
    path: 'DYNAMIC_USER',
    selector: '[data-tour="user-stats"]',
    title: 'Kennzahlen & Formkurve',
    text: 'Gesamtpunkte, Schnitt, bester Spieltag und Performance Index. Darunter: Platzierungsverlauf, Spieltags-Leistung, Startelf und Kader.',
  }));
  steps.push(step('app', 'spot-manager-rating', 'spot', {
    icon: 'kader',
    path: 'DYNAMIC_USER',
    selector: '[data-tour="manager-rating"]',
    title: 'Manager-Rating',
    text: 'Die FIFA-Karte jedes Managers aus 6 Werten: Kader, Punkte, Prognose, Disziplin, Konstanz und Effizienz. Antippen zeigt die Details.',
    optional: true,
  }));
  steps.push(step('app', 'spot-compare', 'spot', {
    icon: 'kader',
    path: 'DYNAMIC_USER',
    selector: '[data-tour="compare-button"]',
    title: 'Direkter Vergleich',
    text: 'Zwei Manager nebeneinander: Punkte, Verlauf und Aufstellungen im Duell.',
    optional: true,
  }));

  // Station 3: Live
  steps.push(step('app', 'st-live', 'station', {
    icon: 'spielplan', station: 3,
    title: 'Live am Wochenende',
    text: 'Von Freitag bis Montag startet die App direkt hier. Drei Ansichten:',
    tiles: [
      { tone: 'cyan', label: 'Mein Kader', text: 'Startelf-Prognose in 5 Stufen, Marktwert-Trend und Direktlink in die Kickbase-App.' },
      { tone: 'red', label: 'Live', text: 'Live-Ranking aller Ligen, Rivalen anpinnen, Tore & Vorlagen als Highlights.' },
      { tone: 'emerald', label: 'Spieltag', text: 'Alle Bundesliga-Partien mit Ergebnissen, Ereignissen und Tabelle.' },
    ],
  }));
  steps.push(step('app', 'spot-live', 'spot', {
    icon: 'spielplan',
    path: '/live',
    selector: '[data-tour="live-mode-switch"]',
    title: 'Hier umschalten',
    text: 'Mein Kader, Live und Spieltag. Probier ruhig mal alle drei aus.',
  }));

  // Station 4: Spieler
  steps.push(step('app', 'st-player', 'station', {
    icon: 'kader', station: 4,
    title: 'Jeder Spieler ist antippbar',
    text: 'Egal ob im Kader, im Live-Tab oder in den News: Tipp auf eine Spielerkarte.',
    tiles: [
      { tone: 'amber', label: 'Punkte-Timeline', text: 'Alle Spieltage über mehrere Saisons, mit Gegner und Minuten.' },
      { tone: 'cyan', label: 'xP-Prognose', text: 'Erwartete Punkte für den nächsten Spieltag.' },
      { tone: 'purple', label: 'Transfers', text: 'Wer hatte den Spieler schon in unserer Liga?' },
      { tone: 'emerald', label: 'LigaInsider', text: 'Direktlink zu Verletzungen & Aufstellungs-News.' },
    ],
  }));

  // Station 5: Pokal
  steps.push(step('app', 'spot-pokal', 'spot', {
    icon: 'pokal',
    accent: '#8b5cf6',
    path: '/pokal',
    selector: '[data-tour="pokal-first-match"]',
    title: 'Der Pokalbaum',
    text: 'Jedes Duell ist antippbar: Ergebnis und beide Aufstellungen direkt im Vergleich.',
    noAutoScroll: true,
    optional: true,
  }));

  // Station 6: News
  steps.push(step('app', 'st-news', 'station', {
    icon: 'news', station: 6,
    title: 'News & dein Weekly',
    text: 'Unsere eigene Liga-Zeitung.',
    tiles: [
      { tone: 'red', label: 'Spieltagsberichte', text: 'Nach jedem Spieltag: Gewinner, Verlierer, Pokal-Chronik.' },
      { tone: 'amber', label: 'Weekly', text: 'Jeden Montag persönlich: xP-Check, Prognose bis zum Saisonende, Transfers.' },
      { tone: 'cyan', label: 'Trading Journal', text: 'Marktanalysen, Hot Shots und ein Live-Marktticker.' },
      { tone: 'purple', label: 'Mitreden', text: 'Reaktionen und Kommentare, mit @Erwähnung per Push.' },
    ],
  }));
  steps.push(step('app', 'spot-feed', 'spot', {
    icon: 'news',
    path: '/feed',
    selector: '[data-tour="feed-hero"]',
    title: 'Die neuesten Artikel',
    text: 'Wisch durch das Karussell. Darunter liegen die Kategorien.',
    noAutoScroll: true,
    optional: true,
  }));

  // Station 7: Cockpit
  steps.push(step('app', 'st-account', 'station', {
    icon: 'account', station: 7,
    title: 'Dein Cockpit',
    text: 'Im Account-Tab läuft alles zusammen, was dich betrifft.',
    tiles: [
      { icon: 'account', label: 'Manager-Karte', text: 'Dein Rating, deine Saison und dein nächstes Pokal-Duell.' },
      { icon: 'reminders', label: 'Push-Alarme', text: 'Tore deiner Spieler, Kader-Alarm vor Anpfiff, neue Artikel.' },
      { icon: 'rules', label: 'Regelkataloge', text: 'Liga- und Pokal-Regeln zum Nachlesen.' },
      { icon: 'archive', label: 'Archiv', text: 'Season 1 (Liga & Pokal) und Qualirunde 25/26 zum Nachstöbern.' },
    ],
  }));
  if (goal === 'member') {
    steps.push(step('app', 'spot-account', 'spot', {
      icon: 'account',
      path: '/account',
      selector: '[data-tour="account-menu"]',
      title: 'Wichtig nach dem Login',
      text: 'Verknüpfe oben unter „Profil“ deinen Kickbase-Account, sonst bleiben Kader, Rating und Weekly leer. Und schalte die Push-Alarme an.',
      optional: true,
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
