/* Stato dell'app, salvataggio sul dispositivo e dati di esempio. */
'use strict';

let real = null,
  homes = [{ id: 'casa', n: 'Casa' }],
  canSave = true,
  S = { u: 'luce', m: 'q', y: null, k: null, h: 'casa' },
  editing = null,
  all = false,
  force = false;
const clean = (b) => {
  const f = (v) => typeof v === 'number' && isFinite(v);
  if (
    !b ||
    !Object.hasOwn(U, b.u) ||
    !okDate(String(b.a)) ||
    !okDate(String(b.b)) ||
    b.a > b.b ||
    num(b.b) - num(b.a) > 1100 ||
    !f(b.q) ||
    b.q < 0 ||
    !f(b.c)
  )
    return null;
  return {
    id: nid(),
    u: b.u,
    a: String(b.a),
    b: String(b.b),
    q: b.q,
    c: b.c,
    x: f(b.x) ? b.x : 0,
    f: Array.isArray(b.f) && b.f.length === 3 && b.f.every(f) ? b.f : null,
    e: !!b.e,
  };
};
/* v1: solo bollette. v2: anche le case, e ogni bolletta ha h = id della casa. bk: impronta dell'ultima copia scaricata */
let copiato = null;
const carica = () => {
  let r = null;
  try {
    r = localStorage.getItem(KEY);
  } catch (e) {
    canSave = false;
    return;
  }
  try {
    const j = r ? JSON.parse(r) : { bills: null };
    homes = j.homes?.length ? j.homes : [{ id: 'casa', n: 'Casa' }];
    real = j.bills?.map((b) => ({ ...b, h: homes.some((h) => h.id === b.h) ? b.h : homes[0].id })) ?? null;
    copiato = j.bk ?? null;
    if (!homes.some((h) => h.id === S.h)) S.h = homes[0].id;
    return j;
  } catch (e) {
    // dati illeggibili: si mettono da parte, così un salvataggio nuovo non li cancella
    try {
      localStorage.setItem(KEY + '.guasto', r);
    } catch (x) {}
  }
};
{
  const j = carica();
  if (j && homes.some((h) => h.id === j.cur)) S.h = j.cur;
}
/* impronta di case e bollette, senza gli id: dice se la copia scaricata è aggiornata */
const impronta = () => {
  const righe = (real || []).map((b) =>
    [homes.find((h) => h.id === b.h)?.n, b.u, b.a, b.b, b.q, b.c, b.x, b.f, b.e].join('|'),
  );
  let h = 2166136261;
  for (const c of righe.sort().join('\n')) h = Math.imul(h ^ c.codePointAt(), 16777619);
  return righe.length + ':' + (h >>> 0).toString(36);
};
const store = () => {
  try {
    localStorage.setItem(KEY, JSON.stringify({ v: 2, homes, cur: S.h, bk: copiato, bills: real }));
    canSave = true;
    navigator.storage?.persist?.().catch(() => {}); // chiede al browser di non cancellare i dati da solo
  } catch (e) {
    canSave = false;
    toast('Questo browser non permette di salvare: i dati restano solo finché la pagina è aperta.');
  }
};
/* esempio: calcolato, mai salvato */
const demo = (() => {
  const p = {
      luce: [8.2, 7.6, 6.6, 5.8, 5.6, 7.4, 9.8, 9.4, 6.6, 6, 7, 8.4],
      gas: [7.4, 6.3, 4, 1.9, 0.7, 0.5, 0.45, 0.4, 0.55, 1.4, 4.2, 6.8],
      acqua: [0.3, 0.3, 0.31, 0.32, 0.35, 0.4, 0.44, 0.42, 0.36, 0.32, 0.3, 0.3],
    },
    pr = { luce: 0.27, gas: 1.05, acqua: 2.4 },
    st = { luce: 2, gas: 2, acqua: 3 },
    end = ym(now()) - 1,
    o = [];
  for (const u in p)
    for (let e = end, i = 0; end - e < 36; e -= st[u], i++) {
      let q = 0;
      for (let k = e - st[u] + 1; k <= e; k++)
        q += p[u][k % 12] * dim(k) * (1 + 0.055 * Math.floor((end - k) / 12) + 0.05 * Math.sin(k * 2.3));
      q = Math.round(q);
      o.push({
        id: u + i,
        u,
        a: iso(first(e - st[u] + 1)),
        b: iso(first(e + 1) - 1),
        q,
        c: Math.round((q * pr[u] * (1 + 0.03 * Math.sin(i)) + 12 * st[u]) * 100) / 100,
        x: 0,
        f:
          u === 'luce'
            ? [Math.round(q * 0.34), Math.round(q * 0.29), q - Math.round(q * 0.34) - Math.round(q * 0.29)]
            : null,
        e: i % 5 === 3,
      });
    }
  return o;
})();
const mine = () => (real || []).filter((b) => b.h === S.h),
  bills = () => (real === null ? demo : mine()),
  home = () => homes.find((h) => h.id === S.h);
