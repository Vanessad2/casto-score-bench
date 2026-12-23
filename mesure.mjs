/* Mesure d'une homepage. S'exécute dans la page visitée. Ne lit que ce qui est affiché. */
export const mesurer = () => {
  const vw = innerWidth, F = Math.round(vw * 0.6), nrm = s => (s || '').replace(/[\u00a0\u202f\s]+/g, ' ').trim(), hors = 'header,footer,script,style,noscript,[id*="didomi" i],[class*="cookie" i],[id*="onetrust" i],[id*="consent" i]';
  const vu = e => { const r = e.getBoundingClientRect(), s = getComputedStyle(e); return r.width > 2 && r.height > 2 && s.visibility !== 'hidden' && s.opacity !== '0' ? r : null; };
  const T = [], w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT); let n;
  while (n = w.nextNode()) { const t = nrm(n.textContent); if (!t) continue; const p = n.parentElement; if (p.closest(hors)) continue; const r = vu(p); if (!r || r.right <= 0) continue; T.push({ t, p, x: r.left, z: parseFloat(getComputedStyle(p).fontSize) }); }
  const med = a => a.length ? [...a].sort((x, y) => x - y)[a.length >> 1] : null, freq = {}; T.filter(q => q.x < vw).forEach(q => { const z = Math.round(q.z); freq[z] = (freq[z] || 0) + 1; });
  // Promos écrites en texte, puis promos décrites dans l'alternative des images
  const reP = /([-–−] ?\d{1,2} ?%|jusqu.à [-–−]? ?\d{1,2} ?%|\d{1,2} ?% (de r[ée]duction|de remise|offerts?)|\d+ ?€ (offerts?|de remise|rembours[ée]s?))/i;
  const promos = T.filter(q => reP.test(q.t)).sort((a, b) => b.z - a.z), alt = [...document.images].filter(i => !i.closest(hors) && reP.test(nrm(i.alt))).map(i => nrm(i.alt));
  // Cartes produit : le plus petit bloc de taille « carte » autour d'un prix
  const cartes = new Set();
  T.filter(q => /€/.test(q.t)).forEach(q => { let e = q.p; for (let i = 0; i < 9 && e; i++, e = e.parentElement) { const r = e.getBoundingClientRect(); if (r.width > 460 || r.height > 760) break; if (r.width > 120 && r.height > 180) { cartes.add(e); break; } } });
  const deuxPrix = s => { const v = (s.replace(/dont [\d ,.]+ ?€[^€]{0,20}[ée]co-?part[a-z]*/gi, '').match(/\d[\d ]*(?:[.,€] ?\d{2}(?!\d))? ?€?/g) || []).filter(x => /€/.test(x)).map(x => parseFloat(x.replace(/ /g, '').replace('€', ',').replace(',', '.').replace(/[^\d.]/g, ''))).filter(x => x > 0), a = Math.min(...v), b = Math.max(...v); return v.length > 1 && b / a > 1.03 && b / a < 8; };
  const C = [...cartes].map(c => { const tx = T.filter(q => c.contains(q.p)), s = tx.map(q => q.t).join(' '), ch = tx.filter(q => /^\d[\d ]*([.,]\d{2})? ?€?$/.test(q.t) || /^\d[\d ]*[.,]\d{2} ?€/.test(q.t)); return { z: ch.length ? Math.max(...ch.map(q => q.z)) : null, ref: !!c.querySelector('del,s,strike') || deuxPrix(nrm(c.innerText)), gain: reP.test(s) || /[ée]conomisez/i.test(s) }; }).filter(c => c.z);
  const dessin = !promos.length && alt.length > 0; const part = f => C.length ? C.filter(f).length / C.length : 0, g = promos[0], ph = g ? nrm((g.t.split(' ').length > 3 ? g.p : g.p.parentElement).innerText) : (alt[0] || '');
  return { titre: document.title, textes: T.length, promo: g ? Math.round(g.z) : null, image: dessin, prix: med(C.map(c => Math.round(c.z))), ecrans: +(document.documentElement.scrollHeight / F).toFixed(1), tailles: Object.values(freq).filter(v => v > 1).length, reference: part(c => c.ref) >= 0.3, gain: part(c => c.gain) >= 0.2, objet: promos.some(q => q.t.split(' ').length >= 4) || alt.some(a => a.split(' ').length >= 5), dates: /\b(du|jusqu.au|depuis le|valable) (le )?\d{1,2}(\/| |er)/i.test(nrm(document.body.innerText)) || (dessin ? null : false), exemple: ph.slice(0, 70) };
};
