/* Dialog "Your homes". */
'use strict';

/* homes */
let hEd = null;
const hV = () => {
  $('hF').hidden = true;
  $('hN').hidden = false;
  $('hL').innerHTML = homes
    .map((h) => {
      const n = nItems((real || []).filter((b) => b.h === h.id));
      return `<div class="hm"><button data-h="${esc(h.id)}" aria-pressed="${h.id === S.h}">${h.id === S.h ? '<svg viewBox="0 0 20 16" aria-hidden="true"><path d="M2 8l5 6L18 2"/></svg>' : ''}<b>${esc(h.n)}</b><small>${real === null ? T('Example data') : n}</small></button><button class="ed" data-e="${esc(h.id)}" aria-label="${T('Change {0}', esc(h.n))}">${T('Change')}</button></div>`;
    })
    .join('');
};
/* Sections: the text of each row changes when the user selects it. */
const hSel = () => [...$('hU').querySelectorAll('input:checked')].map((i) => i.value),
  hText = () => {
    for (const s of $('hU').querySelectorAll('small')) {
      const l = (real || []).filter((b) => b.h === hEd?.id && b.u === s.dataset.n);
      s.textContent = !l.length
        ? s.dataset.n === 'other'
          ? T('No costs')
          : T('No bills')
        : hSel().includes(s.dataset.n)
          ? nItems(l)
          : T('Hidden, {0} saved', nItems(l));
    }
  };
$('hU').onchange = () => {
  $('hE').hidden = true;
  hText();
};
const hO = (h) => {
  hEd = h;
  $('hU').innerHTML = Object.keys(U)
    .map(
      (u) =>
        `<label class="se">${$('tabs').querySelector(`button[data-u=${u}] svg`).outerHTML}<span>${T(U[u].n)}<small data-n="${u}"></small></span><input type="checkbox" value="${u}"${!h || shown(h).includes(u) ? ' checked' : ''} /></label>`,
    )
    .join('');
  hText();
  $('hQ').textContent = h ? T('Name of the home') : T('Name of the new home');
  $('hI').value = h ? h.n : '';
  $('hE').hidden = true;
  $('hD').hidden = !h || homes.length < 2;
  $('hD').textContent = T('Delete home');
  $('hF').hidden = false;
  $('hN').hidden = true;
  $('hI').focus();
};
$('bHome').onclick = () => {
  hV();
  $('dH').showModal();
};
$('hX').onclick = () => $('dH').close();
$('hN').onclick = () => hO(null);
$('hC').onclick = hV;
$('hL').onclick = (e) => {
  const b = e.target.closest('button');
  if (!b) return;
  if (b.dataset.e) return hO(homes.find((h) => h.id === b.dataset.e));
  S.h = b.dataset.h;
  S.y = S.k = null;
  all = false;
  if (real) store();
  $('dH').close();
  draw();
};
$('hF').onsubmit = (e) => {
  e.preventDefault();
  const n = hName($('hI').value),
    er = !n
      ? T('Enter a name.')
      : homes.some((h) => h !== hEd && h.n.toLowerCase() === n.toLowerCase())
        ? T('There is a home with this name. Enter a different name.')
        : !hSel().length
          ? T('Select one or more sections.')
          : '';
  if (er) {
    $('hE').textContent = er;
    $('hE').hidden = false;
    return;
  }
  real ??= [];
  const off = Object.keys(U).filter((u) => !hSel().includes(u));
  if (hEd) {
    hEd.n = n;
    hEd.off = off;
  } else {
    const h = { id: nid(), n, off };
    homes.push(h);
    S.h = h.id;
    S.y = S.k = null;
  }
  store();
  draw();
  hEd ? hV() : $('dH').close();
};
$('hD').onclick = () => {
  const l = (real || []).filter((b) => b.h === hEd.id),
    t = l.length ? T('Confirm: also delete {0}', nItems(l)) : T('Confirm deletion');
  if ($('hD').textContent !== t) {
    $('hD').textContent = t;
    return;
  }
  real = (real || []).filter((b) => b.h !== hEd.id);
  homes = homes.filter((h) => h !== hEd);
  if (S.h === hEd.id) {
    S.h = homes[0].id;
    S.y = S.k = null;
  }
  store();
  draw();
  hV();
};
