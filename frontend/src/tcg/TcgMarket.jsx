import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  addDoc,
  collection,
  doc,
  getDocs,
  runTransaction,
  updateDoc,
} from 'firebase/firestore';
import {
  ArrowLeftRight,
  Check,
  Plus,
  RefreshCw,
  Search,
  Sparkles,
  Trash2,
  Wallet,
  X,
} from '../ui/icons';
import { db } from '../firebase';
import TradingCard from './TradingCard';
import { CARD_RARITY_META, getMarketPriceRange } from './tcgConfig';

// ============================================================================
// Kickbase TCG Tauschbörse (Karten verkaufen für Punkte & 1:1 Kartentausch!)
//  - Firestore Collection `tcg_market` mit atomaren Transaktionen + Auto-Settlement:
//    * Wenn jemand dein Inserat kauft oder direkt tauscht, werden dir Punkte bzw.
//      die ertauschte Karte automatisch beim nächsten Öffnen gutgeschrieben!
//    * Offene Tauschangebote können per Gegenangebot bespielt und vom Verkäufer
//      angenommen oder abgelehnt werden (mit automatischer Karten-Rückgabe!).
//  - Funktioniert auch lokal (localStorage-Fallback), falls Firebase nicht aktiv ist.
// ============================================================================

const LOCAL_MARKET_KEY = 'kb_tcg_market_local_v1';

