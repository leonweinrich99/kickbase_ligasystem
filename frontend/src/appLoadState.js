// Zentrale Sitzungs-Flags für den einmaligen App-Start-Splash sowie die
// Bereitschaftsmeldung der initialen App-Daten (z.B. SeasonView / Pokal / Live).
let hasShownSplash = false;
let hasHandledInitialRoute = false;
let initialDataReady = false;
const readyListeners = new Set();
const tabBarShimmerListeners = new Set();

export const triggerTabBarDockShimmer = () => {
  tabBarShimmerListeners.forEach((cb) => {
    try {
      cb();
    } catch {
      // ignore listener errors
    }
  });
};

export const subscribeTabBarDockShimmer = (cb) => {
  tabBarShimmerListeners.add(cb);
  return () => {
    tabBarShimmerListeners.delete(cb);
  };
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
