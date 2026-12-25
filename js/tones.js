// Fits Latin psalm verses to a psalm tone, as pointed text or as GABC.
const VOW = 'aeiouyæœáéíóúýǽ', ACC = /[áéíóúýǽ]|œ́/;
const isV = c => !!c && VOW.includes(c.toLowerCase());
const ONSET = /^(?:[bcdfgpt][lr]|ch|ph|th|gn|qu|sc(?=[eiæœéí])|chr|phr|thr)$/;

// House orthography: no pronunciation accents, consonantal i for j, Hierusalem.
export const plain = s => s.replace(/Jerúsalem/g, 'Hierúsalem').replace(/ǽ/g, 'æ').replace(/Ǽ/g, 'Æ')
  .normalize('NFD').replace(/\u0301/g, '').normalize('NFC').replace(/j/g, 'i').replace(/J/g, 'I');

export function syllables(word) {
  const w = word, n = w.length, nuclei = [];
  for (let i = 0; i < n; i++) {
    const c = w[i].toLowerCase(), p = (w[i - 1] || '').toLowerCase();
    if (!isV(c)) continue;
    if (c === 'u' && p === 'q') continue;                                          // qu
    if (c === 'u' && p === 'g' && /n/i.test(w[i - 2] || '') && isV(w[i + 1])) continue; // sanguis, lingua
    if ((c === 'u') && /[aá]/i.test(p) && nuclei.at(-1)?.[1] === i - 1) { nuclei.at(-1)[1] = i; continue; } // au
    nuclei.push([i, i]);
  }
  if (nuclei.length < 2) return [w];
  const cuts = [0];
  for (let k = 1; k < nuclei.length; k++) {
    const a = nuclei[k - 1][1] + 1, b = nuclei[k][0]; let cut = b, cons = w.slice(a, b);
    if (cons.length === 1) cut = a;
    else if (/^ns[ptc]/.test(cons)) cut = a + 1;
    else if (cons.length > 1) { cut = b - 1; for (const l of [3, 2]) if (cons.length >= l && ONSET.test(cons.slice(-l).toLowerCase())) { cut = b - l; break; } }
    cuts.push(cut);
  }
  return cuts.map((c, i) => w.slice(c, cuts[i + 1]));
}

// a half verse as [{t: text, acc: bool, end: bool (word ends), post: punctuation}]
function parseHalf(text) {
  const out = [];
  for (const tok of text.trim().split(/\s+/)) {
    const m = tok.match(/^([^A-Za-zÀ-ÿœŒǽǼæÆ]*)(.*?)([^A-Za-zÀ-ÿœŒǽǼæÆ]*)$/), s = syllables(m[2]);
    const marked = s.findIndex(x => ACC.test(x.toLowerCase()));
    const at = marked >= 0 ? marked : s.length === 2 ? 0 : -1;
    s.forEach((t, i) => out.push({ t: (i ? '' : m[1]) + t + (i === s.length - 1 ? m[3] : ''), acc: i === at, end: i === s.length - 1 }));
  }
  return out;
}
// the accent that a cadence hangs on, counting back from syllable `end`: 2 or 3 before it, else 2
const accentBefore = (s, end) => s[end - 2]?.acc ? end - 2 : s[end - 3]?.acc ? end - 3 : end - 2;

