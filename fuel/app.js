(() => {
'use strict';
const C = Calc, VERSION = '2.3', KEY = 'fuelcalc.v2', $ = s => document.querySelector(s);
const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const fresh = () => ({ v: 2, tab: 'load', kind: 'race',
  time: { race: true, quali: true, prac: false },     // true = worked out from the clock, false = a set number of laps
  car: { burn: null, lap: null, laps: null, spare: 1, lapQ: null, mins: 15, runs: 2, q1: null, q2: null, spareQ: 1, lapP: null, minsP: 60, lapsP: null, spareP: 1 },
  two: { from: null, to: null, laps: null },
  live: { start: null, plan: true, used: null, left: null, stop: true, togo: null },
  set: { clock: 58, plus: 1, form: 170, pit: 90, out: 4, formKg: 1.5, cool: 1, min: 2, warm: 1 } });

/* ---------- saved numbers. Everything stays in this browser ---------- */
let S = fresh();
const num = (x, k) => typeof x === 'number' && isFinite(x) && x >= 0 ? x : k;
const pick = (a, b) => Object.fromEntries(Object.entries(b).map(([k, v]) => [k, typeof v === 'boolean' ? !!(a?.[k] ?? v) : num(a?.[k], v)]));
function clean(o) {     // keeps only what the page knows, so odd saved data cannot break it
  const f = fresh(); if (!o || typeof o !== 'object') return f;
  if (!o.time && o.car) {     // saved by version 2.2 or older, where laps meant practice laps and typed Q1 or Q2 laps took over from the clock
    o = { ...o, car: { ...o.car, lapsP: o.car.laps, laps: null }, time: { quali: o.car.q1 == null && o.car.q2 == null } };
  }
  return { v: 2, tab: ['load', 'live', 'per'].includes(o.tab) ? o.tab : 'load', time: pick(o.time, f.time), kind: ['race', 'quali', 'prac'].includes(o.kind) ? o.kind : 'race', car: pick(o.car, f.car), two: pick(o.two, f.two), live: pick(o.live, f.live), set: pick(o.set, f.set) };
}
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch { /* private window: works, just not remembered */ } };
try {
  const j = localStorage.getItem(KEY), old = !j && JSON.parse(localStorage.getItem('fuelcalc.v1') || 'null');
  if (j) S = clean(JSON.parse(j));
  else if (old) { const t = old.tracks?.[old.cur] || {}; S = clean({ car: { lap: t.lap, burn: t.burn, spare: old.race?.spare } }); }     // version 1: carry over the lap time and fuel per lap
} catch { /* start fresh */ }

const get = p => { const [a, b] = p.split('.'); return S[a][b]; };
const put = (p, v) => { const [a, b] = p.split('.'); S[a][b] = v; if (p === 'live.start') S.live.plan = v == null; };
const f1 = (x, d = 1) => C.ok(x) ? (C.r(x, d) || 0).toFixed(d) : '';
const kg = x => f1(x) + ' kg', lapFuel = x => f1(x, 2) + ' kg';
const laps = n => n + (n === 1 ? ' lap' : ' laps');

/* ---------- inputs ---------- */
// type: num (plain), time (lap time), clock (minutes:seconds). Every fuel figure is in kg
function show(type, v, d) {
  if (v == null) return '';
  if (type === 'time') return C.fmtTime(v, 1);
  if (type === 'clock') return C.fmtTime(v, 0);
  return String(C.r(v, d));
}
function read(type, s) {
  if (type === 'time') return C.parseTime(s); if (type === 'clock') return C.parseTime(s, true);
  s = s.trim().replace(',', '.'); return /^\d*\.?\d+$|^\d+\.$/.test(s) ? +s : null;
}
const seg = (act, now, opts, cls = '') => `<span class="seg ${cls}" role="group">${opts.map(([v, t]) => `<button type="button" data-act="${act}" data-v="${v}" aria-pressed="${v === now}">${t}</button>`).join('')}</span>`;
const field = (p, label, { u = '', type = 'num', step = 1, d = 2, hint = '', ph = '' } = {}) => {
  const id = p.replace('.', '-');
  return `<div class="f"><label for="${id}">${label}</label><div class="num"><button type="button" data-step="${-step}" data-for="${id}" aria-label="Less: ${esc(label)}">−</button><input id="${id}" data-p="${p}" data-type="${type}" data-d="${d}" inputmode="${type === 'time' || type === 'clock' ? 'text' : 'decimal'}" autocomplete="off" placeholder="${ph}" value="${esc(show(type, get(p), d))}"${hint ? ` aria-describedby="${id}-h"` : ''}>${u ? `<span class="u">${u}</span>` : ''}<button type="button" data-step="${step}" data-for="${id}" aria-label="More: ${esc(label)}">+</button></div>${hint ? `<p class="hint" id="${id}-h">${hint}</p>` : ''}</div>`;
};
const pair = (...f) => `<div class="two">${f.join('')}</div>`;
const lapBurn = () => field('car.burn', 'Fuel per lap', { u: 'kg', step: .01, ph: '1.60' });

/* ---------- output pieces ---------- */
const ticks = n => n > 1 && n < 400 ? `<svg viewBox="0 0 ${n} 1" preserveAspectRatio="none"><path d="${Array.from({ length: Math.ceil(n) - 1 }, (_, i) => `M${i + 1} 0V1`).join('')}" stroke="#f6c722" stroke-width="1.5" vector-effect="non-scaling-stroke"/></svg>` : '';
const tint = k => /^q\d+$/.test(k) ? 'q' + (2 - k.slice(1) % 2) : k;     // sessions take turns with two colours
// lapsIn says which parts are laps, and how many, so each lap gets its own mark
const bar = (parts, lapsIn, total) => `<div class="load" aria-hidden="true">${Object.keys(parts).filter(k => parts[k] > 0).map(k => `<i class="c-${tint(k)}" style="width:${100 * parts[k] / total}%">${ticks(lapsIn[k] || 0)}</i>`).join('')}</div>`;
const key = (parts, names) => `<ul class="key">${Object.keys(parts).filter(k => parts[k] > 0).map(k => `<li><i class="c-${tint(k)}"></i><span>${names[k]}</span><b>${kg(parts[k])}</b></li>`).join('')}</ul>`;
const label = (say, big, unit, sub, extra = '', bad = false) => `<div class="label${bad ? ' bad' : ''}${big === '– –' ? ' empty' : ''}"><p class="say">${say}</p><p class="big">${big}<small>${unit}</small></p><p class="sub">${sub}</p>${extra}</div><!--more-->`;
const facts = a => { a = a.filter(Boolean); return a.length ? `<div class="facts">${a.map(x => Array.isArray(x) ? `<p class="w">${x[0]}</p>` : `<p>${x}</p>`).join('')}</div>` : ''; };
const slip = lap => C.looksLikeLitres(S.car.burn, lap) && [`${lapFuel(S.car.burn)} a lap is a lot for that lap time. Check it isn’t litres.`];
const list = a => a.length < 2 ? a.join('') : a.slice(0, -1).join(', ') + ' and ' + a[a.length - 1];

/* ---------- the sums, from what is typed in ---------- */
const plan = () => C.raceFuel({ laps: S.time.race ? undefined : S.car.laps, clockMin: S.set.clock, plusLaps: S.set.plus, form: S.set.form, pit: S.set.pit, lap: S.car.lap, burn: S.car.burn, out: S.set.out, formKg: S.set.formKg, cool: S.set.cool, min: S.set.min, spare: S.car.spare });
// laps in each session: all of them for qualifying, just the one for practice
function runs(kind) {
  const c = S.car;
  if (kind === 'prac') return S.time.prac ? [C.sessionLaps(c.minsP, c.lapP)] : [c.lapsP];
  return S.time.quali ? Array(Math.min(8, Math.max(1, Math.round(c.runs || 1)))).fill(C.sessionLaps(c.mins, c.lapQ)) : [c.q1, c.q2 || 0].filter((n, i) => i === 0 || n > 0);
}

/* ---------- the three pages ---------- */
const reset = `<button class="b quiet" type="button" data-act="reset">Put the settings back to where they started</button>`;
const P = {
  load: {
    in: () => { const k = S.kind, t = S.time[k];
      const head = seg('kind', k, [['race', 'Race'], ['quali', 'Quali'], ['prac', 'Practice']], 'wide') + seg('by', t ? 'time' : 'laps', [['time', 'By time'], ['laps', 'By laps']], 'wide by');
      const set = f => `<!--set--><h2>Rules and settings</h2><p class="hint">Change these to suit the series and the track.</p>${f}${reset}<p class="hint">Your numbers stay on this device.</p>`;
      const left = field('set.min', 'Must be left in', { u: 'kg', step: .5 });
      if (k === 'race') return head
        + (t ? pair(field('set.clock', 'Race time', { u: 'min', d: 1 }), field('set.plus', 'Laps after that', { d: 0 })) + field('car.lap', 'Average race lap', { type: 'time', step: .1, ph: '1:30.0', hint: 'The average you expect over all drivers, not the best lap.' })
          : field('car.laps', 'Race laps', { d: 0, ph: '35', hint: 'Don’t count the formation lap.' }))
        + lapBurn() + field('car.spare', 'Spare laps', { step: .5 })
        + set(pair(field('set.out', 'Out lap to the grid', { u: 'kg', step: .5 }), field('set.formKg', 'Formation lap fuel', { u: 'kg', step: .1 }))
          + (t ? pair(field('set.form', 'Formation lap time', { u: 's', step: 5, d: 0 }), field('set.pit', 'Lost in pit stops', { u: 's', step: 5, d: 0 })) + '<p class="hint">If the race clock starts at the end of the formation lap, set its time to 0.</p>' : '')
          + pair(field('set.cool', 'Cool-down lap', { u: 'kg', step: .1 }), left));
      const warm = pair(field('set.warm', 'Warm-up in garage', { u: 'kg', step: .5 }), left);
      if (k === 'quali') return head
        + (t ? pair(field('car.mins', 'Each session', { u: 'min', d: 1 }), field('car.runs', 'Sessions on this load', { d: 0 })) + field('car.lapQ', 'Quali lap time', { type: 'time', step: .1, ph: '1:28.0' })
          : pair(field('car.q1', 'Q1 laps', { d: 0, ph: '8' }), field('car.q2', 'Q2 laps', { d: 0, ph: '8' })) + '<p class="hint">Count the out lap and in lap. Use 0 for Q2 if there is only one session.</p>')
        + lapBurn() + field('car.spareQ', 'Spare laps', { step: .5 }) + set(warm);
      return head
        + (t ? pair(field('car.minsP', 'Session', { u: 'min', d: 1 }), field('car.lapP', 'Lap time', { type: 'time', step: .1, ph: '1:30.0' })) : field('car.lapsP', 'Laps', { d: 0, ph: '12', hint: 'Count the out lap and in lap too.' }))
        + lapBurn() + field('car.spareP', 'Spare laps', { step: .5 }) + set(warm); },
    out: () => {
      const { burn, spare, spareQ, spareP } = S.car, k = S.kind, t = S.time[k], names = { min: 'Must be left in', cool: 'Cool-down lap' };
      if (k === 'race') {
        const o = plan(), lap = t ? S.car.lap : null; if (!o) return label('Put in', '– –', 'kg', `Type in ${t ? 'your average race lap' : 'the race laps'} and fuel per lap.`) + facts([slip(lap)]);
        return label('Put in', f1(o.total), 'kg', `Including the collector. ${laps(o.laps)} of racing${t ? ', all green' : ''}.`, bar(o.parts, { race: o.laps }, o.total))
          + facts([slip(lap), `At the flag the car should say about ${kg(o.usedAtFlag)} used.`, t && `It becomes ${laps(o.laps + 1)} if your average drops under ${C.fmtTime(o.oneMoreUnder)}. ${spare >= 1 ? 'Your spare covers that.' : 'Your spare does not cover that.'}`])
          + key(o.parts, { ...names, out: 'Warm-up and out lap to the grid', form: 'Formation lap', race: `${laps(o.laps)} at ${lapFuel(burn)}`, spare: `Spare, ${laps(spare)}` });
      }
      const quali = k === 'quali', n = runs(k), sp = quali ? spareQ : spareP, o = C.runsFuel({ runs: n, burn, warm: S.set.warm, min: S.set.min, spare: sp }), lap = t ? (quali ? S.car.lapQ : S.car.lapP) : null;
      if (!o) return label('Put in', '– –', 'kg', `Type in ${t ? 'your lap time' : 'the laps'} and fuel per lap.`) + facts([slip(lap)]);
      const q = n.map((x, i) => 'Q' + (i + 1)), all = Object.fromEntries(n.map((x, i) => ['q' + (i + 1), x]));
      return label('Put in', f1(o.total), 'kg', `Including the collector. ${n.length > 1 ? `This one load covers ${list(q)}.` : `${laps(n[0])}.`}`, bar(o.parts, all, o.total))
        + facts([slip(lap), t && `${laps(n[0])}${n.length > 1 ? ' in each session' : ''} if the car runs the whole ${f1(quali ? S.car.mins : S.car.minsP, 0)} minutes, with the out lap and in lap. If you plan fewer, use By laps.`,
          n.length > 1 ? `The car should say about ${list(o.after.map((x, i) => `${kg(x)} after ${q[i]}`))}.` : `At the end the car should say about ${kg(o.after[0])} used.`])
        + key(o.parts, { ...names, out: 'Warm-up in the garage', spare: `Spare, ${laps(sp)}`, ...Object.fromEntries(n.map((x, i) => ['q' + (i + 1), `${n.length > 1 ? q[i] + ', ' : ''}${laps(x)} at ${lapFuel(burn)}`])) });
    }
  },
  per: {
    in: () => `<p class="hint">Read the car’s fuel used, in kg, as it crosses the line. Read it again some laps later. This is more accurate than last-lap fuel, which can be wrong after an out lap.</p>`
      + pair(field('two.from', 'First reading', { u: 'kg', d: 1 }), field('two.to', 'Later reading', { u: 'kg', d: 1 })) + field('two.laps', 'Laps between them', { d: 0 }),
    out: () => { const { from, to, laps: n } = S.two, b = C.perLap(from, to, n);
      if (b == null) return label('Fuel per lap', '– –', 'kg', C.ok(from, to, n) ? 'The later reading has to be higher than the first one.' : 'Type in two readings and the laps between them.');
      return label('Fuel per lap', f1(b, 2), 'kg', `${kg(to - from)} over ${laps(n)}.`) + `<button class="b" type="button" data-act="usetwo">Use this for the fuel load</button>`
        + facts([S.car.burn != null && `The fuel load is using ${lapFuel(S.car.burn)} a lap now.`, n < 5 && 'More laps between the readings gives a better number. Try for 5 or more.']); }
  },
  live: {
    in: () => field('live.used', 'Fuel used so far', { u: 'kg', step: .5, d: 1, hint: 'The car’s own figure in kg, read as it crosses the line.' })
      + (S.time.race ? field('live.left', 'Race time left', { type: 'clock', step: 60, ph: '30:00', hint: 'Minutes and seconds, at the same moment.' })
          + `<label class="ck"><input type="checkbox" data-p="live.stop" data-type="tick"${S.live.stop ? ' checked' : ''}>Pit stop still to come</label>`
        : field('live.togo', 'Laps to go', { d: 0, ph: '15', hint: 'At the same moment.' }))
      + field('live.start', 'Fuel put in', { u: 'kg', step: .5, d: 1, hint: S.live.plan && S.live.start != null ? 'From the Fuel load page. Change it if you put in something else.' : 'Off the scales, including the collector.' })
      + (S.time.race ? pair(field('car.lap', 'Average lap', { type: 'time', step: .1, ph: '1:30.0' }), lapBurn()) : lapBurn()),
    out: () => { const t = S.time.race;
      const o = C.live({ start: S.live.start, used: S.live.used, left: S.live.left, lapsToGo: t ? undefined : S.live.togo, plusLaps: S.set.plus, lap: S.car.lap, burn: S.car.burn, pit: S.set.pit, stopToDo: S.live.stop, cool: S.set.cool, min: S.set.min });
      if (!o) return label('Fuel against the laps left', '– –', 'laps', `Type in fuel used and ${t ? 'the race time left' : 'the laps to go'}.`);
      if (o.inCar < 0) return label('These numbers don’t add up', '– –', 'laps', 'Fuel used is more than the fuel put in. Check it isn’t litres.', '', true);
      const bad = o.spare < -0.005;
      return label(bad ? 'Short by' : 'Spare', f1(Math.abs(o.spareLaps)), 'laps', `${laps(o.laps)} to go, and fuel for ${f1(Math.max(0, o.lapsOfFuel))}.`, '', bad)
        + facts([slip(t ? S.car.lap : null), bad && o.target > 0 && [`Save to ${lapFuel(o.target)} a lap. That is ${f1(100 * o.save, 0)}% less than now.`], bad && o.target <= 0 && ['There is not enough fuel to reach the flag and keep what must be left in.'],
          !bad && o.laps > 0 && `You can use up to ${lapFuel(o.target)} a lap.`, `${kg(o.inCar)} in the car now. This keeps ${kg(S.set.min + S.set.cool)} for the cool-down lap and what must be left in.`]);
    }
  }
};

/* ---------- drawing and events ---------- */
// The label and what follows it are two blocks, so a phone can put your numbers between them
const split = h => { const i = h.indexOf('<!--more-->'); return i < 0 ? h : h.slice(0, i) + `<div class="rest">${h.slice(i + 11)}</div>`; };
// Until you type your own, the race page fills in the fuel put in. Changing the lap or burn during the race leaves it alone
const carry = () => { if (S.live.plan && (S.tab === 'load' || S.live.start == null)) { const o = plan(); S.live.start = o ? C.r(o.total, 1) : null; } };
function outputs() { carry(); $('#out').innerHTML = split(P[S.tab].out()); save(); }
function page() {
  carry();
  $('#tabs').innerHTML = [['load', 'Fuel load'], ['live', 'During race'], ['per', 'Fuel per lap']].map(([k, t]) => `<button type="button" data-act="tab" data-v="${k}"${k === S.tab ? ' aria-current="page"' : ''}>${t}</button>`).join('');
  const [own, set] = P[S.tab].in().split('<!--set-->');
  $('#main').innerHTML = `<section class="in" aria-label="Your numbers">${own}</section>${set ? `<section class="in set" aria-label="Rules and settings">${set}</section>` : ''}<section class="out" id="out" aria-live="polite">${split(P[S.tab].out())}</section>`; save();
}
let tt; const toast = s => { const t = $('#toast'); t.textContent = s; t.classList.add('on'); clearTimeout(tt); tt = setTimeout(() => t.classList.remove('on'), 3200); };
document.addEventListener('input', e => {
  const el = e.target, { p, type } = el.dataset; if (!p) return;
  const v = type === 'tick' ? el.checked : read(type, el.value); put(p, v);
  if (type !== 'tick') el.setAttribute('aria-invalid', el.value.trim() !== '' && v == null);
  outputs();
});
document.addEventListener('focusout', e => { const d = e.target.dataset; if (d?.p && d.type !== 'tick') { const v = get(d.p); if (v != null) e.target.value = show(d.type, v, +d.d); } });
document.addEventListener('focusin', e => { if (e.target.matches('.num input')) e.target.select(); });
document.addEventListener('keydown', e => { if (e.target.matches?.('.num input') && (e.key === 'ArrowUp' || e.key === 'ArrowDown')) { e.preventDefault(); nudge(e.target.parentElement.querySelectorAll('button')[e.key === 'ArrowUp' ? 1 : 0]); } });
function nudge(b) {
  const el = document.getElementById(b.dataset.for), d = el.dataset, st = +b.dataset.step; let v = get(d.p);
  if (v == null) v = read(d.type, el.placeholder) ?? 0; else v = Math.max(0, C.r(v + st, 4));
  put(d.p, v); el.value = show(d.type, v, +d.d); el.removeAttribute('aria-invalid'); outputs();
}
const ACT = {
  tab: b => { S.tab = b.dataset.v; page(); scrollTo(0, 0); }, kind: b => { S.kind = b.dataset.v; page(); },
  by: b => { const k = S.kind, c = S.car, time = b.dataset.v === 'time';
    if (!time && S.time[k]) {     // start from the laps the clock gave, unless you have typed your own
      if (k === 'race') c.laps ??= plan()?.laps ?? null; else if (k === 'prac') c.lapsP ??= runs(k)[0]; else if (c.q1 == null && c.q2 == null) { const n = runs(k); c.q1 = n[0]; c.q2 = n[0] == null ? null : n[1] ?? 0; } }
    S.time[k] = time; page(); },
  usetwo: () => { const b = C.perLap(S.two.from, S.two.to, S.two.laps); if (b != null) { S.car.burn = C.r(b, 3); S.tab = 'load'; page(); scrollTo(0, 0); toast(`Fuel per lap set to ${lapFuel(b)}.`); } },
  reset: () => { S.set = fresh().set; page(); toast('Settings are back to where they started.'); }
};
document.addEventListener('click', e => { const s = e.target.closest('[data-step]'); if (s) return nudge(s); const b = e.target.closest('button[data-act]'); if (b && ACT[b.dataset.act]) ACT[b.dataset.act](b); });
$('#ver').textContent = 'Version ' + VERSION;
page();
if ('serviceWorker' in navigator && location.protocol === 'https:') {
  // Look for a new version now, and again whenever the app is brought back to the front
  navigator.serviceWorker.register('sw.js').then(g => document.addEventListener('visibilitychange', () => { if (!document.hidden) g.update().catch(() => {}); })).catch(() => {});
}
})();
