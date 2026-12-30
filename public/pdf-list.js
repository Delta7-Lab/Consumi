/* Dialog "Bills found": the bills of more than one PDF file. The app saves nothing before the user taps the button. */
'use strict';

/* An item has:
   n = number, r = result of the reader, file = name of the file, v = values in the sequence of FI,
   own = the user selected a home only for this bill, on = the app includes the bill,
   seen = the user examined the values, ok = the bills that can have the same days, after a confirmation. */
let pdfBills = [],
  pdfProblems = [],
  pdfCount = 0,
  savedCount = 0;

/* The missing values of an item, as texts. */
const missingValues = ({ v, r, seen }) => {
  const [, u, a, b, q, f1, f2, f3, c] = v,
    l = [];
  if (!u) l.push(T('The utility is missing.'));
  if (!a || !b) l.push(T('The dates are missing.'));
  if (!q && !(f1 && f2 && f3)) l.push(T('The consumption is missing.'));
  if (!c) l.push(T('The total is missing.'));
  // An optional value can also be uncertain. Without this, the cost is incorrect and the user does not know it.
  if (!l.length && !seen && (r.x?.many || r.f?.many)) l.push(T('The PDF file has different values.'));
  if (!l.length) {
    const { er } = read(v);
    if (er) l.push(er);
  }
  return l;
};

/* Compare an item with the bills in "taken". z.ref = id of a saved bill, or number of an item. */
const compareItem = (i, b, taken) => {
  const l = taken.filter((z) => z.ref !== i.n && z.h === b.h && z.u === b.u && z.a <= b.b && z.b >= b.a);
  return {
    same: l.find((z) => z.a === b.a && z.b === b.b),
    overlap: l.find((z) => !i.ok.includes(z.ref) && !z.item?.ok.includes(i.n)),
  };
};
const savedBills = () => (real || []).map((b) => ({ ...b, ref: b.id }));
/* The group of each item. An item is ready only if no saved bill and no ready item before it has the same days. */
const billGroups = () => {
  const taken = savedBills(),
    o = { ready: [], missing: [], overlap: [], same: [], out: [] };
  for (const i of pdfBills) {
    const missing = missingValues(i),
      { b } = read(i.v);
    if (missing.length) {
      // The dates are sufficient to find a saved bill. The user must not complete it again.
      const { same } = compareItem(i, b, savedBills());
      if (same) o.same.push({ i, z: same });
      else o[i.on ? 'missing' : 'out'].push({ i, missing });
      continue;
    }
    const { same, overlap } = compareItem(i, b, taken);
    if (same) o.same.push({ i, b, z: same });
    else if (overlap) o[i.on ? 'overlap' : 'out'].push({ i, b, z: overlap });
    else {
      o.ready.push({ i, b });
      if (i.on) taken.push({ ...b, ref: i.n, item: i });
    }
  }
  return o;
};
/* The bills that the button saves. */
const selected = (o) => o.ready.filter((e) => e.i.on);

const openList = (found, problems, count, h) => {
  pdfBills = found.map((e, n) => ({
    ...e,
    n,
    v: pdfValues(e.r, h),
    own: false,
    on: true,
    seen: false,
    ok: [],
  }));
  pdfProblems = problems;
  pdfCount = count;
  savedCount = 0;
  $('lO').innerHTML = homes.map((e) => `<option value="${esc(e.id)}">${esc(e.n)}</option>`).join('');
  $('lO').value = h;
  drawList();
  if (!$('dL').open) $('dL').showModal();
  $('dL').scrollTop = 0;
  $('lQ').focus();
};

