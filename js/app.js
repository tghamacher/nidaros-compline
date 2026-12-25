import { SEASONS, FEASTS, resolve, parse, iso, add, day } from './calendar.js';
import * as O from './office.js';
import { PSALTER } from './psalter.js';
import { TONES, plain, pointedHtml, verseGabc } from './tones.js';
import { load, draw, words, stanzas, intonation } from './chant.js';
import { stop } from './play.js';

const $ = id => document.getElementById(id), store = { get(k, d) { try { return JSON.parse(localStorage.getItem('nc.' + k)) ?? d; } catch { return d; } }, set(k, v) { try { localStorage.setItem('nc.' + k, JSON.stringify(v)); } catch {} } };
const SECTIONS = [['opening', 'Opening', 'tf'], ['psalms', 'Psalms', 'tp1f'], ['chapter', 'Chapter', 'tf'], ['responsory', 'Responsory', 'tf'], ['hymn', 'Hymn', 'tf'], ['versicle', 'Versicle', 'tf'], ['canticle', 'Nunc dimittis', 'tp1f'],
  ['preces', 'Preces and confession', 'tf'], ['lenten', 'Lenten psalms', 't'], ['proper', 'Proper versicles', 't'], ['collect', 'Collect and ending', 'tf'], ['memorial', 'Memorial of Our Lady', 'tf'], ['olaf', 'Memorial of St Olaf', 'tf']];
const S = { text: store.get('text', 'both'), textBy: store.get('textBy', {}), notation: store.get('notation', 'first'), notBy: store.get('notBy', {}), verses: store.get('verses', 'individual'), officiant: store.get('officiant', 'none'), psalmTone: 'auto', nuncTone: 'auto', choice: {} };
const textOf = s => S.textBy[s] || S.text;
// how a section is shown: 'first' notates the first verse of a psalm and points the rest
const showing = s => { const can = SECTIONS.find(x => x[0] === s)[2], n = S.notBy[s] || (S.notation === 'first' && s !== 'psalms' ? 'full' : S.notation);
  return n === 'first' && can.includes('1') ? 'first' : (n === 'full' || n === 'first') && can.includes('f') ? 'full' : n !== 'text' && can.includes('p') ? 'pointed' : 'text'; };
const notOf = s => showing(s) === 'first' ? 'full' : showing(s);
let date, auto, cur;

// ---------- building blocks ----------
const esc = s => s.replace(/&/g, '&amp;').replace(/</g, '&lt;');
const signs = s => esc(s).replace(/([℣℟])\.?/g, (_, c) => `<span class="vr">${c === '℣' ? 'v' : 'r'}</span>`).replace(/([*†])/g, '<span class="red">$1</span>').replace(/\n/g, '<br>');
const rub = s => `<p class="rubric">${s}</p>`, lat = s => `<span class="cited" lang="la">${s}</span>`;
let sec = 'opening';
const E = (en, own) => `<p class="en" lang="en">${signs(en)}${own ? ' <span class="own" title="Translated for this app">†</span>' : ''}</p>`;
const pair = (la, en, own, cls = '') => { const m = textOf(sec); return `<div class="pair ${cls}">${m !== 'en' || !en ? `<p class="la" lang="la">${signs(la)}</p>` : ''}${m !== 'la' && en ? E(en, own) : ''}</div>`; };
const prayer = p => pair(p[0], p[1]);
const vers = (x, own) => pair(`℣. ${x.v} ℟. ${x.r}`, `℣. ${x.ve} ℟. ${x.re}`, own) + (x.from ? source() : '');
const source = () => `<p class="cite">Supplied from the 1519 breviary; not in the book draft.</p>`;
const cite = c => c ? `<p class="cite" lang="en">${esc(c)}</p>` : '';
const h = (id, t) => { sec = id; return `<section id="s-${id}" data-pitch-group="${id}"><h2>${t}</h2>`; };
// a chant from a file: notation if the section shows it, else its words
function chant(x, o = {}) {
  const src = typeof x === 'string' ? x : x.src, en = x.en, mode = textOf(sec), stz = o.hymn ? ' data-hymn' : '';
  const shown = notOf(sec) === 'full' && mode !== 'en';
  let out = shown ? cite(x.cite) + `<div class="chant" data-src="${src}"${o.initial === false ? ' data-plain' : ''}${o.cut ? ` data-cut="${o.cut}"` : ''}></div>` : '';
  if (!shown || (en && mode !== 'la')) out += `<div class="words" data-src="${src}"${stz}${o.cut ? ` data-cut="${o.cut}"` : ''} data-mode="${shown ? 'en' : mode}"${x.la ? ` data-la="${esc(x.la).replace(/"/g, '&quot;')}"` : ''}></div>`;
  if (o.hymn && shown) out = cite(x.cite) + `<div data-src="${src}" data-stanzas class="words"></div>`;
  chantData.push(x); return out.replace('class="words"', `class="words" data-i="${chantData.length - 1}"`);
}
let chantData = [];
const select = (id, opts, val) => `<select class="choice noprint" data-choice="${id}" aria-label="Choose">${opts.map(([v, t]) => `<option value="${v}"${v === val ? ' selected' : ''}>${esc(t)}</option>`).join('')}</select>`;

