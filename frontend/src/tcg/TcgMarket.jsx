import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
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
import TradingCard, { TradingCardBack } from './TradingCard';
import { CARD_RARITY_META, getBerlinDateKey, getMarketPriceRange } from './tcgConfig';
import { getDailySpecialOffers } from './tcgStore';

// ============================================================================
// Kickbase TCG Tauschbörse (4er-Grid, anonyme Verkäufer, Preis-Bearbeitung!)
//  - Kompaktes 4er-Grid im Markt & im Meine-Bereich für schnelles Durchschauen
//  - Verkäufer & Bieter bleiben komplett geheim (nur Preis / Tausch-Details)
//  - Im Meine-Bereich per Klick Preis/Modus/Wunschkarte ändern, Angebote
//    annehmen/ablehnen oder Inserat stornieren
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
  const [wantedCardId, setWantedCardId] = useState(null);

  // Detail-Modal beim Klick auf eine Karte im Markt
  const [inspectListing, setInspectListing] = useState(null);
  const [inspectDaily, setInspectDaily] = useState(null);
  const [inspectFlipped, setInspectFlipped] = useState(false);

  const todayKey = getBerlinDateKey();
  const dailySpecials = useMemo(
    () => getDailySpecialOffers(catalog, todayKey),
    [catalog, todayKey]
  );
  const dailyBoughtSet = useMemo(
    () => new Set(tcg.dailyShopBoughtIds || []),
    [tcg.dailyShopBoughtIds]
  );

  const handleBuyDailySpecial = (offer) => {
    setMarketError(null);
    const res = tcg.buyDailySpecial(offer);
    if (!res.ok) {
      setMarketError(res.error);
      return;
    }
    setInspectDaily(null);
    onNotify?.(
      `${offer.card.shortName || offer.card.name}${offer.isHolo ? ' (Holo)' : ''} für ${offer.price} Pkt gekauft!`
    );
  };

  // Bearbeiten-Modal beim Klick auf ein eigenes Inserat im "Meine"-Bereich
  const [editListing, setEditListing] = useState(null);
  const [editMode, setEditMode] = useState('sell');
  const [editPrice, setEditPrice] = useState(100);
  const [editWantedId, setEditWantedId] = useState(null);
  const [editWantedSearch, setEditWantedSearch] = useState('');

  // Gegenangebot-Modal (für offene Tausch-Inserate)
  const [offerTarget, setOfferTarget] = useState(null);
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
      setMarketError('Tauschbörse konnte nicht aus Firestore geladen werden.');
      setListings(readLocalListings());
    } finally {
      setLoading(false);
    }
  }, [useRemote]);

  useEffect(() => {
    loadListings();
  }, [loadListings]);

  // Automatisches Settlement abgeschlossener Verkäufe/Tausche + Rückgabe abgelehnter Angebote
  useEffect(() => {
    if (!listings.length || !catalog) return;

    const settlePending = async () => {
      let totalPointsGained = 0;
      const gainedCardNames = [];
      const refundedCardNames = [];

      for (const item of listings) {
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

  const editWantedCandidates = useMemo(() => {
    if (!catalog || !editListing) return [];
    const q = editWantedSearch.trim().toLowerCase();
    return catalog.cards
      .filter((c) => {
        if (c.id === editListing.cardId) return false;
        if (!q) return !tcg.state.owned[c.id];
        return `${c.name} ${c.teamName || ''} ${c.code}`.toLowerCase().includes(q);
      })
      .slice(0, 16);
  }, [catalog, editWantedSearch, editListing, tcg.state.owned]);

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
    return list.sort(
      (a, b) =>
        b.extras - a.extras ||
        (CARD_RARITY_META[b.card.type]?.order || 0) - (CARD_RARITY_META[a.card.type]?.order || 0)
    );
  }, [catalog, offerTarget, tcg.state.owned, offerSearch]);

  const selectedCard = selectedCardId ? catalog?.cardsById?.[selectedCardId] : null;
  const selectedEntry = selectedCardId ? tcg.state.owned[selectedCardId] : null;
  const priceBounds = selectedCard
    ? getMarketPriceRange(selectedCard, Boolean(selectedEntry?.holo))
    : { min: 40, suggested: 100, max: 400 };

  const editCard = editListing ? catalog?.cardsById?.[editListing.cardId] : null;
  const editPriceBounds = editCard
    ? getMarketPriceRange(editCard, Boolean(editListing?.isHolo))
    : { min: 40, suggested: 100, max: 400 };

  const openEditModal = (listing) => {
    const card = catalog?.cardsById?.[listing.cardId];
    const bounds = card ? getMarketPriceRange(card, Boolean(listing.isHolo)) : { min: 40, suggested: 100, max: 400 };
    setEditListing(listing);
    setEditMode(listing.mode || 'sell');
    setEditPrice(
      listing.mode === 'sell' && listing.price > 0
        ? Math.max(bounds.min, Math.min(bounds.max, listing.price))
        : bounds.suggested
    );
    setEditWantedId(listing.wantedCardId || null);
    setEditWantedSearch('');
  };

  const openInspectModal = (listing) => {
    if (listing.sellerUid === uid) {
      openEditModal(listing);
      return;
    }
    setInspectFlipped(false);
    setInspectListing(listing);
  };

  const handleSelectCardForCreate = (cardId) => {
    setSelectedCardId(cardId);
    const c = catalog?.cardsById?.[cardId];
    const e = tcg.state.owned[cardId];
    if (c) {
      const bounds = getMarketPriceRange(c, Boolean(e?.holo));
      setSellPrice(bounds.suggested);
    }
  };

  // Inserat erstellen
  const handleCreateListing = async () => {
    if (!selectedCard || !selectedEntry) return;
    setBusyId('create');
    setMarketError(null);
    try {
      const clampedPrice = Math.max(
        priceBounds.min,
        Math.min(priceBounds.max, Math.round(Number(sellPrice) || priceBounds.suggested))
      );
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
      tcg.adjustForMarket({
        addCard: { cardId: selectedCard.id, isHolo: Boolean(selectedEntry.holo) },
      });
      setMarketError(err?.message || 'Inserat konnte nicht erstellt werden.');
    } finally {
      setBusyId(null);
    }
  };

  // Eigenes Inserat bearbeiten (Preis, Modus, Wunschkarte aktualisieren!)
  const handleUpdateListing = async () => {
    if (!editListing || !editCard) return;
    setBusyId(editListing.id);
    setMarketError(null);
    try {
      const clampedPrice = Math.max(
        editPriceBounds.min,
        Math.min(editPriceBounds.max, Math.round(Number(editPrice) || editPriceBounds.suggested))
      );
      const updates = {
        mode: editMode,
        price: editMode === 'sell' ? clampedPrice : 0,
        wantedCardId: editMode === 'trade' ? editWantedId || null : null,
        updatedAt: new Date().toISOString(),
      };

      if (useRemote) {
        await runTransaction(db, async (tx) => {
          const ref = doc(db, 'tcg_market', editListing.id);
          const snap = await tx.get(ref);
          if (!snap.exists() || snap.data().status !== 'open') {
            throw new Error('Inserat wurde inzwischen bereits verkauft oder getauscht.');
          }
          if (snap.data().sellerUid !== uid) {
            throw new Error('Nur eigene Inserate können bearbeitet werden.');
          }
          tx.update(ref, updates);
        });
      } else {
        const rows = readLocalListings().map((r) =>
          r.id === editListing.id ? { ...r, ...updates } : r
        );
        writeLocalListings(rows);
      }

      setEditListing(null);
      onNotify?.(
        editMode === 'sell'
          ? `Preis auf ${clampedPrice.toLocaleString('de-DE')} Pkt aktualisiert!`
          : 'Tausch-Inserat aktualisiert!'
      );
      await loadListings();
    } catch (err) {
      setMarketError(err?.message || 'Änderungen konnten nicht gespeichert werden.');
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
      setInspectListing(null);
      const card = catalog.cardsById[listing.cardId];
      onNotify?.(`${card?.shortName || 'Karte'} für ${listing.price} Pkt gekauft!`);
      await loadListings();
    } catch (err) {
      setMarketError(err?.message || 'Kauf fehlgeschlagen.');
    } finally {
      setBusyId(null);
    }
  };

  // Direkter 1:1-Tausch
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
      setInspectListing(null);
      const gotCard = catalog.cardsById[listing.cardId];
      onNotify?.(`Getauscht! ${gotCard?.shortName || 'Karte'} ist jetzt in deinem Heft.`);
      await loadListings();
    } catch (err) {
      setMarketError(err?.message || 'Tausch fehlgeschlagen.');
    } finally {
      setBusyId(null);
    }
  };

  // Gegenangebot senden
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
      setInspectListing(null);
      setOfferSearch('');
      onNotify?.('Tauschangebot gesendet! Sobald angenommen wird, erfolgt der Tausch.');
      await loadListings();
    } catch (err) {
      tcg.adjustForMarket({ addCard: { cardId: offeredCardId, isHolo: Boolean(myEntry.holo) } });
      setMarketError(err?.message || 'Angebot konnte nicht gesendet werden.');
    } finally {
      setBusyId(null);
    }
  };

  // Gegenangebot annehmen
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
      setEditListing(null);
      const got = catalog.cardsById[offer.offeredCardId];
      onNotify?.(`Tausch angenommen! ${got?.shortName || 'Karte'} ist jetzt in deinem Heft.`);
      await loadListings();
    } catch (err) {
      setMarketError(err?.message || 'Tausch konnte nicht abgeschlossen werden.');
    } finally {
      setBusyId(null);
    }
  };

  // Gegenangebot ablehnen (Bieter erhält Karte automatisch zurück!)
  const handleRejectOffer = async (listing, offerId) => {
    setBusyId(listing.id);
    setMarketError(null);
    try {
      let nextOffers = [];
      if (useRemote) {
        await runTransaction(db, async (tx) => {
          const ref = doc(db, 'tcg_market', listing.id);
          const snap = await tx.get(ref);
          if (!snap.exists() || snap.data().status !== 'open') {
            throw new Error('Inserat ist nicht mehr offen.');
          }
          nextOffers = (snap.data().offers || []).map((o) =>
            o.id === offerId ? { ...o, status: 'rejected' } : o
          );
          tx.update(ref, { offers: nextOffers });
        });
      } else {
        const rows = readLocalListings().map((r) => {
          if (r.id !== listing.id) return r;
          nextOffers = (r.offers || []).map((o) =>
            o.id === offerId ? { ...o, status: 'rejected' } : o
          );
          return { ...r, offers: nextOffers };
        });
        writeLocalListings(rows);
      }
      setEditListing((prev) => (prev && prev.id === listing.id ? { ...prev, offers: nextOffers } : prev));
      onNotify?.('Tauschangebot abgelehnt.');
      await loadListings();
    } catch (err) {
      setMarketError(err?.message || 'Angebot konnte nicht abgelehnt werden.');
    } finally {
      setBusyId(null);
    }
  };

  // Eigenes Inserat zurückziehen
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
      setEditListing(null);
      setInspectListing(null);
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

  // Detail-Modal für ein Daily Special (kaufbar 1× pro Tag)
  const dailyModal = inspectDaily
    ? (() => {
        const card = inspectDaily.card;
        const alreadyBought = dailyBoughtSet.has(inspectDaily.id);
        const canAfford = tcg.balance >= inspectDaily.price;
        const isMissing = !tcg.state.owned[card.id];

        const content = (
          <div
            className="theme-dark-locked fixed inset-0 z-[115] bg-black/85 flex items-center justify-center p-4"
            onClick={() => setInspectDaily(null)}
            role="dialog"
            aria-modal="true"
          >
            <div
              className="w-full max-w-sm flex flex-col items-center gap-3.5"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="w-full flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5 text-[10px] font-black uppercase tracking-[0.18em]">
                    <span className="text-[#f4c542]">Daily Special</span>
                    <span className="text-white/35">·</span>
                    <span className="text-[#8b92a5]">{inspectDaily.slotLabel}</span>
                    {inspectDaily.isHolo && <span className="text-purple-300">· HOLO</span>}
                    {isMissing && <span className="text-emerald-400">· FEHLT DIR</span>}
                  </div>
                  <div className="text-lg font-black text-white leading-tight truncate">{card.name}</div>
                </div>
                <button
                  type="button"
                  onClick={() => setInspectDaily(null)}
                  aria-label="Schließen"
                  className="oct-sm w-9 h-9 bg-white/10 border border-white/15 text-white flex items-center justify-center hover:bg-white/20 cursor-pointer shrink-0"
                >
                  <X size={18} />
                </button>
              </div>

              <div
                onClick={() => setInspectFlipped((f) => !f)}
                className="w-[238px] sm:w-[260px] cursor-pointer"
                style={{ perspective: '1200px' }}
              >
                <div
                  className="relative w-full aspect-[5/7] will-change-transform"
                  style={{
                    transform: `rotateY(${inspectFlipped ? 180 : 0}deg)`,
                    transition: 'transform 460ms cubic-bezier(0.22, 1, 0.36, 1)',
                    transformStyle: 'preserve-3d',
                  }}
                >
                  <div
                    className="absolute inset-0"
                    style={{
                      transform: 'rotateY(0deg) translateZ(1px)',
                      backfaceVisibility: 'hidden',
                      WebkitBackfaceVisibility: 'hidden',
                    }}
                  >
                    <TradingCard card={card} holo={Boolean(inspectDaily.isHolo)} in3dFlip />
                  </div>
                  <div
                    className="absolute inset-0"
                    style={{
                      transform: 'rotateY(180deg) translateZ(1px)',
                      backfaceVisibility: 'hidden',
                      WebkitBackfaceVisibility: 'hidden',
                    }}
                  >
                    <TradingCardBack in3dFlip />
                  </div>
                </div>
              </div>

              <div className="w-full oct-md bg-[#11131b] border border-white/10 p-3.5 space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold uppercase tracking-wider text-[#8b92a5]">
                    Tagespreis
                  </span>
                  <span className="text-lg font-black text-[#f4c542] tabular-nums inline-flex items-center gap-1.5">
                    <Wallet size={15} />
                    {inspectDaily.price.toLocaleString('de-DE')} Pkt
                  </span>
                </div>

                {alreadyBought ? (
                  <div className="oct-md w-full py-2.5 bg-emerald-500/15 border border-emerald-400/35 text-emerald-300 text-xs font-black uppercase tracking-widest text-center">
                    Heute bereits gekauft ✓
                  </div>
                ) : (
                  <button
                    type="button"
                    disabled={!canAfford}
                    onClick={() => handleBuyDailySpecial(inspectDaily)}
                    className="oct-md oct-bd-none w-full py-3 bg-[#ff5c3e] hover:bg-[#ff4b2b] disabled:opacity-35 text-white text-xs font-black uppercase tracking-widest cursor-pointer active:scale-[0.98]"
                  >
                    {canAfford
                      ? `Für ${inspectDaily.price.toLocaleString('de-DE')} Pkt kaufen`
                      : `Zu wenig Punkte (dir fehlen ${(inspectDaily.price - tcg.balance).toLocaleString('de-DE')} Pkt)`}
                  </button>
                )}
              </div>
            </div>
          </div>
        );
        return typeof document !== 'undefined' ? createPortal(content, document.body) : content;
      })()
    : null;

  // Detail-Modal fürs Kaufen / Tauschen (ohne Verkäufernamen!)
  const inspectModal =
    inspectListing && catalog.cardsById[inspectListing.cardId]
      ? (() => {
          const card = catalog.cardsById[inspectListing.cardId];
          const wantedCard = inspectListing.wantedCardId
            ? catalog.cardsById[inspectListing.wantedCardId]
            : null;
          const canDirectTrade = Boolean(wantedCard && tcg.state.owned[wantedCard.id]);
          const canAfford = tcg.balance >= inspectListing.price;
          const isBusy = busyId === inspectListing.id;
          const isMissing = !tcg.state.owned[card.id];

          const content = (
            <div
              className="theme-dark-locked fixed inset-0 z-[115] bg-black/85 flex items-center justify-center p-4"
              onClick={() => setInspectListing(null)}
              role="dialog"
              aria-modal="true"
            >
              <div
                className="w-full max-w-sm flex flex-col items-center gap-3.5"
                onClick={(e) => e.stopPropagation()}
              >
                <div className="w-full flex items-center justify-between gap-2">
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5 text-[10px] font-black uppercase tracking-[0.18em]">
                      <span style={{ color: inspectListing.mode === 'sell' ? '#f4c542' : '#38bdf8' }}>
                        {inspectListing.mode === 'sell' ? 'Verkauf' : 'Tausch'}
                      </span>
                      <span className="text-white/35">·</span>
                      <span className="text-[#8b92a5]">{CARD_RARITY_META[card.type]?.label}</span>
                      {inspectListing.isHolo && <span className="text-purple-300">· HOLO</span>}
                      {isMissing && <span className="text-emerald-400">· FEHLT DIR</span>}
                    </div>
                    <div className="text-lg font-black text-white leading-tight truncate">{card.name}</div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setInspectListing(null)}
                    aria-label="Schließen"
                    className="oct-sm w-9 h-9 bg-white/10 border border-white/15 text-white flex items-center justify-center hover:bg-white/20 cursor-pointer shrink-0"
                  >
                    <X size={18} />
                  </button>
                </div>

                {/* Große wendbare Karte */}
                <div
                  onClick={() => setInspectFlipped((f) => !f)}
                  className="w-[238px] sm:w-[260px] cursor-pointer"
                  style={{ perspective: '1200px' }}
                >
                  <div
                    className="relative w-full aspect-[5/7] will-change-transform"
                    style={{
                      transform: `rotateY(${inspectFlipped ? 180 : 0}deg)`,
                      transition: 'transform 460ms cubic-bezier(0.22, 1, 0.36, 1)',
                      transformStyle: 'preserve-3d',
                    }}
                  >
                    <div
                      className="absolute inset-0"
                      style={{
                        transform: 'rotateY(0deg) translateZ(1px)',
                        backfaceVisibility: 'hidden',
                        WebkitBackfaceVisibility: 'hidden',
                      }}
                    >
                      <TradingCard card={card} holo={Boolean(inspectListing.isHolo)} in3dFlip />
                    </div>
                    <div
                      className="absolute inset-0"
                      style={{
                        transform: 'rotateY(180deg) translateZ(1px)',
                        backfaceVisibility: 'hidden',
                        WebkitBackfaceVisibility: 'hidden',
                      }}
                    >
                      <TradingCardBack in3dFlip />
                    </div>
                  </div>
                </div>

                {/* Preis / Tausch-Box (komplett ohne Verkäufernamen) */}
                <div className="w-full oct-md bg-[#11131b] border border-white/10 p-3.5 space-y-3">
                  {inspectListing.mode === 'sell' ? (
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold uppercase tracking-wider text-[#8b92a5]">
                        Preis
                      </span>
                      <span className="text-lg font-black text-[#f4c542] tabular-nums inline-flex items-center gap-1.5">
                        <Wallet size={15} />
                        {inspectListing.price.toLocaleString('de-DE')} Pkt
                      </span>
                    </div>
                  ) : (
                    <div className="space-y-1">
                      <div className="text-[10px] font-black uppercase tracking-wider text-sky-400">
                        Tausch-Bedingung
                      </div>
                      <div className="text-xs font-bold text-white">
                        {wantedCard
                          ? `Gesucht: ${wantedCard.name}${wantedCard.teamName ? ` (${wantedCard.teamName})` : ''}`
                          : 'Offen für Tauschangebote'}
                      </div>
                    </div>
                  )}

                  {inspectListing.mode === 'sell' ? (
                    <button
                      type="button"
                      disabled={isBusy || !canAfford}
                      onClick={() => handleBuyListing(inspectListing)}
                      className="oct-md oct-bd-none w-full py-3 bg-[#ff5c3e] hover:bg-[#ff4b2b] disabled:opacity-35 text-white text-xs font-black uppercase tracking-widest cursor-pointer active:scale-[0.98]"
                    >
                      {canAfford
                        ? `Für ${inspectListing.price.toLocaleString('de-DE')} Pkt kaufen`
                        : `Zu wenig Punkte (dir fehlen ${(inspectListing.price - tcg.balance).toLocaleString('de-DE')} Pkt)`}
                    </button>
                  ) : wantedCard ? (
                    <button
                      type="button"
                      disabled={isBusy || !canDirectTrade}
                      onClick={() => handleDirectTrade(inspectListing)}
                      className="oct-md oct-bd-none w-full py-3 bg-sky-500 hover:bg-sky-400 disabled:opacity-35 text-[#07080d] text-xs font-black uppercase tracking-widest inline-flex items-center justify-center gap-1.5 cursor-pointer"
                    >
                      <ArrowLeftRight size={14} />
                      <span>{canDirectTrade ? 'Sofort 1:1 tauschen' : 'Gesuchte Karte fehlt dir'}</span>
                    </button>
                  ) : (
                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() => {
                        setOfferTarget(inspectListing);
                        setOfferSearch('');
                      }}
                      className="oct-md oct-bd-none w-full py-3 bg-sky-500 hover:bg-sky-400 text-[#07080d] text-xs font-black uppercase tracking-widest inline-flex items-center justify-center gap-1.5 cursor-pointer"
                    >
                      <ArrowLeftRight size={14} />
                      <span>Tauschangebot senden</span>
                    </button>
                  )}
                </div>
              </div>
            </div>
          );
          return typeof document !== 'undefined' ? createPortal(content, document.body) : content;
        })()
      : null;

  // Bearbeiten-Modal für eigene Inserate im "Meine"-Bereich (Preis/Modus ändern, Angebote, Storno!)
  const editModal =
    editListing && editCard
      ? (() => {
          const pendingOffers = (editListing.offers || []).filter((o) => o.status === 'pending');
          const isBusy = busyId === editListing.id;
          const content = (
            <div
              className="theme-dark-locked fixed inset-0 z-[115] bg-black/85 flex items-center justify-center p-4 overflow-y-auto"
              onClick={() => setEditListing(null)}
              role="dialog"
              aria-modal="true"
            >
              <div
                className="oct-box bg-[#0e1017] w-full max-w-sm p-4 space-y-3.5 my-auto"
                style={{ '--oct-bd': 'rgba(255,92,62,0.45)' }}
                onClick={(e) => e.stopPropagation()}
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="min-w-0">
                    <div className="text-[10px] font-black uppercase tracking-[0.2em] text-[#ff5c3e]">
                      Inserat bearbeiten
                    </div>
                    <div className="text-base font-black text-white truncate">{editCard.name}</div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setEditListing(null)}
                    aria-label="Schließen"
                    className="oct-sm w-8 h-8 bg-white/10 text-white/80 hover:text-white flex items-center justify-center cursor-pointer shrink-0"
                  >
                    <X size={16} />
                  </button>
                </div>

                {/* Kompakte Karten-Vorschau */}
                <div className="flex items-center gap-3 bg-[#07080d] oct-sm p-2.5 border border-white/8">
                  <div className="w-[56px] shrink-0">
                    <TradingCard card={editCard} holo={Boolean(editListing.isHolo)} />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="text-xs font-black text-white truncate">{editCard.name}</div>
                    <div className="text-[10.5px] text-[#8b92a5]">
                      {CARD_RARITY_META[editCard.type]?.label}
                      {editListing.isHolo ? ' · Holo' : ''}
                    </div>
                    <div className="text-[10px] font-bold text-[#f4c542] mt-1">
                      Aktuell:{' '}
                      {editListing.mode === 'sell'
                        ? `${editListing.price.toLocaleString('de-DE')} Pkt`
                        : 'Tausch'}
                    </div>
                  </div>
                </div>

                {/* Modus wechseln */}
                <div className="grid grid-cols-2 gap-1.5">
                  <button
                    type="button"
                    onClick={() => setEditMode('sell')}
                    className={`oct-sm py-2 text-[10.5px] font-black uppercase tracking-wider border cursor-pointer ${
                      editMode === 'sell'
                        ? 'bg-[#f4c542] border-[#f4c542] text-[#07080d]'
                        : 'bg-[#171717] border-[#2e2e2e] text-[#8b92a5]'
                    }`}
                  >
                    Verkaufen (Pkt)
                  </button>
                  <button
                    type="button"
                    onClick={() => setEditMode('trade')}
                    className={`oct-sm py-2 text-[10.5px] font-black uppercase tracking-wider border cursor-pointer ${
                      editMode === 'trade'
                        ? 'bg-sky-400 border-sky-400 text-[#07080d]'
                        : 'bg-[#171717] border-[#2e2e2e] text-[#8b92a5]'
                    }`}
                  >
                    Tauschen (1:1)
                  </button>
                </div>

                {editMode === 'sell' ? (
                  <div className="space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs text-[#8b92a5] font-semibold">Neuer Preis</span>
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => setEditPrice((p) => Math.max(editPriceBounds.min, p - 10))}
                          className="oct-sm w-7 h-7 bg-[#171717] border border-[#2e2e2e] text-white font-black text-xs cursor-pointer"
                        >
                          −
                        </button>
                        <span className="min-w-[72px] text-center text-sm font-black text-[#f4c542] tabular-nums">
                          {editPrice.toLocaleString('de-DE')} Pkt
                        </span>
                        <button
                          type="button"
                          onClick={() => setEditPrice((p) => Math.min(editPriceBounds.max, p + 10))}
                          className="oct-sm w-7 h-7 bg-[#171717] border border-[#2e2e2e] text-white font-black text-xs cursor-pointer"
                        >
                          +
                        </button>
                      </div>
                    </div>
                    <input
                      type="range"
                      min={editPriceBounds.min}
                      max={editPriceBounds.max}
                      step={10}
                      value={editPrice}
                      onChange={(e) => setEditPrice(Number(e.target.value))}
                      className="w-full accent-[#ff5c3e]"
                    />
                    <div className="flex items-center justify-between text-[10px] text-[#788092] tabular-nums">
                      <span>Min: {editPriceBounds.min}</span>
                      <span>Richtwert: {editPriceBounds.suggested}</span>
                      <span>Max: {editPriceBounds.max}</span>
                    </div>
                  </div>
                ) : (
                  <div className="space-y-2">
                    <div className="flex items-center justify-between text-xs">
                      <span className="text-[#8b92a5] font-semibold">Wunschkarte</span>
                      {editWantedId && (
                        <button
                          type="button"
                          onClick={() => setEditWantedId(null)}
                          className="text-[10px] font-bold text-[#ff5c3e] cursor-pointer"
                        >
                          Offen lassen
                        </button>
                      )}
                    </div>
                    {editWantedId && catalog.cardsById[editWantedId] ? (
                      <div className="oct-sm bg-sky-500/12 border border-sky-400/40 px-3 py-2 flex items-center justify-between text-xs">
                        <span className="font-bold text-sky-200 truncate">
                          Gesucht: {catalog.cardsById[editWantedId].name}
                        </span>
                        <Check size={14} className="text-sky-300 shrink-0" />
                      </div>
                    ) : (
                      <>
                        <input
                          type="text"
                          value={editWantedSearch}
                          onChange={(e) => setEditWantedSearch(e.target.value)}
                          placeholder="Karte suchen oder leer lassen…"
                          className="oct-sm w-full px-3 py-2 bg-[#07080d] border border-white/10 text-xs text-white placeholder-[#626978]"
                        />
                        <div className="max-h-28 overflow-y-auto space-y-1">
                          {editWantedCandidates.map((c) => (
                            <button
                              key={c.id}
                              type="button"
                              onClick={() => setEditWantedId(c.id)}
                              className="w-full oct-sm px-2.5 py-1.5 bg-[#07080d] hover:bg-white/10 text-left flex items-center justify-between gap-2 text-[11px] cursor-pointer"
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

                {/* Eingehende Tauschangebote (Bieter anonym!) */}
                {pendingOffers.length > 0 && (
                  <div className="space-y-1.5 pt-2 border-t border-white/10">
                    <div className="text-[10px] font-black uppercase tracking-wider text-sky-300">
                      Eingehende Tauschangebote ({pendingOffers.length})
                    </div>
                    <div className="space-y-1.5 max-h-40 overflow-y-auto">
                      {pendingOffers.map((off) => {
                        const offCard = catalog.cardsById[off.offeredCardId];
                        if (!offCard) return null;
                        return (
                          <div
                            key={off.id}
                            className="oct-sm bg-[#07080d] p-2 flex items-center gap-2"
                          >
                            <div className="w-8 shrink-0">
                              <TradingCard card={offCard} holo={Boolean(off.offeredHolo)} />
                            </div>
                            <div className="min-w-0 flex-1">
                              <div className="text-xs font-bold text-white truncate">
                                {offCard.name}
                              </div>
                              <div className="text-[9.5px] text-[#8b92a5] truncate">
                                {offCard.teamName || CARD_RARITY_META[offCard.type]?.label}
                                {off.offeredHolo ? ' · Holo' : ''}
                              </div>
                            </div>
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => handleAcceptOffer(editListing, off)}
                              className="oct-sm oct-bd-none px-2.5 py-1.5 bg-emerald-500 hover:bg-emerald-400 text-[#07080d] text-[9.5px] font-black uppercase tracking-wider cursor-pointer shrink-0"
                            >
                              Tausch
                            </button>
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => handleRejectOffer(editListing, off.id)}
                              aria-label="Ablehnen"
                              className="oct-sm w-7 h-7 bg-white/8 hover:bg-red-500/25 text-white/70 hover:text-red-300 flex items-center justify-center cursor-pointer shrink-0"
                            >
                              <X size={12} />
                            </button>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}

                {/* Speichern + Zurückziehen */}
                <div className="flex gap-2 pt-1">
                  <button
                    type="button"
                    disabled={isBusy}
                    onClick={handleUpdateListing}
                    className="oct-md oct-bd-none flex-1 py-2.5 bg-[#ff5c3e] hover:bg-[#ff4b2b] text-white text-[11px] font-black uppercase tracking-widest cursor-pointer"
                  >
                    Speichern
                  </button>
                  <button
                    type="button"
                    disabled={isBusy}
                    onClick={() => handleCancelListing(editListing)}
                    className="oct-md px-3 py-2.5 bg-white/8 hover:bg-red-500/20 border border-white/10 text-gray-200 hover:text-red-300 text-[10.5px] font-black uppercase tracking-wider inline-flex items-center gap-1 cursor-pointer shrink-0"
                  >
                    <Trash2 size={12} />
                    <span>Storno</span>
                  </button>
                </div>
              </div>
            </div>
          );
          return typeof document !== 'undefined' ? createPortal(content, document.body) : content;
        })()
      : null;

  // Gegenangebot-Modal (ebenfalls Portal)
  const offerModal = offerTarget
    ? (() => {
        const content = (
          <div
            className="theme-dark-locked fixed inset-0 z-[120] bg-black/85 flex items-center justify-center p-4"
            onClick={() => setOfferTarget(null)}
            role="dialog"
            aria-modal="true"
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

              <div className="grid grid-cols-4 gap-1.5 max-h-[280px] overflow-y-auto">
                {offerModalCards.slice(0, 32).map(({ card, entry }) => (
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
        );
        return typeof document !== 'undefined' ? createPortal(content, document.body) : content;
      })()
    : null;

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
      {/* SUB-TAB 1: MARKT (Daily Specials oben + Manager-Börse darunter)  */}
      {/* ================================================================ */}
      {subTab === 'browse' && (
        <div className="space-y-3">
          {/* DAILY SPECIALS (wechseln automatisch jeden Tag um 00:00 Uhr) */}
          {dailySpecials.length > 0 && (
            <div
              className="card-surface oct-box rounded-2xl p-2.5 sm:p-3 space-y-2"
              style={{ '--oct-bd': 'rgba(244, 197, 66, 0.34)' }}
            >
              <div className="flex items-center justify-between gap-2 px-0.5">
                <div className="flex items-center gap-1.5">
                  <Sparkles size={12} className="text-[#f4c542] shrink-0" />
                  <span className="text-[10.5px] font-black uppercase tracking-[0.16em] text-[#f4c542]">
                    Daily Specials
                  </span>
                </div>
                <span className="text-[9.5px] font-bold text-[#8b92a5]">
                  Täglich neu · 00:00
                </span>
              </div>

              <div className="grid grid-cols-4 gap-1.5 sm:gap-2.5">
                {dailySpecials.map((offer) => {
                  const bought = dailyBoughtSet.has(offer.id);
                  const isMissing = !tcg.state.owned[offer.card.id];
                  return (
                    <button
                      key={offer.id}
                      type="button"
                      onClick={() => {
                        setInspectFlipped(false);
                        setInspectDaily(offer);
                      }}
                      className={`group relative flex flex-col gap-1 text-left cursor-pointer active:scale-[0.97] transition-transform ${
                        bought ? 'opacity-55' : ''
                      }`}
                    >
                      <div className="relative w-full">
                        <TradingCard card={offer.card} holo={Boolean(offer.isHolo)} />
                        {isMissing && !bought && (
                          <span
                            title="Fehlt dir noch im Heft"
                            className="absolute top-1 left-1 z-30 w-2 h-2 rounded-full bg-emerald-400 shadow ring-1 ring-black/60"
                          />
                        )}
                      </div>

                      <div
                        className="oct-sm w-full py-1 px-1 text-center text-[9.5px] sm:text-[10.5px] font-black tabular-nums leading-none truncate"
                        style={
                          bought
                            ? {
                                backgroundColor: 'rgba(16, 185, 129, 0.16)',
                                color: '#34d399',
                                '--oct-bd': 'rgba(16, 185, 129, 0.35)',
                              }
                            : {
                                backgroundColor: 'rgba(244, 197, 66, 0.16)',
                                color: '#f4c542',
                                '--oct-bd': 'rgba(244, 197, 66, 0.38)',
                              }
                        }
                      >
                        {bought ? 'Gekauft ✓' : `${offer.price.toLocaleString('de-DE')} Pkt`}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* MANAGER-BÖRSE (Kaufen & Tauschen unter Managern) */}
          <div className="space-y-2">
            <div className="flex items-center justify-between gap-2 px-0.5">
              <span className="text-[10px] font-black uppercase tracking-[0.16em] text-[#788092]">
                Manager-Börse
              </span>
              <div className="flex items-center gap-1 flex-wrap">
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
                    className={`oct-sm px-2 py-0.5 text-[9.5px] font-bold border transition-all cursor-pointer ${
                      filterMode === f.id
                        ? 'bg-white text-black border-white'
                        : 'bg-[#171717] border-[#2e2e2e] text-[#8b92a5] hover:text-white'
                    }`}
                  >
                    {f.label}
                  </button>
                ))}
              </div>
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
            <div className="card-surface oct-box rounded-2xl p-2.5 sm:p-3">
              <div className="grid grid-cols-4 gap-1.5 sm:gap-2.5">
                {openMarketListings.map((listing) => {
                  const card = catalog.cardsById[listing.cardId];
                  if (!card) return null;
                  const isMine = listing.sellerUid === uid;
                  const isMissing = !isMine && !tcg.state.owned[card.id];

                  return (
                    <button
                      key={listing.id}
                      type="button"
                      onClick={() => openInspectModal(listing)}
                      className="group relative flex flex-col gap-1 text-left cursor-pointer active:scale-[0.97] transition-transform"
                    >
                      <div className="relative w-full">
                        <TradingCard card={card} holo={Boolean(listing.isHolo)} />
                        {isMissing && (
                          <span
                            title="Fehlt dir noch im Heft"
                            className="absolute top-1 left-1 z-30 w-2 h-2 rounded-full bg-emerald-400 shadow ring-1 ring-black/60"
                          />
                        )}
                        {isMine && (
                          <span className="absolute top-1 right-1 z-30 px-1 py-0.5 rounded-sm bg-[#ff5c3e] text-white text-[7px] font-black uppercase leading-none shadow">
                            Du
                          </span>
                        )}
                      </div>

                      {/* Kompakter Preis- / Tausch-Balken direkt unter der Karte (kein Verkäufer!) */}
                      <div
                        className="oct-sm w-full py-1 px-1 text-center text-[9.5px] sm:text-[10.5px] font-black tabular-nums leading-none truncate"
                        style={
                          listing.mode === 'sell'
                            ? {
                                backgroundColor: 'rgba(244, 197, 66, 0.14)',
                                color: '#f4c542',
                                '--oct-bd': 'rgba(244, 197, 66, 0.34)',
                              }
                            : {
                                backgroundColor: 'rgba(56, 189, 248, 0.14)',
                                color: '#38bdf8',
                                '--oct-bd': 'rgba(56, 189, 248, 0.34)',
                              }
                        }
                      >
                        {listing.mode === 'sell'
                          ? `${listing.price.toLocaleString('de-DE')} Pkt`
                          : 'Tausch'}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          )}
          </div>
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
                <div className="grid grid-cols-4 gap-1.5 sm:gap-2 max-h-[340px] overflow-y-auto pr-0.5">
                  {myOfferableCards.slice(0, 40).map(({ card, entry }) => (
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
      {/* SUB-TAB 3: MEINE INSERATE (4er-Grid, per Klick Preis ändern!)    */}
      {/* ================================================================ */}
      {subTab === 'mine' && (
        <div className="space-y-3">
          {myActiveListings.length === 0 ? (
            <div className="card-surface oct-box rounded-2xl p-5 text-center text-xs text-[#8b92a5]">
              Du hast aktuell keine aktiven Inserate auf der Börse.
            </div>
          ) : (
            <div className="card-surface oct-box rounded-2xl p-2.5 sm:p-3 space-y-2.5">
              <div className="flex items-center justify-between px-0.5 text-[10px] font-bold text-[#8b92a5]">
                <span>Tippe auf eine Karte, um Preis oder Angebote zu bearbeiten</span>
              </div>
              <div className="grid grid-cols-4 gap-1.5 sm:gap-2.5">
                {myActiveListings.map((listing) => {
                  const card = catalog.cardsById[listing.cardId];
                  if (!card) return null;
                  const pendingCount = (listing.offers || []).filter((o) => o.status === 'pending').length;

                  return (
                    <button
                      key={listing.id}
                      type="button"
                      onClick={() => openEditModal(listing)}
                      className="group relative flex flex-col gap-1 text-left cursor-pointer active:scale-[0.97] transition-transform"
                    >
                      <div className="relative w-full">
                        <TradingCard card={card} holo={Boolean(listing.isHolo)} />
                        {pendingCount > 0 && (
                          <span className="absolute top-1 right-1 z-30 px-1.5 py-0.5 rounded-sm bg-sky-400 text-[#07080d] text-[7.5px] font-black uppercase leading-none shadow">
                            {pendingCount} Ang.
                          </span>
                        )}
                      </div>

                      <div
                        className="oct-sm w-full py-1 px-1 text-center text-[9.5px] sm:text-[10.5px] font-black tabular-nums leading-none truncate"
                        style={
                          listing.mode === 'sell'
                            ? {
                                backgroundColor: 'rgba(244, 197, 66, 0.14)',
                                color: '#f4c542',
                                '--oct-bd': 'rgba(244, 197, 66, 0.34)',
                              }
                            : {
                                backgroundColor: 'rgba(56, 189, 248, 0.14)',
                                color: '#38bdf8',
                                '--oct-bd': 'rgba(56, 189, 248, 0.34)',
                              }
                        }
                      >
                        {listing.mode === 'sell'
                          ? `${listing.price.toLocaleString('de-DE')} Pkt`
                          : 'Tausch'}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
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

      {dailyModal}
      {inspectModal}
      {editModal}
      {offerModal}
    </div>
  );
}
