// Plays a chant with a plain organ-like tone. Every note has the same length, with a rest at the bars,
// since the book takes no rhythmic signs from Solesmes.
import { getScore } from './chant.js';
const exsurge = window.exsurge;
let audio, out, wave, playing = null, tempo = +(localStorage.getItem('tempo') || 150);
const pitchOf = new Map();  // one transposition for each group of chants
const NAMES = ['C', 'C♯', 'D', 'E♭', 'E', 'F', 'F♯', 'G', 'A♭', 'A', 'B♭', 'B'];
const nameOf = p => NAMES[((p % 12) + 12) % 12] + Math.floor(p / 12);

function sound() {
  if (!audio) {
    audio = new (window.AudioContext || window.webkitAudioContext)();
    wave = audio.createPeriodicWave(new Float32Array([0, 1, .06, .25, .03, .1, .01, .04]), new Float32Array(8));
    out = audio.createGain(); out.gain.value = .5; const lp = audio.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 2000;
    const len = 2.5 * audio.sampleRate | 0, buf = audio.createBuffer(2, len, audio.sampleRate);
    for (let c = 0; c < 2; c++) { const d = buf.getChannelData(c); for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len) ** 4; }
    const rv = audio.createConvolver(), wet = audio.createGain(); rv.buffer = buf; wet.gain.value = .3;
    out.connect(lp); lp.connect(audio.destination); lp.connect(rv); rv.connect(wet); wet.connect(audio.destination);
    if (navigator.audioSession) navigator.audioSession.type = 'playback';
  }
  if (audio.state === 'suspended') audio.resume();
}
function note(p, at, len) {
  const o = audio.createOscillator(), g = audio.createGain(); o.setPeriodicWave(wave); o.frequency.value = 440 * 2 ** ((p - 57) / 12);
  g.gain.setValueAtTime(0, at); g.gain.linearRampToValueAtTime(.5, at + .03); g.gain.setValueAtTime(.5, at + len - .03); g.gain.linearRampToValueAtTime(0, at + len + .05);
  o.connect(g); g.connect(out); o.start(at); o.stop(at + len + .1); return { o, g };
}
const notesOf = score => score.notations.flatMap(n => n.notes ? n.notes : [n]).filter(n => !n.isAccidental && (n.constructor === exsurge.Note || n.isDivider));
const sounding = score => notesOf(score).filter(n => n.constructor === exsurge.Note);
const groupOf = svg => svg.closest('[data-pitch-group]') || svg.closest('.chant');
function pitch(svg) {
  const g = groupOf(svg), ps = [...g.querySelectorAll('.chant svg')].concat(svg).map(getScore).filter(Boolean).flatMap(s => sounding(s).map(n => n.pitch.toInt()));
  const lo = Math.min(...ps), hi = Math.max(...ps), key = g.dataset.pitchGroup || g.dataset.src || 'x';
  if (!pitchOf.has(key)) pitchOf.set(key, 55 - Math.floor((lo + hi) / 2));
  return { key, lo, hi };
}
const bar = document.createElement('div'); bar.id = 'player'; bar.className = 'noprint'; bar.hidden = true;
bar.innerHTML = '<button data-a="toggle"></button><button data-a="step" aria-label="Next note">Step</button><button data-a="slower" aria-label="Slower">−</button><span class="tempo"></span><button data-a="faster" aria-label="Faster">+</button><button data-a="stop">Stop</button>';
document.body.append(bar);
const show = () => { bar.hidden = !playing; bar.querySelector('.tempo').textContent = `${tempo} notes a minute`; bar.querySelector('[data-a=toggle]').textContent = playing?.timer ? 'Pause' : 'Play'; };
function light(n) {
  playing?.lit?.forEach(e => e.classList.remove('on')); if (!playing) return; playing.lit = [];
  let el = n?.svgNode; if (!el) return; if (el.href?.baseVal === '#None' && el.previousSibling) el = el.previousSibling;
  el.classList.add('on'); playing.lit.push(el);
  const t = el.parentNode?.parentNode?.querySelector?.('text'); if (t) { t.classList.add('on'); playing.lit.push(t); }
  const r = el.getBoundingClientRect(); if (r.bottom > innerHeight - 90 || r.top < 60) scrollBy({ top: r.top - innerHeight / 3, behavior: 'smooth' });
}
function next(step) {
  if (!playing) return; clearTimeout(playing.timer); playing.timer = null;
  const beat = 60 / tempo, n = playing.notes[playing.i++];
  if (!n || !playing.svg.isConnected) return stop();
  let len = beat;
  if (n.isDivider) { const c = n.constructor; len = c === exsurge.QuarterBar || c === exsurge.Virgula ? 0 : c === exsurge.FullBar || c === exsurge.DoubleBar ? beat * 2 : beat; light(null); }
  else { playing.voice = note(n.pitch.toInt() + pitchOf.get(playing.key), audio.currentTime + .02, len); light(n); }
  if (!step) playing.timer = setTimeout(next, len * 1000); show();
}
export function stop() { if (!playing) return; clearTimeout(playing.timer); playing.lit?.forEach(e => e.classList.remove('on')); playing = null; show(); }
export function play(svg) { stop(); sound(); const s = getScore(svg); if (!s) return; playing = { svg, key: pitch(svg).key, notes: notesOf(s), i: 0 }; next(); }
bar.addEventListener('click', e => {
  const a = e.target.dataset.a; if (!a || !playing) return;
  if (a === 'stop') return stop();
  if (a === 'toggle') { if (playing.timer) { clearTimeout(playing.timer); playing.timer = null; } else next(); }
  if (a === 'step') { clearTimeout(playing.timer); next(true); }
  if (a === 'slower' || a === 'faster') { tempo = Math.max(40, Math.min(320, tempo + (a === 'faster' ? 10 : -10))); try { localStorage.setItem('tempo', tempo); } catch {} }
  show();
});

