(() => {
'use strict';
const C = Calc, VERSION = '2.2', KEY = 'fuelcalc.v2', $ = s => document.querySelector(s);
const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const WARM = 1;     // kg burned warming up in the garage before qualifying or practice
const fresh = () => ({ v: 2, tab: 'load', kind: 'race',
  car: { lap: null, burn: null, spare: 1, mins: 15, lapQ: null, q1: null, q2: null, spareQ: 1, laps: null, spareP: 1 },
  two: { from: null, to: null, laps: null },
  live: { start: null, plan: true, used: null, left: null, stop: true },
  set: { clock: 58, plus: 1, form: 170, pit: 90, out: 4, formKg: 1.5, cool: 1, min: 2 } });

/* ---------- saved numbers. Everything stays in this browser ---------- */
let S = fresh();
const num = (x, k) => typeof x === 'number' && isFinite(x) && x >= 0 ? x : k;
const pick = (a, b) => Object.fromEntries(Object.entries(b).map(([k, v]) => [k, typeof v === 'boolean' ? !!(a?.[k] ?? v) : num(a?.[k], v)]));
function clean(o) {     // keeps only what the page knows, so odd saved data cannot break it
  const f = fresh(); if (!o || typeof o !== 'object') return f;
  return { v: 2, tab: o.tab === 'live' ? 'live' : 'load', kind: ['race', 'quali', 'prac'].includes(o.kind) ? o.kind : 'race', car: pick(o.car, f.car), two: pick(o.two, f.two), live: pick(o.live, f.live), set: pick(o.set, f.set) };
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
const field = (p, label, { u = '', type = 'num', step = 1, d = 2, hint = '', ph = '', auto = false } = {}) => {
  const id = p.replace('.', '-');
  return `<div class="f"><label for="${id}">${label}</label><div class="num"><button type="button" data-step="${-step}" data-for="${id}" aria-label="Less: ${esc(label)}">−</button><input id="${id}" data-p="${p}" data-type="${type}" data-d="${d}" inputmode="${type === 'time' || type === 'clock' ? 'text' : 'decimal'}" autocomplete="off" placeholder="${ph}"${auto ? ' data-auto="1"' : ''} value="${esc(show(type, get(p), d))}"${hint ? ` aria-describedby="${id}-h"` : ''}>${u ? `<span class="u">${u}</span>` : ''}<button type="button" data-step="${step}" data-for="${id}" aria-label="More: ${esc(label)}">+</button></div>${hint ? `<p class="hint" id="${id}-h">${hint}</p>` : ''}</div>`;
};
const fold = (k, title, body) => `<details data-k="${k}"${open === k ? ' open' : ''}><summary>${title}</summary>${body}</details>`;
let open = '';
const lapTime = () => field('car.lap', 'Average race lap', { type: 'time', step: .1, ph: '1:30.0', hint: 'The average you expect over both drivers, not the best lap.' });
const lapBurn = () => field('car.burn', 'Fuel per lap', { u: 'kg', step: .01, ph: '1.60' });

/* ---------- output pieces ---------- */
const ticks = n => n > 1 && n < 400 ? `<svg viewBox="0 0 ${n} 1" preserveAspectRatio="none"><path d="${Array.from({ length: Math.ceil(n) - 1 }, (_, i) => `M${i + 1} 0V1`).join('')}" stroke="#f6c722" stroke-width="1.5" vector-effect="non-scaling-stroke"/></svg>` : '';
// lapsIn says which parts are laps, and how many, so each lap gets its own mark
const bar = (parts, lapsIn, total) => `<div class="load" aria-hidden="true">${Object.keys(parts).filter(k => parts[k] > 0).map(k => `<i class="c-${k}" style="width:${100 * parts[k] / total}%">${ticks(lapsIn[k] || 0)}</i>`).join('')}</div>`;
const key = (parts, names) => `<ul class="key">${Object.keys(parts).filter(k => parts[k] > 0).map(k => `<li><i class="c-${k}"></i><span>${names[k]}</span><b>${kg(parts[k])}</b></li>`).join('')}</ul>`;
const label = (say, big, unit, sub, extra = '', bad = false) => `<div class="label${bad ? ' bad' : ''}${big === '– –' ? ' empty' : ''}"><p class="say">${say}</p><p class="big">${big}<small>${unit}</small></p><p class="sub">${sub}</p>${extra}</div><!--more-->`;
const facts = a => { a = a.filter(Boolean); return a.length ? `<div class="facts">${a.map(x => Array.isArray(x) ? `<p class="w">${x[0]}</p>` : `<p>${x}</p>`).join('')}</div>` : ''; };
const slip = () => C.looksLikeLitres(S.car.burn, S.car.lap) && [`${lapFuel(S.car.burn)} a lap is a lot for that lap time. Check it isn’t litres.`];
// The rule is 2 kg when the car drives back, but 2.5 kg when marshals bring it back
const recovery = spare => spare < 0.5 - 1e-9 && ['If marshals have to bring the car back, the rules want 2.5 kg left in it. Half a spare lap covers that.'];
const full = () => C.sessionLaps(S.car.mins, S.car.lapQ);     // laps in one quali session if the car runs all of it
const twoOut = () => { const { from, to, laps: n } = S.two, b = C.perLap(from, to, n);
  return b == null ? (C.ok(from, to, n) ? '<p class="hint">The later reading has to be higher than the first one.</p>' : '') : `<p class="got"><b>${lapFuel(b)}</b> a lap <button class="b" type="button" data-act="usetwo">Use this</button></p>`; };

/* ---------- the two pages ---------- */
const plan = () => C.raceFuel({ clockMin: S.set.clock, plusLaps: S.set.plus, form: S.set.form, pit: S.set.pit, lap: S.car.lap, burn: S.car.burn, out: S.set.out, formKg: S.set.formKg, cool: S.set.cool, min: S.set.min, spare: S.car.spare });
const P = {
  load: {
    in: () => seg('kind', S.kind, [['race', 'Race'], ['quali', 'Quali'], ['prac', 'Practice']], 'wide')
      + (S.kind === 'race' ? lapTime() : S.kind === 'quali'
        ? `<div class="two">${field('car.mins', 'Each session', { u: 'min', d: 1 })}${field('car.lapQ', 'Quali lap time', { type: 'time', step: .1, ph: '1:28.0' })}</div><p class="hint">Check the timetable. It is normally 15 minutes, but Adelaide was 10 in 2026.</p>
          <div class="two">${field('car.q1', 'Q1 laps', { d: 0, auto: true })}${field('car.q2', 'Q2 laps', { d: 0, auto: true })}</div><p class="hint">Filled in for running the full session, with the out lap and in lap. Type fewer if you plan to run fewer.</p>`
        : field('car.laps', 'Laps', { d: 0, ph: '12', hint: 'Count the out lap and in lap too.' }))
      + lapBurn()
      + fold('two', 'Work it out from fuel used', `<div class="in"><p class="hint">Read the car’s fuel used in kg twice, as it crosses the line. This is more accurate than last-lap fuel, which can be wrong after an out lap.</p><div class="two">${field('two.from', 'First reading', { u: 'kg', d: 1 })}${field('two.to', 'Later reading', { u: 'kg', d: 1 })}</div>${field('two.laps', 'Laps between them', { d: 0 })}<div id="two">${twoOut()}</div></div>`)
      + field({ race: 'car.spare', quali: 'car.spareQ', prac: 'car.spareP' }[S.kind], 'Spare laps', { step: .5 })
      + (S.kind !== 'race' ? '' : fold('set', 'Race rules and settings', `<div class="in"><p class="hint">Set for the 2026 GT World Challenge Australia rules and a normal race day. You should only need these if the rules or the pit stop change.</p><div class="two">${field('set.clock', 'Race clock', { u: 'min', d: 1 })}${field('set.plus', 'Laps after it', { d: 0 })}${field('set.out', 'Out lap to the grid', { u: 'kg', step: .5 })}${field('set.cool', 'Cool-down lap', { u: 'kg', step: .1 })}${field('set.formKg', 'Formation lap fuel', { u: 'kg', step: .1 })}${field('set.form', 'Formation lap time', { u: 's', step: 5, d: 0 })}${field('set.pit', 'Lost in pit stop', { u: 's', step: 5, d: 0 })}${field('set.min', 'Must be left in', { u: 'kg', step: .5 })}</div><button class="b quiet" type="button" data-act="reset">Put these back to standard</button><p class="hint">Your numbers stay on this device.</p></div>`)),
    out: () => {
      const sample = 'Must be left in for the sample', { burn } = S.car, min = S.set.min;
      if (S.kind === 'race') {
        const o = plan(); if (!o) return label('Put in', '– –', 'kg', 'Type in your average race lap and fuel per lap.') + facts([slip()]);
        return label('Put in', f1(o.total), 'kg', `Including the collector. ${laps(o.laps)} of racing, all green.`, bar(o.parts, { race: o.laps }, o.total))
          + facts([slip(), `At the flag the car should say about ${kg(o.usedAtFlag)} used.`, `It becomes ${laps(o.laps + 1)} if your average drops under ${C.fmtTime(o.oneMoreUnder)}. ${S.car.spare >= 1 ? 'Your spare covers that.' : 'Your spare does not cover that.'}`, recovery(o.parts.spare)])
          + key(o.parts, { out: 'Warm-up and out lap to the grid', form: 'Formation lap', race: `${laps(o.laps)} at ${lapFuel(burn)}`, cool: 'Cool-down lap', min: sample, spare: `Spare, ${laps(S.car.spare)}` });
      }
      if (S.kind === 'quali') {
        const max = full(), q1 = S.car.q1 ?? max, q2 = S.car.q2 ?? max, o = C.qualiFuel({ q1, q2, burn, warm: WARM, min, spare: S.car.spareQ });
        if (!o) return label('Put in', '– –', 'kg', 'Type in your quali lap time and fuel per lap.');
        const over = max && [q1 > max && 'Q1', q2 > max && 'Q2'].filter(Boolean);
        return label('Put in', f1(o.total), 'kg', 'Including the collector. This one load covers Q1 and Q2.', bar(o.parts, { q1, q2 }, o.total))
          + facts([C.looksLikeLitres(burn, S.car.lapQ) && [`${lapFuel(burn)} a lap is a lot for that lap time. Check it isn’t litres.`], `The car should say about ${kg(o.afterQ1)} used after Q1 and ${kg(o.afterQ2)} after Q2.`,
            over?.length > 0 && [`Only ${laps(max)} fit in ${f1(S.car.mins, 0)} minutes, so ${over.join(' and ')} ${over.length > 1 ? 'have' : 'has'} too many.`], recovery(o.parts.spare)])
          + key(o.parts, { out: 'Warm-up in the garage', q1: `Q1, ${laps(q1)} at ${lapFuel(burn)}`, q2: `Q2, ${laps(q2)} at ${lapFuel(burn)}`, min: sample, spare: `Spare, ${laps(S.car.spareQ)}` });
      }
      const n = S.car.laps, o = C.runFuel({ laps: n, burn, warm: WARM, min, spare: S.car.spareP });
      if (!o) return label('Put in', '– –', 'kg', 'Type in the laps and fuel per lap.');
      return label('Put in', f1(o.total), 'kg', `Including the collector, for ${laps(n)}.`, bar(o.parts, { race: n }, o.total)) + facts([slip()])
        + key(o.parts, { out: 'Warm-up in the garage', race: `${laps(n)} at ${lapFuel(burn)}`, min: 'Left in at the end', spare: `Spare, ${laps(S.car.spareP)}` });
    }
  },
  live: {
    in: () => field('live.used', 'Fuel used so far', { u: 'kg', step: .5, d: 1, hint: 'The car’s own figure in kg, read as it crosses the line.' })
      + field('live.left', 'Race clock left', { type: 'clock', step: 60, ph: '30:00', hint: 'Minutes and seconds, at the same moment.' })
      + `<label class="ck"><input type="checkbox" data-p="live.stop" data-type="tick"${S.live.stop ? ' checked' : ''}>Pit stop still to come</label>`
      + field('live.start', 'Fuel put in', { u: 'kg', step: .5, d: 1, hint: S.live.plan && S.live.start != null ? 'From the first page. Change it if you put in something else.' : 'Off the scales, including the collector.' })
      + `<div class="two">${field('car.lap', 'Average lap', { type: 'time', step: .1, ph: '1:30.0' })}${lapBurn()}</div>`,
    out: () => {
      const o = C.live({ start: S.live.start, used: S.live.used, left: S.live.left, plusLaps: S.set.plus, lap: S.car.lap, burn: S.car.burn, pit: S.set.pit, stopToDo: S.live.stop, cool: S.set.cool, min: S.set.min });
      if (!o) return label('Fuel against the laps left', '– –', 'laps', 'Type in fuel used and the race clock.');
      if (o.inCar < 0) return label('These numbers don’t add up', '– –', 'laps', 'Fuel used is more than the fuel put in. Check it isn’t litres.', '', true);
      const bad = o.spare < -0.005;
      return label(bad ? 'Short by' : 'Spare', f1(Math.abs(o.spareLaps)), 'laps', `${laps(o.laps)} to go, and fuel for ${f1(Math.max(0, o.lapsOfFuel))}.`, '', bad)
        + facts([slip(), bad && o.target > 0 && [`Save to ${lapFuel(o.target)} a lap. That is ${f1(100 * o.save, 0)}% less than now.`], bad && o.target <= 0 && ['There is not enough fuel to reach the flag and keep the sample.'],
          !bad && o.laps > 0 && `You can use up to ${lapFuel(o.target)} a lap.`, `${kg(o.inCar)} in the car now. This keeps ${kg(S.set.min + S.set.cool)} for the sample and the cool-down lap.`]);
    }
  }
};

/* ---------- drawing and events ---------- */
// The label and what follows it are two blocks, so a phone can put your numbers between them
const split = h => { const i = h.indexOf('<!--more-->'); return i < 0 ? h : h.slice(0, i) + `<div class="rest">${h.slice(i + 11)}</div>`; };
// Until you type your own, the race page fills in the fuel put in. Changing the lap or burn during the race leaves it alone
const carry = () => { if (S.live.plan && (S.tab === 'load' || S.live.start == null)) { const o = plan(); S.live.start = o ? C.r(o.total, 1) : null; } };
// The laps for a full session show in the Q1 and Q2 boxes until you type your own
const autos = () => document.querySelectorAll('input[data-auto]').forEach(el => { el.placeholder = full() ?? ''; });
function outputs() { carry(); autos(); $('#out').innerHTML = split(P[S.tab].out()); if ($('#two')) $('#two').innerHTML = twoOut(); save(); }
function page() {
  carry();
  $('#tabs').innerHTML = [['load', 'Fuel to put in'], ['live', 'During the race']].map(([k, t]) => `<button type="button" data-act="tab" data-v="${k}"${k === S.tab ? ' aria-current="page"' : ''}>${t}</button>`).join('');
  $('#main').innerHTML = `<section class="in" aria-label="Your numbers">${P[S.tab].in()}</section><section class="out" id="out" aria-live="polite">${split(P[S.tab].out())}</section>`; autos(); save();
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
document.addEventListener('toggle', e => { if (e.target.tagName === 'DETAILS') { const k = e.target.dataset.k; if (e.target.open) open = k; else if (open === k) open = ''; } }, true);
document.addEventListener('keydown', e => { if (e.target.matches?.('.num input') && (e.key === 'ArrowUp' || e.key === 'ArrowDown')) { e.preventDefault(); nudge(e.target.parentElement.querySelectorAll('button')[e.key === 'ArrowUp' ? 1 : 0]); } });
function nudge(b) {
  const el = document.getElementById(b.dataset.for), d = el.dataset, st = +b.dataset.step; let v = get(d.p);
  if (v == null) v = (read(d.type, el.placeholder) ?? 0) + (d.auto && el.placeholder ? st : 0); else v = Math.max(0, C.r(v + st, 4));
  put(d.p, v); el.value = show(d.type, v, +d.d); el.removeAttribute('aria-invalid'); outputs();
}
const ACT = {
  tab: b => { S.tab = b.dataset.v; open = ''; page(); scrollTo(0, 0); }, kind: b => { S.kind = b.dataset.v; open = ''; page(); },
  usetwo: () => { const b = C.perLap(S.two.from, S.two.to, S.two.laps); if (b != null) { S.car.burn = C.r(b, 3); open = ''; page(); toast(`Fuel per lap set to ${lapFuel(b)}.`); } },
  reset: () => { S.set = fresh().set; page(); toast('Settings are back to standard.'); }
};
document.addEventListener('click', e => { const s = e.target.closest('[data-step]'); if (s) return nudge(s); const b = e.target.closest('button[data-act]'); if (b && ACT[b.dataset.act]) ACT[b.dataset.act](b); });
$('#ver').textContent = 'Version ' + VERSION;
page();
if ('serviceWorker' in navigator && location.protocol === 'https:') {
  // Look for a new version now, and again whenever the app is brought back to the front
  navigator.serviceWorker.register('sw.js').then(g => document.addEventListener('visibilitychange', () => { if (!document.hidden) g.update().catch(() => {}); })).catch(() => {});
}
})();
