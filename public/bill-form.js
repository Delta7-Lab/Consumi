/* Dialog to add, change and delete a bill. */
'use strict';

/* form */
const FI = ['ih', 'iu', 'ia', 'ib', 'iq', 'f1', 'f2', 'f3', 'ic', 'ix', 'ie'],
  g = (e) => (e.type === 'checkbox' ? e.checked : e.value);
const label = () => {
  const u = $('iu').value;
  $('ql').textContent = T('Consumption in {0}', U[u].un);
  $('qh').textContent = T(U[u].h);
  $('fd').hidden = $('xl').hidden = u !== 'luce';
};
/* The values that the app read from a PDF file, or null. */
let fromPdf = null,
  /* The item of the list "Bills found" that is open in this dialog, or null. */
  fromList = null;
/* Show only the visible sections of the selected home. Keep the utility of a bill that the user changes or read from a PDF. */
const utilities = (u = $('iu').value) => {
  const bill = Object.keys(U).filter((k) => k !== 'other'),
    w = shown(homes.find((h) => h.id === $('ih').value)).filter((k) => k !== 'other'),
    v = w.length ? w : bill,
    keep = editing || u === fromPdf?.u;
  $('iu').innerHTML = bill
    .filter((k) => v.includes(k) || (keep && k === u))
    .map((k) => `<option value="${k}">${T(U[k].n)}</option>`)
    .join('');
  $('iu').value = v.includes(u) || keep ? u : v[0];
};
/* First and last day of the period after the latest item in a list. */
const nextPeriod = (list) => {
  const l = [...list].sort((a, b) => (a.b < b.b ? 1 : -1))[0];
  if (!l) return ['', ''];
  const A = num(l.b) + 1,
    len = num(l.b) - num(l.a) + 1,
    k = ym(A),
    n = Math.max(1, Math.round(len / 30.4));
  return [iso(A), iso(A === first(k) ? first(k + n) - 1 : A + len - 1)];
};
const sug = () => {
  [$('ia').value, $('ib').value] = nextPeriod(
    (real || []).filter((b) => b.u === $('iu').value && b.h === $('ih').value),
  );
};
const saveText = () => (editing ? T('Save changes') : fromList ? T('Add to the list') : T('Save bill'));
/* b = bill to change, d = values of the fields, r = result of a PDF file, item = item of the list "Bills found" */
function openF(b, d, r, item) {
  editing = b ? b.id : null;
  fromPdf = r ?? null;
  fromList = item ?? null;
  force = false;
  $('fm').reset();
  $('fT').textContent = b ? T('Change bill') : T('New bill');
  $('fD').hidden = !b;
  $('fD').textContent = T('Delete bill');
  $('fd').open = false;
  $('er').hidden = true;
  $('ih').innerHTML = homes.map((h) => `<option value="${esc(h.id)}">${esc(h.n)}</option>`).join('');
  $('ih').value = b ? b.h : S.h;
  $('hl').hidden = homes.length < 2;
  utilities(b ? b.u : S.u);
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
      if (i === 'iu') utilities(d[j]);
      else e.type === 'checkbox' ? (e.checked = d[j]) : (e.value = d[j]);
    });
    $('fd').open = !!(d[5] || d[6] || d[7]);
  }
  label();
  pdfNotes(r);
  $('fS').textContent = saveText();
  prev();
  if (!$('dF').open) $('dF').showModal();
}
/* Examine the values and make a bill. v = values in the sequence of FI. */
function read(v = FI.map((i) => g($(i)))) {
  const [h, u, a, b, iq, f1, f2, f3, ic, ix, e] = v,
    c = parse(ic),
    L = u === 'luce',
    x = L ? (parse(ix) ?? 0) : 0;
  let q = parse(iq),
    f = L ? [f1, f2, f3].map(parse) : [null, null, null];
  const any = f.some((v) => v !== null);
  let er = '';
  if (!okDate(a) || !okDate(b)) er = T('Enter the first day and the last day of the period.');
  else if (a > b) er = T('The last day is before the first day.');
  else if (num(b) - num(a) > 1100)
    er = T('The period is longer than 3 years. Make sure that the dates are correct.');
  else if (num(b) > now()) er = T('The last day is in the future.');
  else if (any && f.some((v) => v === null || !(v >= 0)))
    er = T('Enter a value for each of the three time bands. You can enter 0.');
  else if (q === null && !any) er = T('Enter the consumption.');
  else {
    if (any) {
      const s = Math.round(f.reduce((t, v) => t + v, 0) * 1000) / 1000;
      if (q === null) q = s;
      else if (Math.abs(s - q) > 2)
        er = T('The total of the time bands is {0} kWh, but the consumption is {1} kWh.', nf(s), nf(q));
    }
    if (!er && !(q >= 0)) er = T('The consumption must be a number, for example 312 or 312,5.');
    else if (!er && (c === null || isNaN(c))) er = T('Enter the total of the bill, for example 84,30.');
    else if (!er && !(x >= 0)) er = T('The license fee must be a number, 0 or more.');
  }
  return { er, b: { h, u, a, b, q, c, x, f: any ? f : null, e } };
}
function prev() {
  const { er, b } = read();
  $('pv').hidden = !!er;
  if (er) return;
  const n = num(b.b) - num(b.a) + 1;
  const un = U[b.u].un;
  $('pv').textContent =
    T(
      '{0}, {1} for {2}. Average: {3} per day',
      n === 1 ? T('1 day') : T('{0} days', n),
      nf(b.q, Number.isInteger(b.q) ? 0 : 1) + ' ' + un,
      eu(b.c - b.x),
      nf(b.q / n, b.u === 'acqua' ? 2 : 1) + ' ' + un,
    ) +
    (b.q > 0 ? ', ' + T('{0} per {1}', eu((b.c - b.x) / b.q, b.u === 'luce' ? 3 : 2), un) : '') +
    '.';
}
const err = (t) => {
  $('er').textContent = t;
  $('er').hidden = false;
  $('er').scrollIntoView({ block: 'nearest' });
};
/* Two bills have some days in common. The user must tap the button again. */
const askOverlap = (z, button) => {
  force = true;
  $('fS').textContent = button;
  err(
    T(
      'There is a bill from {0} to {1}. If you save, the app counts the same days two times.',
      dt(z.a),
      dt(z.b),
    ),
  );
};
$('fm').addEventListener('input', () => {
  force = false;
  $('er').hidden = true;
  $('fS').textContent = saveText();
  prev();
});
for (const i of ['iu', 'ih'])
  $(i).addEventListener('change', () => {
    if (i === 'ih') utilities();
    label();
    if (!editing && !fromPdf) sug(); // keep the dates of the PDF
    prev();
  });