function psalmVerses(ps, tone, { gloria = true, intro = true, everyIntro = false, notation, first = 0 }) {
  const mode = textOf(sec), vs = PSALTER[ps].concat(gloria ? PSALTER.gloria : []), n0 = PSALTER[ps].length, group = S.verses === 'grouped' && mode === 'both';
  if (!tone && notation !== 'text') notation = 'text';
  let out = '<div class="verses">';
  vs.slice(first).forEach(([la, en], k) => { const i = k + first, num = i < n0 ? i + 1 : '';
    if (mode !== 'en') {
      const as = notation === 'first' ? (k === 0 ? 'full' : 'pointed') : notation;
      if (as === 'full') out += `<div class="chant verse" data-verse data-gabc="${esc(verseGabc(la, tone, num, everyIntro || (intro && i === 0))).replace(/"/g, '&quot;')}"></div>`;
      else out += `<p class="la" lang="la"><span class="num">${num}</span>${as === 'pointed' ? pointedHtml(la, tone) : signs(plain(la))}</p>`;
    }
    if (mode !== 'la' && !group) out += `<p class="en"><span class="num">${mode === 'en' ? num : ''}</span>${signs(en)}</p>`;
  });
  if (group) out += '<div class="grouped">' + vs.slice(first).map(([, en], k) => `<p class="en"><span class="num">${k + first < n0 ? k + first + 1 : ''}</span>${signs(en)}</p>`).join('') + '</div>';
  return out + '</div>';
}
const PSNAME = { 4: 'Psalm iv', 30: 'Psalm xxx, verses 1 to 6', 90: 'Psalm xc', 133: 'Psalm cxxxiii', 50: 'Psalm l', 3: 'Psalm iii' };

