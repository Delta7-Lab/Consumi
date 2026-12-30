/* Dialog "Your data": backup, restore, Excel and deletion. */
'use strict';

/* data */
let pend = null;
function dataV() {
  const r = real || [];
  $('where').textContent = !canSave
    ? T('This browser cannot save data.')
    : linkId
      ? T('The data on this device: {0}. The app also saves it in your account, encrypted.', nItems(r))
      : r.some((b) => b.u === 'other')
        ? T('This data is saved only in this browser, on this device: {0}.', nItems(r))
        : r.length
          ? r.length === 1
            ? T('The data of 1 bill is saved only in this browser, on this device.')
            : T('The data of {0} bills is saved only in this browser, on this device.', r.length)
          : T('There are no saved bills. The app will keep your bills only in this browser, on this device.');
  $('xJ').disabled = $('xC').disabled = !r.length;
  $('xJ').style.opacity = $('xC').style.opacity = r.length ? 1 : 0.45;
  $('bkT').textContent = linkId
    ? T('A backup is also useful with an account. The downloaded file is not encrypted.')
    : T(
        'If you delete the browser data or change your phone, you lose the bills. Download a backup regularly.',
      );
  showAccount();
  $('pO').checked = pdfOn();
  $('cf').hidden = true;
  $('dels').hidden = false;
  $('dels').innerHTML = r.length
    ? Object.keys(U)
        .filter((u) => mine().some((b) => b.u === u))
        .map((u) => `<button class="sec" data-d="${u}">${T(U[u].n)}, ${esc(home().n)}</button>`)
        .join('') + `<button class="dng" data-d="all">${T('All data')}</button>`
    : `<p class="mut">${T('There is no data to delete.')}</p>`;
}
$('bData').onclick = () => {
  dataV();
  $('dD').showModal();
};
$('dX').onclick = () => $('dD').close();
$('dels').onclick = (e) => {
  const d = e.target.dataset.d;
  if (!d) return;
  pend = d;
  const n = nItems(d === 'all' ? real : mine().filter((b) => b.u === d));
  $('cq').textContent =
    d === 'all'
      ? linkId
        ? T('Delete {0} and all homes from this device? The encrypted data stays in your account.', n)
        : T('Delete {0} and all homes? You cannot undo this step.', n)
      : T('Delete {0} ({1}, {2})? You cannot undo this step.', n, T(U[d].n).toLowerCase(), home().n);
  $('cf').hidden = false;
  $('dels').hidden = true;
};
$('cn').onclick = dataV;
$('cy').onclick = () => {
  if (pend === 'all') {
    real = backedUp = null;
    disconnect();
    homes = [{ id: 'casa', n: T('Home') }];
    S.h = 'casa';
    try {
      localStorage.removeItem(KEY);
      localStorage.removeItem(KEY + '.guasto');
      localStorage.removeItem(LANG_KEY);
      localStorage.removeItem(PDF_KEY);
    } catch (e) {}
  } else {
    real = real.filter((b) => b.u !== pend || b.h !== S.h);
    store();
  }
  S.y = S.k = null;
  dataV();
  draw();
  toast(linkId ? T('The data is deleted.') : T('The data is deleted from this device.'));
};
async function save(name, data, type) {
  try {
    const c = window.claude?.use ? await window.claude.use('downloads') : null;
    if (c) await c.save({ filename: name, data });
    else if (window.claude) {
      toast(T('You cannot download files in this view.'));
      return false;
    } else {
      const a = document.createElement('a');
      a.href = URL.createObjectURL(new Blob([data], { type }));
      a.download = name;
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 9e3);
    }
  } catch (e) {
    toast(T('The download is canceled.'));
    return false;
  }
  return true;
}
const downloadBackup = async () => {
  const name = 'consumi-backup-' + iso(now()) + '.json';
  const mark = fingerprint();
  if (
    !(await save(
      name,
      JSON.stringify({ app: 'consumi', v: 2, homes, bills: real }, null, 1),
      'application/json',
    ))
  )
    return;
  backedUp = mark;
  store();
  draw();
};
$('xJ').onclick = $('warnB').onclick = downloadBackup;
$('xC').onclick = () => {
  const n = (v) => (v == null ? '' : String(v).replace('.', ',')),
    cs = (t) =>
      '"' +
      String(t ?? '')
        .replace(/^[=+\-@]/, "'$&")
        .replace(/"/g, '""') +
      '"';
  save(
    'consumi-' + iso(now()) + '.csv',
    '\ufeff' +
      [
        T(
          'Home;Utility;First day;Last day;Consumption;Unit;F1;F2;F3;Total €;License fee and other items €;Reading;Category',
        ),
        ...[...real]
          .sort((a, b) => (a.u < b.u ? -1 : a.u > b.u ? 1 : a.a < b.a ? -1 : 1))
          .map((b) =>
            [
              cs(homes.find((h) => h.id === b.h)?.n),
              T(U[b.u].n),
              b.a,
              b.b,
              ...(b.t ? ['', ''] : [n(b.q), U[b.u].un]),
              ...(b.f || ['', '', '']).map(n),
              n(b.c),
              n(b.x),
              b.t ? '' : b.e ? T('estimated') : T('actual'),
              b.t ? T(CAT[b.t]) : '',
            ].join(';'),
          ),
      ].join('\r\n'),
    'text/csv',
  );
};
$('iJ').onclick = () => $('ff').click();
$('ff').onchange = async () => {
  const f = $('ff').files[0];
  $('ff').value = '';
  if (!f) return;
  try {
    const j = JSON.parse(await f.text()),
      hm = {},
      H2 = homes.map((h) => ({ ...h }));
    for (const h of Array.isArray(j.homes) ? j.homes.slice(0, 50) : []) {
      const n = hName(h?.n);
      if (!n) continue;
      let t = H2.find((z) => z.n.toLowerCase() === n.toLowerCase());
      const isNew = !t;
      if (isNew) H2.push((t = { id: nid(), n }));
      const off = Object.keys(U).filter((u) => Array.isArray(h.off) && h.off.includes(u));
      if ((isNew || real === null) && off.length) t.off = off;
      hm[String(h.id)] = t.id;
    }
    const L = j.bills.map((b) => {
        const c = clean(b);
        if (c) c.h = hm[String(b.h)] || S.h;
        return c;
      }),
      good = L.filter(Boolean),
      key = (b) => [b.h, b.u, b.t, b.a, b.b, b.q, b.c].join(),
      h = new Set((real || []).map(key));
    const add = good.filter((b) => !h.has(key(b)) && h.add(key(b)));
    if (!good.length) throw 0;
    const wasEmpty = real === null;
    homes = real === null ? H2.filter((z) => z.id !== 'casa' || good.some((b) => b.h === 'casa')) : H2;
    if (!home()) S.h = homes[0].id;
    real = [...(real || []), ...add];
    if (wasEmpty) backedUp = fingerprint();
    store();
    S.y = S.k = null;
    dataV();
    draw();
    toast(
      (add.some((b) => b.t)
        ? T('Items restored: {0}', nItems(add))
        : add.length === 1
          ? T('1 bill restored')
          : T('{0} bills restored', add.length)) +
        (good.length - add.length ? ', ' + T('{0} already in the app', good.length - add.length) : '') +
        (L.length - good.length ? ', ' + T('{0} not valid', L.length - good.length) : '') +
        '.',
    );
  } catch (e) {
    toast(T('This file is not a backup of Track my Bills.'));
  }
};

/* language */
$('lang').onclick = (e) => {
  const l = e.target.dataset.l;
  if (!l) return;
  useLanguage(l);
  try {
    localStorage.setItem(LANG_KEY, l);
  } catch (e) {}
  if (real === null) homes = [{ id: 'casa', n: T('Home') }];
  dataV();
  draw();
};
