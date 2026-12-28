/* Dialog to add, change and delete an other cost. */
'use strict';

let cEd = null,
  cForce = false;
const cCat = () => $('cC').querySelector('input:checked')?.value,
  cReset = () => {
    cForce = false;
    $('cR').hidden = true;
    $('cS').textContent = cEd ? T('Save changes') : T('Save cost');
  },
  cErr = (t) => {
    $('cR').textContent = t;
    $('cR').hidden = false;
    $('cR').scrollIntoView({ block: 'nearest' });
  };
function openC(b) {
  cEd = b ? b.id : null;
  $('cF').reset();
  cReset();
  $('cT').textContent = b ? T('Change cost') : T('New cost');
  $('cD').hidden = !b;
  $('cD').textContent = T('Delete cost');
  $('cH').innerHTML = homes.map((h) => `<option value="${esc(h.id)}">${esc(h.n)}</option>`).join('');
  $('cH').value = b ? b.h : S.h;
  $('cL').hidden = homes.length < 2;
  $('cC').innerHTML = Object.entries(CAT)
    .map(
      ([t, n]) =>
        `<label><input type="radio" name="cat" value="${t}"${b?.t === t ? ' checked' : ''} /><span>${T(n)}</span></label>`,
    )
    .join('');
  if (b) {
    $('cA').value = b.a;
    $('cB').value = b.b;
    $('cE').value = String(b.c).replace('.', ',');
  }
  cPrev();
  $('dC').showModal();
}
function cRead() {
  const t = cCat(),
    a = $('cA').value,
    b = $('cB').value,
    c = parse($('cE').value);
  let er = '';
  if (!t) er = T('Select a category.');
  else if (!okDate(a) || !okDate(b)) er = T('Enter the first day and the last day of the period.');
  else if (a > b) er = T('The last day is before the first day.');
  else if (num(b) - num(a) > 1100)
    er = T('The period is longer than 3 years. Make sure that the dates are correct.');
  else if (num(b) > now() + 1100) er = T('The last day is more than 3 years in the future.');
  else if (c === null || isNaN(c)) er = T('Enter the amount, for example 84,30.');
  return { er, b: { h: $('cH').value, u: 'other', t, a, b, c, q: 0, x: 0, f: null, e: false } };
}
function cPrev() {
  const { er, b } = cRead();
  $('cP').hidden = !!er;
  if (er) return;
  const n = num(b.b) - num(b.a) + 1;
  // A shorter period than one month has no average.
  $('cP').textContent =
    n < 32
      ? (n === 1 ? T('1 day') : T('{0} days', n)) + ', ' + eu(b.c) + '.'
      : T('{0}, {1}. Average: {2} per month.', T('{0} days', n), eu(b.c), eu(((b.c / n) * 365) / 12));
}
$('cF').addEventListener('input', (e) => {
  cReset();
  // For a new cost, show the period after the last cost of the same category.
  if (!cEd && (e.target.name === 'cat' || e.target.id === 'cH'))
    [$('cA').value, $('cB').value] = nextPeriod(
      (real || []).filter((b) => b.u === 'other' && b.t === cCat() && b.h === $('cH').value),
    );
  cPrev();
});
$('cF').addEventListener('submit', (e) => {
  e.preventDefault();
  const { er, b } = cRead();
  if (er) return cErr(er);
  const ov = (real || []).find(
    (z) => z.id !== cEd && z.u === 'other' && z.t === b.t && z.h === b.h && z.a <= b.b && z.b >= b.a,
  );
  if (ov && !cForce) {
    cForce = true;
    $('cS').textContent = T('Save anyway');
    return cErr(
      T(
        'There is a cost of the same category from {0} to {1}. If you save, the app counts the same days two times.',
        dt(ov.a),
        dt(ov.b),
      ),
    );
  }
  real ??= [];
  if (cEd) real = real.map((z) => (z.id === cEd ? { ...b, id: cEd } : z));
  else real.push({ ...b, id: nid() });
  S.u = 'other';
  S.h = b.h;
  reveal('other');
  // Show the last month of the period, but not a month in the future.
  const k = Math.max(ym(num(b.a)), Math.min(ym(num(b.b)), ym(now())));
  S.y = Math.floor(k / 12);
  S.k = k % 12;
  $('dC').close();
  store();
  draw();
  if (canSave) toast(cEd ? T('The cost is changed.') : T('The cost is saved.'));
  scrollTo(0, 0);
});
$('cD').onclick = () => {
  if ($('cD').textContent !== T('Confirm deletion')) {
    $('cD').textContent = T('Confirm deletion');
    return;
  }
  real = real.filter((b) => b.id !== cEd);
  store();
  $('dC').close();
  draw();
  toast(T('The cost is deleted.'));
};
$('cX').onclick = () => $('dC').close();
