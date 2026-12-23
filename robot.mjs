/* Bench quotidien : ouvre chaque homepage, refuse les cookies facultatifs, mesure, puis écrit
   dans marche.json la moyenne des 30 derniers jours et le détail de chaque jour.
   Un site qui bloque ou demande une vérification est noté indisponible. Rien n'est contourné. */
import { chromium } from 'playwright';
import { readFile, writeFile } from 'node:fs/promises';
import { mesurer } from './mesure.mjs';

const sites = JSON.parse(await readFile(process.env.SITES || 'sites.json', 'utf8')), sortie = process.env.SORTIE || 'marche.json';
let avant = { concurrents: [] }; try { avant = JSON.parse(await readFile(sortie, 'utf8')); } catch { /* premier passage */ }
const jour = process.env.JOUR || new Date().toISOString().slice(0, 10), concurrents = [], passage = {}, nav = await chromium.launch();
for (const s of sites) {
  const page = await nav.newPage({ viewport: { width: 1440, height: 864 }, locale: 'fr-FR' }); let m = null;
  try {
    const r = await page.goto(s.url, { waitUntil: 'domcontentloaded', timeout: 45000 }); if (!r || r.status() >= 400) throw new Error('page refusée, code ' + (r ? r.status() : '?'));
    await page.waitForTimeout(3000);
    await page.getByText(/^(continuer sans accepter.*|refuser les cookies|tout refuser|refuser et continuer|refuser)$/i).first().click({ timeout: 3000 }).catch(() => {});
    await page.evaluate(async () => { for (let y = 0; y < Math.min(12000, document.documentElement.scrollHeight); y += 800) { scrollTo(0, y); await new Promise(k => setTimeout(k, 200)); } scrollTo(0, 0); });
    m = await page.evaluate(mesurer); if (m.textes < 40) throw new Error('page vide ou vérification demandée');
    const { titre, textes, ...v } = m; concurrents.push({ nom: s.nom, date: jour, ...v }); passage[s.nom] = 'mesuré'; console.log(s.nom, 'mesuré');
  } catch (e) {
    passage[s.nom] = 'indisponible : ' + e.message.split('\n')[0].slice(0, 120); console.log(s.nom, passage[s.nom]);
  }
  await page.close();
}
await nav.close();
if (!concurrents.some(c => c.date === jour)) { console.error('Aucun site mesuré : ancien fichier conservé.'); process.exit(1); }

/* Moyenne glissante : on garde une mesure par jour et par site, sur 30 jours */
const FENETRE = 30, limite = new Date(new Date(jour) - (FENETRE - 1) * 864e5).toISOString().slice(0, 10);
const passe = avant.historique || avant.concurrents.filter(c => c.date).map(c => ({ ...c })), historique = [...passe.filter(m => m.date >= limite && !concurrents.some(c => c.nom === m.nom && c.date === m.date)), ...concurrents].sort((a, b) => a.date < b.date ? -1 : 1);
const nombres = l => l.filter(Number.isFinite), moyenne = (l, d) => l.length ? +(l.reduce((s, v) => s + v, 0) / l.length).toFixed(d) : null;
const resume = sites.map(({ nom }) => {
  const l = historique.filter(m => m.nom === nom); if (!l.length) return null; const fin = l[l.length - 1], freq = {}, oui = {};
  for (const k of ['reference', 'gain', 'objet', 'dates']) { const v = l.map(m => m[k]).filter(x => typeof x === 'boolean'); freq[k] = v.length ? +(v.filter(Boolean).length / v.length).toFixed(2) : null; oui[k] = freq[k] === null ? null : freq[k] >= 0.5; }
  const promo = nombres(l.map(m => m.promo));
  return { nom, date: fin.date, jours: l.length, promo: moyenne(promo, 0), joursPromo: promo.length, image: !promo.length && l.some(m => m.image), prix: moyenne(nombres(l.map(m => m.prix)), 0), ecrans: moyenne(nombres(l.map(m => m.ecrans)), 1), tailles: moyenne(nombres(l.map(m => m.tailles)), 0), ...oui, freq, exemple: [...l].reverse().map(m => m.exemple).find(Boolean) || '' };
}).filter(Boolean);
const jours = [...new Set(historique.map(m => m.date))];
await writeFile(sortie, JSON.stringify({ format: 'casto-score-marche', date: jour, periode: { debut: jours[0], fin: jour, jours: jours.length, fenetre: FENETRE }, passage, concurrents: resume, historique }, null, 1) + '\n');
