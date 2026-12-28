/* App start. The page must load this file last. */
'use strict';

const boot = (d) => {
  if (d?.S) {
    S = { ...S, ...d.S };
    if (!home()) S.h = homes[0].id;
  }
  draw();
  if (d?.f) openF(d.id ? (real || []).find((b) => b.id === d.id) : null, d.f);
};
/* A different tab saved data. Load that data, so that this tab does not replace it. */
addEventListener('storage', (e) => {
  if (e.key !== KEY && e.key !== null) return;
  load();
  draw();
  if ($('dH').open) hV();
  if ($('dD').open) dataV();
});
addEventListener('storage', (e) => e.key === ACC_KEY && showAccount());
window.claude?.hot?.snapshot?.(() => ({ S, id: editing, f: $('dF').open ? FI.map((i) => g($(i))) : null }));
if (window.claude?.hot?.ready) window.claude.hot.ready(boot);
else boot(window.claude?.hot?.data);
startAccount();
