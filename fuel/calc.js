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

  const sum = parts => Object.values(parts).reduce((a, b) => a + b, 0);

  /* Fuel to put in for a race, in the order it is used: out lap to the grid, formation lap, race, cool-down lap. Then the fuel that has to be left in, and the spare laps.
     Give laps for a race to a set number of laps. Leave it out for a race to a clock. */
  function raceFuel(o) {
    const n = o.laps === undefined ? raceLaps(o) : ok(o.laps) ? { laps: o.laps } : null; if (!n || !ok(o.burn, o.out, o.formKg, o.cool, o.min, o.spare) || o.burn <= 0) return null;
    const parts = { out: o.out, form: o.formKg, race: n.laps * o.burn, cool: o.cool, min: o.min, spare: o.spare * o.burn };
    return { ...n, parts, total: sum(parts), usedAtFlag: parts.out + parts.form + parts.race };
  }

  /* One or more sessions on one load, for when no fuel can go in between them. runs = laps in each session, counting the out lap and the in lap. after = fuel used by the end of each. */
  function runsFuel({ runs, burn, warm, min, spare }) {
    if (!runs || !runs.length || !ok(...runs, burn, warm, min, spare) || burn <= 0) return null;
    const parts = { out: warm }, after = []; let used = warm;
    runs.forEach((n, i) => { parts['q' + (i + 1)] = n * burn; after.push(used += n * burn); });
    parts.min = min; parts.spare = spare * burn;
    return { parts, total: sum(parts), after };
  }

  /* Laps in a timed session when the car runs all of it, counting the out lap and the in lap. The out lap and two laps warming the tyres
     lose about 0.7 of a lap between them. Checked against the busiest cars in the official 2026 qualifying results. */
  const sessionLaps = (minutes, lap) => ok(minutes, lap) && lap > 0 && minutes > 0 ? 1 + Math.max(1, Math.ceil(minutes * 60 / lap - 0.7 - 1e-9)) : null;

  // Fuel per lap from two readings of the running total
  const perLap = (from, to, laps) => ok(from, to, laps) && laps > 0 && to > from ? (to - from) / laps : null;

  // A GT3 car burns roughly 1.0 to 1.3 kg a minute on a green lap. Litres typed in by mistake come out higher than that.
  const looksLikeLitres = (burn, lap) => ok(burn, lap) && lap > 0 && burn / lap * 60 > 1.35;

  /* During the race, read as the car crosses the line. left = time on the race clock, or give lapsToGo for a race to a set number of laps. */
  function live({ start, used, left, plusLaps, lap, burn, pit, stopToDo, cool, min, lapsToGo }) {
    const byLaps = lapsToGo !== undefined;
    if (!ok(start, used, burn, cool, min) || burn <= 0 || (byLaps ? !ok(lapsToGo) : !ok(left, plusLaps, lap, pit) || lap <= 0)) return null;
    const laps = byLaps ? lapsToGo : left <= 0 ? plusLaps : Math.floor(Math.max(0, left - (stopToDo ? pit : 0)) / lap + 1e-9) + 1 + plusLaps;
    const inCar = start - used, usable = inCar - min - cool, need = laps * burn, spare = usable - need;
    return { laps, inCar, usable, need, spare, spareLaps: spare / burn, lapsOfFuel: usable / burn, target: laps > 0 ? usable / laps : null, save: laps > 0 ? 1 - usable / laps / burn : null };
  }

  const api = { ok, r, parseTime, fmtTime, raceLaps, raceFuel, runsFuel, sessionLaps, perLap, looksLikeLitres, live };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.Calc = api;
})(typeof window !== 'undefined' ? window : globalThis);