const menu = document.createElement('div'); menu.id = 'pitchmenu'; menu.className = 'noprint'; menu.hidden = true; document.body.append(menu);
function openMenu(svg, x, y) {
  const s = getScore(svg), first = sounding(s)[0]; if (!first) return; const g = pitch(svg);
  const fill = () => { const t = pitchOf.get(g.key);
    menu.innerHTML = `<button data-m="play" class="main">Play</button><div class="row"><button data-m="down" aria-label="Lower">−</button><button data-m="hear">Start on ${nameOf(first.pitch.toInt() + t)}</button><button data-m="up" aria-label="Higher">+</button></div><p>Range ${nameOf(g.lo + t)} to ${nameOf(g.hi + t)}. Do is ${NAMES[((t % 12) + 12) % 12]}.</p>`; };
  fill(); menu.hidden = false; const w = menu.offsetWidth;
  menu.style.left = Math.max(8, Math.min(x - w / 2, document.documentElement.clientWidth - w - 8)) + scrollX + 'px'; menu.style.top = y + 14 + scrollY + 'px';
  menu.onclick = e => { e.stopPropagation(); const m = e.target.dataset.m; if (!m) return;
    if (m === 'play') { menu.hidden = true; play(svg); }
    if (m === 'up' || m === 'down') { pitchOf.set(g.key, pitchOf.get(g.key) + (m === 'up' ? 1 : -1)); fill(); }
    if (m === 'hear') { sound(); note(first.pitch.toInt() + pitchOf.get(g.key), audio.currentTime + .02, 1.5); } };
}
document.addEventListener('click', e => {
  const svg = e.target.closest?.('.chant svg'); menu.hidden = true; if (!svg) return;
  openMenu(svg, e.clientX, e.clientY);
});
document.addEventListener('keydown', e => { if (e.key === 'Escape') { menu.hidden = true; stop(); } });
