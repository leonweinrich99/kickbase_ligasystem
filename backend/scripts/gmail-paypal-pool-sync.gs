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
  'from:paypal (Pool OR MoneyPool OR Spendenpool OR "Beitrag erhalten" OR "beteiligt hat" OR "in deinen Pool" OR "zu deinem Pool" OR "eingezahlt" OR "added to your pool" OR "beigetragen") newer_than:14d -label:' +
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

function stripHtmlToText(html) {
  return String(html || '')
    .replace(/<style[\s\S]*?<\/style>/gi, ' ')
    .replace(/<script[\s\S]*?<\/script>/gi, ' ')
    .replace(/<(?:br|\/p|\/div|\/tr|\/td|\/th|\/li|\/h[1-6])\b[^>]*>/gi, '\n')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/&quot;/gi, '"')
    .replace(/&#39;|&apos;/gi, "'")
    .replace(/&bdquo;/gi, '„')
    .replace(/&ldquo;/gi, '“')
    .replace(/\r\n/g, '\n')
    .replace(/[ \t]+\n/g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

function isBoilerplateLine(line) {
  const s = String(line || '').trim();
  if (!s || s.length < 2) return true;
  if (/^https?:\/\//i.test(s)) return true;
  if (/^(?:transaktionscode|transaktions-id|transaction id|details anzeigen|pool anzeigen|zu deinem pool|gesamtbetrag|betrag|gebühr|paypal|hilfe|datenschutz|impressum|copyright)/i.test(s)) {
    return true;
  }
  return false;
}

function cleanNoteValue(raw) {
  return String(raw || '')
    .replace(/^[\s:„"'\-–—>]+/, '')
    .replace(/[\s“"']+$/, '')
    .replace(/\s+/g, ' ')
    .trim();
}

function extractLabeledField(text, labelRegexSource) {
  const normalized = String(text || '')
    .replace(/\u00a0/g, ' ')
    .replace(/\r\n/g, '\n');

  // Unterstuetzt sowohl einzeilig ("Label: Wert") als auch mehrzeilige PayPal-Tabellen
  // ("Anmerkung der einzahlenden Person\n\nfranzi__j" oder "Wer sich beteiligt hat\nMax Mustermann").
  const pattern = new RegExp(
    '(?:^|\\n)[ \\t]*(?:' +
      labelRegexSource +
      ')[ \\t]*(?:[:\\-][ \\t]*([^\\n]+)|[:\\-]?[ \\t]*\\n(?:[ \\t]*\\n){0,3}[ \\t]*([^\\n]+))',
    'gi'
  );

  const matches = [];
  let m;
  while ((m = pattern.exec(normalized)) !== null) {
    const val = cleanNoteValue(m[1] || m[2] || '');
    if (val) matches.push(val);
  }
  return matches;
}

function extractNoteFromText(text, poolTitle) {
  const normalized = String(text || '')
    .replace(/\u00a0/g, ' ')
    .replace(/\r\n/g, '\n');

  // 1. Explizite PayPal-Labels (inkl. PayPal-Template RT000397 "Anmerkung der einzahlenden Person"!)
  const noteLabels = [
    'Anmerkung(?:[ \\t]+(?:der[ \\t]+einzahlenden[ \\t]+Person|des[ \\t]+Absenders|von[ \\t]+[^\\n:]{1,60}))?',
    'Nachricht(?:[ \\t]+(?:von|der[ \\t]+einzahlenden[ \\t]+Person)[ \\t]*[^\\n:]{0,60})?',
    'Mitteilung(?:[ \\t]+(?:von|der[ \\t]+einzahlenden[ \\t]+Person)[ \\t]*[^\\n:]{0,60})?',
    'Kommentar(?:[ \\t]+von[ \\t]+[^\\n:]{1,60})?',
    'Notiz(?:[ \\t]+von[ \\t]+[^\\n:]{1,60})?',
    'Verwendungszweck',
    'Beschreibung',
    'Note(?:[ \\t]+from[ \\t]+[^\\n:]{1,60})?',
    'Message(?:[ \\t]+from[ \\t]+[^\\n:]{1,60})?',
  ].join('|');

  const candidates = extractLabeledField(normalized, noteLabels);
  for (let i = 0; i < candidates.length; i++) {
    const candidate = candidates[i];
    if (!candidate || isBoilerplateLine(candidate)) continue;
    if (poolTitle && candidate.toLowerCase() === poolTitle.toLowerCase()) continue;
    return candidate.slice(0, 140);
  }

  // 2. Fallback: Zitat in Anfuehrungszeichen (aber NICHT der Pool-Name selbst!)
  const quotePattern = /[„"]([^„"\n]{2,100})[“"]/g;
  let m;
  while ((m = quotePattern.exec(normalized)) !== null) {
    const candidate = cleanNoteValue(m[1]);
    if (!candidate || isBoilerplateLine(candidate)) continue;
    if (poolTitle && candidate.toLowerCase() === poolTitle.toLowerCase()) continue;
    if (/^(?:kickbase|startgeld|spendenpool|pool)\b/i.test(candidate) && candidate.length > 14) continue;
    return candidate.slice(0, 140);
  }

  return '';
}

function buildSafeBodyExcerpt(text, poolTitle) {
  let cleaned = String(text || '')
    .replace(/https?:\/\/\S+/gi, ' ')
    .replace(/\r\n/g, '\n');

  // Pool-Titel entfernen, damit er spaeter nicht faelschlich als Manager-Name matcht
  if (poolTitle && poolTitle.length >= 3) {
    const escaped = poolTitle.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    cleaned = cleaned.replace(new RegExp(escaped, 'gi'), ' ');
  }

  // Typischen PayPal-Footer abschneiden
  const footerIdx = cleaned.search(/(?:^|\n)\s*(?:Hilfe\s*\|\s*Sicherheit|Bitte antworten Sie nicht auf diese E-Mail|Copyright\s*©|PayPal\s*\(Europe\))/i);
  if (footerIdx > 40) {
    cleaned = cleaned.slice(0, footerIdx);
  }

  return cleaned
    .split('\n')
    .map((l) => l.trim())
    .filter((l) => l && !isBoilerplateLine(l) && !/^(?:hallo|hi|hey|guten tag|dear)\s+[^\n]{1,60}[!,.:]?$/i.test(l))
    .join(' · ')
    .slice(0, 1500);
}

function parsePayPalPoolEmail(msg) {
  const subject = String(msg.getSubject() || '').replace(/\u00a0/g, ' ').trim();
  const plainBody = String(msg.getPlainBody() || '').replace(/\u00a0/g, ' ').replace(/\r\n/g, '\n');
  const htmlText = stripHtmlToText(msg.getBody()).replace(/\u00a0/g, ' ');
  const body = plainBody.trim().length >= 20 ? plainBody : htmlText;

  // Ignoriere "Pool erstellt"-Bestätigungsmails
  if (/pool.*erstellt|created.*pool/i.test(subject)) return null;

  const combined = subject + '\n' + body;

  // Pool-Titel erkennen (z. B. Tabellenfeld "Name des Pools", "für „...“ beigetragen", "in deinen Pool „...“"),
  // damit er niemals faelschlich als Anmerkung gewertet wird
  const poolTitleFromField =
    extractLabeledField(plainBody, 'Name des Pools|Pool name')[0] ||
    extractLabeledField(htmlText, 'Name des Pools|Pool name')[0] ||
    '';
  const poolTitleMatch =
    combined.match(/(?:in deinen Pool|zu deinem Pool|to your pool|f[üu]r|an)\s*[„"]([^„"\n]{2,80})[“"]\s*(?:eingezahlt|beigetragen|beteiligt)/i) ||
    combined.match(/(?:Pool|MoneyPool|Spendenpool)\s*[„"]([^„"\n]{2,80})[“"]/i);
  const poolTitle = poolTitleFromField || (poolTitleMatch ? cleanNoteValue(poolTitleMatch[1]) : '');

  // Betrag extrahieren (z. B. "5,00 €", "5,00 € EUR", "5 €", "€5.00")
  const amountMatch =
    combined.match(/(\d{1,4}(?:[.,]\d{2})?)\s*(?:€|EUR)/i) ||
    combined.match(/(?:€|EUR)\s*(\d{1,4}(?:[.,]\d{2})?)/i);
  const amountEur = amountMatch ? Number(amountMatch[1].replace(',', '.')) : 0;

  // Absendername aus Tabellenfeld ("Wer sich beteiligt hat"), Betreff oder Text extrahieren
  const senderFromField =
    extractLabeledField(plainBody, 'Wer sich beteiligt hat|Einzahlende Person|Contributor|From')[0] ||
    extractLabeledField(htmlText, 'Wer sich beteiligt hat|Einzahlende Person|Contributor|From')[0] ||
    '';
  const nameMatch =
    subject.match(/^(.+?)\s+(?:hat|hast|haben|has)\s+.*?(?:eingezahlt|beigetragen|hinzugefügt|gesendet|überwiesen|bezahlt|gespendet|added|contributed|chipped in)/i) ||
    body.match(/^([^\n]{2,60}?)\s+(?:hat|hast|haben|has)\s+.*?(?:in deinen Pool|zu deinem Pool|eingezahlt|beigetragen|hinzugefügt)/im) ||
    body.match(/^([^\n]{2,60}?)\s+(?:hat|hast|has)\s+\d{1,4}(?:[.,]\d{2})?\s*(?:€|EUR)/im);
  let senderName = senderFromField || (nameMatch ? nameMatch[1].trim() : '');

  // Optionale Anmerkung / Nachricht / Verwendungszweck aus Plaintext UND HTML-Fallback extrahieren
  let note = extractNoteFromText(plainBody, poolTitle) || extractNoteFromText(htmlText, poolTitle);

  // Wenn du selbst in deinen eigenen Pool einzahlst ("Du hast ... in deinen Pool eingezahlt"):
  if (/^(?:du|sie|you)$/i.test(senderName)) {
    const ownerEmail = Session.getActiveUser().getEmail() || '';
    senderName = '';
    if (ownerEmail && !note) note = ownerEmail.split('@')[0];
  }

  const bodyExcerpt = buildSafeBodyExcerpt(body, poolTitle);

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
    bodyExcerpt,
    receivedAt: msg.getDate().toISOString(),
  };
}

function getOrCreateLabel(name) {
  return GmailApp.getUserLabelByName(name) || GmailApp.createLabel(name);
}
