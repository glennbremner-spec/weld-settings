(() => {
'use strict';
const C = Calc, VERSION = '1.0', KEY = 'fuelcalc.v1', $ = s => document.querySelector(s);
const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const newTrack = name => ({ name, lap: null, burn: null, pre: 4, form: 170, formKg: 1.5, pit: 90, cool: 1 });
const fresh = () => ({ v: 1, tab: 'race', unit: 'kg', dash: 'L', cur: 0,
  set: { clock: 58, plus: 1, min: 2, density: 0.75, tank: null, coll: null },
  tracks: [newTrack('My track')],
  race: { spare: 1 }, two: { from: null, to: null, laps: null }, prac: { kind: 'practice', laps: 20, mins: 60, warm: 1, spare: 1, have: null },
  live: { start: null, used: null, left: null, stop: true },
  chk: { name: '', fuelIn: null, out: null, drained: true, coll: null, car: null }, log: [] });

/* ---------- saved data. Everything stays in this browser ---------- */
let S = fresh();
function clean(d) {     // keeps only what the page knows, so an odd file cannot break it
  const f = fresh(), num = (x, k) => typeof x === 'number' && isFinite(x) ? x : k, o = d && typeof d === 'object' ? d : {};
  const pick = (a, b) => Object.fromEntries(Object.entries(b).map(([k, v]) => [k, typeof v === 'string' ? String(a?.[k] ?? v).slice(0, 80) : typeof v === 'boolean' ? !!(a?.[k] ?? v) : num(a?.[k], v)]));
  const tracks = Array.isArray(o.tracks) && o.tracks.length ? o.tracks.slice(0, 60).map(t => pick(t, newTrack('Track'))) : f.tracks;
  return { v: 1, tab: TABS.some(t => t[0] === o.tab) ? o.tab : 'race', unit: o.unit === 'L' ? 'L' : 'kg', dash: o.dash === 'kg' ? 'kg' : 'L', cur: Math.min(Math.max(0, num(o.cur, 0) | 0), tracks.length - 1),
    set: pick(o.set, f.set), tracks, race: pick(o.race, f.race), two: pick(o.two, f.two), prac: pick(o.prac, f.prac), live: pick(o.live, f.live), chk: pick(o.chk, f.chk),
    log: Array.isArray(o.log) ? o.log.slice(0, 500).map(x => pick(x, f.chk)) : [] };
}
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch { /* private window: works, just not remembered */ } };
const TABS = [['race', 'Race'], ['prac', 'Practice', ' and qualifying'], ['live', 'Live', ' race check'], ['chk', 'Weigh-out'], ['set', 'Set-up']];
try { const j = localStorage.getItem(KEY); if (j) S = clean(JSON.parse(j)); } catch { /* start fresh */ }

const tr = () => S.tracks[S.cur], den = () => S.set.density || 0.75;
const get = p => { const [a, b] = p.split('.'); return a === 'track' ? tr()[b] : S[a][b]; };
const put = (p, v) => { const [a, b] = p.split('.'); if (a === 'track') tr()[b] = v; else S[a][b] = v; };
const f1 = (x, d = 1) => C.ok(x) ? (C.r(x, d) || 0).toFixed(d) : '';
const kg = x => f1(x) + ' kg', L = x => f1(x / den()) + ' L';
const laps = n => n + (n === 1 ? ' lap' : ' laps');

/* ---------- inputs ---------- */
// type: num (plain), fuel (kg in store), time (lap time), clock (minutes:seconds)
// fuel is typed in kg off the scales, in S.unit for fuel per lap, or in S.dash for what the car shows
const unitOf = w => w === 'unit' ? S.unit : w === 'dash' ? S.dash : 'kg';
function show(type, v, d, w) {
  if (v == null) return '';
  if (type === 'time') return C.fmtTime(v, 1);
  if (type === 'clock') return C.fmtTime(v, 0);
  return String(C.r(type === 'fuel' && unitOf(w) === 'L' ? v / den() : v, d));
}
function read(type, s, w) {
  if (type === 'time') return C.parseTime(s); if (type === 'clock') return C.parseTime(s, true);
  s = s.trim().replace(',', '.'); if (!/^\d*\.?\d+$|^\d+\.$/.test(s)) return null;
  return type === 'fuel' && unitOf(w) === 'L' ? +s * den() : +s;
}
const field = (p, label, { u = '', type = 'num', step = 1, d = 2, hint = '', ph = '', w = 'kg' } = {}) => {
  const id = p.replace('.', '-'); if (type === 'fuel') u = unitOf(w);
  return `<div class="f"><label for="${id}">${label}</label><div class="num"><button type="button" data-step="${-step}" data-for="${id}" aria-label="Less: ${esc(label)}">−</button><input id="${id}" data-p="${p}" data-type="${type}" data-d="${d}" data-w="${w}" inputmode="${type === 'time' || type === 'clock' ? 'text' : 'decimal'}" autocomplete="off" placeholder="${ph}" value="${esc(show(type, get(p), d, w))}"${hint ? ` aria-describedby="${id}-h"` : ''}>${u ? `<span class="u">${u}</span>` : ''}<button type="button" data-step="${step}" data-for="${id}" aria-label="More: ${esc(label)}">+</button></div>${hint ? `<p class="hint" id="${id}-h">${hint}</p>` : ''}</div>`;
};
const text = (p, label, ph = '') => `<div class="f"><label for="${p.replace('.', '-')}">${label}</label><input class="t" type="text" id="${p.replace('.', '-')}" data-p="${p}" data-type="text" maxlength="60" autocomplete="off" placeholder="${ph}" value="${esc(get(p))}"></div>`;
const tick = (p, label) => `<label class="ck"><input type="checkbox" data-p="${p}" data-type="tick"${get(p) ? ' checked' : ''}>${label}</label>`;
const seg = (act, now, opts, cls = '') => `<span class="seg ${cls}" role="group">${opts.map(([v, t]) => `<button type="button" data-act="${act}" data-v="${v}" aria-pressed="${v === now}">${t}</button>`).join('')}</span>`;
const units = () => `<div class="row"><span class="lab">Fuel per lap in</span>${seg('unit', S.unit, [['kg', 'kg'], ['L', 'litres']])}</div>`;
const dash = () => `<div class="row"><span class="lab">The car shows</span>${seg('dash', S.dash, [['L', 'litres'], ['kg', 'kg']])}</div>`;
const trackPick = () => `<div class="f"><label for="trk">Track</label><select id="trk" data-act="track">${S.tracks.map((t, i) => `<option value="${i}"${i === S.cur ? ' selected' : ''}>${esc(t.name)}</option>`).join('')}<option value="new">Add a track</option></select></div>`;

/* ---------- output pieces ---------- */
const NAMES = { pre: 'Warm-up and lap to the grid', form: 'Formation lap', race: 'Race laps', cool: 'Cool-down lap', min: 'Fuel sample, has to be left in', spare: 'Spare' };
function load(parts, n, total) {
  const keys = Object.keys(parts).filter(k => parts[k] > 0);
  return `<div class="load" aria-hidden="true">${keys.map(k => { const w = 100 * parts[k] / total;
    const ticks = k === 'race' && n > 1 && n < 400 ? `<svg viewBox="0 0 ${n} 1" preserveAspectRatio="none"><path d="${Array.from({ length: n - 1 }, (_, i) => `M${i + 1} 0V1`).join('')}" stroke="#f6c722" stroke-width="1.5" vector-effect="non-scaling-stroke"/></svg>` : '';
    return `<i class="c-${k}" style="width:${w}%">${ticks}</i>`; }).join('')}</div>`;
}
const key = (parts, names, total) => `<ul class="key">${Object.keys(parts).filter(k => parts[k] > 0).map(k => `<li><i class="c-${k}"></i><span>${names[k]}</span><b>${kg(parts[k])}</b></li>`).join('')}<li class="tot"><span></span><span>Put in</span><b>${kg(total)}</b></li></ul>`;
const label = (say, big, unit, sub, extra = '', bad = false) => `<div class="label${bad ? ' bad' : ''}${big === '– –' ? ' empty' : ''}"><p class="say">${say}</p><p class="big">${big}<small>${unit}</small></p><p class="sub">${sub}</p>${extra}</div><!--more-->`;
const facts = a => { a = a.filter(Boolean); return a.length ? `<div class="facts">${a.map(x => Array.isArray(x) ? `<p class="w">${x[0]}</p>` : `<p>${x}</p>`).join('')}</div>` : ''; };
const waiting = t => label('Put in', '– –', 'kg', t);
const tankCheck = t => S.set.tank && t / den() > S.set.tank ? [`That is ${L(t)}, more than the ${S.set.tank} L tank holds.`] : null;

const twoOut = () => { const { from, to, laps: n } = S.two, b = C.perLap(from, to, n);
  return b == null ? (C.ok(from, to, n) ? '<p class="hint">The later reading has to be higher than the first one.</p>' : '') : `<p class="got"><b>${f1(b, 2)} kg</b> a lap (${f1(b / den(), 2)} L) <button class="b" type="button" data-act="usetwo">Use this</button></p>`; };

/* ---------- pages ---------- */
const P = {
  race: {
    in: () => trackPick() + units() + field('track.lap', 'Average race lap', { type: 'time', step: .1, ph: '1:30.0', hint: 'Average over the race and both drivers, not your best lap.' })
      + field('track.burn', 'Fuel per lap', { type: 'fuel', w: 'unit', step: .01, ph: S.unit === 'L' ? '2.10' : '1.60', hint: 'Average of both drivers. Last-lap fuel can read wrong after an out lap.' })
      + `<details data-k="two"${S.open === 'two' ? ' open' : ''}><summary>Work out fuel per lap from the dash</summary><div class="in">${dash()}<div class="two">${field('two.from', 'Fuel used, first reading', { type: 'fuel', w: 'dash', step: 1, d: 1 })}${field('two.to', 'Fuel used, later reading', { type: 'fuel', w: 'dash', step: 1, d: 1 })}</div>${field('two.laps', 'Laps between them', { step: 1, d: 0, hint: 'Read stint fuel as the car crosses the line, on flying laps.' })}<div id="two">${twoOut()}</div></div></details>`
      + field('race.spare', 'Spare laps', { step: .5 })
      + `<details data-k="rest"${S.open === 'rest' ? ' open' : ''}><summary>Fuel and time outside the race laps</summary><div class="in">`
      + `<div class="two">${field('track.pre', 'Warm-up and lap to the grid', { type: 'fuel', step: .1 })}${field('track.formKg', 'Formation lap fuel', { type: 'fuel', step: .1 })}${field('track.cool', 'Cool-down lap', { type: 'fuel', step: .1 })}${field('track.form', 'Formation lap time', { u: 's', step: 5, d: 0 })}</div>`
      + field('track.pit', 'Time lost in the pit stop', { u: 's', step: 5, d: 0, hint: 'In lap plus out lap, less two normal laps.' }) + '</div></details>',
    calc: () => C.raceFuel({ clockMin: S.set.clock, plusLaps: S.set.plus, form: tr().form, formKg: tr().formKg, pit: tr().pit, lap: tr().lap, burn: tr().burn, pre: tr().pre, cool: tr().cool, min: S.set.min, spare: S.race.spare }),
    out: () => {
      const o = P.race.calc(); if (!o) return waiting('Type in your average race lap and fuel per lap, or load your data file in Set-up.');
      return label('Put in', f1(o.total), 'kg', `${L(o.total)} including the collector. ${laps(o.laps)} of racing, all green.`, load(o.parts, o.laps, o.total))
        + key(o.parts, { ...NAMES, race: `Race laps, ${o.laps} at ${show('fuel', tr().burn, 2, 'unit')} ${S.unit}`, spare: `Spare, ${laps(S.race.spare)}` }, o.total)
        + facts([tankCheck(o.total), `The dash should read about ${L(o.usedAtFlag)} (${kg(o.usedAtFlag)}) used at the flag.`,
          `You should drain about ${kg(o.left - o.parts.cool)} afterwards, tank and collector together.`,
          `It becomes ${laps(o.laps + 1)} if your average drops under ${C.fmtTime(o.oneMoreUnder)}. ${S.race.spare >= 1 ? 'Your spare covers that.' : 'Your spare does not cover that.'}`])
        + `<div><button class="b" type="button" data-act="copy">Copy as a message</button> <button class="b" type="button" data-act="uselive">Use in the race</button></div>`;
    }
  },
  prac: {
    in: () => trackPick() + units() + `<div class="f"><span class="lab">Session</span>${seg('kind', S.prac.kind, [['practice', 'Practice or test'], ['qualifying', 'Qualifying']], 'wide')}</div>`
      + field('prac.laps', 'Laps planned', { step: 1, d: 0, hint: 'Count out laps and in laps too.' }) + field('track.burn', 'Fuel per lap', { type: 'fuel', w: 'unit', step: .01, ph: S.unit === 'L' ? '2.10' : '1.60' })
      + field('prac.spare', 'Spare laps', { step: .5 }) + field('prac.warm', 'Warm-up', { type: 'fuel', step: .1, hint: 'Engine running in the garage.' })
      + `<details data-k="laps"${S.open === 'laps' ? ' open' : ''}><summary>Work out laps from time or fuel</summary><div class="in">${field('prac.mins', 'Session length', { u: 'min', step: 5, d: 0 })}${field('prac.have', 'Fuel already in the car', { type: 'fuel', step: 1, d: 1 })}</div></details>`,
    out: () => {
      const q = S.prac.kind === 'qualifying', min = q ? S.set.min : 0, o = C.runFuel({ laps: S.prac.laps, burn: tr().burn, warm: S.prac.warm, min, spare: S.prac.spare });
      const most = C.lapsInSession(S.prac.mins, tr().lap), can = C.lapsFrom({ fuel: S.prac.have, burn: tr().burn, warm: S.prac.warm, min });
      const more = facts([o && tankCheck(o.total), can != null && `${kg(S.prac.have)} in the car is enough for ${laps(can)}${q ? ', with the fuel sample left in' : ''}.`, most != null && `${S.prac.mins} minutes at ${C.fmtTime(tr().lap)} is ${laps(most)} at the very most.`, q && `Qualifying has to finish with ${kg(S.set.min)} in the car, and no fuel can go in between Q1 and Q2.`]);
      if (!o) return waiting('Type in the laps planned and fuel per lap.') + more;
      return label('Put in', f1(o.total), 'kg', `${L(o.total)} including the collector, for ${laps(o.laps)}.`, load(o.parts, o.laps, o.total))
        + key(o.parts, { ...NAMES, pre: 'Warm-up', race: `Laps, ${o.laps} at ${show('fuel', tr().burn, 2, 'unit')} ${S.unit}`, spare: `Spare, ${laps(S.prac.spare)}` }, o.total) + more;
    }
  },
  live: {
    in: () => trackPick() + field('live.start', 'Fuel put in', { type: 'fuel', step: .5, d: 1, hint: 'Off the scales, including the collector.' }) + dash() + field('live.used', 'Fuel used on the dash', { type: 'fuel', w: 'dash', step: .5, d: 1, hint: 'Stint fuel, read as the car crosses the line.' })
      + field('live.left', 'Race clock left', { type: 'clock', step: 60, ph: '30:00', hint: 'Minutes and seconds, at the same moment.' }) + tick('live.stop', 'Pit stop still to come')
      + field('track.lap', 'Average race lap', { type: 'time', step: .1, ph: '1:30.0' }) + field('track.burn', 'Fuel per lap', { type: 'fuel', w: 'dash', step: .01, ph: S.dash === 'L' ? '2.10' : '1.60' }),
    out: () => {
      const o = C.live({ start: S.live.start, used: S.live.used, left: S.live.left, plusLaps: S.set.plus, lap: tr().lap, burn: tr().burn, pit: tr().pit, stopToDo: S.live.stop, cool: tr().cool, min: S.set.min });
      if (!o) return label('Fuel against the laps left', '– –', 'laps', 'Type in fuel put in, fuel used and the race clock.');
      const bad = o.spare < -0.005, sub = `${laps(o.laps)} to go, and fuel for ${f1(Math.max(0, o.lapsOfFuel))}. That keeps ${kg(S.set.min)} for the sample and ${kg(tr().cool)} for the cool-down lap.`;
      return label(bad ? 'Short by' : 'Spare', f1(Math.abs(o.spareLaps)), 'laps', sub, '', bad)
        + facts([bad && o.target > 0 && [`Save to ${f1(o.target, 2)} kg (${f1(o.target / den(), 2)} L) a lap. That is ${f1(100 * o.save, 0)}% less than now.`],
          bad && o.target <= 0 && ['There is not enough fuel left to reach the flag and keep the sample.'],
          `${kg(o.inCar)} (${L(o.inCar)}) in the car now.`, !bad && o.laps > 0 && `You can use up to ${f1(o.target, 2)} kg (${f1(o.target / den(), 2)} L) a lap.`,
          S.live.used > S.live.start && ['Fuel used is more than the fuel put in. Check both numbers.']]);
    }
  },
  chk: {
    in: () => text('chk.name', 'Session', 'Sydney FP2') + field('chk.fuelIn', 'Fuel in', { type: 'fuel', step: .5, hint: 'Off the scales, including the collector. All scale weights are in kg.' }) + field('chk.out', 'Drained from the tank', { type: 'fuel', step: .1 })
      + tick('chk.drained', 'Collector drained too') + (S.chk.drained ? field('chk.coll', 'Drained from the collector', { type: 'fuel', step: .1, hint: 'Type 0 if it went in with the tank fuel.' }) : '')
      + dash() + field('chk.car', 'Fuel used, from the car', { type: 'fuel', w: 'dash', step: .1, hint: 'Stint fuel on the dash or in the log. It has to be reset after filling.' }) + `<button class="b main" type="button" data-act="keep">Save this session</button>`,
    out: () => {
      const o = C.check({ ...S.chk, collHolds: S.set.coll ? S.set.coll * den() : null, min: S.set.min });
      const all = C.overall(S.log, S.set.coll ? S.set.coll * den() : null, S.set.min);
      const N = { far: ['That is a big difference. Check the kg and litres, and that the dash was reset after filling.'], sample: [`Less than ${kg(S.set.min)} was left. After qualifying or a race that is under the fuel sample rule.`], collHigh: [`The collector only holds about ${kg((S.set.coll || 0) * den())}, so one of these numbers looks wrong.`], collLow: ['The car says it used more than you put in and took out. One of these numbers looks wrong.'] };
      const ov = all && `Over ${all.n} weighed ${all.n === 1 ? 'session' : 'sessions'} the car reads ${f1(Math.abs(all.pct))}% ${all.pct >= 0 ? 'high' : 'low'}: ${kg(all.car)} against ${kg(all.weighed)} on the scales.`;
      let h;
      if (!o) h = label('Car against the scales', '– –', '%', 'Type in what went in, what came out, and what the car says it used.');
      else if (o.kind === 'bad') h = label('These numbers don’t add up', '– –', 'kg', 'More came out than went in. Check for litres typed as kg.', '', true);
      else if (o.kind === 'error') h = label(o.pct >= 0 ? 'The car reads high by' : 'The car reads low by', f1(Math.abs(o.pct)), '%', `${kg(o.used)} used on the scales, ${kg(S.chk.car)} on the car. ${o.pct >= 0 ? 'There is slightly more fuel left than the dash says.' : 'There is less fuel left than the dash says.'}`, '', o.pct < -4 || o.pct > 4);
      else if (o.kind === 'coll') h = label('Should be in the collector', f1(o.inColl), 'kg', 'Fuel in, less the tank, less what the car says it used. Drain the collector to check the car properly.', '', o.notes.some(n => n.startsWith('coll')));
      else if (o.kind === 'findIn') h = label('Fuel in was about', f1(o.fuelIn), 'kg', `Worked back from what the car used and what came out${S.chk.drained ? '' : ', with a full collector'}.`);
      else if (o.kind === 'findOut') h = label('Should be left in the car', f1(o.left), 'kg', 'Fuel in, less what the car says it used. Tank and collector together.');
      else h = label(S.chk.drained ? 'Used, on the scales' : 'Used, plus what is in the collector', f1(o.gone), 'kg', `${L(o.gone)}. Add the car’s figure to compare them.`);
      return h + facts([...(o ? o.notes.map(n => N[n]) : []), C.ok(o && o.left) && o.kind === 'error' && `${kg(o.left)} was left in the car.`, ov]);
    },
    full: () => {
      if (!S.log.length) return '<h2>Saved sessions</h2><p class="hint">Nothing saved yet. Save each weigh-out and this page works out how far the car’s fuel figure is from your scales.</p>';
      return `<h2>Saved sessions</h2><div class="scroll"><table><thead><tr><th>Session</th><th>In kg</th><th>Tank out</th><th>Collector</th><th>Scales used</th><th>Car used</th><th>Difference</th><th></th></tr></thead><tbody>${S.log.map((x, i) => {
        const o = C.check({ ...x, collHolds: S.set.coll ? S.set.coll * den() : null, min: S.set.min }), e = o && o.kind === 'error';
        const say = !o ? 'Not enough numbers' : e ? (Math.abs(o.pct) < .05 ? '' : o.pct > 0 ? '+' : '−') + f1(Math.abs(o.pct)) + '%' : o.kind === 'coll' ? f1(o.inColl) + ' kg in collector' : o.kind === 'findIn' ? 'In was about ' + f1(o.fuelIn) : o.kind === 'findOut' ? 'Left: about ' + f1(o.left) : o.kind === 'bad' ? 'Doesn’t add up' : 'No car figure';
        return `<tr><td>${esc(x.name || 'No name')}</td>${[['In', f1(x.fuelIn, 2)], ['Tank out', f1(x.out, 2)], ['Collector', x.drained ? f1(x.coll, 2) : 'not drained'], ['Scales used', e || o?.kind === 'used' ? f1(o.used, 2) : ''], ['Car used', f1(x.car)]].map(([h, v]) => `<td data-h="${h}">${v}</td>`).join('')}<td data-h="Difference"${o && (o.notes.length || o.kind === 'bad') ? ' class="w"' : ''}>${say}</td><td><button type="button" data-act="del" data-i="${i}" aria-label="Delete ${esc(x.name)}">Delete</button></td></tr>`; }).join('')}</tbody></table></div>`;
    }
  },
  set: {
    one: true,
    in: () => `<h2>Race rules</h2><p class="hint">From the 2026 GT World Challenge Australia sporting regulations. The clock starts with the formation lap.</p><div class="two">${field('set.clock', 'Race clock', { u: 'min', step: 1, d: 1 })}${field('set.plus', 'Laps after the clock', { step: 1, d: 0 })}</div>${field('set.min', 'Fuel left for the sample', { u: 'kg', step: .5 })}
      <h2>Car</h2><div class="two">${field('set.tank', 'Tank holds', { u: 'L', step: 1, d: 1 })}${field('set.coll', 'Collector holds', { u: 'L', step: .1, d: 1 })}</div>${field('set.density', 'Fuel weight', { u: 'kg per L', step: .001, d: 3, hint: 'Use the figure the car uses, so litres on the dash match. Elf Core 50 is 0.748 at 15 °C.' })}`,
    out: () => `<div class="in"><h2>Tracks</h2><p class="hint">Lap time and fuel per lap are saved for each track as you type them.</p>${trackPick()}${text('track.name', 'Track name')}<div class="row"><button class="b" type="button" data-act="addtrack">Add a track</button><button class="b quiet" type="button" data-act="deltrack"${S.tracks.length < 2 ? ' disabled' : ''}>Delete this track</button></div>
      <h2>Your data</h2><p class="hint">Tracks and sessions are kept on this device only. Save them to a file to move them to another phone or laptop, or as a backup.</p>
      <div class="row"><button class="b main" type="button" data-act="load">Load a data file</button><button class="b" type="button" data-act="export">Save data to a file</button><input type="file" id="file" accept=".json,application/json,text/plain" hidden></div>
      <div id="ask" hidden></div>
      <p class="hint">To put this on your desktop or home screen, open your browser menu and choose Install or Add to Home screen. It then works without internet. Version ${VERSION}.</p></div>`
  }
};

/* ---------- drawing and events ---------- */
// The label and what follows it are two blocks, so a phone can put your numbers between them
const split = h => { const i = h.indexOf('<!--more-->'); return i < 0 ? h : h.slice(0, i) + `<div class="rest">${h.slice(i + 11)}</div>`; };
function outputs() { const p = P[S.tab]; if (S.tab !== 'set') $('#out').innerHTML = split(p.out()); if (p.full) $('#full').innerHTML = p.full(); if ($('#two')) $('#two').innerHTML = twoOut(); save(); }
function page() {
  $('#tabs').innerHTML = TABS.map(([k, t, more]) => `<button type="button" data-act="tab" data-v="${k}"${k === S.tab ? ' aria-current="page"' : ''}>${t}${more ? `<span class="more">${more}</span>` : ''}</button>`).join('');
  const p = P[S.tab], m = $('#main'); m.className = p.one ? 'one' : '';
  m.innerHTML = `<section class="in" aria-label="Your numbers">${p.in()}</section><section class="out" id="out"${p.one ? '' : ' aria-live="polite"'}>${split(p.out())}</section>${p.full ? `<section class="full" id="full">${p.full()}</section>` : ''}`;
  save(); $('#tabs [aria-current]')?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
}
let tt; const toast = s => { const t = $('#toast'); t.textContent = s; t.classList.add('on'); clearTimeout(tt); tt = setTimeout(() => t.classList.remove('on'), 3200); };
function apply(el) {
  const { p, type } = el.dataset; if (!p) return;
  const v = type === 'tick' ? el.checked : type === 'text' ? el.value : read(type, el.value, el.dataset.w);
  put(p, v); if (type !== 'tick' && type !== 'text') el.setAttribute('aria-invalid', el.value.trim() !== '' && v == null);
  if (p === 'chk.drained') return page(); outputs();
}
document.addEventListener('input', e => { if (e.target.dataset.p) apply(e.target); });
document.addEventListener('focusout', e => { const d = e.target.dataset; if (d?.p && !['tick', 'text'].includes(d.type)) { const v = get(d.p); if (v != null) e.target.value = show(d.type, v, +d.d, d.w); } });
document.addEventListener('focusin', e => { if (e.target.matches('.num input')) e.target.select(); });
document.addEventListener('change', e => {
  if (e.target.id === 'trk') { if (e.target.value === 'new') return ACT.addtrack(); S.cur = +e.target.value; page(); }
  if (e.target.id === 'file' && e.target.files[0]) { const f = e.target.files[0]; if (f.size > 2e6) return toast('That file is too big to be fuel data.'); f.text().then(offer, () => toast('That file could not be read.')); e.target.value = ''; }
});
document.addEventListener('toggle', e => { if (e.target.tagName === 'DETAILS') { const k = e.target.dataset.k; if (e.target.open) S.open = k; else if (S.open === k) S.open = ''; } }, true);
document.addEventListener('keydown', e => { if (e.target.matches?.('.num input') && (e.key === 'ArrowUp' || e.key === 'ArrowDown')) { e.preventDefault(); const b = e.target.parentElement.querySelectorAll('button')[e.key === 'ArrowUp' ? 1 : 0]; nudge(b); } });
function nudge(b) {
  const el = document.getElementById(b.dataset.for), d = el.dataset, st = +b.dataset.step; let v = get(d.p);
  if (v == null) v = read(d.type, el.placeholder, d.w) ?? 0; else v = d.type === 'fuel' && unitOf(d.w) === 'L' ? Math.max(0, C.r(v / den() + st, 4)) * den() : Math.max(0, C.r(v + st, 4));
  put(d.p, v); el.value = show(d.type, v, +d.d, d.w); el.removeAttribute('aria-invalid'); outputs();
}
let waitingFile = null;
function offer(s) {
  let d; try { d = JSON.parse(s); } catch { return toast('That is not a fuel data file.'); }
  if (!d || d.app !== 'fuel-calculator') return toast('That is not a fuel data file.');
  waitingFile = d; const n = clean(d), a = $('#ask'); a.hidden = false;
  a.innerHTML = `<p><b>${n.tracks.length} tracks and ${n.log.length} sessions in this file.</b> Loading it replaces what is on this device now.</p><div class="row"><button class="b main" type="button" data-act="replace">Replace my data</button><button class="b quiet" type="button" data-act="cancel">Cancel</button></div>`; a.querySelector('button').focus();
}
const ACT = {
  tab: b => { S.tab = b.dataset.v; S.open = ''; page(); scrollTo(0, 0); }, unit: b => { S.unit = b.dataset.v; page(); }, dash: b => { S.dash = b.dataset.v; page(); }, kind: b => { S.prac.kind = b.dataset.v; page(); },
  addtrack: () => { S.tracks.push(newTrack('New track')); S.cur = S.tracks.length - 1; S.tab = 'set'; page(); const n = $('#track-name'); n.focus(); n.select(); },
  deltrack: () => { const t = S.tracks.splice(S.cur, 1)[0]; S.cur = 0; page(); toast(`${t.name} deleted.`); },
  copy: async () => { const o = P.race.calc(), t = `${tr().name} race fuel: put in ${kg(o.total)} (${L(o.total)}) including the collector.\n${o.laps} race laps at ${C.fmtTime(tr().lap)} and ${f1(tr().burn, 2)} kg a lap, ${laps(S.race.spare)} spare.\nDash at the flag: about ${L(o.usedAtFlag)} used. Drain about ${kg(o.left - o.parts.cool)} after the cool-down lap.`; try { await navigator.clipboard.writeText(t); toast('Copied. Paste it into your message.'); } catch { toast('This browser would not let me copy.'); } },
  usetwo: () => { const b = C.perLap(S.two.from, S.two.to, S.two.laps); if (b != null) { tr().burn = C.r(b, 3); page(); toast(`Fuel per lap set for ${tr().name}.`); } },
  uselive: () => { const o = P.race.calc(); S.live.start = C.r(o.total, 1); S.live.used = C.r(o.parts.pre + o.parts.form, 1); S.live.left = C.r(S.set.clock * 60 - tr().form, 0); S.live.stop = true; S.tab = 'live'; page(); scrollTo(0, 0); },
  keep: () => { const c = S.chk; if ([c.fuelIn, c.out, c.car].filter(x => x != null).length < 2) return toast('Type in at least two of the weights first.'); S.log.push({ ...c, name: c.name.trim() || 'Session ' + (S.log.length + 1) }); S.chk = fresh().chk; page(); toast('Session saved.'); },
  del: b => { const x = S.log.splice(+b.dataset.i, 1)[0]; outputs(); toast(`${x.name} deleted.`); },
  load: () => $('#file').click(), cancel: () => { waitingFile = null; $('#ask').hidden = true; },
  replace: () => { if (!waitingFile) return; S = clean({ ...waitingFile, tab: 'race' }); waitingFile = null; page(); scrollTo(0, 0); toast('Data loaded.'); },
  export: () => { const { set, tracks, log, unit, dash } = S, a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([JSON.stringify({ app: 'fuel-calculator', v: 1, saved: new Date().toISOString().slice(0, 10), unit, dash, set, tracks, log }, null, 1)], { type: 'application/json' })); a.download = 'fuel-data.json'; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000); }
};
document.addEventListener('click', e => { const s = e.target.closest('[data-step]'); if (s) return nudge(s); const b = e.target.closest('button[data-act]'); if (b && ACT[b.dataset.act]) ACT[b.dataset.act](b); });
page();
if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('sw.js').catch(() => {});
})();
