/**
 * Kickbase Ligasystem – Automatischer PayPal-Spendenpool-Abgleich (Google Apps Script)
 *
 * EINRICHTUNG (einmalig, ca. 3 Minuten):
 * 1. In Vercel unter Project Settings → Environment Variables eine neue Variable anlegen:
 *      PAYPAL_SYNC_SECRET = <ein langes zufälliges Passwort, z. B. 32 Zeichen>
 *    (Danach einmal neu deployen.)
 * 2. https://script.google.com öffnen → "Neues Projekt" → diesen kompletten Code einfügen.
 * 3. Links auf "Projekteinstellungen" (Zahnrad) → "Skripteigenschaften" → hinzufügen:
 *      PAYPAL_SYNC_SECRET = <exakt dasselbe Passwort wie in Vercel>
 * 4. Oben Funktion "syncPayPalPoolPayments" auswählen → "Ausführen" klicken und Gmail-Zugriff erlauben.
 * 5. Links auf "Trigger" (Uhr-Symbol) → "Trigger hinzufügen":
 *      Funktion: syncPayPalPoolPayments
 *      Ereignisquelle: Zeitgesteuert
 *      Typ: Minuten-Timer → Alle 5 Minuten
 */

const API_URL = 'https://kickbase-ligasystem.vercel.app/api/paypal-sync';
const PROCESSED_LABEL = 'Kickbase-Pool-Synced';
const UNMATCHED_LABEL = 'Kickbase-Pool-Pruefen';

// Sucht nach PayPal-Pool-Benachrichtigungen der letzten 14 Tage, die noch nicht verarbeitet wurden.
const GMAIL_QUERY =
  'from:paypal (Pool OR MoneyPool OR Spendenpool OR "in deinen Pool" OR "zu deinem Pool" OR "eingezahlt" OR "added to your pool" OR "beigetragen") newer_than:14d -label:' +
  PROCESSED_LABEL;

function syncPayPalPoolPayments() {
  const secret = PropertiesService.getScriptProperties().getProperty('PAYPAL_SYNC_SECRET');
  if (!secret) {
    throw new Error('Bitte PAYPAL_SYNC_SECRET in den Skripteigenschaften hinterlegen.');
  }

  const processedLabel = getOrCreateLabel(PROCESSED_LABEL);
  const unmatchedLabel = getOrCreateLabel(UNMATCHED_LABEL);
  const threads = GmailApp.search(GMAIL_QUERY, 0, 25);

  if (!threads.length) {
    Logger.log('Keine neuen PayPal-Pool-Mails gefunden.');
    return;
  }

  const payments = [];
  const msgToThread = {};

  threads.forEach((thread) => {
    thread.getMessages().forEach((msg) => {
      const parsed = parsePayPalPoolEmail(msg);
      if (!parsed) return;
      payments.push(parsed);
      msgToThread[parsed.id] = thread;
    });
  });

  if (!payments.length) {
    Logger.log('Threads gefunden, aber keine erkannten Einzahlungen.');
    return;
  }

  const response = UrlFetchApp.fetch(API_URL, {
    method: 'post',
    contentType: 'application/json',
    headers: { Authorization: 'Bearer ' + secret },
    payload: JSON.stringify({ payments }),
    muteHttpExceptions: true,
  });

  const code = response.getResponseCode();
  const body = response.getContentText();
  Logger.log('API Response (' + code + '): ' + body);

  if (code !== 200) {
    throw new Error('API-Fehler (' + code + '): ' + body);
  }

  const json = JSON.parse(body);
  (json.results || []).forEach((res) => {
    const thread = msgToThread[res.id];
    if (!thread) return;
    if (res.status === 'confirmed' || res.status === 'already_confirmed' || res.status === 'ignored_amount') {
      thread.addLabel(processedLabel);
      thread.removeLabel(unmatchedLabel);
    } else if (res.status === 'unmatched') {
      thread.addLabel(unmatchedLabel);
    }
  });
}

function parsePayPalPoolEmail(msg) {
  const subject = String(msg.getSubject() || '').trim();
  const body = String(msg.getPlainBody() || '').replace(/\r\n/g, '\n');

  // Ignoriere "Pool erstellt"-Bestätigungsmails
  if (/pool.*erstellt|created.*pool/i.test(subject)) return null;

  const combined = subject + '\n' + body;

  // Betrag extrahieren (z. B. "5,00 €", "5 €", "5,00 EUR", "€5.00")
  const amountMatch =
    combined.match(/(\d{1,4}(?:[.,]\d{2})?)\s*(?:€|EUR)/i) ||
    combined.match(/(?:€|EUR)\s*(\d{1,4}(?:[.,]\d{2})?)/i);
  const amountEur = amountMatch ? Number(amountMatch[1].replace(',', '.')) : 0;

  // Absendername aus Betreff oder Text extrahieren
  const nameMatch =
    subject.match(/^(.+?)\s+(?:hat|hast|haben|has)\s+.*?(?:eingezahlt|beigetragen|hinzugefügt|gesendet|überwiesen|bezahlt|gespendet|added|contributed|chipped in)/i) ||
    body.match(/^([^\n]{2,60}?)\s+(?:hat|hast|haben|has)\s+.*?(?:in deinen Pool|zu deinem Pool|eingezahlt|beigetragen|hinzugefügt)/im) ||
    body.match(/^([^\n]{2,60}?)\s+(?:hat|hast|has)\s+\d{1,4}(?:[.,]\d{2})?\s*(?:€|EUR)/im);
  let senderName = nameMatch ? nameMatch[1].trim() : '';

  // Optionale Nachricht / Verwendungszweck aus dem Mail-Text
  const noteMatch =
    body.match(/(?:Nachricht|Mitteilung|Kommentar|Notiz|Note|Message)\s*[:\-]\s*(.+)/i) ||
    body.match(/[„"]([^„"\n]{2,80})[“"]/);
  let note = noteMatch ? noteMatch[1].trim() : '';

  // Wenn du selbst in deinen eigenen Pool einzahlst ("Du hast ... in deinen Pool eingezahlt"):
  if (/^(?:du|sie|you)$/i.test(senderName)) {
    const ownerEmail = Session.getActiveUser().getEmail() || '';
    senderName = '';
    if (ownerEmail && !note) note = ownerEmail.split('@')[0];
  }

  Logger.log(
    'Parsed Mail | subject="' +
      subject +
      '" | sender="' +
      senderName +
      '" | amount=' +
      amountEur +
      ' | note="' +
      note +
      '"'
  );

  if (!senderName && !note && !amountEur) return null;

  return {
    id: msg.getId(),
    senderName,
    amountEur,
    note,
    subject,
    receivedAt: msg.getDate().toISOString(),
  };
}

function getOrCreateLabel(name) {
  return GmailApp.getUserLabelByName(name) || GmailApp.createLabel(name);
}
