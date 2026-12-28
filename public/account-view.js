/* Section "Account" in the dialog "Your data", and the dialog for the recovery code and the sign-out. */
'use strict';

let code = null,
  groups = [];
const PROBLEMS = {
  reply: () => T('The access did not work. Sign in again.'),
  canceled: () => T('You canceled the access.'),
  different: () => T('This device uses a different account. Sign out first, then use the new account.'),
  key: () => T('This browser cannot keep the personal key. The app does not save data in the account.'),
  net: () => T('The app cannot connect. Make sure that you are online, then try again.'),
  server: () => T('The account does not reply. Try again later.'),
};
/* The toast is behind an open dialog. Thus, the section shows the message. */
const tell = (e) => {
  $('aV').textContent = (PROBLEMS[e.kind] ?? PROBLEMS.server)();
  $('aV').hidden = false;
};

/* Until the privacy page is ready, only a person who opens the address with "#account" sees this section. */
const accountVisible = () => {
  if (!GOOGLE_ID) return false;
  try {
    return !!(getAccount() || localStorage.getItem(PREVIEW_KEY));
  } catch (e) {
    return false;
  }
};
function showAccount() {
  $('acc').hidden = !accountVisible();
  if ($('acc').hidden) return;
  const a = getAccount(),
    on = !!connected(),
    n = on ? pending() : 0,
    at = a?.at && new Date(a.at),
    two = (x) => String(x).padStart(2, '0');
  $('aOut').hidden = !!a;
  $('aIn').hidden = !a;
  if (!a) return;
  $('aE').textContent = a.email;
  $('aM').hidden = !!a.link;
  $('aR').hidden = !(on && a.again);
  $('aP').hidden = !n;
  $('aP').textContent = n === 1 ? T('1 change to save') : T('{0} changes to save', n);
  $('aS').textContent = !a.link
    ? T('The save is not active. First, make the recovery code.')
    : !on
      ? T('This device is not connected to the account now. Sign out, then sign in again.')
      : a.again
        ? T('The access is not valid now. Sign in again to save.')
        : problem === 'key'
          ? T('The personal key is not on this device. Sign out, then sign in again.')
          : problem === 'other'
            ? T(
                'A different device started this account with a different code. Sign out, then sign in again.',
              )
            : problem === 'net'
              ? T('The app saves the changes when the connection is back. You can continue to use the app.')
              : problem
                ? T('The account does not reply. The app tries again automatically.')
                : sending || n
                  ? T('The app saves the data now.')
                  : T(
                      'All data is saved, {0} at {1}',
                      dt([at.getFullYear(), two(at.getMonth() + 1), two(at.getDate())].join('-')),
                      two(at.getHours()) + ':' + two(at.getMinutes()),
                    );
}

/* One step of the dialog */
const TITLES = {
  code: () => T('Your recovery code'),
  confirm: () => T('Confirm the code'),
  exists: () => T('This account has data'),
  out: () => T('Sign out?'),
};
function openStep(step) {
  for (const e of $('dA').querySelectorAll('[data-step]')) e.hidden = e.dataset.step !== step;
  $('aT').textContent = TITLES[step]();
  $('aC').textContent = step === 'confirm' ? T('Back') : T('Cancel');
  $('aC').onclick = () => (step === 'confirm' ? openStep('code') : $('dA').close());
  if (!$('dA').open) $('dA').showModal();
  $('aT').focus();
  $('dA').scrollTop = 0;
}
/* The code stays only in memory. If the user closes the dialog, the app makes a new code the next time. */
$('dA').onclose = () => {
  code = null;
  $('aK').textContent = $('aI1').value = $('aI2').value = '';
};
async function startCode() {
  $('aV').hidden = true;
  $('aH').textContent = '';
  $('aM').disabled = true;
  try {
    if (await getUser(getAccount())) return openStep('exists');
    code = await Encryption.newCode();
    $('aK').innerHTML = code
      .split('-')
      .map((g, i) => `<li><small>${i + 1}</small>${g}</li>`)
      .join('');
    openStep('code');
  } catch (e) {
    tell(e);
  } finally {
    $('aM').disabled = false;
    showAccount();
  }
}
$('aG').onclick = $('aR').onclick = () => {
  try {
    signIn();
  } catch (e) {
    tell(Problem('key'));
  }
};
$('aM').onclick = startCode;
$('aCp').onclick = async () => {
  try {
    await navigator.clipboard.writeText(code);
    $('aH').textContent = T('The code is copied.');
  } catch (e) {
    $('aH').textContent = T('The app cannot copy the code. Write it on paper or download the file.');
  }
};
$('aF').onclick = () =>
  save(
    'track-my-bills-code.txt',
    T('Track my Bills: recovery code') + '\r\n\r\n' + code + '\r\n\r\n' + returnTo() + '\r\n',
    'text/plain',
  );
/* Ask for two random groups, in their sequence. */
$('aN').onclick = () => {
  const first = crypto.getRandomValues(new Uint32Array(2)),
    a = first[0] % 7,
    b = (a + 1 + (first[1] % 6)) % 7;
  groups = [a, b].sort();
  groups.forEach((g, i) => {
    $('aL' + (i + 1)).textContent = T('Group {0}', g + 1);
    $('aI' + (i + 1)).value = '';
  });
  $('aW').hidden = true;
  openStep('confirm');
  $('aI1').focus();
};
$('dA').querySelector('form').onsubmit = async (e) => {
  e.preventDefault();
  const right = groups.every((g, i) => {
    const s = $('aI' + (i + 1))
      .value.toUpperCase()
      .replace(/O/g, '0')
      .replace(/[IL]/g, '1');
    return s.replace(/[\s-]/g, '') === code.split('-')[g];
  });
  $('aW').hidden = right;
  if (!right) {
    $('aW').textContent = T('These groups are not correct. Compare them with the code that you saved.');
    return;
  }
  $('aY').disabled = true;
  try {
    const done = connect(code);
    $('dA').close();
    await done;
  } catch (x) {
    tell(Problem('key'));
  }
  $('aY').disabled = false;
  dataV();
  draw();
};
$('aX').onclick = () => {
  $('aD2').checked = false;
  // Before the first save, there is nothing to confirm.
  if (!getAccount()?.link) return leave();
  const n = pending();
  $('aQ').hidden = !n;
  $('aQ').textContent =
    n === 1 ? T('1 change is not in your account yet.') : T('{0} changes are not in your account yet.', n);
  openStep('out');
};
async function leave() {
  const clear = $('aD2').checked;
  $('aV').hidden = true;
  $('dA').close();
  if (clear) {
    pend = 'all';
    return $('cy').onclick();
  }
  await disconnect();
  dataV();
  draw();
}
$('aO').onclick = $('aZ').onclick = leave;
$('aB2').onclick = () => $('dA').close();

/* App start: read the reply of Google and remove it from the address immediately. */
async function startAccount() {
  const h = location.hash.slice(1),
    reply = new URLSearchParams(h);
  try {
    if (h === 'account') localStorage.setItem(PREVIEW_KEY, '1');
  } catch (e) {}
  if (h === 'account' || reply.has('state')) history.replaceState(null, '', location.pathname);
  showAccount();
  if (GOOGLE_ID && reply.has('state')) {
    $('bData').click();
    try {
      await finishSignIn(reply);
      showAccount();
      if (!getAccount().link) await startCode();
    } catch (e) {
      tell(e);
    }
  }
  saveAccount();
}
addEventListener('hashchange', startAccount);
addEventListener('online', saveAccount);
document.addEventListener('visibilitychange', () => document.hidden || saveAccount());
