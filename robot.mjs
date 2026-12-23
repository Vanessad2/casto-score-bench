/* Bench du jour : ouvre chaque homepage, refuse les cookies facultatifs, mesure, écrit marche.json.
   Un site qui bloque ou demande une vérification est noté indisponible. Rien n'est contourné. */
import { chromium } from 'playwright';
import { readFile, writeFile } from 'node:fs/promises';
import { mesurer } from './mesure.mjs';

const sites = JSON.parse(await readFile(process.env.SITES || 'sites.json', 'utf8')), sortie = process.env.SORTIE || 'marche.json';
let avant = { concurrents: [] }; try { avant = JSON.parse(await readFile(sortie, 'utf8')); } catch { /* premier passage */ }
const jour = new Date().toISOString().slice(0, 10), concurrents = [], nav = await chromium.launch();
for (const s of sites) {
  const page = await nav.newPage({ viewport: { width: 1440, height: 864 }, locale: 'fr-FR' }); let m = null;
  try {
    const r = await page.goto(s.url, { waitUntil: 'domcontentloaded', timeout: 45000 }); if (!r || r.status() >= 400) throw new Error('page refusée, code ' + (r ? r.status() : '?'));
    await page.waitForTimeout(3000);
    await page.getByText(/^(continuer sans accepter.*|refuser les cookies|tout refuser|refuser et continuer|refuser)$/i).first().click({ timeout: 3000 }).catch(() => {});
    await page.evaluate(async () => { for (let y = 0; y < Math.min(12000, document.documentElement.scrollHeight); y += 800) { scrollTo(0, y); await new Promise(k => setTimeout(k, 200)); } scrollTo(0, 0); });
    m = await page.evaluate(mesurer); if (m.textes < 40) throw new Error('page vide ou vérification demandée');
    const { titre, textes, ...v } = m; concurrents.push({ nom: s.nom, date: jour, ...v }); console.log(s.nom, 'mesuré');
  } catch (e) {
    console.log(s.nom, 'indisponible :', e.message.split('\n')[0]);
    const v = avant.concurrents.find(c => c.nom === s.nom); if (v && v.date) concurrents.push(v); // garde la dernière mesure, avec sa date
  }
  await page.close();
}
await nav.close();
if (!concurrents.some(c => c.date === jour)) { console.error('Aucun site mesuré : ancien fichier conservé.'); process.exit(1); }
await writeFile(sortie, JSON.stringify({ format: 'casto-score-marche', date: jour, concurrents }, null, 2) + '\n');
