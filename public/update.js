/* Section "App version" and the message for a new version. */
'use strict';

const CHECK_EVERY = 10 * 60e3;
let lastCheck = 0;

/* Read the version that is on the site now. */
async function siteVersion() {
  const r = await fetch('version.js', { cache: 'no-store' }),
    v = r.ok && (await r.text()).match(/VERSION = '([^']+)'/);
  if (!v) throw Error('There is no version.');
  return v[1];
}
/* If the browser cannot save data, a reload deletes the bills. Thus, do not load the page again. */
function loadNew() {
  if (canSave || !real?.length) return location.reload();
  $('vM').textContent = T('This browser cannot save data. Download a backup, then open the app again.');
  if (!$('dD').open) $('bData').click();
}
/* Look for a new version when the user opens the app or goes back to it. */
async function lookForNew() {
  if (document.hidden || Date.now() - lastCheck < CHECK_EVERY) return;
  lastCheck = Date.now();
  try {
    $('upd').hidden = (await siteVersion()) === VERSION;
  } catch (e) {}
}
$('vN').textContent = VERSION;
$('uB').onclick = loadNew;
$('vB').onclick = async () => {
  $('vB').disabled = true;
  $('vM').textContent = '';
  try {
    if ((await siteVersion()) !== VERSION) loadNew();
    else $('vM').textContent = T('You have the latest version.');
  } catch (e) {
    $('vM').textContent = T('The app cannot find the site. Make sure that you are online.');
  }
  $('vB').disabled = false;
};
/* Load the page again. If the site does not reply, keep the open page: without a connection, the reload shows an error. */
$('bR').onclick = async () => {
  $('bR').disabled = true;
  try {
    await siteVersion();
    loadNew();
  } catch (e) {
    toast(T('The app cannot find the site. Make sure that you are online.'));
  }
  $('bR').disabled = false;
};
document.addEventListener('visibilitychange', lookForNew);
lookForNew();
