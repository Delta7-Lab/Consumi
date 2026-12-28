/* Finestra "I tuoi dati": copia, ripristino, Excel, cancellazione. */
'use strict';

/* dati */
let pend = null;
function dataV() {
  const r = real || [];
  $('where').textContent = !canSave
    ? 'Questo browser non permette di salvare i dati.'
    : r.length
      ? `${r.length === 1 ? '1 bolletta salvata' : r.length + ' bollette salvate'} solo in questo browser, su questo dispositivo.`
      : 'Non hai ancora salvato nulla. Le bollette resteranno solo in questo browser, su questo dispositivo.';
  $('xJ').disabled = $('xC').disabled = !r.length;
  $('xJ').style.opacity = $('xC').style.opacity = r.length ? 1 : 0.45;
  $('cf').hidden = true;
  $('dels').hidden = false;
  $('dels').innerHTML = r.length
    ? Object.keys(U)
        .filter((u) => mine().some((b) => b.u === u))
        .map((u) => `<button class="sec" data-d="${u}">${U[u].n} di ${esc(home().n)}</button>`)
        .join('') + '<button class="dng" data-d="all">Tutti i dati</button>'
    : '<p class="mut">Non c’è nulla da cancellare.</p>';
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
  const n = d === 'all' ? real.length : mine().filter((b) => b.u === d).length;
  $('cq').textContent =
    `Cancellare ${n === 1 ? '1 bolletta' : n + ' bollette'}${d === 'all' ? ' e tutte le case' : ' (' + U[d].n.toLowerCase() + ', ' + home().n + ')'}? Non si può annullare.`;
  $('cf').hidden = false;
  $('dels').hidden = true;
};
$('cn').onclick = dataV;
$('cy').onclick = () => {
  if (pend === 'all') {
    real = copiato = null;
    homes = [{ id: 'casa', n: 'Casa' }];
    S.h = 'casa';
    try {
      localStorage.removeItem(KEY);
      localStorage.removeItem(KEY + '.guasto');
    } catch (e) {}
  } else {
    real = real.filter((b) => b.u !== pend || b.h !== S.h);
    store();
  }
  S.y = S.k = null;
  dataV();
  draw();
  toast('Dati cancellati da questo dispositivo.');
};
async function save(name, data, type) {
  try {
    const c = window.claude?.use ? await window.claude.use('downloads') : null;
    if (c) await c.save({ filename: name, data });
    else if (window.claude) {
      toast('Il download non è disponibile in questa vista.');
      return false;
    } else {
      const a = document.createElement('a');
      a.href = URL.createObjectURL(new Blob([data], { type }));
      a.download = name;
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 9e3);
    }
  } catch (e) {
    toast('Download annullato.');
    return false;
  }
  return true;
}
const scaricaCopia = async () => {
  const nome = 'consumi-copia-' + iso(now()) + '.json';
  const quale = impronta();
  if (
    !(await save(
      nome,
      JSON.stringify({ app: 'consumi', v: 2, homes, bills: real }, null, 1),
      'application/json',
    ))
  )
    return;
  copiato = quale;
  store();
  draw();
};
$('xJ').onclick = $('avB').onclick = scaricaCopia;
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
        'Casa;Utenza;Dal;Al;Consumo;Unità;F1;F2;F3;Totale €;Canone e altro €;Lettura',
        ...[...real]
          .sort((a, b) => (a.u < b.u ? -1 : a.u > b.u ? 1 : a.a < b.a ? -1 : 1))
          .map((b) =>
            [
              cs(homes.find((h) => h.id === b.h)?.n),
              U[b.u].n,
              b.a,
              b.b,
              n(b.q),
              U[b.u].un,
              ...(b.f || ['', '', '']).map(n),
              n(b.c),
              n(b.x),
              b.e ? 'stimata' : 'reale',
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
      H2 = homes.slice();
    for (const h of Array.isArray(j.homes) ? j.homes.slice(0, 50) : []) {
      const n = hName(h?.n);
      if (!n) continue;
      let t = H2.find((z) => z.n.toLowerCase() === n.toLowerCase());
      if (!t) H2.push((t = { id: nid(), n }));
      hm[String(h.id)] = t.id;
    }
    const L = j.bills.map((b) => {
        const c = clean(b);
        if (c) c.h = hm[String(b.h)] || S.h;
        return c;
      }),
      good = L.filter(Boolean),
      key = (b) => [b.h, b.u, b.a, b.b, b.q, b.c].join(),
      h = new Set((real || []).map(key));
    const add = good.filter((b) => !h.has(key(b)) && h.add(key(b)));
    if (!good.length) throw 0;
    const vuota = real === null;
    homes = real === null ? H2.filter((z) => z.id !== 'casa' || good.some((b) => b.h === 'casa')) : H2;
    if (!home()) S.h = homes[0].id;
    real = [...(real || []), ...add];
    if (vuota) copiato = impronta();
    store();
    S.y = S.k = null;
    dataV();
    draw();
    toast(
      `${add.length === 1 ? '1 bolletta ripristinata' : add.length + ' bollette ripristinate'}` +
        (good.length - add.length ? `, ${good.length - add.length} già presenti` : '') +
        (L.length - good.length ? `, ${L.length - good.length} scartate perché non valide` : '') +
        '.',
    );
  } catch (e) {
    toast('Il file non è una copia di Consumi di casa.');
  }
};