// ---------- the office ----------
function build() {
  const c = cur, s = c.season, f = c.feast, priest = S.officiant === 'priest', cleric = S.officiant !== 'none', out = [];
  const xmas = s === 'christmas' || f === 'purification', key = f === 'purification' ? 'christmas' : s;
  const pick = (o, k = key) => o[k] || o.psalter, lent = ['lent1', 'lent3', 'passion'].includes(s) && f !== 'purification';
  const bare = ['triduum', 'vigil', 'easterweek'].includes(s), festal = c.festal, n = sec => notOf(sec);
  chantData = [];

  // opening
  if (!bare) {
    out.push(h('opening', 'Opening'), rub(`${lat('Pater noster')} and ${lat('Ave Maria')} are said secretly.`),
      `<details><summary>Pater noster and Ave Maria</summary>${pair(O.PRAYERS.pater1[0] + ' ' + O.PRAYERS.pater2[0], O.PRAYERS.pater1[1] + ' ' + O.PRAYERS.pater2[1])}${prayer(O.PRAYERS.ave)}</details>`,
      rub('The officiant begins:'), chant(O.FIXED.converte), rub('The choir responds:'), chant(O.FIXED.averte, { initial: false }), rub('Officiant:'), chant(O.FIXED.deusin, { initial: false }), rub('Choir:'),
      chant(c.laus ? O.FIXED.domineAd : { ...O.FIXED.domineAd, en: O.FIXED.domineAd.en + ' Alleluia.' }, { initial: false, cut: c.laus ? 'alleluia' : '' }));
    if (c.laus) out.push(rub(`From Septuagesima until Low Sunday, in place of ${lat('Alleluia')}:`), chant(O.FIXED.laus, { initial: false }));
    out.push('</section>');
  }

  // psalms
  out.push(h('psalms', 'The Psalms'));
  if (s === 'triduum') out.push(rub(`Compline is begun at once with the psalms and canticle, without ${lat('Gloria Patri')}.`));
  if (s === 'vigil') out.push(rub(`${lat('Converte nos')} and ${lat('Deus, in adiutorium')} are omitted, and Compline begins with the antiphon.`));
  if (s === 'easterweek') out.push(rub('Compline is sung as at the Paschal Vigil.'));
  const ant = s === 'triduum' || lent ? null : ['vigil', 'easterweek', 'lowsunday', 'ascension'].includes(s) ? O.PSALM_ANT.alleluia : pick(O.PSALM_ANT);
  const tone = S.psalmTone === 'auto' ? (ant?.tone || '8G') : S.psalmTone, list = ['vigil', 'easterweek'].includes(s) ? ['4', '30', '133'] : ['4', '30', '90', '133'];
  if (list.length === 3) out.push(rub(`${lat('Qui habitat')} (Psalm xc) is not said from the Vigil through Easter Week.`));
  if (lent) out.push(rub(`In place of ${lat('Miserere mihi')}, each psalm has its own antiphon, sung before and after it. No melody for these four has been located yet, so the psalms are set to tone ${tone}.`));
  if (ant && n('psalms') === 'full' && textOf('psalms') !== 'en') out.push(`<div class="chant" data-src="${ant.src}" data-intone></div>`);
  else if (ant) out.push(`<div class="words antiphon" data-src="${ant.src}" data-intone data-mode="${textOf('psalms')}"></div>`);
  for (const p of list) {
    out.push(`<h3>${PSNAME[p]}</h3>`);
    if (lent) out.push(pair('Ant. ' + O.LENT_ANT[p].la, O.LENT_ANT[p].en, O.LENT_ANT[p].own, 'antiphon'));
    out.push(psalmVerses(p, tone, { gloria: s !== 'triduum', notation: showing('psalms'), intro: p === '4' || lent }));
    if (lent) out.push(pair('Ant. ' + O.LENT_ANT[p].la, '', false, 'antiphon'));
  }
  if (ant && !['vigil', 'easterweek'].includes(s)) out.push(rub('The antiphon is sung in full:'), chant(ant));
  out.push('</section>');

  if (!bare) {
    const ch = lent ? O.CHAPTERS.psalter : pick(O.CHAPTERS);
    out.push(h('chapter', 'The Chapter'), rub(`Capitulum. <span class="cited" lang="la">${ch.ref}</span>`), ch.src ? chant(ch, { initial: false }) : pair(ch.la, ch.en), pair('℟. Deo gratias.', '℟. Thanks be to God.'), ch.from ? source() : '', '</section>');
    if (lent) {
      out.push(h('responsory', 'The Responsory'));
      if (s === 'passion') { const r = O.RESPONSORIES.passion; r.la.forEach((l, i) => out.push(pair(l, r.en[i]))); out.push(rub(`On a feast of nine lessons falling in Passiontide, ${lat('Gloria Patri')} is sung after the verse.`), source()); }
      else O.RESPONSORIES.lent.parts.forEach(([who, src], i) => out.push(rub(who + ':'), chant({ src, en: O.RESPONSORIES.lent.en[i] }, { initial: i === 0 })));
      out.push('</section>');
    }
    // hymn
    const hk = xmas ? (c.corde || f === 'purification' ? 'corde' : 'christmas') : O.HYMNS[s] ? s : festal ? 'te-lucis' : 'te-lucis-2', hid = S.choice.hymn || hk, hy = O.HYMNS[hid], en = typeof hy.en === 'string' ? O.HYMNS[hy.en].en : hy.en;
    out.push(h('hymn', 'The Hymn'), select('hymn', Object.entries(O.HYMNS).map(([k, x]) => [k, x.title]), hid));
    if (hid === 'corde') out.push(rub('Sung on three days: Christmas Day, the Circumcision and the Purification.'));
    if (hy.src) out.push(chant({ ...hy, en }, { hymn: true })); else { hy.la.forEach((l, i) => out.push(pair(l, en[i], hy.own, 'stanza'))); out.push(source(), rub('Its melody has not been added yet.')); }
    out.push('</section>');
    // versicle
    const ve = lent ? O.VERSICLES.psalter : pick(O.VERSICLES);
    out.push(h('versicle', 'The Versicle'));
    if (ve.src && n('versicle') === 'full' && textOf('versicle') !== 'en') out.push(chant({ src: ve.src, en: '℣. ' + ve.ve }, { initial: false }), rub('The response is said privately:'), pair('℟. ' + ve.r, '℟. ' + ve.re)); else out.push(vers(ve));
    out.push('</section>');
  }

  // canticle
  out.push(h('canticle', 'Nunc dimittis'));
  if (['vigil', 'easterweek'].includes(s)) {
    const t = S.nuncTone === 'auto' ? '8G' : S.nuncTone;
    out.push(rub(`${lat('Nunc dimittis')} follows at once, and then the antiphon ${lat('Alleluia')}.`), psalmVerses('nunc', t, { notation: showing('canticle'), everyIntro: true }), chant(O.PSALM_ANT.alleluia));
    if (s === 'easterweek') out.push(rub(`Then the gradual ${lat('Hæc dies')}:`), chant(O.HAEC_DIES));
  } else if (s === 'triduum') out.push(psalmVerses('nunc', S.nuncTone === 'auto' ? '8G' : S.nuncTone, { gloria: false, notation: showing('canticle'), everyIntro: true }));
  else {
    const dk = f === 'assumption' ? 'assumption' : key === 'passion' ? 'evigila' : O.NUNC_ANT[key] ? key : 'psalter', id = S.choice.nunc || dk, a = O.NUNC_ANT[id], t = S.nuncTone === 'auto' ? a.tone : S.nuncTone;
    out.push(select('nunc', Object.entries(O.NUNC_ANT).map(([k, x]) => [k, x.title]), id));
    if (key === 'passion' && !S.choice.nunc) out.push(rub(`In Passiontide the breviary gives ${lat('Evigila super nos')}, ${lat('Vigilate omnes')} and ${lat('Vigilate et orate')}. Choose among them above.`));
    if (a.draft) out.push(`<p class="draft">Draft melody, not yet fully verified against the manuscript.</p>`);
    if (a.src) {
      if (n('canticle') === 'full' && textOf('canticle') !== 'en') { if (t) out.push(`<div class="chant" data-src="${a.src}" data-intone></div>`); } else out.push(`<div class="words antiphon" data-src="${a.src}" data-intone data-mode="${textOf('canticle')}"></div>`);
    }
    if (['evigila', 'vigilateomnes', 'vigilateetorate'].includes(id)) out.push(rub('No intonation is marked for this antiphon yet, so only the full antiphon is shown, after the canticle.'));
    if (!t && n('canticle') !== 'text') out.push(rub('No tone has been set for this antiphon. Choose one under Settings to point or notate the canticle.'));
    out.push(psalmVerses('nunc', t, { notation: showing('canticle'), everyIntro: true }));
    if (a.src) out.push(chant(a)); else out.push(pair('Ant. ' + a.la, a.en, a.own, 'antiphon'));
    if (a.from) out.push(source());
    if (a.verses && !(a.versesInSrc && n('canticle') === 'full' && textOf('canticle') === 'la')) out.push(rub(id === 'lent1' ? 'The verses of the antiphon. The breviary directs them on feasts of nine lessons in these two weeks.' : 'The verses of the antiphon:'), ...a.verses.map(x => pair('℣. ' + x[0], '℣. ' + x[1], true)));
  }
  out.push('</section>');

  // preces
  if (!['vigil', 'easterweek'].includes(s)) {
    out.push(h('preces', 'The Preces and Confession'));
    if (c.sapientia) out.push(rub(`From ${lat('O Sapientia')} the breviary directs that Compline be said without the preces.`));
    if (s !== 'triduum') out.push(chant(O.FIXED.kyrie), rub('Final:'), chant(O.FIXED.kyrie2, { initial: false }));
    out.push(rub('Silently:'), prayer(O.PRAYERS.pater1), chant(O.FIXED.etne, { initial: false }), rub('Silently:'), prayer(O.PRAYERS.credo1), chant(O.FIXED.carnis, { initial: false }));
    if (s !== 'triduum') {
      if (cleric) out.push(rub(`The ${priest ? 'priest' : 'officiant'}:`), prayer(O.PRAYERS.confiteor), rub('The choir responds:'), prayer(O.PRAYERS.miseTui), rub(`The choir repeats the ${lat('Confiteor')}, and the ${priest ? 'priest' : 'officiant'} responds:`), prayer(O.PRAYERS.miseVestri));
      else out.push(rub('All together:'), prayer(O.PRAYERS.confiteor), rub(`In the absence of a priest, the ${lat('Misereatur')} is said as follows:`), prayer(O.PRAYERS.miseNostri));
      out.push(vers(O.FIXED.custodiat)); if (priest) out.push(rub('The priest gives the absolution:'), prayer(O.PRAYERS.indulgentiam));
    } else out.push(rub('Then the minor preces and the psalm:'), `<h3>${PSNAME[50]}</h3>`, psalmVerses('50', null, { gloria: false, notation: 'text' }));
    out.push('</section>');
  }
  if (c.lentenFeria && !bare) out.push(h('lenten', 'The Lenten Psalms'), rub('On the ferias of Lent until Maundy Thursday, sung recto tono after the confession:'), ...['50', '3'].map(p => `<h3>${PSNAME[p]}</h3>` + psalmVerses(p, null, { notation: 'text' })), '</section>');

  // proper versicles
  if (!bare) {
    const pk = f !== 'none' && f !== 'purification' ? f : O.PROPER[key] ? key : 'psalter';
    out.push(h('proper', 'The Proper Versicles'), f !== 'none' ? rub(FEASTS[f] + '.') : '', ...O.PROPER[pk].map(x => vers(x)), vers(O.VIRTUTUM), '</section>');
  }

  // collect
  out.push(h('collect', 'The Collect'));
  if (s === 'triduum') out.push(chant(O.FIXED.christusFactus), pair(O.COLLECTS.triduum.la, O.COLLECTS.triduum.en, true));
  else {
    if (!bare) out.push(chant(O.FIXED.exaudi, { initial: false }));
    if (cleric) out.push(chant(O.FIXED.vobiscum, { initial: false }));
    out.push(chant(O.FIXED.oremus, { initial: false }));
    const ck = bare ? 'easter' : s === 'lent1' || s === 'lent3' ? 'lent' : xmas ? (c.eve ? 'christmas1' : 'christmas') : O.COLLECTS[s] ? s : 'psalter', co = O.COLLECTS[f === 'purification' ? 'christmas' : ck];
    out.push(co.src ? chant(co) : pair(co.la, co.en, true));
    out.push(vers({ v: 'Domine, exaudi orationem meam.', r: 'Et clamor meus ad te veniat.', ve: 'O Lord, hear my prayer.', re: 'And let my cry come unto thee.' }));
    if (cleric) out.push(vers({ v: 'Dominus vobiscum.', r: 'Et cum spiritu tuo.', ve: 'The Lord be with you.', re: 'And with thy spirit.' }));
    out.push(chant(O.FIXED.benedicamus, { initial: false }));
  }
  out.push('</section>');

  // memorials
  if (['triduum', 'vigil'].includes(s)) out.push(rub('No memorials are made.'));
  else {
    const id = S.choice.memorial || (c.memorial === 'none' ? 'salve-regina' : c.memorial), m = O.MEMORIALS[id], pr = id === 'regina-caeli' && c.prosit ? O.PROSIT : m;
    out.push(h('memorial', 'Memorial of Our Lady'), select('memorial', Object.entries(O.MEMORIALS).map(([k, x]) => [k, `${x.title}: ${x.when}`]), id), chant({ ...m, src: id }), vers(pr.v), rub('Collect'), pair(pr.c.la, pr.c.en, true), '</section>');
    out.push(h('olaf', 'Memorial of St Olaf, King and Martyr'), chant(O.OLAF), vers(O.OLAF.v), rub('Collect'), pair(O.OLAF.c.la, O.OLAF.c.en, true), '</section>');
  }
  return out.join('');
}

