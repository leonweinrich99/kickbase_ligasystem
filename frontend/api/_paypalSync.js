/* global process, Buffer */
// Automatischer Abgleich von PayPal-Spendenpool-Benachrichtigungen (via Gmail Apps Script).
// Dateiname mit Unterstrich -> zaehlt NICHT gegen Vercels 12-Function-Hobby-Limit.
import crypto from 'node:crypto';
import { FieldValue, getFirestore } from 'firebase-admin/firestore';
import { getAdminApp, sendDeliveries } from './_pushHelper.js';
import { ENTRY_FEE_CONFIG, partitionEntryFeeUsers } from '../src/entryFeeConfig.js';

const SEASON_KEY = ENTRY_FEE_CONFIG.seasonKey;
const MIN_AMOUNT_EUR = ENTRY_FEE_CONFIG.amountEur;

function normalizeText(value) {
  return String(value || '')
    .replace(/ß/g, 'ss')
    .replace(/ẞ/g, 'ss')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

// Zweite Variante mit deutscher Umlaut-Umschrift (ä->ae, ö->oe, ü->ue),
// damit z. B. "KoenigMichi" zu "KönigMichi" passt.
function normalizeGermanAscii(value) {
  return String(value || '')
    .replace(/ä/gi, 'ae')
    .replace(/ö/gi, 'oe')
    .replace(/ü/gi, 'ue')
    .replace(/ß/g, 'ss')
    .replace(/ẞ/g, 'ss')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function compactText(value) {
  return normalizeText(value).replace(/\s+/g, '');
}

function buildNameVariants(value) {
  const variants = new Set();
  const base = normalizeText(value);
  const ascii = normalizeGermanAscii(value);
  if (base) variants.add(base);
  if (ascii) variants.add(ascii);
  return [...variants];
}

function tokenList(value) {
  return normalizeText(value)
    .split(' ')
    .filter((t) => t.length >= 2);
}

function containsPhrase(haystack, needle) {
  if (!haystack || !needle || needle.length < 3) return false;
  return ` ${haystack} `.includes(` ${needle} `);
}

function matchesAnyVariantIn(haystackVariants, needleVariants, { allowCompact = false } = {}) {
  for (const h of haystackVariants) {
    if (!h) continue;
    const hCompact = allowCompact ? h.replace(/\s+/g, '') : '';
    for (const n of needleVariants) {
      if (!n || n.length < 3) continue;
      if (h === n || containsPhrase(h, n)) return true;
      if (allowCompact) {
        const nCompact = n.replace(/\s+/g, '');
        if (nCompact.length >= 4 && (hCompact === nCompact || (nCompact.length >= 5 && hCompact.includes(nCompact)))) {
          return true;
        }
      }
    }
  }
  return false;
}

function verifySecret(req) {
  const expected = process.env.PAYPAL_SYNC_SECRET || '';
  if (!expected) return { ok: false, reason: 'PAYPAL_SYNC_SECRET ist in Vercel nicht gesetzt' };

  const header = String(req.headers?.authorization || '');
  const match = header.match(/^Bearer\s+(.+)$/i);
  const provided = match ? match[1].trim() : '';
  if (!provided) return { ok: false, reason: 'Authorization Bearer Token fehlt' };

  const a = Buffer.from(provided);
  const b = Buffer.from(expected);
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
    return { ok: false, reason: 'Ungültiges PAYPAL_SYNC_SECRET' };
  }
  return { ok: true };
}

export function scoreUserMatch(userDoc, payment) {
  const senderVariants = buildNameVariants(payment.senderName);
  const noteVariants = buildNameVariants(payment.note);
  const bodyVariants = buildNameVariants(payment.bodyExcerpt);

  const senderNorm = senderVariants[0] || '';
  const noteNorm = noteVariants[0] || '';
  const combinedVariants = buildNameVariants(
    [payment.note, payment.senderName, payment.subject].filter(Boolean).join(' ')
  );
  const fullMailVariants = buildNameVariants(
    [payment.note, payment.senderName, payment.subject, payment.bodyExcerpt].filter(Boolean).join(' ')
  );

  const kbRaw = userDoc.kickbaseName || userDoc.application?.kickbaseName || '';
  const kbVariants = buildNameVariants(kbRaw);
  const kbCompact = compactText(kbRaw);
  const displayVariants = buildNameVariants(userDoc.displayName);
  const appVariants = buildNameVariants(userDoc.application?.name);
  const displayName = displayVariants[0] || '';
  const appName = appVariants[0] || '';
  const emailLocal = normalizeText(String(userDoc.email || '').split('@')[0]);

  let score = 0;

  // 1. Kickbase-Name in der Anmerkung/Nachricht oder als Absender (staerkstes Signal,
  //    inkl. Unterstrich-/Leerzeichen-/Umlaut-Toleranz wie "franzi_j" / "Geissbock" / "Mo6")
  if (
    kbVariants.length > 0 &&
    (matchesAnyVariantIn(noteVariants, kbVariants, { allowCompact: true }) ||
      matchesAnyVariantIn(senderVariants, kbVariants, { allowCompact: true }))
  ) {
    score = Math.max(score, 100);
  }

  // 2. Exakter Klarname (Profil oder Bewerbung) stimmt mit PayPal-Absender ueberein
  if (
    senderNorm &&
    (matchesAnyVariantIn(senderVariants, displayVariants) && displayVariants.some((d) => senderVariants.includes(d)) ||
      matchesAnyVariantIn(senderVariants, appVariants) && appVariants.some((a) => senderVariants.includes(a)))
  ) {
    score = Math.max(score, 95);
  }

  // 3. Kickbase-Name steht direkt im Mail-Text (Fallback, falls PayPal das Anmerkungs-Label aendert)
  if (
    kbVariants.length > 0 &&
    matchesAnyVariantIn(bodyVariants, kbVariants, { allowCompact: kbCompact.length >= 6 })
  ) {
    score = Math.max(score, 90);
  }

  // 4. Alle Namens-Tokens (Vor- + Nachname, mind. 2 Woerter) kommen im Absender, der Notiz oder im Mailtext vor
  for (const fullName of [displayName, appName]) {
    const tokens = tokenList(fullName);
    if (
      tokens.length >= 2 &&
      (combinedVariants.some((c) => tokens.every((t) => containsPhrase(c, t))) ||
        fullMailVariants.some((c) => tokens.every((t) => containsPhrase(c, t))))
    ) {
      score = Math.max(score, 85);
    }
  }

  // 5. Kickbase-Name irgendwo im kombinierten Header/Notiz-Text (auch 3-Zeichen-Namen wie "Mo6")
  if (kbVariants.length > 0 && matchesAnyVariantIn(combinedVariants, kbVariants, { allowCompact: true })) {
    score = Math.max(score, 82);
  }

  // 6. E-Mail-Prefix in der Nachricht
  if (emailLocal && emailLocal.length >= 4 && containsPhrase(noteNorm, emailLocal)) {
    score = Math.max(score, 75);
  }

  // Tie-Breaker: Wer gerade "Ich habe eingezahlt" gemeldet hat, bekommt +5;
  // wer noch nicht bestaetigt ist, bekommt +2 gegenueber bereits bestaetigten Managern.
  const feeStatus = userDoc.entryFee?.season === SEASON_KEY ? userDoc.entryFee?.status : null;
  if (score > 0 && feeStatus === 'claimed') {
    score += 5;
  } else if (score > 0 && feeStatus !== 'confirmed') {
    score += 2;
  }

  return score;
}

export default async function handlePaypalSync(req, res) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  const auth = verifySecret(req);
  if (!auth.ok) {
    return res.status(401).json({ error: auth.reason });
  }

  const app = getAdminApp();
  if (!app) {
    return res.status(500).json({ error: 'Firebase Admin ist nicht konfiguriert' });
  }

  const rawPayments = Array.isArray(req.body?.payments)
    ? req.body.payments
    : req.body?.senderName || req.body?.note
      ? [req.body]
      : [];

  if (rawPayments.length === 0) {
    return res.status(400).json({ error: 'Keine Zahlungen im Request-Body (payments[])' });
  }

  try {
    const db = getFirestore(app);
    const snap = await db.collection('users').where('status', 'in', ['approved', 'pending']).get();
    const rawUsers = snap.docs.map((d) => ({ id: d.id, ref: d.ref, ...d.data() }));
    const users = partitionEntryFeeUsers(rawUsers, SEASON_KEY).active;

    const results = [];
    const deliveries = [];

    for (const raw of rawPayments) {
      const payment = {
        id: String(raw.id || '').trim() || null,
        senderName: String(raw.senderName || '').trim(),
        amountEur: Number(raw.amountEur || 0),
        note: String(raw.note || '').trim(),
        subject: String(raw.subject || '').trim(),
        bodyExcerpt: String(raw.bodyExcerpt || '').trim().slice(0, 1500),
        receivedAt: raw.receivedAt ? String(raw.receivedAt) : null,
      };

      if (payment.amountEur > 0 && payment.amountEur < MIN_AMOUNT_EUR) {
        results.push({ id: payment.id, status: 'ignored_amount', amountEur: payment.amountEur });
        continue;
      }

      const scored = users
        .map((u) => ({ user: u, score: scoreUserMatch(u, payment) }))
        .filter((x) => x.score >= 75)
        .sort((a, b) => b.score - a.score);

      const best = scored[0];
      const second = scored[1];
      const isUnique = Boolean(best && (!second || best.score >= second.score + 10));

      if (!isUnique) {
        results.push({
          id: payment.id,
          status: 'unmatched',
          senderName: payment.senderName,
          note: payment.note,
          candidates: scored.slice(0, 3).map((c) => c.user.kickbaseName || c.user.displayName),
        });
        continue;
      }

      const target = best.user;
      const alreadyConfirmed =
        target.entryFee?.season === SEASON_KEY && target.entryFee?.status === 'confirmed';

      if (alreadyConfirmed) {
        results.push({
          id: payment.id,
          status: 'already_confirmed',
          userId: target.id,
          manager: target.kickbaseName || target.displayName,
        });
        continue;
      }

      const existingFee = target.entryFee?.season === SEASON_KEY ? target.entryFee : {};
      await target.ref.update({
        entryFee: {
          ...existingFee,
          season: SEASON_KEY,
          amountEur: payment.amountEur || MIN_AMOUNT_EUR,
          status: 'confirmed',
          confirmedAt: FieldValue.serverTimestamp(),
          confirmedByName: 'PayPal Auto-Sync',
          updatedAt: FieldValue.serverTimestamp(),
          source: 'paypal-auto',
          payerName: payment.senderName || null,
          paypalNote: payment.note || null,
          paypalReceivedAt: payment.receivedAt || null,
          paypalMessageId: payment.id,
        },
      });

      target.entryFee = { season: SEASON_KEY, status: 'confirmed' };

      const tokens = Array.isArray(target.fcmTokens) ? target.fcmTokens : [];
      if (tokens.length > 0) {
        deliveries.push({
          userRef: target.ref,
          tokens,
          data: {
            title: 'Startgeld bestätigt ✓',
            body: `Deine ${payment.amountEur || MIN_AMOUNT_EUR} € im PayPal-Pool wurden automatisch zugeordnet.`,
            link: '/account',
            tag: `entry-fee-${SEASON_KEY}`,
          },
        });
      }

      results.push({
        id: payment.id,
        status: 'confirmed',
        userId: target.id,
        manager: target.kickbaseName || target.displayName,
        score: best.score,
      });
    }

    if (deliveries.length > 0) {
      await sendDeliveries({ app, db, deliveries }).catch(() => {});
    }

    return res.status(200).json({
      processed: rawPayments.length,
      confirmed: results.filter((r) => r.status === 'confirmed').length,
      unmatched: results.filter((r) => r.status === 'unmatched').length,
      results,
    });
  } catch (err) {
    console.error('paypal-sync error:', err);
    return res.status(500).json({ error: err.message });
  }
}
