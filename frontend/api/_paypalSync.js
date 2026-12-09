// Automatischer Abgleich von PayPal-Spendenpool-Benachrichtigungen (via Gmail Apps Script).
// Dateiname mit Unterstrich -> zaehlt NICHT gegen Vercels 12-Function-Hobby-Limit.
import crypto from 'node:crypto';
import { FieldValue, getFirestore } from 'firebase-admin/firestore';
import { getAdminApp, sendDeliveries } from './_pushHelper.js';

const SEASON_KEY = '2026-27';
const MIN_AMOUNT_EUR = 5;

function normalizeText(value) {
  return String(value || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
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

function scoreUserMatch(userDoc, payment) {
  const senderNorm = normalizeText(payment.senderName);
  const noteNorm = normalizeText(payment.note);
  const subjectNorm = normalizeText(payment.subject);
  const combinedText = [noteNorm, senderNorm, subjectNorm].filter(Boolean).join(' ');

  const kbName = normalizeText(userDoc.kickbaseName || userDoc.application?.kickbaseName);
  const displayName = normalizeText(userDoc.displayName);
  const appName = normalizeText(userDoc.application?.name);
  const emailLocal = normalizeText(String(userDoc.email || '').split('@')[0]);

  let score = 0;

  // 1. Exakter Kickbase-Name in Nachricht oder Absender (stärkstes Signal)
  if (kbName && (noteNorm === kbName || senderNorm === kbName || containsPhrase(noteNorm, kbName))) {
    score = Math.max(score, 100);
  }

  // 2. Exakter Klarname (Profil oder Bewerbung) stimmt mit PayPal-Absender überein
  if (senderNorm && ((displayName && senderNorm === displayName) || (appName && senderNorm === appName))) {
    score = Math.max(score, 95);
  }

  // 3. Alle Namens-Tokens (Vor- + Nachname, mind. 2 Wörter) kommen im Absender oder in der Nachricht vor
  for (const fullName of [displayName, appName]) {
    const tokens = tokenList(fullName);
    if (tokens.length >= 2 && tokens.every((t) => containsPhrase(combinedText, t))) {
      score = Math.max(score, 85);
    }
  }

  // 4. Kickbase-Name irgendwo im kombinierten Text (mind. 4 Zeichen)
  if (kbName && kbName.length >= 4 && containsPhrase(combinedText, kbName)) {
    score = Math.max(score, 80);
  }

  // 5. E-Mail-Prefix in der Nachricht
  if (emailLocal && emailLocal.length >= 4 && containsPhrase(noteNorm, emailLocal)) {
    score = Math.max(score, 75);
  }

  // Tie-Breaker: Wer gerade "Ich habe eingezahlt" gemeldet hat, bekommt +5
  if (score > 0 && userDoc.entryFee?.season === SEASON_KEY && userDoc.entryFee?.status === 'claimed') {
    score += 5;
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
    const snap = await db.collection('users').where('status', '==', 'approved').get();
    const users = snap.docs.map((d) => ({ id: d.id, ref: d.ref, ...d.data() }));

    const results = [];
    const deliveries = [];

    for (const raw of rawPayments) {
      const payment = {
        id: String(raw.id || '').trim() || null,
        senderName: String(raw.senderName || '').trim(),
        amountEur: Number(raw.amountEur || 0),
        note: String(raw.note || '').trim(),
        subject: String(raw.subject || '').trim(),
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
