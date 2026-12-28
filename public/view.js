/* Page display: summary, charts, table and list. */
'use strict';

function toast(t) {
  $('toast').textContent = t;
  $('toast').hidden = false;
  clearTimeout(toast.t);
  toast.t = setTimeout(() => ($('toast').hidden = true), 4500);
}
let tr = null;
function draw() {
  const vis = shown();
  if (!vis.includes(S.u)) {
    S.u = vis[0];
    S.y = S.k = null;
    all = false;
  }
  const u = S.u,
    other = u === 'other',
    ms = measure(),
    o = other ? costMonths() : months(u),
    ks = Object.keys(o)
      .map(Number)
      .sort((a, b) => a - b),
    has = ks.length > 0,
    X = U[u];
  document.body.dataset.u = u;
  document.querySelectorAll('#tabs button').forEach((b) => {
    b.setAttribute('aria-pressed', b.dataset.u === u);
    b.hidden = !vis.includes(b.dataset.u);
  });
  $('tabs').dataset.n = vis.length;
  $('oT').textContent = T(vis.length > 2 ? U.other.s : U.other.n);
  $('met').hidden = $('two').hidden = $('all').hidden = other;
  $('cats').hidden = !other;
  $('lT').textContent = other ? T('Costs') : T('Bills');
  $('lH').textContent = other ? T('Tap a cost to change it.') : T('Tap a bill to change it.');
  $('aB').textContent = other ? T('Add cost') : T('Add bill');
  $('aD').textContent = other ? T('Add cost') : T('Add a bill');
  $('eT').textContent = other
    ? T('Add the first cost to see the chart. The comparisons start in the second year.')
    : T('Add the first bill to see the chart. The comparisons start in the second year.');
  document.querySelectorAll('#met button').forEach((b) => b.setAttribute('aria-pressed', b.dataset.m === ms));
  $('demo').hidden = real !== null;
  $('hero').hidden = $('body').hidden = !has;
  $('empty').hidden = has;
  $('ls').hidden = !has;
  $('fab').hidden = real === null;
  $('warn').hidden = !real?.length || !!linkId || backedUp === fingerprint();
  $('hn').textContent = home().n;
  $('eh').textContent = {
    luce: T('No electricity bills for {0}', home().n),
    gas: T('No gas bills for {0}', home().n),
    acqua: T('No water bills for {0}', home().n),
    other: T('No other costs for {0}', home().n),
  }[u];
  if (!has) return;
  /* The period of a cost can be in the future. The summary stops at the current month. */
  const okk = ks.filter((k) => o[k].ok && !(other && k > ym(now()))),
    last = okk.at(-1) ?? (other ? ks[0] : ks.at(-1)),
    win = (okk.length ? okk : ks).filter((k) => k > last - 12 && k <= last),
    co = other ? compareCosts(o, win) : null,
    pr = win.filter((k) => o[k].ok && o[k - 12]?.ok),
    pv = pr.map((k) => k - 12);
  const q = sum(o, win, 'q'),
    c = sum(o, win, 'c'),
    pq = sum(o, pr, 'q'),
    pc = sum(o, pr, 'c'),
    vq = sum(o, pv, 'q'),
    vc = sum(o, pv, 'c'),
    cf = (p) =>
      p === null
        ? ''
        : p === 0
          ? T('Same as the previous year')
          : p < 0
            ? T('{0}% less than the previous year', -p)
            : T('{0}% more than the previous year', p),
    cap = (t) => t[0].toUpperCase() + t.slice(1);
  $('per').textContent = (other ? last - win[0] === 11 : win.length === 12)
    ? T('Last 12 months, to {0}', kn(last))
    : win.length === 1
      ? cap(kn(last))
      : T('{0} months with data, to {1}', win.length, kn(last));
  $('fig').innerHTML = other
    ? `<div><b>${nf(c)} <small>€</small></b><span>${cf(pct(co.a, co.b))}</span></div><div><b>${nf(c / (last - win[0] + 1))} <small>€</small></b><span>${T('on average per month')}</span></div>`
    : `<div><b>${nf(q, X.d)} <small>${X.un}</small></b><span>${cf(pct(pq, vq))}</span></div><div><b>${nf(c)} <small>€</small></b><span>${cf(pct(pc, vc))}</span></div>`;
  const only = (x) =>
      T('The comparison includes only these categories: {0}.', x.t.map((t) => T(CAT[t])).join(', ')),
    n = other ? co.n : pr.length;
  $('cov').textContent = !n
    ? T('The comparison starts when there is data for the same months of two years.')
    : co && !co.all
      ? only(co)
      : n < win.length
        ? n === 1
          ? T('Comparison of 1 month with data in the two years.')
          : T('Comparison of {0} months with data in the two years.', n)
        : '';
  $('cov').hidden = !$('cov').textContent;
  const ys = [...new Set(ks.map((k) => Math.floor(k / 12)))];
  if (!ys.includes(S.y)) S.y = other ? Math.floor(last / 12) : ys.at(-1);
  if (S.k === null) S.k = last % 12;
  const Y = S.y;
  $('yv').textContent = Y;
  $('y0').disabled = !ys.some((y) => y < Y);
  $('y1').disabled = !ys.some((y) => y > Y);
  S.ys = ys;
  const at = (y, m) => o[y * 12 + m],
    vals = [];
  for (let m = 0; m < 12; m++) for (const y of [Y, Y - 1]) if (at(y, m)) vals.push(at(y, m)[ms]);
  const mx = Math.max(1, ...vals),
    p10 = 10 ** Math.floor(Math.log10(mx)),
    step = [0.2, 0.5, 1, 2, 5].map((f) => f * p10).find((s) => mx / s <= 4) || p10 * 5,
    H = mx * 1.12;
  let h = '';
  for (let v = step; v <= H * 0.97; v += step)
    h += `<div class="g num" style="bottom:${(v / H) * 100}%;"><span>${nf(v, step < 1 ? 1 : 0)}</span></div>`;
  for (let m = 0; m < 12; m++) {
    const a = at(Y, m),
      b = at(Y - 1, m),
      q = (z, c) =>
        z
          ? `<b class="${c}${z.ok ? '' : ' part'}" style="height:${(Math.max(0, z[ms]) / H) * 100}%"></b>`
          : '';
    h += `<button data-k="${m}" aria-pressed="${m === S.k}" aria-label="${M[m]}: ${a ? val(a[ms]) : T('no data')}${b ? ', ' + T('previous year {0}', val(b[ms])) : ''}">${q(b, 'p')}${q(a, '')}</button>`;
  }
  $('plot').innerHTML = h;
  $('mm').innerHTML = M.map(
    (m, i) => `<span class="${i === S.k ? 'on' : ''}">${m[0].toUpperCase()}</span>`,
  ).join('');
  /* selected month */
  const m = S.k,
    rows = [...ys].reverse().filter((y) => at(y, m)),
    a = at(Y, m),
    b = at(Y - 1, m),
    cm = other ? compareCosts(o, [Y * 12 + m]) : null,
    dp = other ? pct(cm.a, cm.b) : a?.ok && b?.ok ? pct(a[ms], b[ms]) : null;
  $('mh').textContent = T('{0} in each year', cap(M[m]));
  $('rd').innerHTML =
    `<h3>${cap(M[m])}</h3><i></i><span>${Y}</span><b>${a ? val(a[ms]) : T('no data')}</b><i class="p"></i><span>${Y - 1}</span><b>${b ? val(b[ms]) : T('no data')}</b>` +
    (dp !== null
      ? `<p>${cf(dp)}</p>` + (cm && !cm.all ? `<p>${only(cm)}</p>` : '')
      : a && !a.ok
        ? `<p>${T('The bills do not include all the days of this month')}</p>`
        : '');
  $('pn').textContent =
    T('Tap a month to see the values.') +
    (ks.some((k) => !o[k].ok && [Y, Y - 1].includes(Math.floor(k / 12)))
      ? ' ' + T('The bars with stripes are incomplete months.')
      : '') +
    ' ' +
    (other
      ? T('The app divides a cost for more than one month by the number of days.')
      : T('The app divides a bill for more than one month by the number of days.'));
  if (other) {
    costParts(o, win, cf);
    $('trs').hidden = $('fs').hidden = true;
    return;
  }
  const rm = Math.max(1e-9, ...rows.map((y) => at(y, m)[ms]));
  $('same').innerHTML =
    rows
      .map(
        (y) =>
          `<div class="row${y === Y ? ' now' : ''}"><span>${y}</span><u style="width:${Math.max(1, (at(y, m)[ms] / rm) * 100)}%"></u><span>${val(at(y, m)[ms])}${at(y, m).ok ? '' : ' *'}</span></div>`,
      )
      .join('') +
      (rows.some((y) => !at(y, m).ok)
        ? `<p class="mut" style="font-size:14px">* ${T('incomplete month')}</p>`
        : '') || `<p class="mut">${T('No data for this month.')}</p>`;
  /* key numbers */
  const days = win.reduce((s, k) => s + o[k].d.size, 0),
    kv = [
      [
        T('Average cost per {0}', X.un),
        q > 0 ? eu(c / q, u === 'luce' ? 3 : 2) : '–',
        cf(pq > 0 && vq > 0 ? pct(pc / pq, vc / vq) : null),
      ],
      [T('Average cost per month'), eu(((c / days) * 365) / 12), ''],
      [T('Average consumption per day'), nf(q / days, u === 'acqua' ? 2 : 1) + ' ' + X.un, ''],
    ];
  $('kv').innerHTML = kv
    .map(
      (r) =>
        `<div class="kv"><span>${r[0]}</span><b>${r[1]}</b>${r[2] ? `<small>${r[2]}</small>` : ''}</div>`,
    )
    .join('');
  /* trend */
  tr = [];
  for (const k of ks) {
    let s = 0,
      ok = true;
    for (let i = k - 11; i <= k; i++) {
      if (!o[i]?.ok) {
        ok = false;
        break;
      }
      s += o[i][ms];
    }
    if (ok) tr.push([k, s]);
  }
  $('trs').hidden = tr.length < 2;
  line();
  /* time bands */
  const F = [0, 0, 0];
  for (const b of bills())
    if (b.u === u && b.f && num(b.b) >= first(last - 11)) b.f.forEach((v, i) => (F[i] += v));
  const ft = F[0] + F[1] + F[2];
  $('fs').hidden = !(u === 'luce' && ft > 0);
  if (ft > 0) {
    $('bands').innerHTML = F.map(
      (v, i) =>
        `<div class="fr"><span>F${i + 1}</span><u style="width:${(v / Math.max(...F)) * 100}%"></u><b>${nf((v / ft) * 100)}%</b></div>`,
    ).join('');
  }
  /* table */
  $('tab').innerHTML =
    '<tr><th>' +
    (ms === 'c' ? '€' : X.un) +
    '</th>' +
    ys.map((y) => `<th>${y}</th>`).join('') +
    '</tr>' +
    M.map(
      (n, i) =>
        `<tr><th>${n}</th>` +
        ys
          .map(
            (y) =>
              `<td>${at(y, i) ? nf(at(y, i)[ms], ms === 'c' ? 2 : X.d) + (at(y, i).ok ? '' : ' *') : '–'}</td>`,
          )
          .join('') +
        '</tr>',
    ).join('') +
    `<tr><th>${T('Total')}</th>` +
    ys
      .map(
        (y) =>
          `<td><b>${nf(
            ks.filter((k) => Math.floor(k / 12) === y).reduce((s, k) => s + o[k][ms], 0),
            ms === 'c' ? 2 : X.d,
          )}</b></td>`,
      )
      .join('') +
    '</tr>';
  list(
    (b) =>
      `<button data-id="${b.id}"><b>${dt(b.a)} – ${dt(b.b)}</b><b>${nf(b.q, Number.isInteger(b.q) ? 0 : 1)} ${X.un}</b><span>${b.e ? T('Estimated reading') : T('Actual reading')}</span><span>${eu(b.c)}</span></button>`,
  );
}
/* List of the bills or of the other costs. row makes the HTML of one item. */
function list(row) {
  const L = bills()
    .filter((b) => b.u === S.u)
    .sort((a, b) => (a.b < b.b ? 1 : -1));
  $('list').innerHTML = (all ? L : L.slice(0, 6)).map(row).join('');
  $('more').hidden = all || L.length <= 6;
}
/* Categories and list of the section "Other costs". */
function costParts(o, win, text) {
  const total = (t) => win.reduce((s, k) => s + (o[k].by[t]?.c ?? 0), 0),
    ts = Object.keys(CAT)
      .filter((t) => win.some((k) => o[k].by[t]))
      .sort((a, b) => total(b) - total(a)),
    mx = Math.max(1, ...ts.map(total));
  $('catL').innerHTML = ts
    .map((t) => {
      const x = compareCosts(o, win, t),
        n = win.filter((k) => o[k].by[t]).length,
        p = pct(x.a, x.b);
      return `<div class="ct"><span>${T(CAT[t])}</span><b>${eu(total(t), 0)}</b><u style="width:${Math.max(1, (total(t) / mx) * 100)}%"></u><small>${p === null ? T('No comparison with the previous year') : text(p)}${p !== null && x.n < n ? '. ' + (x.n === 1 ? T('Comparison of 1 month with data in the two years.') : T('Comparison of {0} months with data in the two years.', x.n)) : ''}</small></div>`;
    })
    .join('');
  list(
    (b) =>
      `<button data-id="${b.id}"><b>${T(CAT[b.t])}</b><b>${eu(b.c)}</b><span>${dt(b.a)} – ${dt(b.b)}</span></button>`,
  );
}
function line(at) {
  const s = $('tr');
  if (!tr || tr.length < 2) return;
  const w = s.clientWidth,
    h = 200;
  if (!w) return;
  s.setAttribute('viewBox', `0 0 ${w} ${h}`);
  const v = tr.map((d) => d[1]),
    lo = Math.min(...v),
    hi = Math.max(...v),
    pad = (hi - lo || hi || 1) * 0.25,
    a = lo - pad,
    b = hi + pad,
    x = (k) => 9 + ((k - tr[0][0]) / (tr.at(-1)[0] - tr[0][0])) * (w - 20),
    y = (z) => 18 + ((b - z) / (b - a)) * (h - 50),
    i = at ?? tr.length - 1,
    P = tr[i];
  s.innerHTML = `<line x1="0" x2="${w}" y1="${h - 26}" y2="${h - 26}" style="stroke:var(--line)"/><path d="${tr.map((d, j) => (j && d[0] === tr[j - 1][0] + 1 ? 'L' : 'M') + x(d[0]) + ' ' + y(d[1])).join('')}" fill="none" style="stroke:var(--c)" stroke-width="3" stroke-linejoin="round" stroke-linecap="round"/><line x1="${x(P[0])}" x2="${x(P[0])}" y1="${y(P[1])}" y2="${h - 26}" style="stroke:var(--mut)" stroke-dasharray="3 3"/><circle cx="${x(P[0])}" cy="${y(P[1])}" r="7" stroke-width="3" style="fill:var(--c);stroke:var(--bg)"/><text x="0" y="${h - 6}">${kn(tr[0][0])}</text><text x="${w}" y="${h - 6}" text-anchor="end">${kn(tr.at(-1)[0])}</text>`;
  const start = kn(tr[0][0]),
    p = pct(P[1], tr[0][1]);
  $('trv').textContent =
    T('12 months to {0}: {1}', kn(P[0]), val(P[1])) +
    (!i || p === null
      ? ''
      : ', ' +
        (p === 0
          ? T('the same as the 12 months to {0}', start)
          : p < 0
            ? T('{0}% less than the 12 months to {1}', -p, start)
            : T('{0}% more than the 12 months to {1}', p, start)));
}
const mv = (e) => {
  if (!tr || tr.length < 2) return;
  const r = $('tr').getBoundingClientRect(),
    k = tr[0][0] + ((e.clientX - r.left - 8) / (r.width - 20)) * (tr.at(-1)[0] - tr[0][0]);
  let b = 0;
  tr.forEach((d, i) => {
    if (Math.abs(d[0] - k) < Math.abs(tr[b][0] - k)) b = i;
  });
  line(b);
};
$('tr').addEventListener('pointermove', mv);
$('tr').addEventListener('pointerdown', mv);
$('tr').addEventListener('pointerleave', () => line());
const ro = new ResizeObserver(() => line());
ro.observe($('tr'));
/* taps on the page */
$('tabs').onclick = (e) => {
  const b = e.target.closest('button');
  if (b) {
    S.u = b.dataset.u;
    S.y = S.k = null;
    all = false;
    draw();
  }
};
$('met').onclick = (e) => {
  const b = e.target.closest('button');
  if (b) {
    S.m = b.dataset.m;
    draw();
  }
};
$('y0').onclick = () => {
  S.y = S.ys.filter((y) => y < S.y).at(-1);
  draw();
};
$('y1').onclick = () => {
  S.y = S.ys.find((y) => y > S.y);
  draw();
};
$('plot').onclick = (e) => {
  const b = e.target.closest('button');
  if (b) {
    S.k = +b.dataset.k;
    draw();
    $('plot').querySelector(`[data-k="${S.k}"]`).focus({ preventScroll: true });
  }
};
$('more').onclick = () => {
  all = true;
  draw();
};
$('list').onclick = (e) => {
  const b = e.target.closest('button');
  if (!b) return;
  const other = S.u === 'other';
  if (real === null)
    return toast(
      other
        ? T('This is an example cost. Add your cost to start.')
        : T('This is an example bill. Add your bill to start.'),
    );
  (other ? openC : openF)(real.find((z) => z.id === b.dataset.id));
};
