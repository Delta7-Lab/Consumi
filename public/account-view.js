/* Section "Account" in the dialog "Your data", and the dialog for the recovery code, the sign-out and the deletion. */
'use strict';

let code = null,
  renew = false, // true = a new code for an account that has data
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

function showAccount() {
  $('acc').hidden = !GOOGLE_ID;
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
  $('aU').hidden = !(on && problem === 'code');
  $('aNw').hidden = !(on && a.made && !a.again && !problem);
  $('aR').hidden = !(on && a.again && a.again !== 'deleted');
  $('aDl').hidden = a.again === 'deleted';
  $('aP').hidden = !n;
  $('aP').textContent = n === 1 ? T('1 change to save') : T('{0} changes to save', n);
  $('aS').textContent = !a.link
    ? T('The save is not active. First, make the recovery code.')
    : !on
      ? T('This device is not connected to the account now. Sign out, then sign in again.')
      : a.again === 'deleted'
        ? T('This account is deleted. The bills on this device stay. Sign out to continue.')
        : a.again
          ? T('The access is not valid now. Sign in again to save.')
          : problem === 'key'
            ? T('The personal key is not on this device. Sign out, then sign in again.')
            : problem === 'code'
              ? T('A different device made a new recovery code. Write the new code to continue.')
              : problem === 'empty'
                ? T('The account has no data now. Sign out, then sign in again.')
                : problem === 'other'
                  ? T(
                      'A different device started this account with a different code. Sign out, then sign in again.',
                    )
                  : problem === 'net'
                    ? T(
                        'The app saves the changes when the connection is back. You can continue to use the app.',
                      )
                    : problem
                      ? T('The account does not reply. The app tries again automatically.')
                      : sending || n || !at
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
  check: () => T('Confirm the code'),
  confirm: () => T('Confirm the code'),
  keep: () => T('The new code is active'),
  open: () => T('Open your bills'),
  lost: () => T('You cannot find the code?'),
  out: () => T('Sign out?'),
  remove: () => T('Delete the account?'),
  sure: () => T('Delete the account?'),
  removed: () => T('The account is deleted'),
};
function openStep(step) {
  for (const e of $('dA').querySelectorAll('[data-step]')) e.hidden = e.dataset.step !== step;
  for (const e of $('dA').querySelectorAll('[data-new]')) e.hidden = (e.dataset.new === 'yes') !== renew;
  // A password manager keeps the code with the email of the account.
  for (const e of $('dA').querySelectorAll('[name=username]')) e.value = getAccount()?.email ?? '';
  hideCode();
  // A new tab, because the code stays only in this page.
  const subject = {
    code: 'code',
    check: 'keep',
    confirm: 'keep',
    open: 'device',
    lost: 'lost',
    remove: 'delete',
  }[step];
  $('aGu').hidden = !subject;
  $('aGu').href = 'guide.html?tab#' + subject;
  $('aT').textContent = TITLES[step]();
  const back = { check: 'code', confirm: renew ? 'code' : 'check', lost: 'open' }[step];
  $('aC').textContent = back ? T('Back') : step === 'keep' || step === 'removed' ? T('Close') : T('Cancel');
  $('aC').onclick = () => (back ? openStep(back) : $('dA').close());
  if (!$('dA').open) $('dA').showModal();
  $('aT').focus();
  $('dA').scrollTop = 0;
}
/* The user can see the characters in the fields for the code. */
const hideCode = () => {
  for (const e of $('dA').querySelectorAll('[data-show]')) {
    $(e.dataset.show).type = 'password';
    e.textContent = T('Show');
  }
};
for (const e of $('dA').querySelectorAll('[data-show]'))
  e.onclick = () => {
    const hidden = $(e.dataset.show).type === 'password';
    $(e.dataset.show).type = hidden ? 'text' : 'password';
    e.textContent = hidden ? T('Hide') : T('Show');
  };
/* Some browsers let the app offer the code to their password manager. The others examine the form that the user
   sends. The app does not keep the code. */
