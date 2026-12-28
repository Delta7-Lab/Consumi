/* Divisione delle bollette nei mesi, percentuali e somme. */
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
const pct = (a, b) => {
  if (!(b > 0)) return '';
  const p = Math.round((a / b - 1) * 100);
  return p === 0 ? 'uguale' : Math.abs(p) + '% ' + (p < 0 ? 'in meno' : 'in più');
};
const val = (v, m = S.m) => (m === 'c' ? eu(v, 0) : nf(v, U[S.u].d) + ' ' + U[S.u].un);
const sum = (o, ks, m) => ks.reduce((t, k) => t + o[k][m], 0);
