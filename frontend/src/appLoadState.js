// Zentrale Sitzungs-Flags für den einmaligen App-Start-Splash sowie die
// Bereitschaftsmeldung der initialen App-Daten (z.B. SeasonView / Pokal / Live).
let hasShownSplash = false;
let hasHandledInitialRoute = false;
let initialDataReady = false;
let splashVisible = false;
const readyListeners = new Set();
const splashVisibleListeners = new Set();

export const isSplashVisible = () => splashVisible;

export const setSplashVisible = (next) => {
  const val = Boolean(next);
  if (splashVisible === val) return;
  splashVisible = val;
  splashVisibleListeners.forEach((cb) => {
    try {
      cb(splashVisible);
    } catch {
      // ignore listener errors
    }
  });
};

export const subscribeSplashVisible = (cb) => {
  splashVisibleListeners.add(cb);
  return () => {
    splashVisibleListeners.delete(cb);
  };
};

// Phasen für den synchronisierten Aufbau der App Bar am Splash-Ende:
// 'normal'  -> Standardzustand (sofort sichtbar & interaktiv)
// 'armed'   -> Splash läuft: App Bar liegt maßhaltig im DOM, Rahmen & Icons noch unsichtbar
// 'landing' -> Die 5 Icons fliegen ein und erscheinen versetzt genau beim Aufsetzen
// 'frame'   -> Alle Icons sitzen: Oktagon-Rahmen zeichnet sich drumherum → Metallic-Schimmer
let tabBarIntroState = { mode: 'normal', seq: 0 };
const tabBarIntroListeners = new Set();

export const getTabBarIntroState = () => tabBarIntroState;

export const setTabBarIntroMode = (mode) => {
  if (tabBarIntroState.mode === mode && mode !== 'frame' && mode !== 'landing') return;
  tabBarIntroState = { mode, seq: tabBarIntroState.seq + 1 };
  tabBarIntroListeners.forEach((cb) => {
    try {
      cb(tabBarIntroState);
    } catch {
      // ignore listener errors
    }
  });
};

export const subscribeTabBarIntro = (cb) => {
  tabBarIntroListeners.add(cb);
  return () => {
    tabBarIntroListeners.delete(cb);
  };
};

// Rückwärtskompatibler Helfer für reduziertes Motion-Finale
export const triggerTabBarDockShimmer = () => {
  setTabBarIntroMode('frame');
};

export const shouldShowSplash = () => !hasShownSplash;

export const markSplashShown = () => {
  hasShownSplash = true;
};

export const shouldHandleInitialRoute = () => !hasHandledInitialRoute;

export const markInitialRouteHandled = () => {
  hasHandledInitialRoute = true;
};

export const isInitialDataReady = () => initialDataReady;

export const markInitialDataReady = () => {
  if (initialDataReady) return;
  initialDataReady = true;
  readyListeners.forEach((cb) => {
    try {
      cb();
    } catch {
      // ignore listener errors
    }
  });
  readyListeners.clear();
};

export const subscribeInitialDataReady = (cb) => {
  if (initialDataReady) {
    cb();
    return () => {};
  }
  readyListeners.add(cb);
  return () => {
    readyListeners.delete(cb);
  };
};
