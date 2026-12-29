/* App state, saved data on the device and example data. */
'use strict';

let real = null,
  homes = [{ id: 'casa', n: T('Home') }],
  canSave = true,
  S = { u: 'luce', m: 'q', y: null, k: null, h: 'casa' },
  editing = null,
  all = false,
  force = false;
const clean = (b) => {
  const f = (v) => typeof v === 'number' && isFinite(v);
  const other = b?.u === 'other';
  if (
    !b ||
    !Object.hasOwn(U, b.u) ||
    (other && !Object.hasOwn(CAT, b.t)) ||
    !okDate(String(b.a)) ||
    !okDate(String(b.b)) ||
    b.a > b.b ||
    num(b.b) - num(b.a) > 1100 ||
    (!other && !(f(b.q) && b.q >= 0)) ||
    !f(b.c)
  )
    return null;
  const r = { id: nid(), u: b.u, a: String(b.a), b: String(b.b), c: b.c };
  if (other) return { ...r, t: b.t, q: 0, x: 0, f: null, e: false };
  return {
    ...r,
    q: b.q,
    x: f(b.x) ? b.x : 0,
    f: Array.isArray(b.f) && b.f.length === 3 && b.f.every(f) ? b.f : null,
    e: !!b.e,
  };
};
/* v1: only bills. v2: bills and homes. Each bill has h = id of the home. bk: fingerprint of the last downloaded backup. */
let backedUp = null,
  /* Id of the connection to the account, or null. The save puts it in the data as ac. */
  linkId = null;
const load = () => {
  let r = null;
  try {
    r = localStorage.getItem(KEY);
  } catch (e) {
    canSave = false;
    return;
  }
  linkId = null;
  try {
    const j = r ? JSON.parse(r) : { bills: null };
    homes = j.homes?.length ? j.homes : [{ id: 'casa', n: T('Home') }];
    real = j.bills?.map((b) => ({ ...b, h: homes.some((h) => h.id === b.h) ? b.h : homes[0].id })) ?? null;
    backedUp = j.bk ?? null;
    linkId = j.ac ?? null;
    if (!homes.some((h) => h.id === S.h)) S.h = homes[0].id;
    return j;
  } catch (e) {
    // The app cannot read this data. Keep a copy, because the next save replaces the data.
    try {
      localStorage.setItem(KEY + '.guasto', r); // guasto = damaged
    } catch (x) {}
  }
};
{
  const j = load();
  if (j && homes.some((h) => h.id === j.cur)) S.h = j.cur;
}
/* Fingerprint of homes and bills, without the ids. It shows if the downloaded backup is up to date. */
const fingerprint = () => {
  const rows = (real || []).map((b) =>
    [homes.find((h) => h.id === b.h)?.n, b.u, b.a, b.b, b.q, b.c, b.x, b.f, b.e, ...(b.t ? [b.t] : [])].join(
      '|',
    ),
  );
  let h = 2166136261;
  for (const c of rows.sort().join('\n')) h = Math.imul(h ^ c.codePointAt(), 16777619);
  return rows.length + ':' + (h >>> 0).toString(36);
};
/* quiet = true: the data comes from the account, thus do not send it. */
const store = (quiet) => {
  try {
    localStorage.setItem(
      KEY,
      JSON.stringify({ v: 2, homes, cur: S.h, bk: backedUp, ac: linkId ?? undefined, bills: real }),
    );
    canSave = true;
    if (linkId && quiet !== true) saveAccount();
    navigator.storage?.persist?.().catch(() => {}); // tell the browser not to delete the data automatically
  } catch (e) {
    canSave = false;
    toast(T('This browser cannot save data. The data stays only while the page is open.'));
  }
};
/* Example data: the app calculates it and does not save it. */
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
  /* Other costs of this year and of the two previous years. */
  const Y = Math.floor(ym(now()) / 12),
    cost = (t, k, n, c) =>
      k <= ym(now()) &&
      o.push({
        id: t + k,
        u: 'other',
        t,
        a: iso(first(k)),
        b: iso(first(k + n) - 1),
        c: Math.round(c),
        q: 0,
        x: 0,
        f: null,
        e: false,
      });
  for (let y = Y - 2; y <= Y; y++) {
    const w = 1 + 0.04 * (y - Y);
    [360, 240, 210, 330].forEach((c, i) => cost('condominium', y * 12 + i * 3, 3, c * w));
    cost('waste', y * 12, 12, 248 * w);
    cost('boiler', y * 12, 12, 95);
    for (let m = 0; m < 12; m++) cost('internet', y * 12 + m, 1, 28);
  }
  return o;
})();
const mine = () => (real || []).filter((b) => b.h === S.h),
  bills = () => (real === null ? demo : mine()),
  home = () => homes.find((h) => h.id === S.h),
  /* Visible sections of a home. off = the sections that the user hides. The app keeps their bills. */
  shown = (h = home()) => {
    const v = Object.keys(U).filter((u) => !h.off?.includes(u));
    return v.length ? v : Object.keys(U);
  },
  /* If the user saves an item in a hidden section, show that section. */
  reveal = (u) => {
    if (!shown().includes(u)) home().off = home().off.filter((z) => z !== u);
  };
