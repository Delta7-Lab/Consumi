/* Division of the bills into months, percentages and totals. */
'use strict';

const months = (u) => {
  const o = {};
  for (const b of bills())
    if (b.u === u) {
      const A = num(b.a),
        B = num(b.b),
        n = B - A + 1;
      for (let k = ym(A); k <= ym(B); k++) {
        const s = Math.max(A, first(k)),
          e = Math.min(B, first(k + 1) - 1),
          z = (e - s + 1) / n,
          m = (o[k] ??= { q: 0, c: 0, d: new Set() });
        m.q += b.q * z;
        m.c += (b.c - b.x) * z;
        for (let i = s; i <= e; i++) m.d.add(i);
      }
    }
  for (const k in o) o[k].ok = o[k].d.size >= dim(+k) - 1;
  return o;
};
/* Difference in percent. Without a previous value, the result is null. */
const pct = (a, b) => (b > 0 ? Math.round((a / b - 1) * 100) : null);
/* Other costs have no consumption. Thus, their measure is always the cost. */
const measure = () => (S.u === 'other' ? 'c' : S.m);
const val = (v, m = measure()) => (m === 'c' ? eu(v, 0) : nf(v, U[S.u].d) + ' ' + U[S.u].un);
const sum = (o, ks, m) => ks.reduce((t, k) => t + o[k][m], 0);

/* Other costs. o[month].by[category] contains the cost and the days of each category.
   A person can have costs that are not in the app. Thus, no month has the status "incomplete". */
const costMonths = () => {
  const o = {};
  for (const b of bills())
    if (b.u === 'other') {
      const A = num(b.a),
        B = num(b.b);
      for (let k = ym(A); k <= ym(B); k++) {
        const s = Math.max(A, first(k)),
          e = Math.min(B, first(k + 1) - 1),
          c = (b.c * (e - s + 1)) / (B - A + 1),
          m = (o[k] ??= { q: 0, c: 0, ok: true, by: {} }),
          t = (m.by[b.t] ??= { c: 0, d: new Set() });
        m.c += c;
        t.c += c;
        for (let i = s; i <= e; i++) t.d.add(i);
      }
    }
  return o;
};
/* Compare months with the previous year. Use a category only if its month is complete in the two years.
   a, b: totals of the two years. n: number of months. t: compared categories. all: true if no category is missing. */
const compareCosts = (o, ks, only) => {
  const full = (k, t) => o[k]?.by[t]?.d.size >= dim(k) - 1,
    seen = new Set(),
    t = new Set(),
    r = { a: 0, b: 0, n: 0 };
  for (const k of ks) {
    let hit = false;
    for (const c of only ? [only] : Object.keys(CAT)) {
      if (o[k]?.by[c] || o[k - 12]?.by[c]) seen.add(c);
      if (!full(k, c) || !full(k - 12, c)) continue;
      r.a += o[k].by[c].c;
      r.b += o[k - 12].by[c].c;
      t.add(c);
      hit = true;
    }
    if (hit) r.n++;
  }
  return { ...r, t: [...t], all: t.size === seen.size };
};