// ---------- drawing ----------
const cutAlleluia = b => b.replace(/\s*\(;\)\s*Al\(hv\)le[\s\S]*$/, ' (::)');
let run = 0;
async function render() {
  stop(); const me = ++run; $('office').innerHTML = build(); syncPanel();
  await Promise.all(["18px 'EB Garamond'", "italic 18px 'EB Garamond'", "bold 18px 'EB Garamond'"].map(f => document.fonts.load(f).catch(() => 0)));
  const srcs = [...new Set([...document.querySelectorAll('[data-src]')].map(e => e.dataset.src))];
  await Promise.all(srcs.map(s => load(s).catch(() => 0))); if (me !== run) return;
  for (const el of document.querySelectorAll('.words')) await ('stanzas' in el.dataset ? fillStanzas(el) : fillWords(el));
  if (me === run) await drawAll(me);
}
async function fillWords(el) {
  const g = await load(el.dataset.src), x = chantData[el.dataset.i] || {}, mode = el.dataset.mode; let la = x.la ? [x.la] : words(el.dataset.cut === 'alleluia' ? cutAlleluia(g.body) : g.body);
  if ('intone' in el.dataset) { const i = intonation(g.body); el.innerHTML = i && mode !== 'en' ? `<p class="la" lang="la"><span class="red">Ant.</span> ${signs(words(i)[0].replace(/[,;]$/, ''))}.</p>` : ''; return; }
  const en = [].concat(x.en || []);
  if (la.length !== en.length && la.length > 1 && !('hymn' in el.dataset)) la = [la.join(' ')];
  const count = Math.max(mode === 'en' ? 0 : la.length, mode === 'la' ? 0 : en.length); let o = '';
  for (let i = 0; i < count; i++) o += `<div class="pair stanza">${mode !== 'en' && la[i] ? `<p class="la" lang="la">${signs(la[i])}</p>` : ''}${mode !== 'la' && en[i] ? E(en[i], x.own) : ''}</div>`;
  el.innerHTML = o;
}
// a notated hymn: each stanza as a score, with its English
async function fillStanzas(el) {
  const g = await load(el.dataset.src), x = chantData[el.dataset.i], mode = textOf('hymn'), st = stanzas(g.body);
  if (st.length !== x.en.length) console.warn('Stanzas and English differ', el.dataset.src, st.length, x.en.length);
  el.innerHTML = st.map((b, i) => `<div class="stanza"><div class="chant" data-src="${el.dataset.src}" data-stanza="${i}"${i ? ' data-plain' : ''}></div>${mode !== 'la' && x.en[i] ? E(x.en[i], x.own) : ''}</div>`).join('');
}
let lastWidth = 0;
async function drawAll(me = run) {
  lastWidth = $('office').clientWidth; let k = 0;
  for (const el of document.querySelectorAll('.chant')) {
    if (me !== run) return;
    try {
      if ('verse' in el.dataset) draw(el, el.dataset.gabc, { width: lastWidth });
      else {
        const g = await load(el.dataset.src); let b = g.body; if (el.dataset.cut === 'alleluia') b = cutAlleluia(b);
        if (el.dataset.stanza) b = stanzas(b)[el.dataset.stanza];
        if ('intone' in el.dataset) { b = intonation(b); if (!b) { el.remove(); continue; } }
        const init = !('plain' in el.dataset) && g.header['initial-style'] !== '0'; draw(el, b, { width: lastWidth, initial: init, annotation: g.header.annotation });
      }
    } catch (e) { console.error(el.dataset.src || el.dataset.gabc, e); el.innerHTML = '<p class="draft">This chant could not be drawn.</p>'; }
    if (++k % 8 === 0) await new Promise(r => setTimeout(r));
  }
  document.documentElement.dataset.ready = run;
}
addEventListener('resize', () => { clearTimeout(drawAll.t); drawAll.t = setTimeout(() => { if (Math.abs($('office').clientWidth - lastWidth) > 4) drawAll(); }, 200); });

