// Loads chant files from gabc/ and draws them with exsurge.
const exsurge = window.exsurge, cache = new Map();
export function load(src) {
  if (!cache.has(src)) cache.set(src, fetch(`gabc/${src}.gabc`).then(r => { if (!r.ok) throw Error(`${src}: ${r.status}`); return r.text(); }).then(parse));
  return cache.get(src);
}
export function parse(text) {
  text = text.replace(/^\uFEFF/, '').replace(/\r/g, '');
  const i = text.search(/^%%\s*$/m), head = i < 0 ? '' : text.slice(0, i), body = i < 0 ? text : text.slice(i).replace(/^%%\s*\n?/, '');
  const header = { annotation: [] };
  for (const l of head.split('\n')) { const m = l.match(/^([\w-]+):\s*(.*?);?\s*$/); if (m) m[1] === 'annotation' ? header.annotation.push(m[2]) : header[m[1]] = m[2]; }
  return { header, body: body.split('\n').filter(l => !l.startsWith('%')).join('\n').trim() };
}
const special = s => s.normalize('NFD').replace(/(?<=[aeiouyæœAEIOUÆŒ])\u0301/g, '').normalize('NFC').replace(/<v>\\greheightstar<\/v>/g, '*').replace(/<sp>'ae<\/sp>/g, 'æ').replace(/<sp>'oe<\/sp>/g, 'œ').replace(/\s*\u00AD\(\)/g, '').replace(/\u00AD/g, '').replace(/<nlba>|<\/nlba>/g, '');

// the words of a chant, as stanzas (hymns number theirs)
export function words(body) {
  const t = special(body).replace(/<i>(Ps|Flex)\.?:?<\/i>/g, '').replace(/<i>([℣℟]\.)<\/i>/g, ' $1 ').replace(/<i>(i+)\.<\/i>/g, ' $1. ')
    .replace(/\([^)]*\)/g, '').replace(/<[^>]*>|[{}†‡]/g, '').replace(/\*/g, ' ').replace(/\s*\n\s*\n\s*/g, ' ¶ ').replace(/\s+/g, ' ')
    .replace(/([a-zæœ])- ?e- ?/g, '$1e').replace(/\bCH(?=ri)/g, 'Ch').replace(/\bVIr/g, 'Vir').replace(/\s+([,;.:?!])/g, '$1').trim();
  const out = t.split(/\s*(?:¶\s*(?:\d+\.\s*)?|(?<!\w)\d+\.\s*)/).filter(Boolean);
  const amen = out.length > 1 && /^Amen\.?$/.test(out.at(-1)); if (amen) { out.pop(); out[out.length - 1] += ' Amen.'; }
  return out.map(s => s.trim());
}
// up to the asterisk: how the antiphon is begun before its psalm
export function intonation(body) {
  const b = special(body);
  // these two have no asterisk; the book begins them with one word and with two
  const m = b.match(/^[\s\S]*?Mi\(g\)se\(g\)re\(hv\)re\(gf\)/) || b.match(/^[\s\S]*?Sal\(e\)va\(fh\) nos\(hv\)/); if (m) return m[0] + ' (::)';
  const i = b.search(/\s?\*(?:\(|\s|[a-z])/);
  return i < 0 ? null : b.slice(0, i).trimEnd() + ' (::)';
}
function toExsurge(body) {
  return special(body).replace(/(\p{L})\(([^()]*)\)([.,;:?!])/gu, '$1$3($2)')
    .replace(/<i>([℣℟])\.<\/i>/g, (_, c) => c === '℣' ? 'V/.' : 'R/.').replace(/℣\.?/g, 'V/.').replace(/℟\.?/g, 'R/.')
    .replace(/<\/?b>/g, '*').replace(/<\/?i>/g, '_').replace(/<[^>]*>/g, '')
    .replace(/^((?:\([cf]b?[1-4]\)\s*)?)([A-Z])([A-Z])/, (_, c, a, b) => c + a + b.toLowerCase())
    .replace(/(^|\s|\))(\d+\.)(?=\s?\S)/g, '$1^$2^');
}
const scoreOf = new WeakMap();
export const getScore = svg => scoreOf.get(svg);
function context() {
  const c = new exsurge.ChantContext(exsurge.TextMeasuringStrategy.Canvas);
  c.setGlyphScaling(1 / 16);
  c.textColor = c.staffLineColor = c.neumeLineColor = c.dividerLineColor = 'currentColor';   // so the theme can change without a redraw
  c.negativeFillColor = 'var(--paper)';
  c.setFont("'EB Garamond', serif", 22);
  c.textStyles.dropCap.size = 62; c.textStyles.annotation.size = 14; c.textStyles.annotation.color = 'var(--red)';
  c.minLyricWordSpacing *= .7; c.accidentalSpaceMultiplier = 1.5; c.minSpaceAboveStaff = 1; c.spaceBetweenSystems = 0;
  c.lineBreaking = 'optimal'; c.minSyllablesLastLine = 2; c.minNotesLastLine = 4;
  c.specialCharProperties['font-family'] = "'Versiculum'"; c.specialCharProperties['font-weight'] = '400';
  const text = c.specialCharText; c.specialCharText = ch => text(ch).toLowerCase();
  c.setRubricColor('var(--red)');
  return c;
}
// a hymn as one score for each stanza, so that each can have its English beneath it
export function stanzas(body) {
  const clef = body.match(/\([cf]b?[1-4]\)/)[0], out = [];
  for (const part of body.split(/\n\s*\n|(?<=\))\s*(?=\d+\.)/)) {
    let t = part.trim().replace(/^(\d+\.)\s*\(::\)/, '$1'); if (!t) continue;
    if (/^A\(/.test(t)) { out[out.length - 1] += ' ' + t; continue; }
    if (!/^\([cf]/.test(t)) t = clef + ' ' + t; if (!/::\)$/.test(t)) t += ' (::)';
    out.push(t);
  }
  return out;
}
export function draw(el, body, { annotation, initial, width } = {}) {
  const ctxt = context(), mappings = exsurge.Gabc.createMappingsFromSource(ctxt, toExsurge(body));
  const score = new exsurge.ChantScore(ctxt, mappings, !!initial);
  const ann = (annotation || []).filter(Boolean);
  if (initial && ann.length > 1) score.annotation = new exsurge.Annotations(ctxt, ...ann.slice(0, 2)); else if (initial && ann.length) score.annotation = new exsurge.Annotation(ctxt, ann[0]);
  const w = Math.max(240, Math.min(width || el.clientWidth || 600, 660));
  score.performLayout(ctxt); score.layoutChantLines(ctxt, w);
  const svg = score.createSvgNode(ctxt), h = +svg.getAttribute('height'), sw = Math.max(w, +svg.getAttribute('width') || 0);
  if (!svg.getAttribute('viewBox')) svg.setAttribute('viewBox', `0 0 ${sw} ${h}`);
  svg.setAttribute('width', '100%'); svg.removeAttribute('height'); svg.style.height = 'auto'; svg.setAttribute('lang', 'la'); svg.setAttribute('role', 'img');
  svg.setAttribute('aria-label', words(body.replace(/[*_^]/g, '')).join(' '));   // without the bold and italic marks
  el.replaceChildren(svg); scoreOf.set(svg, score); return score;
}
