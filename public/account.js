/* Account: access with Google, personal key, and save of the encrypted data. Refer to "Account" in CLAUDE.md.
   This file uses the web addresses of Google and Firebase directly. It loads no script from other sites. */
'use strict';

/* Public id of the app for the access with Google. It is not secret. If it is empty, there is no access. */
let GOOGLE_ID = '64691027056-jts73fis9f3n4s2rfnsrjntsk8vhprmh.apps.googleusercontent.com';
const ACC_KEY = 'consumi.account',
  SIGN_KEY = 'consumi.signin',
  PREVIEW_KEY = 'consumi.preview',
  CODE_ERRORS = /TOKEN_EXPIRED|USER_DISABLED|USER_NOT_FOUND|INVALID_REFRESH_TOKEN/;

/* Data of the account on this device:
   uid, email, refresh = the access. link = id of the connection, if the user confirmed the code.
   made = true after the first save. ids = id of each home in the database. keys = locked keys of the homes.
   sent = text of each item that the database has. at = time of the last save. again = the access is not valid. */
const getAccount = () => {
    try {
      return JSON.parse(localStorage.getItem(ACC_KEY));
    } catch (e) {
      return null;
    }
  },
  setAccount = (a) => localStorage.setItem(ACC_KEY, JSON.stringify(a)),
  /* Change the saved account, only if it is still the same connection. */
  changeAccount = (old, change) => {
    const a = getAccount();
    if (a?.uid !== old.uid || a.link !== old.link) throw Problem('stop');
    change(a);
    setAccount(a);
    return a;
  },
  Problem = (kind) => Object.assign(Error(kind), { kind }),
  randomId = () => Encryption.newInvitation().toLowerCase();

/* The personal key stays in the browser database. The browser does not let a script read its value. */
const keyBox = (mode, use) =>
  new Promise((done, fail) => {
    const o = indexedDB.open('consumi', 1);
    o.onupgradeneeded = () => o.result.createObjectStore('keys');
    o.onerror = () => fail(o.error);
    o.onsuccess = () => {
      const t = o.result.transaction('keys', mode),
        q = use(t.objectStore('keys'));
      t.oncomplete = () => {
        o.result.close();
        done(q.result);
      };
      t.onabort = () => {
        o.result.close();
        fail(t.error);
      };
    };
  });

/* Send a request. An error has the status of the reply and the text of the server. */
async function ask(url, options = {}) {
  let r;
  try {
    r = await fetch(url, { ...options, signal: AbortSignal.timeout(20000) });
  } catch (e) {
    throw Problem('net');
  }
  const j = await r.json().catch(() => null);
  if (r.ok && j) return j;
  throw Object.assign(Problem('server'), { status: r.status, text: j?.error?.message ?? '' });
}
const askJson = (url, body, headers = {}) =>
  ask(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...headers },
    body: JSON.stringify(body),
  });
/* The site supplies the settings of the project. Thus, they are not in this repository. */
let project = null;
const getProject = async () => (project ??= await ask('/__/firebase/init.json'));

/* access */
const returnTo = () => location.origin + '/';
function signIn() {
  const s = { state: randomId(), nonce: randomId(), end: Date.now() + 15 * 60e3 };
  localStorage.setItem(SIGN_KEY, JSON.stringify(s));
  location.assign(
    'https://accounts.google.com/o/oauth2/v2/auth?' +
      new URLSearchParams({
        client_id: GOOGLE_ID,
        redirect_uri: returnTo(),
        response_type: 'id_token',
        scope: 'openid email',
        prompt: 'select_account',
        state: s.state,
        nonce: s.nonce,
      }),
  );
}
const readToken = (t) => {
  const s = atob(t.split('.')[1].replace(/-/g, '+').replace(/_/g, '/'));
  return JSON.parse(new TextDecoder().decode(Uint8Array.from(s, (c) => c.charCodeAt(0))));
};
/* Google sends the user back with the reply after "#". Accept only the reply to the request of this browser. */
async function finishSignIn(reply) {
  const s = JSON.parse(localStorage.getItem(SIGN_KEY) ?? 'null');
  localStorage.removeItem(SIGN_KEY);
  if (!s || s.end < Date.now() || reply.get('state') !== s.state) throw Problem('reply');
  if (reply.get('error') === 'access_denied') throw Problem('canceled');
  const google = reply.get('id_token'),
    t = google && readToken(google);
  if (!t || t.nonce !== s.nonce || t.aud !== GOOGLE_ID) throw Problem('reply');
  const { apiKey } = await getProject(),
    r = await askJson('https://identitytoolkit.googleapis.com/v1/accounts:signInWithIdp?key=' + apiKey, {
      requestUri: returnTo(),
      postBody: new URLSearchParams({ id_token: google, providerId: 'google.com' }).toString(),
      returnSecureToken: true,
    }),
    old = getAccount();
  if (!r.localId || !r.refreshToken) throw Problem('server');
  if (old?.link && old.uid !== r.localId) throw Problem('different');
  token = { uid: r.localId, id: r.idToken, end: Date.now() + r.expiresIn * 1000 };
  if (old?.link) changeAccount(old, (a) => Object.assign(a, { refresh: r.refreshToken, again: false }));
  else setAccount({ v: 1, uid: r.localId, email: r.email ?? '', refresh: r.refreshToken });
}
/* The access token is valid for one hour. It stays only in memory. */
let token = null;
async function getToken(a) {
  if (token?.uid === a.uid && token.end > Date.now() + 60e3) return token.id;
  const { apiKey } = await getProject();
  try {
    const r = await ask('https://securetoken.googleapis.com/v1/token?key=' + apiKey, {
      method: 'POST',
      body: new URLSearchParams({ grant_type: 'refresh_token', refresh_token: a.refresh }),
    });
    changeAccount(a, (x) => (x.refresh = r.refresh_token));
    token = { uid: a.uid, id: r.id_token, end: Date.now() + r.expires_in * 1000 };
    return token.id;
  } catch (e) {
    if (!CODE_ERRORS.test(e.text)) throw e;
    changeAccount(a, (x) => (x.again = true));
    throw Problem('again');
  }
}