function readLocalListings() {
  try {
    const raw = window.localStorage.getItem(LOCAL_MARKET_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function writeLocalListings(list) {
  try {
    window.localStorage.setItem(LOCAL_MARKET_KEY, JSON.stringify(list));
  } catch {
    // ignore
  }
}

export default function TcgMarket({
  user,
  profile,
  effectiveKickbaseId,
  effectiveKickbaseName,
  isFirebaseConfigured,
  catalog,
  tcg,
  onInspectCard,
  onNotify,
}) {
  const uid = user?.uid || 'local-user';
  const myName = effectiveKickbaseName || profile?.displayName || 'Manager';
  const useRemote = Boolean(isFirebaseConfigured && db && user?.uid);

  const [subTab, setSubTab] = useState('browse'); // 'browse' | 'create' | 'mine'
  const [filterMode, setFilterMode] = useState('all'); // 'all' | 'sell' | 'trade' | 'missing'
  const [listings, setListings] = useState([]);
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState(null);
  const [marketError, setMarketError] = useState(null);

  // Einstellen-Formular
  const [onlyDuplicates, setOnlyDuplicates] = useState(true);
  const [ownSearch, setOwnSearch] = useState('');
  const [selectedCardId, setSelectedCardId] = useState(null);
  const [createMode, setCreateMode] = useState('sell'); // 'sell' | 'trade'
  const [sellPrice, setSellPrice] = useState(100);
  const [wantedSearch, setWantedSearch] = useState('');
  const [wantedCardId, setWantedCardId] = useState(null); // null = offen für Angebote

  // Gegenangebot-Modal (für offene Tausch-Inserate)
  const [offerTarget, setOfferTarget] = useState(null); // listing
  const [offerSearch, setOfferSearch] = useState('');

  const settledIdsRef = useRef(new Set());

  const loadListings = useCallback(async () => {
    setLoading(true);
    setMarketError(null);
    try {
      let rows = [];
      if (useRemote) {
        const snap = await getDocs(collection(db, 'tcg_market'));
        snap.forEach((d) => {
          rows.push({ id: d.id, ...d.data() });
        });
      } else {
        rows = readLocalListings();
      }
      rows.sort((a, b) => new Date(b.createdAt || 0).getTime() - new Date(a.createdAt || 0).getTime());
      setListings(rows);
    } catch (err) {
      console.error('Tauschbörse konnte nicht geladen werden:', err);
      setMarketError(
        'Tauschbörse konnte nicht aus Firestore geladen werden (prüfe ggf. firestore.rules für tcg_market).'
      );
      setListings(readLocalListings());
    } finally {
      setLoading(false);
    }
  }, [useRemote]);

  useEffect(() => {
    loadListings();
  }, [loadListings]);

  // Automatisches Settlement abgeschlossener Verkäufe/Tausche + Rückgabe abgelehnter Angebote!
  useEffect(() => {
    if (!listings.length || !catalog) return;

    const settlePending = async () => {
      let totalPointsGained = 0;
      const gainedCardNames = [];
      const refundedCardNames = [];

      for (const item of listings) {
        // 1) Verkäufer-Settlement (mein Inserat wurde gekauft oder direkt getauscht)
        if (
          item.sellerUid === uid &&
          item.status === 'completed' &&
          !item.sellerSettled &&
          !settledIdsRef.current.has(`seller:${item.id}`)
        ) {
          settledIdsRef.current.add(`seller:${item.id}`);
          if (item.mode === 'sell' && item.price > 0) {
            tcg.adjustForMarket({ gainPoints: item.price });
            totalPointsGained += item.price;
          } else if (item.mode === 'trade' && item.receivedCardId) {
            tcg.adjustForMarket({
              addCard: { cardId: item.receivedCardId, isHolo: Boolean(item.receivedHolo) },
            });
            const c = catalog.cardsById[item.receivedCardId];
            if (c) gainedCardNames.push(c.shortName || c.name);
          }
          if (useRemote) {
            updateDoc(doc(db, 'tcg_market', item.id), { sellerSettled: true }).catch(() => {});
          }
        }

        // 2) Käufer-Settlement für angenommene/abgelehnte Gegenangebote
        if (Array.isArray(item.offers) && item.offers.length > 0) {
          let offersChanged = false;
          const nextOffers = item.offers.map((off) => {
            if (off.buyerUid !== uid || off.buyerSettled) return off;
            const key = `offer:${item.id}:${off.id}`;
            if (settledIdsRef.current.has(key)) return off;

            if (item.status === 'completed' && item.acceptedOfferId === off.id) {
              settledIdsRef.current.add(key);
              tcg.adjustForMarket({
                addCard: { cardId: item.cardId, isHolo: Boolean(item.isHolo) },
              });
              const c = catalog.cardsById[item.cardId];
              if (c) gainedCardNames.push(c.shortName || c.name);
              offersChanged = true;
              return { ...off, buyerSettled: true };
            }

            if (
              off.status === 'rejected' ||
              item.status === 'cancelled' ||
              (item.status === 'completed' && item.acceptedOfferId !== off.id)
            ) {
              settledIdsRef.current.add(key);
              tcg.adjustForMarket({
                addCard: { cardId: off.offeredCardId, isHolo: Boolean(off.offeredHolo) },
              });
              const c = catalog.cardsById[off.offeredCardId];
              if (c) refundedCardNames.push(c.shortName || c.name);
              offersChanged = true;
              return { ...off, buyerSettled: true };
            }

            return off;
          });

          if (offersChanged && useRemote) {
            updateDoc(doc(db, 'tcg_market', item.id), { offers: nextOffers }).catch(() => {});
          }
        }
      }

      if (totalPointsGained > 0) {
        onNotify?.(`Börsen-Verkauf: +${totalPointsGained.toLocaleString('de-DE')} Pkt gutgeschrieben!`);
      } else if (gainedCardNames.length > 0) {
        onNotify?.(`Tausch abgeschlossen: ${gainedCardNames.join(', ')} erhalten!`);
      } else if (refundedCardNames.length > 0) {
        onNotify?.(`Angebot beendet – ${refundedCardNames.join(', ')} zurück im Heft.`);
      }
    };

    settlePending();
  }, [listings, uid, catalog, tcg, useRemote, onNotify]);

  // Eigene einstellbare Karten
  const myOfferableCards = useMemo(() => {
    if (!catalog) return [];
    const q = ownSearch.trim().toLowerCase();
    const list = [];
    for (const [id, entry] of Object.entries(tcg.state.owned || {})) {
      const card = catalog.cardsById[id];
      if (!card) continue;
      const extras = Math.max(0, (entry.count || 1) - 1);
      if (onlyDuplicates && extras <= 0) continue;
      if (q && !`${card.name} ${card.teamName || ''} ${card.code}`.toLowerCase().includes(q)) continue;
      list.push({ card, entry, extras });
    }
    return list.sort((a, b) => {
      if (b.extras !== a.extras) return b.extras - a.extras;
      const ra = CARD_RARITY_META[a.card.type]?.order || 0;
      const rb = CARD_RARITY_META[b.card.type]?.order || 0;
      if (rb !== ra) return rb - ra;
      return (a.card.number || 0) - (b.card.number || 0);
    });
  }, [catalog, tcg.state.owned, onlyDuplicates, ownSearch]);

  // Suche nach einer Wunschkarte (bevorzugt noch fehlende Karten!)
  const wantedCandidates = useMemo(() => {
    if (!catalog) return [];
    const q = wantedSearch.trim().toLowerCase();
    return catalog.cards
      .filter((c) => {
        if (c.id === selectedCardId) return false;
        if (!q) return !tcg.state.owned[c.id];
        return `${c.name} ${c.teamName || ''} ${c.code}`.toLowerCase().includes(q);
      })
      .slice(0, 18);
  }, [catalog, wantedSearch, selectedCardId, tcg.state.owned]);

  // Eigene Karten fürs Gegenangebot-Modal
  const offerModalCards = useMemo(() => {
    if (!catalog || !offerTarget) return [];
    const q = offerSearch.trim().toLowerCase();
    const list = [];
    for (const [id, entry] of Object.entries(tcg.state.owned || {})) {
      if (id === offerTarget.cardId) continue;
      const card = catalog.cardsById[id];
      if (!card) continue;
      if (q && !`${card.name} ${card.teamName || ''}`.toLowerCase().includes(q)) continue;
      list.push({ card, entry, extras: Math.max(0, (entry.count || 1) - 1) });
    }
    return list.sort((a, b) => b.extras - a.extras || (CARD_RARITY_META[b.card.type]?.order || 0) - (CARD_RARITY_META[a.card.type]?.order || 0));
  }, [catalog, offerTarget, tcg.state.owned, offerSearch]);

  const selectedCard = selectedCardId ? catalog?.cardsById?.[selectedCardId] : null;
  const selectedEntry = selectedCardId ? tcg.state.owned[selectedCardId] : null;
  const priceBounds = selectedCard
    ? getMarketPriceRange(selectedCard, Boolean(selectedEntry?.holo))
    : { min: 40, suggested: 100, max: 400 };

  const handleSelectCardForCreate = (cardId) => {
    setSelectedCardId(cardId);
    const c = catalog?.cardsById?.[cardId];
    const e = tcg.state.owned[cardId];
    if (c) {
      const bounds = getMarketPriceRange(c, Boolean(e?.holo));
      setSellPrice(bounds.suggested);
    }
  };

  // Inserat erstellen (Karte wird sofort im Escrow reserviert)
  const handleCreateListing = async () => {
    if (!selectedCard || !selectedEntry) return;
    setBusyId('create');
    setMarketError(null);
    try {
      const clampedPrice = Math.max(priceBounds.min, Math.min(priceBounds.max, Math.round(Number(sellPrice) || priceBounds.suggested)));
      const payload = {
        sellerUid: uid,
        sellerName: myName,
        sellerKickbaseId: effectiveKickbaseId ? String(effectiveKickbaseId) : null,
        cardId: selectedCard.id,
        isHolo: Boolean(selectedEntry.holo),
        cardType: selectedCard.type,
        mode: createMode,
        price: createMode === 'sell' ? clampedPrice : 0,
        wantedCardId: createMode === 'trade' ? wantedCardId || null : null,
        offers: [],
        status: 'open',
        sellerSettled: false,
        createdAt: new Date().toISOString(),
      };

      // Karte zuerst lokal/Firestore aus Bestand reservieren
      const ok = tcg.adjustForMarket({ removeCardId: selectedCard.id });
      if (!ok) {
        setMarketError('Karte nicht mehr im Bestand.');
        return;
      }

      if (useRemote) {
        await addDoc(collection(db, 'tcg_market'), payload);
      } else {
        const next = [{ id: `local-${Date.now()}`, ...payload }, ...readLocalListings()];
        writeLocalListings(next);
      }

      setSelectedCardId(null);
      setWantedCardId(null);
      setWantedSearch('');
      setSubTab('mine');
      onNotify?.(
        createMode === 'sell'
          ? `${selectedCard.shortName || selectedCard.name} für ${clampedPrice} Pkt eingestellt!`
          : `${selectedCard.shortName || selectedCard.name} zum Tausch eingestellt!`
      );
      await loadListings();
    } catch (err) {
      // Rollback bei Fehler
      tcg.adjustForMarket({
        addCard: { cardId: selectedCard.id, isHolo: Boolean(selectedEntry.holo) },
      });
      setMarketError(err?.message || 'Inserat konnte nicht erstellt werden.');
    } finally {
      setBusyId(null);
    }
  };

  // Sofort-Kauf für Sammel-Punkte
  const handleBuyListing = async (listing) => {
    if (listing.sellerUid === uid) return;
    if (tcg.balance < listing.price) {
      setMarketError(`Dir fehlen noch ${(listing.price - tcg.balance).toLocaleString('de-DE')} Pkt.`);
      return;
    }
    setBusyId(listing.id);
    setMarketError(null);
    try {
      if (useRemote) {
        await runTransaction(db, async (tx) => {
          const ref = doc(db, 'tcg_market', listing.id);
          const snap = await tx.get(ref);
          if (!snap.exists() || snap.data().status !== 'open') {
            throw new Error('Dieses Angebot ist leider schon weg.');
          }
          tx.update(ref, {
            status: 'completed',
            buyerUid: uid,
            buyerName: myName,
            completedAt: new Date().toISOString(),
            sellerSettled: false,
          });
        });
      } else {
        const rows = readLocalListings().map((r) =>
          r.id === listing.id
            ? { ...r, status: 'completed', buyerUid: uid, buyerName: myName, completedAt: new Date().toISOString() }
            : r
        );
        writeLocalListings(rows);
      }

      tcg.adjustForMarket({
        addCard: { cardId: listing.cardId, isHolo: Boolean(listing.isHolo) },
        spendPoints: listing.price,
      });
      const card = catalog.cardsById[listing.cardId];
      onNotify?.(`${card?.shortName || 'Karte'} für ${listing.price} Pkt gekauft!`);
      await loadListings();
    } catch (err) {
      setMarketError(err?.message || 'Kauf fehlgeschlagen.');
    } finally {
      setBusyId(null);
    }
  };

  // Direkter 1:1-Tausch gegen gesuchte Wunschkarte
  const handleDirectTrade = async (listing) => {
    if (!listing.wantedCardId) return;
    const myEntry = tcg.state.owned[listing.wantedCardId];
    if (!myEntry) {
      setMarketError('Du besitzt die gesuchte Wunschkarte noch nicht.');
      return;
    }
    setBusyId(listing.id);
    setMarketError(null);
    try {
      if (useRemote) {
        await runTransaction(db, async (tx) => {
          const ref = doc(db, 'tcg_market', listing.id);
          const snap = await tx.get(ref);
          if (!snap.exists() || snap.data().status !== 'open') {
            throw new Error('Dieses Tauschangebot ist bereits vergeben.');
          }
          tx.update(ref, {
            status: 'completed',
            buyerUid: uid,
            buyerName: myName,
            receivedCardId: listing.wantedCardId,
            receivedHolo: Boolean(myEntry.holo),
            completedAt: new Date().toISOString(),
            sellerSettled: false,
          });
        });
      } else {
        const rows = readLocalListings().map((r) =>
          r.id === listing.id
            ? {
                ...r,
                status: 'completed',
                buyerUid: uid,
                buyerName: myName,
                receivedCardId: listing.wantedCardId,
                receivedHolo: Boolean(myEntry.holo),
              }
            : r
        );
        writeLocalListings(rows);
      }

      tcg.adjustForMarket({
        removeCardId: listing.wantedCardId,
        addCard: { cardId: listing.cardId, isHolo: Boolean(listing.isHolo) },
      });
      const gotCard = catalog.cardsById[listing.cardId];
      onNotify?.(`Getauscht! ${gotCard?.shortName || 'Karte'} ist jetzt in deinem Heft.`);
      await loadListings();
    } catch (err) {
      setMarketError(err?.message || 'Tausch fehlgeschlagen.');
    } finally {
      setBusyId(null);
    }
  };

  // Gegenangebot auf offenes Tausch-Inserat senden (Karte wird im Escrow hinterlegt)
  const handleSendOffer = async (listing, offeredCardId) => {
    const myEntry = tcg.state.owned[offeredCardId];
    if (!myEntry) return;
    setBusyId(listing.id);
    setMarketError(null);
    try {
      const offer = {
        id: `off-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        buyerUid: uid,
        buyerName: myName,
        offeredCardId,
        offeredHolo: Boolean(myEntry.holo),
        status: 'pending',
        buyerSettled: false,
        createdAt: new Date().toISOString(),
      };

      const reserved = tcg.adjustForMarket({ removeCardId: offeredCardId });
      if (!reserved) return;

      if (useRemote) {
        await runTransaction(db, async (tx) => {
          const ref = doc(db, 'tcg_market', listing.id);
          const snap = await tx.get(ref);
          if (!snap.exists() || snap.data().status !== 'open') {
            throw new Error('Inserat ist nicht mehr offen.');
          }
          const prevOffers = Array.isArray(snap.data().offers) ? snap.data().offers : [];
          tx.update(ref, { offers: [...prevOffers, offer] });
        });
      } else {
        const rows = readLocalListings().map((r) =>
          r.id === listing.id ? { ...r, offers: [...(r.offers || []), offer] } : r
        );
        writeLocalListings(rows);
      }

      setOfferTarget(null);
      setOfferSearch('');
      onNotify?.('Tauschangebot gesendet! Sobald der Verkäufer annimmt, erfolgt der Tausch.');
      await loadListings();
    } catch (err) {
      tcg.adjustForMarket({ addCard: { cardId: offeredCardId, isHolo: Boolean(myEntry.holo) } });
      setMarketError(err?.message || 'Angebot konnte nicht gesendet werden.');
    } finally {
      setBusyId(null);
    }
  };

  // Verkäufer nimmt ein Gegenangebot an
  const handleAcceptOffer = async (listing, offer) => {
    setBusyId(listing.id);
    setMarketError(null);
    try {
      if (useRemote) {
        await runTransaction(db, async (tx) => {
          const ref = doc(db, 'tcg_market', listing.id);
          const snap = await tx.get(ref);
          if (!snap.exists() || snap.data().status !== 'open') {
            throw new Error('Inserat ist nicht mehr offen.');
          }
          const updatedOffers = (snap.data().offers || []).map((o) =>
            o.id === offer.id ? { ...o, status: 'accepted' } : { ...o, status: 'rejected' }
          );
          tx.update(ref, {
            status: 'completed',
            buyerUid: offer.buyerUid,
            buyerName: offer.buyerName,
            acceptedOfferId: offer.id,
            receivedCardId: offer.offeredCardId,
            receivedHolo: Boolean(offer.offeredHolo),
            offers: updatedOffers,
            sellerSettled: true,
            completedAt: new Date().toISOString(),
          });
        });
      } else {
        const rows = readLocalListings().map((r) =>
          r.id === listing.id
            ? {
                ...r,
                status: 'completed',
                buyerUid: offer.buyerUid,
                buyerName: offer.buyerName,
                acceptedOfferId: offer.id,
                receivedCardId: offer.offeredCardId,
                receivedHolo: Boolean(offer.offeredHolo),
                sellerSettled: true,
              }
            : r
        );
        writeLocalListings(rows);
      }

      tcg.adjustForMarket({
        addCard: { cardId: offer.offeredCardId, isHolo: Boolean(offer.offeredHolo) },
      });
      const got = catalog.cardsById[offer.offeredCardId];
      onNotify?.(`Tausch angenommen! ${got?.shortName || 'Karte'} ist jetzt in deinem Heft.`);
      await loadListings();
    } catch (err) {
      setMarketError(err?.message || 'Tausch konnte nicht abgeschlossen werden.');
    } finally {
      setBusyId(null);
    }
  };

  // Eigenes Inserat zurückziehen (Karte kommt sofort zurück!)
  const handleCancelListing = async (listing) => {
    setBusyId(listing.id);
    setMarketError(null);
    try {
      if (useRemote) {
        await runTransaction(db, async (tx) => {
          const ref = doc(db, 'tcg_market', listing.id);
          const snap = await tx.get(ref);
          if (!snap.exists() || snap.data().status !== 'open') {
            throw new Error('Inserat wurde bereits abgeschlossen.');
          }
          tx.update(ref, { status: 'cancelled', cancelledAt: new Date().toISOString() });
        });
      } else {
        const rows = readLocalListings().map((r) =>
          r.id === listing.id ? { ...r, status: 'cancelled' } : r
        );
        writeLocalListings(rows);
      }

      tcg.adjustForMarket({
        addCard: { cardId: listing.cardId, isHolo: Boolean(listing.isHolo) },
      });
      onNotify?.('Inserat zurückgezogen – deine Karte ist wieder im Heft.');
      await loadListings();
    } catch (err) {
      setMarketError(err?.message || 'Konnte Inserat nicht zurückziehen.');
    } finally {
      setBusyId(null);
    }
  };

  // Gefilterte Markt-Listen
  const openMarketListings = useMemo(() => {
    return listings.filter((item) => {
      if (item.status !== 'open') return false;
      if (!catalog?.cardsById?.[item.cardId]) return false;
      if (filterMode === 'sell' && item.mode !== 'sell') return false;
      if (filterMode === 'trade' && item.mode !== 'trade') return false;
      if (filterMode === 'missing' && Boolean(tcg.state.owned[item.cardId])) return false;
      return true;
    });
  }, [listings, catalog, filterMode, tcg.state.owned]);

  const myActiveListings = useMemo(
    () => listings.filter((item) => item.sellerUid === uid && item.status === 'open'),
    [listings, uid]
  );

  const myRecentCompleted = useMemo(
    () =>
      listings
        .filter((item) => item.status === 'completed' && (item.sellerUid === uid || item.buyerUid === uid))
        .slice(0, 8),
    [listings, uid]
  );

  const incomingOfferCount = myActiveListings.reduce(
    (sum, item) => sum + (item.offers || []).filter((o) => o.status === 'pending').length,
    0
  );

  return (
    <div className="space-y-3">
      {/* Sub-Navigation: Markt / Einstellen / Meine */}
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5">
          {[
            { id: 'browse', label: `Markt (${openMarketListings.length})` },
            { id: 'create', label: '+ Einstellen' },
            {
              id: 'mine',
              label: `Meine (${myActiveListings.length})`,
              badge: incomingOfferCount > 0 ? incomingOfferCount : null,
            },
          ].map((t) => {
            const active = subTab === t.id;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => setSubTab(t.id)}
                className={`oct-pill px-3 py-1.5 text-[10.5px] font-black uppercase tracking-wider border transition-all cursor-pointer inline-flex items-center gap-1 ${
                  active
                    ? 'bg-[#ff5c3e] border-[#ff5c3e] text-white'
                    : 'bg-[#171717] border-[#2e2e2e] text-[#8b92a5] hover:text-white'
                }`}
              >
                <span>{t.label}</span>
                {t.badge && (
                  <span className="min-w-[14px] h-[14px] px-1 rounded-full bg-white text-black text-[8.5px] font-black inline-flex items-center justify-center">
                    {t.badge}
                  </span>
                )}
              </button>
            );
          })}
        </div>

        <button
          type="button"
          onClick={loadListings}
          disabled={loading}
          aria-label="Aktualisieren"
          className="oct-sm w-8 h-8 bg-[#171717] border border-[#2e2e2e] text-[#8b92a5] hover:text-white flex items-center justify-center cursor-pointer"
        >
          <RefreshCw size={13} className={loading ? 'animate-spin' : ''} />
        </button>
      </div>

      {marketError && (
        <div className="oct-sm px-3 py-2 bg-red-500/12 border border-red-400/35 text-red-300 text-xs font-bold">
          {marketError}
        </div>
      )}

      {/* ================================================================ */}
      {/* SUB-TAB 1: MARKT (Kaufen & Tauschen)                             */}
      {/* ================================================================ */}
      {subTab === 'browse' && (
        <div className="space-y-2.5">
          {/* Filter */}
          <div className="flex items-center gap-1.5 flex-wrap">
            {[
              { id: 'all', label: 'Alle' },
              { id: 'sell', label: 'Verkauf' },
              { id: 'trade', label: 'Tausch' },
              { id: 'missing', label: 'Fehlt mir!' },
            ].map((f) => (
              <button
                key={f.id}
                type="button"
                onClick={() => setFilterMode(f.id)}
                className={`oct-sm px-2.5 py-1 text-[10px] font-bold border transition-all cursor-pointer ${
                  filterMode === f.id
                    ? 'bg-white text-black border-white'
                    : 'bg-[#171717] border-[#2e2e2e] text-[#8b92a5] hover:text-white'
                }`}
              >
                {f.label}
              </button>
            ))}
          </div>

          {loading ? (
            <div className="card-surface oct-box rounded-2xl p-6 text-center text-xs text-[#8b92a5]">
              Lade Tauschbörse…
            </div>
          ) : openMarketListings.length === 0 ? (
            <div className="card-surface oct-box rounded-2xl p-6 text-center space-y-2.5">
              <div className="text-xs font-bold text-white">Noch keine passenden Angebote aktiv</div>
              <p className="text-[11px] text-[#8b92a5]">
                Stelle doppelte oder überzählige Karten ein, um Punkte zu verdienen oder gezielt fehlende Karten zu ertauschen.
              </p>
              <button
                type="button"
                onClick={() => setSubTab('create')}
                className="oct-sm oct-bd-none px-4 py-2 bg-[#ff5c3e] hover:bg-[#ff4b2b] text-white text-[10px] font-black uppercase tracking-widest cursor-pointer inline-flex items-center gap-1"
              >
                <Plus size={12} />
                <span>Erste Karte einstellen</span>
              </button>
            </div>
          ) : (
            <div className="space-y-2.5">
              {openMarketListings.map((listing) => {
                const card = catalog.cardsById[listing.cardId];
                if (!card) return null;
                const isMine = listing.sellerUid === uid;
                const isMissing = !tcg.state.owned[card.id];
                const wantedCard = listing.wantedCardId ? catalog.cardsById[listing.wantedCardId] : null;
                const canDirectTrade = Boolean(wantedCard && tcg.state.owned[wantedCard.id]);
                const canAfford = tcg.balance >= listing.price;
                const isBusy = busyId === listing.id;

                return (
                  <div
                    key={listing.id}
                    className="card-surface oct-box rounded-2xl p-3 flex items-center gap-3"
                  >
                    {/* Miniatur-Karte (antippbar für 3D-Inspektion) */}
                    <div className="w-[74px] shrink-0">
                      <TradingCard
                        card={card}
                        holo={Boolean(listing.isHolo)}
                        onClick={() =>
                          onInspectCard?.({
                            card,
                            entry: { pasted: true, holo: Boolean(listing.isHolo), count: 1 },
                          })
                        }
                      />
                    </div>

                    <div className="min-w-0 flex-1 space-y-1.5">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <span
                          className="text-[8.5px] font-black uppercase tracking-widest px-1.5 py-0.5 rounded-sm"
                          style={{
                            backgroundColor: listing.mode === 'sell' ? 'rgba(244,197,66,0.18)' : 'rgba(56,189,248,0.18)',
                            color: listing.mode === 'sell' ? '#f4c542' : '#38bdf8',
                          }}
                        >
                          {listing.mode === 'sell' ? 'Verkauf' : 'Tausch'}
                        </span>
                        {isMissing && (
                          <span className="text-[8.5px] font-black uppercase tracking-widest px-1.5 py-0.5 rounded-sm bg-emerald-500/20 text-emerald-300">
                            Fehlt dir!
                          </span>
                        )}
                        {listing.isHolo && (
                          <span className="text-[8.5px] font-black uppercase tracking-widest px-1.5 py-0.5 rounded-sm bg-purple-500/20 text-purple-300">
                            Holo
                          </span>
                        )}
                      </div>

                      <div className="text-sm font-black text-white truncate leading-tight">
                        {card.name}
                      </div>
                      <div className="text-[10.5px] text-[#8b92a5] truncate">
                        von <strong className="text-gray-200">{listing.sellerName}</strong> ·{' '}
                        {card.teamName || CARD_RARITY_META[card.type]?.label}
                      </div>

                      {listing.mode === 'trade' && (
                        <div className="text-[10.5px] text-sky-300 font-bold truncate">
                          {wantedCard
                            ? `Sucht: ${wantedCard.name}`
                            : 'Offen für Tauschangebote'}
                        </div>
                      )}

                      <div className="pt-1 flex items-center justify-between gap-2">
                        {listing.mode === 'sell' ? (
                          <span className="text-sm font-black text-[#f4c542] tabular-nums inline-flex items-center gap-1">
                            <Wallet size={12} />
                            {listing.price.toLocaleString('de-DE')} Pkt
                          </span>
                        ) : (
                          <span className="text-[10px] font-bold text-[#8b92a5]">
                            {(listing.offers || []).filter((o) => o.status === 'pending').length} Angebote
                          </span>
                        )}

                        {isMine ? (
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => handleCancelListing(listing)}
                            className="oct-sm px-3 py-1.5 bg-white/8 hover:bg-white/15 text-[10px] font-black uppercase tracking-wider text-gray-200 cursor-pointer"
                          >
                            Zurückziehen
                          </button>
                        ) : listing.mode === 'sell' ? (
                          <button
                            type="button"
                            disabled={isBusy || !canAfford}
                            onClick={() => handleBuyListing(listing)}
                            className="oct-sm oct-bd-none px-3.5 py-1.5 bg-[#ff5c3e] hover:bg-[#ff4b2b] disabled:opacity-35 text-white text-[10px] font-black uppercase tracking-widest cursor-pointer"
                          >
                            {canAfford ? 'Kaufen' : 'Zu wenig Pkt'}
                          </button>
                        ) : wantedCard ? (
                          <button
                            type="button"
                            disabled={isBusy || !canDirectTrade}
                            onClick={() => handleDirectTrade(listing)}
                            className="oct-sm oct-bd-none px-3 py-1.5 bg-sky-500 hover:bg-sky-400 disabled:opacity-35 text-[#07080d] text-[10px] font-black uppercase tracking-widest inline-flex items-center gap-1 cursor-pointer"
                          >
                            <ArrowLeftRight size={11} />
                            <span>{canDirectTrade ? 'Sofort tauschen' : 'Karte fehlt dir'}</span>
                          </button>
                        ) : (
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => {
                              setOfferTarget(listing);
                              setOfferSearch('');
                            }}
                            className="oct-sm oct-bd-none px-3 py-1.5 bg-sky-500 hover:bg-sky-400 text-[#07080d] text-[10px] font-black uppercase tracking-widest inline-flex items-center gap-1 cursor-pointer"
                          >
                            <ArrowLeftRight size={11} />
                            <span>Anbieten</span>
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* ================================================================ */}
      {/* SUB-TAB 2: KARTE EINSTELLEN (Verkauf oder Tausch)                */}
      {/* ================================================================ */}
      {subTab === 'create' && (
        <div className="card-surface oct-box rounded-2xl p-4 space-y-3.5">
          {!selectedCard ? (
            <>
              <div className="flex items-center justify-between gap-2">
                <div className="text-xs font-black uppercase tracking-wider text-white">
                  1. Karte auswählen
                </div>
                <button
                  type="button"
                  onClick={() => setOnlyDuplicates((v) => !v)}
                  className={`oct-sm px-2.5 py-1 text-[10px] font-bold border cursor-pointer ${
                    onlyDuplicates
                      ? 'bg-[#ff5c3e]/20 border-[#ff5c3e]/60 text-[#ff8a73]'
                      : 'bg-[#171717] border-[#2e2e2e] text-[#8b92a5]'
                  }`}
                >
                  {onlyDuplicates ? 'Nur Doppelte' : 'Alle Karten'}
                </button>
              </div>

              <div className="relative">
                <Search size={13} className="absolute left-3 top-1/2 -translate-y-1/2 text-[#788092]" />
                <input
                  type="text"
                  value={ownSearch}
                  onChange={(e) => setOwnSearch(e.target.value)}
                  placeholder="Spieler, Verein oder Nr. suchen…"
                  className="oct-sm w-full pl-8 pr-3 py-2 bg-[#0a0a0d] border border-white/10 text-xs text-white placeholder-[#626978] focus:outline-none focus:border-[#ff5c3e]"
                />
              </div>

              {myOfferableCards.length === 0 ? (
                <div className="py-6 text-center space-y-2">
                  <p className="text-xs text-[#8b92a5]">
                    {onlyDuplicates
                      ? 'Aktuell keine doppelten Karten im Stapel.'
                      : 'Du besitzt noch keine Karten.'}
                  </p>
                  {onlyDuplicates && tcg.stats.ownedCount > 0 && (
                    <button
                      type="button"
                      onClick={() => setOnlyDuplicates(false)}
                      className="text-[11px] font-bold text-[#ff5c3e] underline cursor-pointer"
                    >
                      Alle meine Karten anzeigen
                    </button>
                  )}
                </div>
              ) : (
                <div className="grid grid-cols-3 sm:grid-cols-4 gap-2 max-h-[340px] overflow-y-auto pr-0.5">
                  {myOfferableCards.slice(0, 36).map(({ card, entry }) => (
                    <TradingCard
                      key={card.id}
                      card={card}
                      holo={entry.holo}
                      count={entry.count}
                      onClick={() => handleSelectCardForCreate(card.id)}
                    />
                  ))}
                </div>
              )}
            </>
          ) : (
            <>
              <div className="flex items-center justify-between gap-2">
                <div className="text-xs font-black uppercase tracking-wider text-white">
                  2. Verkauf oder Tausch festlegen
                </div>
                <button
                  type="button"
                  onClick={() => setSelectedCardId(null)}
                  className="text-[11px] font-bold text-[#8b92a5] hover:text-white cursor-pointer"
                >
                  Andere Karte
                </button>
              </div>

              <div className="flex items-center gap-3 bg-[#0a0a0d] oct-sm p-2.5 border border-white/8">
                <div className="w-[62px] shrink-0">
                  <TradingCard card={selectedCard} holo={Boolean(selectedEntry?.holo)} />
                </div>
                <div className="min-w-0 flex-1">
                  <div className="text-sm font-black text-white truncate">{selectedCard.name}</div>
                  <div className="text-[11px] text-[#8b92a5]">
                    {CARD_RARITY_META[selectedCard.type]?.label}
                    {selectedEntry?.holo ? ' · Holo' : ''}
                  </div>
                  {(selectedEntry?.count || 1) === 1 && (
                    <div className="text-[10px] font-bold text-amber-400 mt-1">
                      Hinweis: Das ist dein letztes Exemplar dieser Karte.
                    </div>
                  )}
                </div>
              </div>

              {/* Modus-Wahl */}
              <div className="grid grid-cols-2 gap-1.5">
                <button
                  type="button"
                  onClick={() => setCreateMode('sell')}
                  className={`oct-sm py-2 text-[11px] font-black uppercase tracking-wider border cursor-pointer ${
                    createMode === 'sell'
                      ? 'bg-[#f4c542] border-[#f4c542] text-[#07080d]'
                      : 'bg-[#171717] border-[#2e2e2e] text-[#8b92a5]'
                  }`}
                >
                  Verkaufen (Pkt)
                </button>
                <button
                  type="button"
                  onClick={() => setCreateMode('trade')}
                  className={`oct-sm py-2 text-[11px] font-black uppercase tracking-wider border cursor-pointer ${
                    createMode === 'trade'
                      ? 'bg-sky-400 border-sky-400 text-[#07080d]'
                      : 'bg-[#171717] border-[#2e2e2e] text-[#8b92a5]'
                  }`}
                >
                  Tauschen (1:1)
                </button>
              </div>

              {createMode === 'sell' ? (
                <div className="space-y-2">
                  <div className="flex items-center justify-between text-xs">
                    <span className="text-[#8b92a5] font-semibold">Verkaufspreis</span>
                    <span className="text-base font-black text-[#f4c542] tabular-nums">
                      {sellPrice.toLocaleString('de-DE')} Pkt
                    </span>
                  </div>
                  <input
                    type="range"
                    min={priceBounds.min}
                    max={priceBounds.max}
                    step={10}
                    value={sellPrice}
                    onChange={(e) => setSellPrice(Number(e.target.value))}
                    className="w-full accent-[#ff5c3e]"
                  />
                  <div className="flex items-center justify-between text-[10px] text-[#788092] tabular-nums">
                    <span>Min: {priceBounds.min} Pkt</span>
                    <span>Richtwert: {priceBounds.suggested} Pkt</span>
                    <span>Max: {priceBounds.max} Pkt</span>
                  </div>
                </div>
              ) : (
                <div className="space-y-2">
                  <div className="flex items-center justify-between text-xs">
                    <span className="text-[#8b92a5] font-semibold">Wunschkarte (optional)</span>
                    {wantedCardId && (
                      <button
                        type="button"
                        onClick={() => setWantedCardId(null)}
                        className="text-[10px] font-bold text-[#ff5c3e] cursor-pointer"
                      >
                        Offen lassen
                      </button>
                    )}
                  </div>

                  {wantedCardId && catalog.cardsById[wantedCardId] ? (
                    <div className="oct-sm bg-sky-500/12 border border-sky-400/40 px-3 py-2 flex items-center justify-between text-xs">
                      <span className="font-bold text-sky-200 truncate">
                        Gesucht: {catalog.cardsById[wantedCardId].name}
                      </span>
                      <Check size={14} className="text-sky-300 shrink-0" />
                    </div>
                  ) : (
                    <>
                      <input
                        type="text"
                        value={wantedSearch}
                        onChange={(e) => setWantedSearch(e.target.value)}
                        placeholder="Bestimmte Karte suchen – oder leer für offene Angebote…"
                        className="oct-sm w-full px-3 py-2 bg-[#0a0a0d] border border-white/10 text-xs text-white placeholder-[#626978] focus:outline-none focus:border-sky-400"
                      />
                      <div className="max-h-36 overflow-y-auto space-y-1">
                        {wantedCandidates.map((c) => (
                          <button
                            key={c.id}
                            type="button"
                            onClick={() => setWantedCardId(c.id)}
                            className="w-full oct-sm px-2.5 py-1.5 bg-[#0a0a0d] hover:bg-white/10 text-left flex items-center justify-between gap-2 text-[11px] cursor-pointer"
                          >
                            <span className="font-bold text-gray-200 truncate">
                              {c.code} · {c.name}
                            </span>
                            <span className="text-[9.5px] text-[#8b92a5] shrink-0">
                              {c.teamName || CARD_RARITY_META[c.type]?.short}
                            </span>
                          </button>
                        ))}
                      </div>
                    </>
                  )}
                </div>
              )}

              <button
                type="button"
                disabled={busyId === 'create'}
                onClick={handleCreateListing}
                className="oct-md oct-bd-none w-full py-3 bg-[#ff5c3e] hover:bg-[#ff4b2b] text-white text-xs font-black uppercase tracking-widest cursor-pointer"
              >
                {createMode === 'sell'
                  ? `Für ${sellPrice.toLocaleString('de-DE')} Pkt einstellen`
                  : wantedCardId
                    ? 'Tausch-Inserat einstellen'
                    : 'Offen zum Tausch einstellen'}
              </button>
            </>
          )}
        </div>
      )}

      {/* ================================================================ */}
      {/* SUB-TAB 3: MEINE INSERATE, EINGEHENDE ANGEBOTE & HISTORIE        */}
      {/* ================================================================ */}
      {subTab === 'mine' && (
        <div className="space-y-3">
          {myActiveListings.length === 0 ? (
            <div className="card-surface oct-box rounded-2xl p-5 text-center text-xs text-[#8b92a5]">
              Du hast aktuell keine aktiven Inserate auf der Börse.
            </div>
          ) : (
            myActiveListings.map((listing) => {
              const card = catalog.cardsById[listing.cardId];
              if (!card) return null;
              const pendingOffers = (listing.offers || []).filter((o) => o.status === 'pending');
              return (
                <div key={listing.id} className="card-surface oct-box rounded-2xl p-3.5 space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <div className="min-w-0">
                      <div className="text-sm font-black text-white truncate">{card.name}</div>
                      <div className="text-[11px] text-[#8b92a5]">
                        {listing.mode === 'sell'
                          ? `Verkauf · ${listing.price.toLocaleString('de-DE')} Pkt`
                          : listing.wantedCardId
                            ? `Sucht: ${catalog.cardsById[listing.wantedCardId]?.name || 'Karte'}`
                            : 'Offen für Tauschangebote'}
                      </div>
                    </div>
                    <button
                      type="button"
                      disabled={busyId === listing.id}
                      onClick={() => handleCancelListing(listing)}
                      className="oct-sm px-2.5 py-1.5 bg-white/8 hover:bg-red-500/20 text-[10px] font-black text-gray-200 hover:text-red-300 inline-flex items-center gap-1 cursor-pointer shrink-0"
                    >
                      <Trash2 size={11} />
                      <span>Storno</span>
                    </button>
                  </div>

                  {pendingOffers.length > 0 && (
                    <div className="space-y-1.5 pt-2 border-t border-white/8">
                      <div className="text-[10px] font-black uppercase tracking-wider text-sky-300">
                        Eingehende Tauschangebote ({pendingOffers.length})
                      </div>
                      {pendingOffers.map((off) => {
                        const offCard = catalog.cardsById[off.offeredCardId];
                        if (!offCard) return null;
                        return (
                          <div
                            key={off.id}
                            className="oct-sm bg-[#0a0a0d] p-2 flex items-center justify-between gap-2"
                          >
                            <div className="min-w-0">
                              <div className="text-xs font-bold text-white truncate">
                                {offCard.name} {off.offeredHolo ? '· Holo' : ''}
                              </div>
                              <div className="text-[10px] text-[#8b92a5]">von {off.buyerName}</div>
                            </div>
                            <button
                              type="button"
                              disabled={busyId === listing.id}
                              onClick={() => handleAcceptOffer(listing, off)}
                              className="oct-sm oct-bd-none px-3 py-1.5 bg-emerald-500 hover:bg-emerald-400 text-[#07080d] text-[10px] font-black uppercase tracking-wider cursor-pointer shrink-0"
                            >
                              Annehmen
                            </button>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              );
            })
          )}

          {myRecentCompleted.length > 0 && (
            <div className="card-surface oct-box rounded-2xl p-3.5 space-y-2">
              <div className="text-[10px] font-black uppercase tracking-[0.18em] text-[#788092]">
                Letzte Abschlüsse
              </div>
              {myRecentCompleted.map((item) => {
                const c = catalog.cardsById[item.cardId];
                const isSeller = item.sellerUid === uid;
                return (
                  <div
                    key={item.id}
                    className="flex items-center justify-between gap-2 text-xs py-1 border-b border-white/[0.05] last:border-none"
                  >
                    <span className="text-gray-200 truncate">
                      {isSeller ? 'Abgegeben:' : 'Erhalten:'} <strong>{c?.shortName || item.cardId}</strong>
                    </span>
                    <span className="text-[10.5px] font-bold text-emerald-400 shrink-0 tabular-nums">
                      {item.mode === 'sell'
                        ? `${isSeller ? '+' : '−'}${item.price} Pkt`
                        : 'Getauscht'}
                    </span>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* Gegenangebot-Auswahl-Modal */}
      {offerTarget && (
        <div
          className="fixed inset-0 z-[115] bg-black/80 flex items-center justify-center p-4"
          onClick={() => setOfferTarget(null)}
        >
          <div
            className="oct-box bg-[#0e1017] w-full max-w-sm p-4 space-y-3"
            style={{ '--oct-bd': 'rgba(56,189,248,0.45)' }}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <div>
                <div className="text-[10px] font-black uppercase tracking-widest text-sky-400">
                  Tauschangebot senden
                </div>
                <div className="text-sm font-black text-white">
                  Für {catalog.cardsById[offerTarget.cardId]?.name}
                </div>
              </div>
              <button
                type="button"
                onClick={() => setOfferTarget(null)}
                className="w-8 h-8 flex items-center justify-center text-white/60 hover:text-white cursor-pointer"
              >
                <X size={16} />
              </button>
            </div>

            <input
              type="text"
              value={offerSearch}
              onChange={(e) => setOfferSearch(e.target.value)}
              placeholder="Welche deiner Karten bietest du an?"
              className="oct-sm w-full px-3 py-2 bg-[#07080d] border border-white/12 text-xs text-white placeholder-[#626978]"
            />

            <div className="grid grid-cols-3 gap-2 max-h-[280px] overflow-y-auto">
              {offerModalCards.slice(0, 24).map(({ card, entry }) => (
                <TradingCard
                  key={card.id}
                  card={card}
                  holo={entry.holo}
                  count={entry.count}
                  onClick={() => handleSendOffer(offerTarget, card.id)}
                />
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