/* HTML of one bill. e = {i, b, z, missing} from billGroups(). */
const listRow = (e, group) => {
  const { i, b, z, missing } = e,
    [h, u, first, last, q, , , , c, x] = i.v,
    un = U[u]?.un ?? '',
    amount = (v) => nf(v, Math.min(3, (String(v).split('.')[1] ?? '').length)) + ' ' + un,
    values = [
      ...(b
        ? [amount(b.q), eu(b.c)]
        : [parse(q) >= 0 && q ? amount(parse(q)) : '', parse(c) >= 0 && c ? eu(parse(c)) : '']),
    ].filter(Boolean),
    period = okDate(first) && okDate(last) ? `${dt(first)} – ${dt(last)}` : '',
    name = u ? T(U[u].n) : T('Bill'),
    notes = [];
  if (b?.x > 0) notes.push(T('License fee or other unrelated items: {0}', eu(b.x)));
  if (h !== $('lO').value) notes.push(T('Home: {0}', homes.find((e) => e.id === h)?.n ?? ''));
  if (z && group === 'same')
    notes.push(
      z.item
        ? T('The same bill is also in the file "{0}".', z.item.file)
        : b && (z.q !== b.q || z.c !== b.c)
          ? T('The saved bill has different values: {0}, {1}.', amount(z.q), eu(z.c))
          : '',
    );
  if (z && group !== 'same') notes.push(T('Days in common with the bill {0} – {1}', dt(z.a), dt(z.b)));
  if (group !== 'ready') notes.push(i.file);
  const icon = u ? document.querySelector(`#tabs [data-u="${u}"] svg`).outerHTML : '';
  return `<div class="bl${group === 'ready' ? '' : ' no'}">${
    group === 'ready'
      ? `<label><input type="checkbox" data-n="${i.n}" ${i.on ? 'checked' : ''} aria-label="${esc(T('Include the bill: {0}, {1}', name, period))}" /></label>`
      : ''
  }<button data-n="${i.n}"><b>${icon}${name}</b>${period ? `<span>${period}</span>` : ''}${
    values.length ? `<span class="num">${values.join(', ')}</span>` : ''
  }${(missing ?? []).map((t) => `<small class="err">${esc(t)}</small>`).join('')}${notes
    .filter(Boolean)
    .map((t) => `<small>${esc(t)}</small>`)
    .join(
      '',
    )}<svg class="ar" viewBox="0 0 10 16" aria-hidden="true"><path d="M2 2l6 6-6 6" /></svg></button></div>`;
};

const drawList = () => {
  // A different device can delete the home while the list is open.
  if (!homes.some((h) => h.id === $('lO').value)) $('lO').value = S.h;
  for (const i of pdfBills) if (!homes.some((h) => h.id === i.v[0])) i.v[0] = $('lO').value;
  const o = billGroups(),
    n = selected(o).length,
    group = (title, text, rows) =>
      rows.length ? `<section><h3>${title}</h3><p>${text}</p><div>${rows.join('')}</div></section>` : '',
    rows = (k) => o[k].map((e) => listRow(e, k));
  $('lS').textContent = pdfProblems.length
    ? T(
        'Selected files: {0}. Bills found: {1}. Files that the app cannot read: {2}.',
        pdfCount,
        pdfBills.length + savedCount,
        pdfProblems.length,
      )
    : T('Selected files: {0}. Bills found: {1}.', pdfCount, pdfBills.length + savedCount);
  $('lV').hidden = !savedCount;
  $('lV').textContent = T('Saved bills: {0}. The items below are not saved.', savedCount);
  $('lA').hidden = homes.length < 2 || !pdfBills.length;
  $('lG').innerHTML =
    group(
      T('Ready: {0}', o.ready.length),
      T('Clear the box of a bill that you do not want. Tap a bill to examine or correct it.'),
      rows('ready'),
    ) +
    group(
      T('To complete: {0}', o.missing.length),
      T('Tap the bill and write the missing value.'),
      rows('missing'),
    ) +
    group(
      T('Days in common: {0}', o.overlap.length),
      T('A different bill already contains some of these days. Examine the bill before you add it.'),
      rows('overlap'),
    ) +
    group(
      T('Already there: {0}', o.same.length),
      T('The app does not save these bills again.'),
      rows('same'),
    ) +
    group(T('Not included: {0}', o.out.length), T('To include a bill again, tap it.'), rows('out')) +
    group(
      T('Files that the app cannot read: {0}', pdfProblems.length),
      T('You can write the values of these bills by hand.'),
      pdfProblems.map((p) => {
        const [title, text] = pdfText(p.status);
        return `<div class="bl no bad"><b>${esc(p.file)}</b><small>${title}</small>${
          p.status === 'empty'
            ? `<small>${text}</small><a class="lk" href="https://blackout-pdf.web.app" target="_blank" rel="noopener">${T('Open BlackoutPDF')}</a>`
            : ''
        }</div>`;
      }),
    );
  $('lZ').textContent = n === 1 ? T('Save 1 bill') : T('Save {0} bills', n);
  $('lZ').dataset.count = n;
  $('lF').hidden = !n;
  $('lC').hidden = true;
  $('lB').hidden = false;
};
/* Draw the list again and keep the focus on the same bill. */
const refocus = (n, tag) => {
  drawList();
  ($('lG').querySelector(`${tag}[data-n="${n}"]`) ?? $('lQ')).focus();
};

