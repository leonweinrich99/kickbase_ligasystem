import { useEffect, useState } from 'react';

// Manager-Ratings fuer alle Teilnehmer (kickbaseId -> Rating-Objekt),
// generiert von backend/scripts/calculate-ratings.js in
// <dataBase>/history/manager-ratings.json. Cache pro dataBase, damit Live-Saison
// und Season-1-Archiv sauber getrennt geladen und geteilt werden.
const cacheByBase = new Map();
const pendingByBase = new Map();

const loadRatings = (dataBase = '') => {
  const key = dataBase || '';
  if (cacheByBase.has(key)) return Promise.resolve(cacheByBase.get(key));
  if (!pendingByBase.has(key)) {
    const req = fetch(`${key}/history/manager-ratings.json`)
      .then((res) => (res.ok ? res.json() : {}))
      .then((json) => {
        const val = json && typeof json === 'object' ? json : {};
        cacheByBase.set(key, val);
        return val;
      })
      .catch(() => {
        const val = {};
        cacheByBase.set(key, val);
        return val;
      });
    pendingByBase.set(key, req);
  }
  return pendingByBase.get(key);
};

export const preloadManagerRatings = (dataBase = '') => loadRatings(dataBase);

export const useManagerRatings = (dataBase = '') => {
  const key = dataBase || '';
  const [ratings, setRatings] = useState(() => (cacheByBase.has(key) ? cacheByBase.get(key) : null));

  useEffect(() => {
    let cancelled = false;
    setRatings(cacheByBase.has(key) ? cacheByBase.get(key) : null);
    loadRatings(key).then((data) => {
      if (!cancelled) setRatings(data);
    });
    return () => {
      cancelled = true;
    };
  }, [key]);

  return ratings;
};
