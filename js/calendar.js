// When each form of Nidaros Compline is said. Dates are the evening on which Compline is prayed,
// so anything that starts at first Vespers starts the evening before.
export const day = (y, m, d) => new Date(Date.UTC(y, m - 1, d));
export const add = (d, n) => new Date(d.getTime() + n * 864e5);
export const iso = d => d.toISOString().slice(0, 10);
export const parse = s => { const [y, m, d] = s.split('-').map(Number); return day(y, m, d); };
const diff = (a, b) => Math.round((a - b) / 864e5);

export function easter(y) { // Gregorian
  const a = y % 19, b = Math.floor(y / 100), c = y % 100, d = b >> 2, e = b % 4,
    f = Math.floor((b + 8) / 25), g = Math.floor((b - f + 1) / 3), h = (19 * a + b - d - g + 15) % 30,
    i = c >> 2, k = c % 4, l = (32 + 2 * e + 2 * i - h - k) % 7, m = Math.floor((a + 11 * h + 22 * l) / 451),
    n = h + l - 7 * m + 114;
  return day(y, Math.floor(n / 31), n % 31 + 1);
}
export function adventSunday(y) { // the Sunday nearest St Andrew
  const n = day(y, 11, 27); return add(n, (7 - n.getUTCDay()) % 7);
}

export const SEASONS = {
  psalter: 'Through the year', advent: 'Advent', christmas: 'Christmas', epiphany: 'Epiphany and its octave',
  lent1: 'Lent, first two weeks', lent3: 'Lent, from the third Sunday', passion: 'Passiontide',
  triduum: 'Maundy Thursday and Good Friday', vigil: 'The Paschal Vigil', easterweek: 'Easter Week',
  lowsunday: 'Eastertide, from Low Sunday', ascension: 'Ascensiontide', pentecost: 'Pentecost and its week'
};
export const FEASTS = {
  none: 'No proper feast', trinity: 'Trinity Sunday', corpus: 'Corpus Christi', purification: 'Purification of Our Lady',
  annunciation: 'Annunciation', cross: 'Finding of the Holy Cross', john: 'Nativity of St John the Baptist',
  bvm: 'Conception, Visitation or Nativity of Our Lady', assumption: 'Assumption of Our Lady', michael: 'St Michael the Archangel'
};
const FIXED = [['purification', 2, 2], ['annunciation', 3, 25], ['cross', 5, 3], ['john', 6, 24], ['bvm', 7, 2],
  ['assumption', 8, 15], ['bvm', 9, 8], ['michael', 9, 29], ['bvm', 12, 8]];
// feasts marked "Summum" in the kalendar that fall while the memorial varies by weekday
const HIGHEST = ['3-25', '6-24', '7-2', '7-29', '8-15', '11-1'];
const ADVENT_EVES = ['11-29', '12-5', '12-7'];   // the eves of St Andrew, St Nicholas and the Conception

export function resolve(date) {
  const y = date.getUTCFullYear(), m = date.getUTCMonth() + 1, d = date.getUTCDate(), wd = date.getUTCDay();
  const e = diff(date, easter(y)), md = m * 100 + d, adv = diff(date, adventSunday(y)), mdKey = x => `${x.getUTCMonth() + 1}-${x.getUTCDate()}`;
  let season = 'psalter';
  if (md >= 1224 || md <= 104) season = 'christmas';
  else if (md <= 113) season = 'epiphany';
  else if (adv >= -1) season = 'advent';
  else if (e >= -43 && e <= -30) season = 'lent1';
  else if (e >= -29 && e <= -16) season = 'lent3';
  else if (e >= -15 && e <= -4) season = 'passion';
  else if (e === -3 || e === -2) season = 'triduum';
  else if (e === -1) season = 'vigil';
  else if (e >= 0 && e <= 5) season = 'easterweek';
  else if (e >= 6 && e <= 37) season = 'lowsunday';
  else if (e >= 38 && e <= 47) season = 'ascension';
  else if (e >= 48 && e <= 54) season = 'pentecost';

  let feast = 'none';
  if (e === 55 || e === 56) feast = 'trinity';
  else if ([59, 60, 62, 63].includes(e)) feast = 'corpus';
  if (!['triduum', 'vigil', 'easterweek', 'pentecost'].includes(season))
    for (const [f, fm, fd] of FIXED) { const n = diff(day(y, fm, fd), date); if (n === 0 || n === 1) feast = f; }

  // Lent proper adds the two psalms on ferias from Ash Wednesday to the Wednesday of Holy Week
  const lentenFeria = e >= -46 && e <= -4 && wd !== 0 && wd !== 6;
  const festal = wd === 0 || wd === 6 || feast !== 'none' || ['christmas', 'epiphany', 'easterweek', 'pentecost'].includes(season);

  // Memorial of Our Lady
  let memorial;
  const tomorrow = mdKey(add(date, 1));
  if (['triduum', 'vigil'].includes(season)) memorial = 'none';
  else if (md >= 1217 && md <= 1223) memorial = 'o-virgo-virginum';
  else if (season === 'advent') memorial = wd === 6 || ADVENT_EVES.includes(mdKey(date)) ? 'de-te-virgo' : 'ne-timeas';
  else if (md >= 1224 || md <= 202) memorial = 'nesciens-mater';
  else if (e >= 0 && e <= 55) memorial = 'regina-caeli';
  else if (HIGHEST.includes(tomorrow) && wd !== 6) memorial = 'alma-redemptoris-mater';
  else memorial = ['ave-regina-caelorum', 'sub-tuum-praesidium', 'o-florens-rosa', 'rogamus-te', 'ave-stella-matutina', 'mundi-domina', 'salve-regina'][wd];

  return {
    season, feast, lentenFeria, festal, memorial, weekday: wd,
    prosit: e >= 0 && e <= 47,              // the paschal versicle and prayer stop at the Whitsun vigil
    laus: e >= -64 && e <= 5,               // from first Vespers of Septuagesima until Low Sunday
    corde: ['12-25', '1-1'].includes(mdKey(date)),
    eastertideFeria: season === 'lowsunday' && wd !== 0 && wd !== 6,
    sapientia: md >= 1217 && md <= 1223
  };
}