const offerCode = (password) => {
  try {
    navigator.credentials
      .store(new PasswordCredential({ id: getAccount().email, name: 'Track my Bills', password }))
      .catch(() => {});
  } catch (e) {}
};
const plainCode = (s) => s.toUpperCase().replace(/O/g, '0').replace(/[IL]/g, '1').replace(/[\s-]/g, '');
/* The code stays only in memory. If the user closes the dialog, the app makes a new code the next time. */
$('dA').onclose = () => {
  // The browser can send this event late, when the dialog is open again with a new code.
  if ($('dA').open) return;
  code = null;
  renew = false;
  hideCode();
  $('aK').textContent = '';
  for (const i of ['aS1', 'aS2', 'aJ', 'aJ2', 'aI1', 'aI2']) $(i).value = '';
};
async function startCode() {
  $('aV').hidden = true;
  $('aH').textContent = '';
  $('aM').disabled = true;
  try {
    const user = !renew && (await getUser(getAccount()));
    if (user) {
      const n = (real ?? []).length;
      $('aJe').hidden = true;
      $('aJn').hidden = !n || !!getAccount().link;
      $('aJn').textContent = T(
        'This phone has {0}. The app adds this data to the account, without duplicates.',
        nItems(real ?? []),
      );
      return openStep('open');
    }
    code = await Encryption.newCode();
    $('aK').innerHTML = code
      .split('-')
      .map((g, i) => `<li><small>${i + 1}</small>${g}</li>`)
      .join('');
    // An old code stays valid until the user confirms the new one. Thus, do not offer the new code before that.
    $('aS1').value = renew ? '' : code;
    openStep('code');
  } catch (e) {
    tell(e);
  } finally {
    $('aM').disabled = false;
    showAccount();
  }
}
const goToGoogle = (remove) => {
  try {
    signIn(remove);
  } catch (e) {
    $('dA').close();
    tell(Problem('key'));
  }
};
$('aG').onclick = $('aR').onclick = () => goToGoogle(false);
$('aM').onclick = $('aU').onclick = startCode;
$('aNw').onclick = () => {
  renew = true;
  startCode();
};
/* A second device writes the code. */
$('dA').querySelector('[data-step=open]').onsubmit = async (e) => {
  e.preventDefault();
  const error = (t) => {
    $('aJe').textContent = t;
    $('aJe').hidden = false;
  };
  $('aJe').hidden = true;
  if (!(await Encryption.isCodeValid($('aJ').value)))
    return error(T('The code is not correct. Compare all the characters.'));
  $('aJb').disabled = true;
  try {
    const user = await getUser(getAccount());
    if (!user) throw Problem('empty');
    const written = $('aJ').value;
    await connect(written, user);
    offerCode(written);
    $('dA').close();
  } catch (x) {
    if (x.kind === 'wrong')
      error(T('This code is not for this account. If you made a new code, write the new one.'));
    else error((PROBLEMS[x.kind] ?? PROBLEMS.server)());
  }
  $('aJb').disabled = false;
  dataV();
  draw();
};
$('aLo').onclick = () => {
  $('aEm').textContent = T('Empty the account and start again');
  openStep('lost');
};
/* The user must tap two times. */
$('aEm').onclick = async () => {
  const sure = T('Confirm: delete all the data of the account');
  if ($('aEm').textContent !== sure) {
    $('aEm').textContent = sure;
    return;
  }
  $('aEm').disabled = true;
  try {
    await emptyAccount();
    if (getAccount().link) setAccount({ ...getAccount(), link: undefined });
    $('dA').close();
    await startCode();
  } catch (e) {
    $('dA').close();
    tell(e);
  }
  $('aEm').disabled = false;
  showAccount();
};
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
$('dA').querySelector('[data-step=code]').onsubmit = (e) => {
  e.preventDefault();
  if (renew) return askGroups();
  offerCode(code);
  $('aJ2').value = '';
  $('aJ2e').hidden = true;
  openStep('check');
  $('aJ2').focus();
};
/* The password manager fills in the code, or the user writes it. */
$('dA').querySelector('[data-step=check]').onsubmit = (e) => {
  e.preventDefault();
  $('aJ2e').hidden = plainCode($('aJ2').value) === plainCode(code);
  if ($('aJ2e').hidden) return useCode($('aJ2b'));
  $('aJ2e').textContent = T('This is not the code that the app showed. Go back and compare it.');
};
/* For a code on paper, ask for two random groups, in their sequence. */
$('aPa').onclick = askGroups;
function askGroups() {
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
}
$('dA').querySelector('[data-step=confirm]').onsubmit = (e) => {
  e.preventDefault();
  const right = groups.every((g, i) => plainCode($('aI' + (i + 1)).value) === code.split('-')[g]);
  $('aW').hidden = right;
  if (!right) {
    $('aW').textContent = T('These groups are not correct. Compare them with the code that you saved.');
    return;
  }
  useCode($('aY'));
};
async function useCode(button) {
  button.disabled = true;
  try {
    await (renew ? renewCode(code) : connect(code));
    if (renew && $('dA').open) {
      $('aS2').value = code;
      openStep('keep');
    } else $('dA').close();
  } catch (x) {
    $('dA').close();
    tell(x);
  }
  button.disabled = false;
  dataV();
  draw();
}
$('dA').querySelector('[data-step=keep]').onsubmit = (e) => {
  e.preventDefault();
  offerCode($('aS2').value);
  $('dA').close();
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
$('aO').onclick = leave;
$('aB2').onclick = () => $('dA').close();

/* Deletion of the account: explanation, new access with Google, then the confirmation. */
$('aDl').onclick = () => {
  $('aV').hidden = true;
  openStep('remove');
};
$('aDg').onclick = () => goToGoogle(true);
$('aDn').onclick = () => $('dA').close();
function askRemove() {
  $('aD3').checked = false;
  $('aDe').hidden = true;
  $('aDy').textContent = T('Yes, delete the account');
  openStep('sure');
}
$('aDy').onclick = async () => {
  const buttons = [$('aDy'), $('aDn'), $('aC'), $('aD3')],
    clear = $('aD3').checked;
  $('aDe').hidden = true;
  $('aDy').textContent = T('The app deletes the account now.');
  for (const b of buttons) b.disabled = true;
  let done = false;
  try {
    await deleteAccount();
    done = true;
  } catch (e) {
    $('aDe').textContent =
      e.kind === 'old'
        ? T('The access is too old. Sign in again to delete the account.')
        : T('The deletion is not complete. Make sure that you are online, then try again.');
    $('aDe').hidden = false;
  }
  for (const b of buttons) b.disabled = false;
  $('aDy').textContent = T('Yes, delete the account');
  if (!done) return showAccount();
  if (clear) {
    pend = 'all';
    $('cy').onclick();
  }
  $('aDk').hidden = clear || !real?.length;
  dataV();
  draw();
  openStep('removed');
};
$('aDf').onclick = () => $('dA').close();

/* App start: read the reply of Google and remove it from the address immediately. */
async function startAccount() {
  const h = location.hash.slice(1),
    reply = new URLSearchParams(h);
  try {
    localStorage.removeItem('consumi.preview'); // from the versions that did not show the account to all users
  } catch (e) {}
  if (h === 'account' || reply.has('state')) history.replaceState(null, '', location.pathname);
  showAccount();
  if (GOOGLE_ID && reply.has('state')) {
    $('bData').click();
    try {
      const remove = await finishSignIn(reply);
      showAccount();
      if (remove) askRemove();
      else if (!getAccount().link) await startCode();
    } catch (e) {
      tell(e);
    }
  }
  saveAccount();
}
addEventListener('hashchange', startAccount);
addEventListener('online', saveAccount);
document.addEventListener('visibilitychange', () => document.hidden || saveAccount());