$('fm').addEventListener('submit', (e) => {
  e.preventDefault();
  const { er, b } = read();
  if (er) return err(er);
  if (fromList) return keepInList(b);
  const ov = (real || []).find(
    (z) => z.id !== editing && z.u === b.u && z.h === b.h && z.a <= b.b && z.b >= b.a,
  );
  if (ov && !force) return askOverlap(ov, T('Save anyway'));
  real ??= [];
  if (editing) real = real.map((z) => (z.id === editing ? { ...b, id: editing } : z));
  else real.push({ ...b, id: nid() });
  S.u = b.u;
  S.h = b.h;
  reveal(b.u);
  S.y = Math.floor(ym(num(b.b)) / 12);
  S.k = ym(num(b.b)) % 12;
  $('dF').close();
  store();
  draw();
  if (canSave) toast(editing ? T('The bill is changed.') : T('The bill is saved.'));
  scrollTo(0, 0);
});
$('fD').onclick = () => {
  if ($('fD').textContent !== T('Confirm deletion')) {
    $('fD').textContent = T('Confirm deletion');
    return;
  }
  real = real.filter((b) => b.id !== editing);
  store();
  $('dF').close();
  draw();
  toast(T('The bill is deleted.'));
};
$('fX').onclick = () => $('dF').close();
document.querySelectorAll('.add').forEach((b) => (b.onclick = () => (S.u === 'other' ? openC() : openF())));
