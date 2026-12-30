/* Fuel Calculator sums. No page code in here, so the same file can be tested on its own.
   Weights are kg, times are seconds. Every function returns null when a number it needs is missing. */
(function (root) {
  const ok = (...v) => v.every(x => typeof x === 'number' && isFinite(x));
  const r = (x, d = 2) => Math.round(x * 10 ** d + (x < 0 ? -1e-7 : 1e-7)) / 10 ** d;

  // "1:28.5" or "88.5" -> 88.5 s. With clock = true a plain number is minutes: "23" -> 1380 s, "23:10" -> 1390 s
  function parseTime(s, clock) {
    if (typeof s === 'number') return isFinite(s) && s >= 0 ? (clock ? s * 60 : s) : null;
    s = String(s == null ? '' : s).trim().replace(',', '.');
    let m = s.match(/^(\d{1,3}):(\d{1,2}(?:\.\d+)?)$/);
    if (m) return +m[2] < 60 ? +m[1] * 60 + +m[2] : null;
    if (/^\d+(\.\d+)?$/.test(s)) return clock ? +s * 60 : +s;
    return null;
  }
  function fmtTime(t, d = 1) {
    if (!ok(t)) return '';
    const p = 10 ** d, k = Math.round(t * p), m = Math.floor(k / (60 * p)), s = (k - m * 60 * p) / p;
    return m + ':' + s.toFixed(d).padStart(d ? d + 3 : 2, '0');
  }

  /* Laps from the end of the formation lap to the flag.
     The race clock (clockMin) starts with the formation lap. The lap that is running when it hits zero is finished, then plusLaps more. */
  function raceLaps({ clockMin, plusLaps, form, pit, lap }) {
    if (!ok(clockMin, plusLaps, form, pit, lap) || lap <= 0) return null;
    const t = Math.max(0, clockMin * 60 - form - pit), n = Math.floor(t / lap + 1e-9) + 1;
    return { laps: n + plusLaps, oneMoreUnder: t / n, oneLessOver: n > 1 ? t / (n - 1) : null };
  }

  /* Fuel to put in for a race. Everything the car burns before the flag and after it, the fuel sample, and the spare laps. */
  function raceFuel(o) {
    const n = raceLaps(o); if (!n || !ok(o.burn, o.pre, o.formKg, o.cool, o.min, o.spare) || o.burn <= 0) return null;
    const parts = { pre: o.pre, form: o.formKg, race: n.laps * o.burn, cool: o.cool, min: o.min, spare: o.spare * o.burn };
    const total = Object.values(parts).reduce((a, b) => a + b, 0);
    return { ...n, parts, total, usedAtFlag: parts.pre + parts.form + parts.race, left: parts.cool + parts.min + parts.spare };
  }

  /* Practice, qualifying or a test. laps counts out laps and in laps too. */
  function runFuel({ laps, burn, warm, min, spare }) {
    if (!ok(laps, burn, warm, min, spare) || burn <= 0) return null;
    const parts = { pre: warm, race: laps * burn, min, spare: spare * burn };
    return { parts, laps, total: warm + laps * burn + min + spare * burn };
  }
  const lapsFrom = ({ fuel, burn, warm, min }) => ok(fuel, burn, warm, min) && burn > 0 ? Math.max(0, Math.floor((fuel - warm - min) / burn + 1e-9)) : null;
  const lapsInSession = (minutes, lap) => ok(minutes, lap) && lap > 0 ? Math.floor(minutes * 60 / lap + 1e-9) + 1 : null;

  // Fuel per lap from two readings of the running total
  const perLap = (from, to, laps) => ok(from, to, laps) && laps > 0 && to > from ? (to - from) / laps : null;

  /* During the race, read as the car crosses the line. left = time on the race clock. */
  function live({ start, used, left, plusLaps, lap, burn, pit, stopToDo, cool, min }) {
    if (!ok(start, used, left, plusLaps, lap, burn, pit, cool, min) || lap <= 0 || burn <= 0) return null;
    const t = left - (stopToDo ? pit : 0);
    const laps = left <= 0 ? plusLaps : Math.floor(Math.max(0, t) / lap + 1e-9) + 1 + plusLaps;
    const inCar = start - used, usable = inCar - min - cool, need = laps * burn, spare = usable - need;
    return { laps, inCar, usable, need, spare, spareLaps: spare / burn, lapsOfFuel: usable / burn, target: laps > 0 ? usable / laps : null, save: laps > 0 ? 1 - usable / laps / burn : null };
  }

  /* Weigh-out. fuelIn, out and coll are kg off the scales, car is what the car says it used.
     drained = the collector was emptied and weighed in coll. */
  function check({ fuelIn, out, coll, car, drained, collHolds, min }) {
    if (!drained) coll = null;
    const o = { kind: null, notes: [] };
    if (ok(fuelIn, out) && (!drained || ok(coll))) {
      o.gone = fuelIn - out - (drained ? coll : 0);
      if (o.gone < 0) { o.kind = 'bad'; return o; }
      if (drained) {
        o.used = o.gone; o.left = out + coll;
        if (ok(car) && o.used > 0) { o.kind = 'error'; o.diff = car - o.used; o.pct = 100 * (car / o.used - 1); if (Math.abs(o.pct) > 4) o.notes.push('far'); }
        else o.kind = 'used';
      } else if (ok(car)) {
        o.kind = 'coll'; o.inColl = o.gone - car; o.left = out + o.inColl;
        if (ok(collHolds) && o.inColl > collHolds + 0.5) o.notes.push('collHigh');
        if (o.inColl < -0.3) o.notes.push('collLow');
      } else o.kind = 'gone';
      if (ok(o.left, min) && o.left < min) o.notes.push('sample');
      return o;
    }
    if (ok(car) && ok(out) && !ok(fuelIn)) { const c = drained ? (ok(coll) ? coll : 0) : (ok(collHolds) ? collHolds : 0); return { kind: 'findIn', fuelIn: car + out + c, notes: [] }; }
    if (ok(car) && ok(fuelIn) && !ok(out)) return { kind: 'findOut', left: fuelIn - car, notes: ok(min) && fuelIn - car < min ? ['sample'] : [] };
    return null;
  }

  // Overall error of the car's figure, from every saved session that was drained and weighed both ways
  function overall(rows, collHolds, min) {
    let w = 0, c = 0, n = 0;
    for (const x of rows) { const k = check({ ...x, collHolds, min }); if (k && k.kind === 'error') { w += k.used; c += x.car; n++; } }
    return n ? { n, weighed: w, car: c, pct: 100 * (c / w - 1) } : null;
  }

  const api = { ok, r, parseTime, fmtTime, raceLaps, raceFuel, runFuel, lapsFrom, lapsInSession, perLap, live, check, overall };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.Calc = api;
})(typeof window !== 'undefined' ? window : globalThis);