// ---------- controls ----------
const opts = (el, o) => { el.innerHTML = Object.entries(o).map(([v, t]) => `<option value="${v}">${esc(t)}</option>`).join(''); };
opts($('season'), SEASONS); opts($('feast'), FEASTS);
const toneOpts = { auto: 'Automatic', ...Object.fromEntries(Object.keys(TONES).map(t => [t, 'Tone ' + t])) }; opts($('psalmTone'), toneOpts); opts($('nuncTone'), toneOpts);
const long = d => d.toLocaleDateString('en-GB', { timeZone: 'UTC', weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });

function setDate(d) {
  date = d; auto = resolve(d); auto.eve = d.getUTCMonth() === 11 && d.getUTCDate() === 24; cur = { ...auto }; S.choice = {}; S.psalmTone = S.nuncTone = 'auto'; $('psalmTone').value = $('nuncTone').value = 'auto';
  $('date').value = iso(d); $('season').value = cur.season; $('feast').value = cur.feast; $('kind').value = cur.festal ? 'festal' : 'feria'; summary();
  const today = iso(d) === iso(tonight()); history.replaceState(null, '', today ? location.pathname : '#' + iso(d)); render();
}
function summary() {
  const parts = [`${long(date)}. ${SEASONS[cur.season]}${cur.feast !== 'none' ? ', ' + FEASTS[cur.feast] : ''}.`];
  if (cur.season !== auto.season || cur.feast !== auto.feast || cur.festal !== auto.festal) parts.push('You have changed what the kalendar gives for this date.');
  else if (cur.eastertideFeria) parts.push('The breviary gives this form for Saturdays and Sundays until the Ascension and does not name the weekdays; it is used here for them too.');
  $('summary').textContent = parts.join(' ');
}
const tonight = () => { const n = new Date(Date.now() - 3 * 36e5); return day(n.getFullYear(), n.getMonth() + 1, n.getDate()); }; // until 3 a.m. it is still last night's Compline
$('date').onchange = e => e.target.value && setDate(parse(e.target.value));
$('prev').onclick = () => setDate(add(date, -1)); $('next').onclick = () => setDate(add(date, 1)); $('today').onclick = () => setDate(tonight());
$('season').onchange = e => { const s = e.target.value; cur.season = s; cur.laus = s === auto.season ? auto.laus : ['lent1', 'lent3', 'passion', 'triduum'].includes(s); cur.lentenFeria = ['lent1', 'lent3', 'passion'].includes(s) && !cur.festal;
  cur.prosit = ['easterweek', 'lowsunday', 'ascension'].includes(s); cur.corde = cur.eve = cur.sapientia = false;
  cur.memorial = s === auto.season ? auto.memorial : { advent: 'ne-timeas', christmas: 'nesciens-mater', epiphany: 'nesciens-mater', easterweek: 'regina-caeli', lowsunday: 'regina-caeli', ascension: 'regina-caeli', pentecost: 'regina-caeli' }[s] || Object.keys(O.MEMORIALS).slice(4, 11)[cur.weekday];
  S.choice = {}; summary(); render(); };
