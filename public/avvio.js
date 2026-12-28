/* Avvio. Va caricato per ultimo. */
'use strict';

const boot = (d) => {
  if (d?.S) {
    S = { ...S, ...d.S };
    if (!home()) S.h = homes[0].id;
  }
  draw();
  if (d?.f) openF(d.id ? (real || []).find((b) => b.id === d.id) : null, d.f);
};
/* un'altra scheda ha salvato: si riparte dai suoi dati, per non sovrascriverli */
addEventListener('storage', (e) => {
  if (e.key !== KEY && e.key !== null) return;
  carica();
  draw();
  if ($('dH').open) hV();
  if ($('dD').open) dataV();
});
window.claude?.hot?.snapshot?.(() => ({ S, id: editing, f: $('dF').open ? FI.map((i) => g($(i))) : null }));
if (window.claude?.hot?.ready) window.claude.hot.ready(boot);
else boot(window.claude?.hot?.data);
