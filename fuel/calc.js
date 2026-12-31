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
    const n = raceLaps(o); if (!n || !ok(o.burn, o.pre, o.cool, o.min, o.spare) || o.burn <= 0) return null;
    const parts = { pre: o.pre, race: n.laps * o.burn, cool: o.cool, min: o.min, spare: o.spare * o.burn };
    const total = Object.values(parts).reduce((a, b) => a + b, 0);
    return { ...n, parts, total, usedAtFlag: parts.pre + parts.race, left: parts.cool + parts.min + parts.spare };
  }

  /* Qualifying, practice or a test. laps counts out laps and in laps too. */
  function runFuel({ laps, burn, warm, min, spare }) {
    if (!ok(laps, burn, warm, min, spare) || burn <= 0) return null;
    const parts = { pre: warm, race: laps * burn, min, spare: spare * burn };
    return { parts, laps, total: warm + laps * burn + min + spare * burn };
  }
  // Fuel per lap from two readings of the running total
  const perLap = (from, to, laps) => ok(from, to, laps) && laps > 0 && to > from ? (to - from) / laps : null;

  /* A GT3 car on a green lap burns roughly 1.0 to 1.3 kg a minute. Litres typed as kg, or kg as litres, land outside this. */
  const unitSlip = (burn, lap) => ok(burn, lap) && lap > 0 && burn > 0 ? (burn / lap * 60 > 1.35 ? 'high' : burn / lap * 60 < 0.95 ? 'low' : null) : null;

  /* During the race, read as the car crosses the line. left = time on the race clock. */
  function live({ start, used, left, plusLaps, lap, burn, pit, stopToDo, cool, min }) {
    if (!ok(start, used, left, plusLaps, lap, burn, pit, cool, min) || lap <= 0 || burn <= 0) return null;
    const t = left - (stopToDo ? pit : 0);
    const laps = left <= 0 ? plusLaps : Math.floor(Math.max(0, t) / lap + 1e-9) + 1 + plusLaps;
    const inCar = start - used, usable = inCar - min - cool, need = laps * burn, spare = usable - need;
    return { laps, inCar, usable, need, spare, spareLaps: spare / burn, lapsOfFuel: usable / burn, target: laps > 0 ? usable / laps : null, save: laps > 0 ? 1 - usable / laps / burn : null };
  }

  const api = { ok, r, parseTime, fmtTime, raceLaps, raceFuel, runFuel, perLap, unitSlip, live };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.Calc = api;
})(typeof window !== 'undefined' ? window : globalThis);
