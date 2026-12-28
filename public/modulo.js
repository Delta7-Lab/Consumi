/* Finestra per aggiungere, modificare ed eliminare una bolletta. */
'use strict';

/* modulo */
const FI = ['ih', 'iu', 'ia', 'ib', 'iq', 'f1', 'f2', 'f3', 'ic', 'ix', 'ie'],
  g = (e) => (e.type === 'checkbox' ? e.checked : e.value);
const label = () => {
  const u = $('iu').value;
  $('ql').textContent = 'Consumo in ' + U[u].un;
  $('qh').textContent = U[u].h;
  $('fd').hidden = $('xl').hidden = u !== 'luce';
};
const sug = () => {
  const u = $('iu').value,
    l = (real || [])
      .filter((b) => b.u === u && b.h === $('ih').value)
      .sort((a, b) => (a.b < b.b ? 1 : -1))[0];
  if (l) {
    const A = num(l.b) + 1,
      len = num(l.b) - num(l.a) + 1,
      k = ym(A);
    $('ia').value = iso(A);
    const n = Math.max(1, Math.round(len / 30.4));
    $('ib').value = iso(A === first(k) ? first(k + n) - 1 : A + len - 1);
  } else $('ia').value = $('ib').value = '';
};
function openF(b, d) {
  editing = b ? b.id : null;
  force = false;
  $('fm').reset();
  $('fT').textContent = b ? 'Modifica bolletta' : 'Nuova bolletta';
  $('fS').textContent = b ? 'Salva modifiche' : 'Salva bolletta';
  $('fD').hidden = !b;
  $('fD').textContent = 'Elimina bolletta';
  $('fd').open = false;
  $('er').hidden = true;
  $('ih').innerHTML = homes.map((h) => `<option value="${esc(h.id)}">${esc(h.n)}</option>`).join('');
  $('ih').value = b ? b.h : S.h;
  $('hl').hidden = homes.length < 2;
  $('iu').value = b ? b.u : S.u;
  const s = (v) => (v == null ? '' : String(v).replace('.', ','));
  if (b) {
    $('ia').value = b.a;
    $('ib').value = b.b;
    $('iq').value = s(b.q);
    $('ic').value = s(b.c);
    $('ix').value = b.x ? s(b.x) : '';
    $('ie').checked = b.e;
    if (b.f) {
      $('fd').open = true;
      b.f.forEach((v, i) => ($('f' + (i + 1)).value = s(v)));
    }
  } else sug();
  if (d) {
    FI.forEach((i, j) => {
      const e = $(i);
      e.type === 'checkbox' ? (e.checked = d[j]) : (e.value = d[j]);
    });
    $('fd').open = !!(d[5] || d[6] || d[7]);
  }
  label();
  prev();
  if (!$('dF').open) $('dF').showModal();
}
function read() {
  const u = $('iu').value,
    a = $('ia').value,
    b = $('ib').value,
    c = parse($('ic').value),
    L = u === 'luce',
    x = L ? (parse($('ix').value) ?? 0) : 0;
  let q = parse($('iq').value),
    f = L ? [1, 2, 3].map((i) => parse($('f' + i).value)) : [null, null, null];
  const any = f.some((v) => v !== null);
  let er = '';
  if (!okDate(a) || !okDate(b)) er = 'Inserisci le date di inizio e fine del periodo.';
  else if (a > b) er = 'La data di fine viene prima di quella di inizio.';
  else if (num(b) - num(a) > 1100) er = 'Il periodo supera i 3 anni: controlla le date.';
  else if (num(b) > now()) er = 'La data di fine è nel futuro.';
  else if (any && f.some((v) => v === null || !(v >= 0))) er = 'Compila tutte e tre le fasce, anche con 0.';
  else if (q === null && !any) er = 'Inserisci il consumo.';
  else {
    if (any) {
      const s = Math.round(f.reduce((t, v) => t + v, 0) * 1000) / 1000;
      if (q === null) q = s;
      else if (Math.abs(s - q) > 2) er = `Le fasce sommano ${nf(s)} kWh, ma il consumo indicato è ${nf(q)}.`;
    }
    if (!er && !(q >= 0)) er = 'Il consumo deve essere un numero, per esempio 312 o 312,5.';
    else if (!er && (c === null || isNaN(c))) er = 'Inserisci il totale della bolletta, per esempio 84,30.';
    else if (!er && !(x >= 0)) er = 'Controlla l’importo del canone.';
  }
  return { er, b: { h: $('ih').value, u, a, b, q, c, x, f: any ? f : null, e: $('ie').checked } };
}
function prev() {
  const { er, b } = read();
  $('pv').hidden = !!er;
  if (er) return;
  const n = num(b.b) - num(b.a) + 1;
  $('pv').textContent =
    `${n} giorni, ${nf(b.q, Number.isInteger(b.q) ? 0 : 1)} ${U[b.u].un} per ${eu(b.c - b.x)}. In media ${nf(b.q / n, b.u === 'acqua' ? 2 : 1)} ${U[b.u].un} al giorno${b.q > 0 ? ` a ${eu((b.c - b.x) / b.q, b.u === 'luce' ? 3 : 2)} l’uno` : ''}.`;
}
const err = (t) => {
  $('er').textContent = t;
  $('er').hidden = false;
  $('er').scrollIntoView({ block: 'nearest' });
};
$('fm').addEventListener('input', () => {
  force = false;
  $('er').hidden = true;
  $('fS').textContent = editing ? 'Salva modifiche' : 'Salva bolletta';
  prev();
});
for (const i of ['iu', 'ih'])
  $(i).addEventListener('change', () => {
    label();
    if (!editing) sug();
    prev();
  });
$('fm').addEventListener('submit', (e) => {
  e.preventDefault();
  const { er, b } = read();
  if (er) return err(er);
  const ov = (real || []).find(
    (z) => z.id !== editing && z.u === b.u && z.h === b.h && z.a <= b.b && z.b >= b.a,
  );
  if (ov && !force) {
    force = true;
    $('fS').textContent = 'Salva comunque';
    return err(
      `C’è già una bolletta dal ${dt(ov.a)} al ${dt(ov.b)}: i giorni in comune verrebbero contati due volte.`,
    );
  }
  real ??= [];
  if (editing) real = real.map((z) => (z.id === editing ? { ...b, id: editing } : z));
  else real.push({ ...b, id: nid() });
  S.u = b.u;
  S.h = b.h;
  S.y = Math.floor(ym(num(b.b)) / 12);
  S.k = ym(num(b.b)) % 12;
  $('dF').close();
  store();
  draw();
  if (canSave) toast(editing ? 'Bolletta aggiornata.' : 'Bolletta salvata.');
  scrollTo(0, 0);
});
$('fD').onclick = () => {
  if ($('fD').textContent !== 'Conferma eliminazione') {
    $('fD').textContent = 'Conferma eliminazione';
    return;
  }
  real = real.filter((b) => b.id !== editing);
  store();
  $('dF').close();
  draw();
  toast('Bolletta eliminata.');
};
$('fX').onclick = () => $('dF').close();
document.querySelectorAll('.add').forEach((b) => (b.onclick = () => openF()));