// intro, tenor, flex; mediant and ending: {pre: preparatory notes, a: accent, x: the syllable between it and the last, f: last}
// two-accent cadences have a1 (first accent) and t (the notes between the two)
const EIGHT = { clef: 'c4', intro: ['g', 'h'], tenor: 'j', flex: 'h', med: { a: 'k', x: 'j', f: 'j' } };
const SEVEN = { clef: 'c3', intro: ['hg', 'hi'], tenor: 'i', flex: 'h', med: { a1: 'k', t: 'j', a: 'i', x: 'j', f: 'j' } };
export const TONES = {
  '8G': { ...EIGHT, end: { pre: ['i', 'j'], a: 'h', x: 'g', f: 'g' } },
  '8c': { ...EIGHT, end: { pre: ['h', 'j'], a: 'k', x: 'j', f: 'j' } },
  '7a': { ...SEVEN, end: { a1: 'j', t: 'i', a: 'h', x: 'h', f: 'hi' } },
  '7c2': { ...SEVEN, end: { a1: 'j', t: 'i', a: 'h', x: 'h', f: 'ih' } },
  '5a': { clef: 'c3', intro: ['d', 'f'], tenor: 'h', flex: 'f', med: { a: 'i', x: 'h', f: 'h' }, end: { a1: 'i', t: 'g', a: 'h', x: 'f', f: 'f' } },
  '4': { clef: 'c4', intro: ['h', 'gh'], tenor: 'h', flex: 'g', med: { pre: ['g', 'h'], a: 'i', x: 'h', f: 'h' }, end: { pre: ['g', 'h', 'ih'], a: 'gvFE', x: 'e', f: 'ef' } },
  '3b': { clef: 'c3', intro: ['e', 'fh'], tenor: 'h', flex: 'f', med: { a1: 'i', t: 'h', a: 'h', x: 'gf', f: 'h', parox: 'gf' }, end: { pre: ['f'], a: 'h', x: 'h', f: 'g' } }
};

function fit(s, cad, tenor, intro) {
  const notes = s.map(() => tenor), mark = s.map(() => ''), n = s.length;
  if (n < 2) { notes[0] = cad.f; return { notes, mark }; }
  const a = Math.max(0, accentBefore(s, n)), a1 = cad.a1 ? Math.max(0, accentBefore(s, a)) : -1;
  if (cad.a1 && a1 < a && a >= 1) { for (let i = a1 + 1; i < a; i++) notes[i] = cad.t; notes[a1] = cad.a1; mark[a1] = 'b'; }
  const pre = cad.pre || []; pre.forEach((p, i) => { const k = a - pre.length + i; if (k >= 0) { notes[k] = p; mark[k] = 'i'; } });
  notes[a] = a === n - 2 && cad.parox ? cad.parox : cad.a; mark[a] = 'b';
  for (let i = a + 1; i < n - 1; i++) notes[i] = cad.x;
  notes[n - 1] = cad.f;
  const busy = cad.a1 ? a1 : a - pre.length;
  if (intro) intro.forEach((p, i) => { if (i < busy) notes[i] = p; });
  return { notes, mark };
}

export function pointVerse(verse, toneName, withIntro) {
  const tone = TONES[toneName];
  let [first, second] = verse.split(/\s*\*\s*/), flex = null;
  if (first.includes('†')) [flex, first] = first.split(/\s*†\s*/);
  const parts = [];
  if (flex) {
    const s = parseHalf(flex), notes = s.map(() => tone.tenor);
    notes[s.length - 1] = tone.flex; if (s.length > 2 && !s[s.length - 2].acc) notes[s.length - 2] = tone.flex;
    if (withIntro) tone.intro.forEach((p, i) => { notes[i] = p; });
    parts.push({ s, notes, mark: s.map(() => ''), sign: '†', bar: ',' });
  }
  const s1 = parseHalf(first), s2 = parseHalf(second);
  parts.push({ s: s1, ...fit(s1, tone.med, tone.tenor, withIntro && !flex ? tone.intro : null), sign: '*', bar: ':' });
  parts.push({ s: s2, ...fit(s2, tone.end, tone.tenor, null), sign: '', bar: '::' });
  return parts;
}
export function pointedHtml(verse, toneName) {
  return pointVerse(verse, toneName).map(p => p.s.map((y, i) => (p.mark[i] ? `<${p.mark[i]}>${plain(y.t)}</${p.mark[i]}>` : plain(y.t)) + (y.end ? ' ' : '')).join('').trim() +
    (p.sign ? `&nbsp;<span class="red">${p.sign}</span> ` : '')).join('');
}
export function verseGabc(verse, toneName, number, withIntro) {
  const t = TONES[toneName];
  return `(${t.clef}) ` + (number ? `^${number}.^ ` : '') + pointVerse(verse, toneName, withIntro).map(p =>
    p.s.map((y, i) => { const x = plain(y.t); return (p.mark[i] === 'b' ? `*${x}*` : p.mark[i] === 'i' ? `_${x}_` : x) + `(${p.notes[i]})` + (y.end ? ' ' : ''); }).join('') +
    (p.sign ? `^${p.sign}^` : '') + `(${p.bar})`).join(' ');
}
