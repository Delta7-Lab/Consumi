/* Finestra "Le tue case". */
'use strict';

/* case */
let hEd = null;
const hV = () => {
  $('hF').hidden = true;
  $('hN').hidden = false;
  $('hL').innerHTML = homes
    .map((h) => {
      const n = (real || []).filter((b) => b.h === h.id).length;
      return `<div class="hm"><button data-h="${esc(h.id)}" aria-pressed="${h.id === S.h}">${h.id === S.h ? '<svg viewBox="0 0 20 16" aria-hidden="true"><path d="M2 8l5 6L18 2"/></svg>' : ''}<b>${esc(h.n)}</b><small>${real === null ? 'Dati di esempio' : n === 1 ? '1 bolletta' : n + ' bollette'}</small></button><button class="ed" data-e="${esc(h.id)}" aria-label="Modifica ${esc(h.n)}">Modifica</button></div>`;
    })
    .join('');
};
const hO = (h) => {
  hEd = h;
  $('hQ').textContent = h ? 'Nome della casa' : 'Nome della nuova casa';
  $('hI').value = h ? h.n : '';
  $('hE').hidden = true;
  $('hD').hidden = !h || homes.length < 2;
  $('hD').textContent = 'Elimina casa';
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
      ? 'Scrivi un nome.'
      : homes.some((h) => h !== hEd && h.n.toLowerCase() === n.toLowerCase())
        ? 'Hai già una casa con questo nome.'
        : '';
  if (er) {
    $('hE').textContent = er;
    $('hE').hidden = false;
    return;
  }
  real ??= [];
  if (hEd) hEd.n = n;
  else {
    const h = { id: nid(), n };
    homes.push(h);
    S.h = h.id;
    S.y = S.k = null;
  }
  store();
  draw();
  hEd ? hV() : $('dH').close();
};
$('hD').onclick = () => {
  const n = (real || []).filter((b) => b.h === hEd.id).length,
    t = n ? `Conferma: elimina anche ${n === 1 ? '1 bolletta' : n + ' bollette'}` : 'Conferma eliminazione';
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