$('feast').onchange = e => { cur.feast = e.target.value; S.choice = {}; summary(); render(); };
$('kind').onchange = e => { cur.festal = e.target.value === 'festal'; cur.lentenFeria = cur.festal ? false : ['lent1', 'lent3', 'passion'].includes(cur.season) || auto.lentenFeria; S.choice = {}; summary(); render(); };
$('officiant').value = S.officiant; $('officiant').onchange = e => { S.officiant = e.target.value; store.set('officiant', S.officiant); render(); };
$('office').addEventListener('change', e => { const c = e.target.dataset.choice; if (!c) return; S.choice[c] = e.target.value; const y = e.target.getBoundingClientRect().top; render().then(() => { const el = document.querySelector(`[data-choice=${c}]`); el && scrollBy(0, el.getBoundingClientRect().top - y); el?.focus({ preventScroll: true }); }); });

const NOT = { t: ['text', 'Plain text'], p: ['pointed', 'Pointed'], 1: ['first', 'First verse notated'], f: ['full', 'Fully notated'] };
$('nav').innerHTML = SECTIONS.map(([id, t, m]) => `<li data-sec="${id}"><a href="#s-${id}">${t}</a><span>${m.length > 1 ? `<select data-not="${id}" aria-label="${t}: notation">${[...m].map(k => `<option value="${NOT[k][0]}">${NOT[k][1]}</option>`).join('')}</select>` : ''}<select data-text="${id}" aria-label="${t}: language"><option value="la">Latin</option><option value="both">Both</option><option value="en">English</option></select></span></li>`).join('');
$('nav').addEventListener('click', e => { if (e.target.tagName !== 'A') return; e.preventDefault(); if (innerWidth < 1100) toggle(false); document.querySelector(e.target.getAttribute('href'))?.scrollIntoView({ behavior: 'smooth' }); });
$('nav').addEventListener('change', e => { const { not, text } = e.target.dataset; if (not) { delete S.notBy[not]; if (showing(not) !== e.target.value) S.notBy[not] = e.target.value; store.set('notBy', S.notBy); } if (text) { S.textBy[text] = e.target.value; store.set('textBy', S.textBy); } render(); });
function syncPanel() {
  for (const li of $('nav').children) { const id = li.dataset.sec; li.hidden = !$('s-' + id); const a = li.querySelector('[data-not]'); if (a) a.value = showing(id); li.querySelector('[data-text]').value = textOf(id); }
  $('textMode').value = Object.values(S.textBy).some(v => v !== S.text) ? 'mixed' : S.text; $('allNotation').value = Object.keys(S.notBy).length ? 'mixed' : S.notation;
}
$('textMode').onchange = e => { S.text = e.target.value; S.textBy = {}; store.set('text', S.text); store.set('textBy', {}); render(); };
$('allNotation').onchange = e => { S.notation = e.target.value; S.notBy = {}; store.set('notation', S.notation); store.set('notBy', {}); render(); };
$('verses').value = S.verses; $('verses').onchange = e => { S.verses = e.target.value; store.set('verses', S.verses); render(); };
$('psalmTone').onchange = e => { S.psalmTone = e.target.value; render(); }; $('nuncTone').onchange = e => { S.nuncTone = e.target.value; render(); };
const dark = matchMedia('(prefers-color-scheme: dark)'), applyTheme = () => { let t = 'auto'; try { t = localStorage.getItem('theme') || 'auto'; } catch {} $('theme').value = t; document.documentElement.dataset.theme = t === 'auto' ? (dark.matches ? 'dark' : 'light') : t; };
applyTheme(); $('theme').onchange = e => { try { localStorage.setItem('theme', e.target.value); } catch {} applyTheme(); }; dark.addEventListener('change', applyTheme);
function toggle(open = $('panel').hidden) { $('panel').hidden = !open; $('gear').setAttribute('aria-expanded', open); $('gear').textContent = open ? 'Close' : 'Settings'; }
$('gear').onclick = () => toggle(); document.addEventListener('keydown', e => e.key === 'Escape' && toggle(false));

addEventListener('hashchange', () => { const m = location.hash.match(/^#(\d{4}-\d\d-\d\d)$/); if (m && m[1] !== iso(date)) setDate(parse(m[1])); });
const m = location.hash.match(/^#(\d{4}-\d\d-\d\d)$/); setDate(m ? parse(m[1]) : tonight());
if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('sw.js').catch(() => 0);