/* database */
const documents = async () => `projects/${(await getProject()).projectId}/databases/(default)/documents`,
  DATABASE = 'https://firestore.googleapis.com/v1/',
  text = (s) => ({ stringValue: s }),
  lockedFields = (p) => ({ v: { integerValue: '1' }, iv: text(p.iv), d: text(p.d) }),
  TIME = [{ fieldPath: 't', setToServerValue: 'REQUEST_TIME' }];
const commit = async (a, writes) =>
  askJson(
    DATABASE + (await documents()) + ':commit',
    { writes },
    { Authorization: 'Bearer ' + (await getToken(a)) },
  );
/* Get the document of the user. If the account has no data, the result is null. */
async function getUser(a) {
  try {
    return await ask(DATABASE + (await documents()) + '/users/' + a.uid, {
      headers: { Authorization: 'Bearer ' + (await getToken(a)) },
    });
  } catch (e) {
    if (e.status === 404) return null;
    throw e;
  }
}
/* First save. It also contains the id of the connection, locked with the personal key: a second phone uses it to
   examine the code. The save must not replace the data of a different device. */
async function makeUser(a, me, name) {
  const fields = lockedFields(await Encryption.encrypt(me, { id: a.link }, a.uid, 'account'));
  try {
    await commit(a, [
      {
        update: { name: `${name}/users/${a.uid}`, fields: { ...fields, id: text(a.link) } },
        updateTransforms: TIME,
        currentDocument: { exists: false },
      },
    ]);
  } catch (e) {
    if (e.status !== 409 && e.status !== 400) throw e;
    // The reply to an earlier request was possibly lost. Then the document contains this connection.
    if ((await getUser(a))?.fields?.id?.stringValue !== a.link) throw Problem('other');
  }
  return changeAccount(a, (x) => (x.made = true));
}

/* The account that receives the data of this device, or null.
   The saved data contains the same connection id. If the browser loses that data or cannot read it, there is no
   connection. Thus, the app never deletes the bills of the account because the device has no data. */
const connected = () => {
  const a = getAccount();
  if (!a?.link) return null;
  try {
    const saved = JSON.parse(localStorage.getItem(KEY));
    return saved?.ac === a.link ? { a, saved } : null;
  } catch (e) {
    return null;
  }
};
/* Items that the database must have: path -> text. */
const wanted = ({ a, saved }) => {
  const w = new Map(),
    place = (h) => a.ids[h] ?? h;
  for (const h of saved.homes) w.set(`homes/${place(h.id)}`, JSON.stringify({ n: h.n, off: h.off ?? [] }));
  for (const { id, h, ...b } of saved.bills ?? []) {
    const home = saved.homes.some((z) => z.id === h) ? h : saved.homes[0].id;
    w.set(`homes/${place(home)}/bills/${id}`, JSON.stringify(b));
  }
  return w;
};
const differences = (c) => {
  const w = wanted(c);
  return {
    changed: [...w].filter(([p, s]) => c.a.sent[p] !== s),
    gone: Object.keys(c.a.sent).filter((p) => !w.has(p)),
  };
};
/* Number of changes that the database does not have. */
const pending = () => {
  const c = connected(),
    d = c && differences(c);
  return d ? d.changed.length + d.gone.length : 0;
};

