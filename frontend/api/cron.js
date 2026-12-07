/* global process */
import { getFirestore } from 'firebase-admin/firestore';
import { getAdminApp, isCronAuthorized, verifyFirebaseBearerUser } from './_pushHelper.js';

// Zwei erlaubte Aufrufer:
//  1. Vercel Cron  -> Authorization: Bearer CRON_SECRET (wie bisher)
//  2. Admin-Panel  -> Authorization: Bearer <Firebase-ID-Token> eines Nutzers
//                     mit role 'admin' (kein Passwort mehr im Frontend)
async function resolveCaller(req) {
  if (isCronAuthorized(req)) return 'cron';
  const app = getAdminApp();
  if (!app) return null;
  try {
    const decoded = await verifyFirebaseBearerUser(req, app);
    if (!decoded?.uid) return null;
    const userDoc = await getFirestore(app).collection('users').doc(decoded.uid).get();
    return userDoc.exists && userDoc.data().role === 'admin' ? 'admin' : null;
  } catch {
    return null;
  }
}

export default async function handler(req, res) {
  // Sicherheitscheck: NUR per Authorization-Header (so wie Vercel Cron ihn
  // automatisch mitschickt, und wie der manuelle Update-Button im Admin-Panel
  // ihn jetzt auch sendet). Absichtlich KEIN Query-Parameter mehr - der wäre
  // im Klartext in Vercels HTTP-Zugriffslogs und im Browser-Netzwerk-Tab sichtbar.
  const caller = await resolveCaller(req);
  if (!caller) {
    return res.status(401).json({ error: 'Unauthorized' });
  }
  //comment
  try {
    console.log("Triggering GitHub Action...");
    
    // Am Montag (getUTCDay === 1) soll ein Snapshot erstellt werden – nur
    // beim regulaeren Cron-Lauf, damit ein manueller Admin-Klick keinen
    // doppelten Wochen-Snapshot erzeugt.
    const utcDay = new Date().getUTCDay();
    const isMonday = caller === 'cron' && utcDay === 1;
    const isPokalWeekend = caller === 'cron' && (utcDay === 6 || utcDay === 0 || utcDay === 1);

    const dispatchWorkflow = (workflowFile, inputs = null) =>
      fetch(
        `https://api.github.com/repos/leonweinrich99/kickbase_ligasystem/actions/workflows/${workflowFile}/dispatches`,
        {
          method: 'POST',
          headers: {
            'Accept': 'application/vnd.github+json',
            'Authorization': `Bearer ${process.env.GITHUB_TOKEN}`,
            'X-GitHub-Api-Version': '2022-11-28',
            'User-Agent': 'Vercel-Cron-Job'
          },
          body: JSON.stringify(inputs ? { ref: 'main', inputs } : { ref: 'main' })
        }
      );

    const githubRes = await dispatchWorkflow('update-data.yml', {
      snapshot: isMonday ? 'true' : 'false',
    });

    // GitHub-Actions-schedule-Crons fallen am Wochenende/Montag haeufig um
    // Stunden verspaetet oder komplett aus. Der zuverlaessige Vercel-Cron
    // (19:00 UTC Fr/Sa/So/Mo) dient daher als Sicherheitsnetz fuer Pokal- und
    // Weekly-Updates.
    const extraDispatches = [];
    if (isPokalWeekend) extraDispatches.push('update-pokal-results.yml');
    if (isMonday) extraDispatches.push('weekly-summary.yml');
    const extraResults = await Promise.all(
      extraDispatches.map(async (wf) => {
        try {
          const r = await dispatchWorkflow(wf);
          return { workflow: wf, ok: r.status === 204, status: r.status };
        } catch (err) {
          return { workflow: wf, ok: false, error: err.message };
        }
      })
    );

    if (githubRes.status === 204) {
      return res.status(200).json({
        success: true,
        message: "Workflow triggered successfully",
        extra: extraResults,
      });
    } else {
      const errorText = await githubRes.text();
      console.error("GitHub API Error:", errorText);
      return res.status(githubRes.status).json({ error: errorText, extra: extraResults });
    }
  } catch (error) {
    console.error("Server Error:", error.message);
    return res.status(500).json({ error: error.message });
  }
}
