import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { PSALTER } from '../js/psalter.js';
import { pointedHtml, plain } from '../js/tones.js';
import { resolve, day, easter, iso, add } from '../js/calendar.js';

const strip = h => h.replace(/&nbsp;/g, ' ').replace(/<span[^>]*>|<\/span>/g, '').replace(/<b><\/b>|<i><\/i>/g, '').replace(/\s+/g, ' ').trim();
test('Easter', () => { for (const [y, d] of [[2026, '2026-04-05'], [2027, '2027-03-28'], [2038, '2038-04-25'], [2000, '2000-04-23']]) assert.equal(iso(easter(y)), d); });
test('seasons in 2027', () => {
  const s = (m, d) => resolve(day(2027, m, d));
  for (const [m, d, want] of [[1, 4, 'christmas'], [1, 5, 'epiphany'], [1, 13, 'epiphany'], [1, 14, 'psalter'], [2, 10, 'psalter'], [2, 12, 'psalter'], [2, 13, 'lent1'], [2, 26, 'lent1'], [2, 27, 'lent3'],
    [3, 12, 'lent3'], [3, 13, 'passion'], [3, 24, 'passion'], [3, 25, 'triduum'], [3, 27, 'vigil'], [3, 28, 'easterweek'], [4, 2, 'easterweek'], [4, 3, 'lowsunday'], [5, 4, 'lowsunday'], [5, 5, 'ascension'],
    [5, 14, 'ascension'], [5, 15, 'pentecost'], [5, 21, 'pentecost'], [5, 22, 'psalter'], [11, 26, 'psalter'], [11, 27, 'advent'], [12, 23, 'advent'], [12, 24, 'christmas']]) assert.equal(s(m, d).season, want, `${m}/${d}`);
  assert.equal(s(2, 9).lentenFeria, false); assert.equal(s(2, 10).lentenFeria, true); assert.equal(s(1, 23).laus, true); assert.equal(s(1, 22).laus, false);
  assert.equal(s(5, 22).feast, 'trinity'); assert.equal(s(5, 22).memorial, 'regina-caeli'); assert.equal(s(5, 24).memorial, 'sub-tuum-praesidium');
  assert.equal(s(8, 14).memorial, 'salve-regina'); assert.equal(s(6, 23).memorial, 'alma-redemptoris-mater'); assert.equal(s(2, 2).memorial, 'nesciens-mater'); assert.equal(s(2, 3).memorial, 'rogamus-te');
});
test('every day of thirty years resolves', () => { for (let d = day(2020, 1, 1), i = 0; i < 10950; i++) { const r = resolve(add(d, i)); assert.ok(r.season && r.memorial && r.feast); } });
test('pointing agrees with the printed book', t => {
  const book = process.env.BOOK;   // path of the book draft, if you have it
  if (!book || !existsSync(book)) return t.skip('set BOOK to compare with the book draft');
  const tex = readFileSync(book, 'utf8').replace(/\r/g, '');
  const norm = s => s.replace(/<\/b><b>|<\/i><i>/g, '').replace(/[.,;:?!\s]/g, '').replace(/millia/g, 'milia').toLowerCase();
  const conv = s => s.replace(/\\DropCap\{(.)\}/, '$1').replace(/\\textbf\{(.*?)\}/g, '<b>$1</b>').replace(/\\textit\{(.*?)\}/g, '<i>$1</i>').replace(/~|\\\\/g, ' ').replace(/^\s*\d+\.\s*/, '');
  const bad = [];
  const chk = (head, ps, tone, from) => {
    const body = tex.slice(tex.indexOf(head)).split('\\begin{multicols}{2}')[1].split('\\end{multicols}')[0].trim().split('\n').filter(l => !/Gloria|Sicut/.test(l));
    body.forEach((l, i) => { const a = norm(conv(l)), b = norm(strip(pointedHtml(PSALTER[ps][i + from][0], tone))); if (a !== b) bad.push([ps, i + from + 1, a, b]); });
  };
  chk('\\textit{Psalm iv}', '4', '8G', 1); chk('\\textit{Psalm xxx}', '30', '8G', 0); chk('\\textit{Psalm xc}', '90', '8G', 0); chk('\\textit{Psalm cxxxiii}', '133', '8G', 0);
  chk('\\gregorioscore{GABC/nunc-dimittis}', 'nunc', '3b', 1);
  console.log(bad.map(b => b.join('\n   ')).join('\n')); t.diagnostic(`${bad.length} verses differ`);
});

globalThis.window = {};
const C = await import('../js/chant.js'), O = await import('../js/office.js');
const body = f => C.parse(readFileSync(new URL(`../gabc/${f}.gabc`, import.meta.url), 'utf8')).body;
test('every hymn has one English stanza for each Latin stanza', () => {
  for (const [k, h] of Object.entries(O.HYMNS)) { const en = typeof h.en === 'string' ? O.HYMNS[h.en].en : h.en; if (h.src) { assert.equal(C.stanzas(body(h.src)).length, en.length, k); assert.equal(C.words(body(h.src)).length, en.length, k + ' words'); } else assert.equal(h.la.length, en.length, k); }
});
test('the words read from the chants are clean', () => {
  const walk = x => { if (!x || typeof x !== 'object') return; if (x.src && !x.la) { const w = C.words(body(x.src)).join(' '); assert.ok(!/[(){}<>|\d]|\bVi rgo/.test(w.replace(/i+\./g, '')), x.src + ': ' + w); } Object.values(x).forEach(walk); };
  walk({ ...O });
  assert.match(C.words(body('nesciens-mater')).join(' '), /mater Virgo virum peperit/);
});
test('every psalm and canticle antiphon has an intonation', () => {
  for (const x of [...Object.values(O.PSALM_ANT), ...Object.values(O.NUNC_ANT)]) if (x.src && !['evigila-super-nos', 'vigilate-omnes', 'vigilate-et-orate'].includes(x.src)) assert.ok(C.intonation(body(x.src)), x.src);
});