/* The rules of the database examine each item. Small groups stay below their limits. */
const GROUP = 20;
async function sendAll() {
  let c = connected();
  if (!c) return;
  if (c.a.again) throw Problem('again');
  const me = await keyBox('readonly', (s) => s.get('me')).catch(() => null);
  if (!me) throw Problem('key');
  const name = await documents();
  if (!c.a.made) c.a = await makeUser(c.a, me, name);

  // A new home gets a random id and a random key. The first home has the same id on all devices.
  const add = c.saved.homes.filter((h) => !Object.hasOwn(c.a.ids, h.id));
  if (add.length) {
    const made = [];
    for (const h of add) {
      const id = randomId();
      made.push([h.id, id, await Encryption.lockHome(me, Encryption.newHome(), id)]);
    }
    c.a = changeAccount(c.a, (a) => {
      for (const [h, id, k] of made) {
        a.ids[h] = id;
        a.keys[id] = k;
      }
    });
  }

  const { changed, gone } = differences(c),
    opened = {},
    homeKey = async (id) =>
      (opened[id] ??= await Encryption.homeKey(await Encryption.unlockHome(me, c.a.keys[id], id))),
    groups = new Map(),
    put = (group, item) => groups.set(group, [...(groups.get(group) ?? []), item]);
  // Sequence: homes, bills, deleted bills, deleted homes. The rules read the home of each bill.
  for (const [p, s] of changed) put(p.split('/').length === 2 ? 'homes' : 'save ' + p.split('/')[1], [p, s]);
  for (const p of gone) put(p.split('/').length === 2 ? 'zz' : 'z ' + p.split('/')[1], [p, null]);
  const order = [...groups].sort(([a], [b]) => (a < b ? -1 : 1));

  for (const [, items] of order)
    for (let i = 0; i < items.length; i += GROUP) {
      const part = items.slice(i, i + GROUP),
        writes = [];
      for (const [p, s] of part) {
        const [, home, , bill] = p.split('/'),
          known = Object.hasOwn(c.a.sent, p),
          doc = `${name}/${p}`,
          key = `${name}/users/${c.a.uid}/keys/${home}`,
          fields =
            s === null
              ? { gone: { booleanValue: true } }
              : lockedFields(
                  await Encryption.encrypt(await homeKey(home), JSON.parse(s), home, bill ?? 'home'),
                ),
          w = { update: { name: doc, fields }, updateTransforms: TIME };
        // Do not change the list of the persons who share the home.
        if (!bill && known) w.updateMask = { fieldPaths: ['v', 'iv', 'd', 'gone'] };
        if (!bill && !known) {
          fields.members = { arrayValue: { values: [text(c.a.uid)] } };
          writes.push({
            update: { name: key, fields: lockedFields(c.a.keys[home]) },
            updateTransforms: TIME,
          });
        }
        if (!bill && s === null) writes.push({ delete: key });
        writes.push(w);
      }
      await commit(c.a, writes);
      c.a = changeAccount(c.a, (a) => {
        a.at = Date.now();
        for (const [p, s] of part)
          if (s !== null) a.sent[p] = s;
          else {
            delete a.sent[p];
            const id = p.split('/')[1];
            if (p.split('/').length > 2) continue;
            delete a.keys[id];
            for (const h in a.ids) if (a.ids[h] === id) delete a.ids[h];
          }
      });
    }
}

/* Send the changes. If there is a problem, the app tries again later. Only one tab sends data at a time. */
let sending = false,
  sendAgain = false,
  problem = null,
  retry = 0;
async function saveAccount() {
  if (sending) {
    sendAgain = true;
    return;
  }
  clearTimeout(retry);
  if (!connected()) return showAccount();
  sending = true;
  showAccount();
  do {
    sendAgain = false;
    problem = null;
    try {
      await (navigator.locks ? navigator.locks.request(ACC_KEY, sendAll) : sendAll());
    } catch (e) {
      problem = e.kind ?? 'server';
      if (!e.kind) console.warn('The app did not save the data in the account.', e.name);
    }
  } while (sendAgain);
  sending = false;
  if (problem === 'net' || problem === 'server') retry = setTimeout(saveAccount, 60e3);
  showAccount();
}

/* Connect this device after the user confirms the code. */
async function connect(code) {
  const a = getAccount(),
    link = randomId(),
    me = await Encryption.keyFromCode(code);
  await keyBox('readwrite', (s) => s.put(me, 'me'));
  if (!a || !(await keyBox('readonly', (s) => s.get('me')))) throw Problem('key');
  setAccount({ ...a, link, made: false, ids: {}, keys: {}, sent: {} });
  linkId = link;
  store();
  if (connected()) return saveAccount();
  await disconnect();
  throw Problem('key');
}
/* Remove the access, the locked keys and the personal key from this device. The bills stay. */
async function disconnect() {
  clearTimeout(retry);
  token = problem = linkId = null;
  try {
    localStorage.removeItem(ACC_KEY);
    localStorage.removeItem(SIGN_KEY);
    if (real) store();
    await keyBox('readwrite', (s) => s.delete('me'));
  } catch (e) {}
}