$('lO').onchange = () => {
  for (const i of pdfBills) if (!i.own) i.v[0] = $('lO').value;
  drawList();
};
$('lG').addEventListener('change', (e) => {
  const i = pdfBills.find((i) => i.n === +e.target.dataset.n);
  i.on = e.target.checked;
  refocus(i.n, 'input');
});
$('lG').addEventListener('click', (e) => {
  const t = e.target.closest('button');
  if (!t) return;
  const i = pdfBills.find((i) => i.n === +t.dataset.n);
  showPdfBill(i.r, i.v, i);
});

/* The user confirms the values of an item in the bill dialog. b = the bill from read(). */
const keepInList = (b) => {
  const i = fromList,
    taken = [...savedBills(), ...selected(billGroups()).map((e) => ({ ...e.b, ref: e.i.n, item: e.i }))],
    { same } = compareItem(i, b, taken),
    l = taken.filter((z) => z.ref !== i.n && z.h === b.h && z.u === b.u && z.a <= b.b && z.b >= b.a);
  if (same)
    return err(
      T('A bill with the same home, utility and dates is already there. The app does not add it again.'),
    );
  if (l.length && !force) return askOverlap(l[0], T('Add anyway'));
  i.v = FI.map((k) => g($(k)));
  if (i.v[0] !== $('lO').value) i.own = true;
  i.on = i.seen = true;
  i.ok = l.map((z) => z.ref);
  $('dF').close();
  refocus(i.n, 'button');
};
$('fK').onclick = () => {
  const i = fromList;
  i.on = false;
  $('dF').close();
  refocus(i.n, 'button');
};

$('lZ').onclick = () => {
  const o = billGroups(),
    l = selected(o);
  // The saved data can change while the list is open, for example on a different device. Then show the list again.
  if (!l.length || l.length !== +$('lZ').dataset.count) return drawList();
  real ??= [];
  for (const { b } of l) real.push({ ...b, id: nid() });
  // Show the home and the utility of the saved bills. Keep the current utility if it is one of them.
  const main = l.find((e) => e.b.h === $('lO').value && e.b.u === S.u) ?? l[0];
  for (const { b } of l) {
    S.h = b.h;
    reveal(b.u);
  }
  S.h = main.b.h;
  S.u = main.b.u;
  S.y = S.k = null;
  pdfBills = pdfBills.filter((i) => !l.some((e) => e.i === i));
  savedCount += l.length;
  store();
  draw();
  scrollTo(0, 0);
  if (canSave && !unsaved() && !pdfProblems.length) {
    $('dL').close();
    toast(savedCount === 1 ? T('The bill is saved.') : T('{0} bills are saved.', savedCount));
    return;
  }
  drawList();
  $('lV').hidden = !canSave;
  $('dL').scrollTop = 0;
  $('lQ').focus();
};

/* Bills that the user can lose: the ready ones and the ones that need work. */
const unsaved = () => {
  const o = billGroups();
  return selected(o).length + o.missing.length + o.overlap.length;
};
const closeList = () => {
  const n = unsaved();
  if (!n) return $('dL').close();
  $('lW').textContent =
    n === 1
      ? T('1 bill is not saved. If you close the list, you must read the file again.')
      : T('{0} bills are not saved. If you close the list, you must read the files again.', n);
  $('lF').hidden = $('lC').hidden = false;
  $('lB').hidden = true;
  $('lK').focus();
};
$('lX').onclick = closeList;
$('lK').onclick = () => {
  drawList();
  $('lQ').focus();
};
$('lY').onclick = () => $('dL').close();
$('dL').addEventListener('cancel', (e) => {
  e.preventDefault();
  closeList();
});
/* The list contains names of files. Do not keep them after the user closes it. */
$('dL').addEventListener('close', () => {
  pdfBills = [];
  pdfProblems = [];
  $('lG').innerHTML = '';
});
