/* Account: access with Google, personal key, and save of the encrypted data. Refer to "Account" in CLAUDE.md.
   This file uses the web addresses of Google and Firebase directly. It loads no script from other sites. */
'use strict';

/* Public id of the app for the access with Google. It is not secret. If it is empty, there is no access. */
let GOOGLE_ID = '64691027056-jts73fis9f3n4s2rfnsrjntsk8vhprmh.apps.googleusercontent.com';
const ACC_KEY = 'consumi.account',
  SIGN_KEY = 'consumi.signin',
  CODE_ERRORS = /TOKEN_EXPIRED|USER_DISABLED|USER_NOT_FOUND|INVALID_REFRESH_TOKEN/;

/* Data of the account on this device:
   uid, email, refresh = the access. link = id of the connection, if the user confirmed the code.
   again = 'deleted' if the account is not there.
   made = true after the first save. ids = id of each home in the database. keys = locked keys of the homes.
   sent = text of each item that the database has. at = time of the last save. again = the access is not valid.
   seen = for each home, time of the last change from the database. fresh = true before the first "merge". */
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
/* remove = true: the user signs in again to delete the account. */
function signIn(remove = false) {
  const s = { state: randomId(), nonce: randomId(), end: Date.now() + 15 * 60e3, remove };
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
        ...(remove && { login_hint: getAccount().email }),
      }),
  );
}
const readToken = (t) => {
  const s = atob(t.split('.')[1].replace(/-/g, '+').replace(/_/g, '/'));
  return JSON.parse(new TextDecoder().decode(Uint8Array.from(s, (c) => c.charCodeAt(0))));
};
/* Google sends the user back with the reply after "#". Accept only the reply to the request of this browser.
   The result is true if the user signed in to delete the account. */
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
  if ((old?.link || s.remove) && old?.uid !== r.localId) {
    // The access made a new account that the user does not want. Do not keep its email.
    if (r.isNewUser)
      await askJson('https://identitytoolkit.googleapis.com/v1/accounts:delete?key=' + apiKey, {
        idToken: r.idToken,
      }).catch(() => {});
    throw Problem('different');
  }
  token = { uid: r.localId, id: r.idToken, end: Date.now() + r.expiresIn * 1000, at: Date.now() };
  if (old?.link) changeAccount(old, (a) => Object.assign(a, { refresh: r.refreshToken, again: false }));
  else setAccount({ v: 1, uid: r.localId, email: r.email ?? '', refresh: r.refreshToken });
  return s.remove;
}
/* The access token is valid for one hour. It stays only in memory. at = time of the access, if it occurred in this page. */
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
    const again = /USER_NOT_FOUND/.test(e.text) ? 'deleted' : true;
    changeAccount(a, (x) => (x.again = again));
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
/* Get a document, or null if it is not there. For a home that is not there, the rules give the status 403. */
async function getDocument(a, path) {
  try {
    return await ask(DATABASE + (await documents()) + '/' + path, {
      headers: { Authorization: 'Bearer ' + (await getToken(a)) },
    });
  } catch (e) {
    if (e.status === 404 || (e.status === 403 && path.startsWith('homes/'))) return null;
    throw e;
  }
}
/* If the account has no data, the result is null. */
const getUser = (a) => getDocument(a, 'users/' + a.uid);
/* Get the documents of a collection, all of them or only the documents after a time. */
async function getList(a, parent, collectionId, after) {
  const field = { fieldPath: 't' },
    q = { from: [{ collectionId }], orderBy: [{ field }] };
  if (after) q.where = { fieldFilter: { field, op: 'GREATER_THAN', value: { timestampValue: after } } };
  const r = await askJson(
    `${DATABASE}${await documents()}/${parent}:runQuery`,
    { structuredQuery: q },
    { Authorization: 'Bearer ' + (await getToken(a)) },
  );
  return r.map((x) => x.document).filter(Boolean);
}
/* Ids of all the homes of the user, also the deleted homes, which have no key.
   Do not add "orderBy" here: with it, the real database needs an index. The emulator does not show this error. */
async function getHomes(a) {
  const r = await askJson(
    `${DATABASE}${await documents()}:runQuery`,
    {
      structuredQuery: {
        from: [{ collectionId: 'homes' }],
        where: { fieldFilter: { field: { fieldPath: 'members' }, op: 'ARRAY_CONTAINS', value: text(a.uid) } },
      },
    },
    { Authorization: 'Bearer ' + (await getToken(a)) },
  );
  return r.filter((x) => x.document).map((x) => lastPart(x.document.name));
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

/* Get the changes of the other devices. If two devices change the same bill, the last save is the valid one. */
const plain = (d) => ({
    v: +d.fields.v.integerValue,
    iv: d.fields.iv.stringValue,
    d: d.fields.d.stringValue,
  }),
  lastPart = (name) => name.split('/').pop(),
  isGone = (d) => !!d.fields.gone;
async function receive(a, me) {
  const user = await getUser(a);
  if (!user) throw Problem('empty');
  if (user.fields.id.stringValue !== a.link) throw Problem('code');
  const keys = {},
    known = Object.keys(a.sent).filter((p) => p.split('/').length === 2);
  for (const d of await getList(a, 'users/' + a.uid, 'keys')) keys[lastPart(d.name)] = plain(d);
  const news = await Promise.all(
    [...new Set([...Object.keys(keys), ...known.map(lastPart)])].map(async (id) => {
      const d = await getDocument(a, 'homes/' + id);
      if (!d || isGone(d) || !keys[id]) return { id, gone: !!d && isGone(d), lost: true };
      const k = await Encryption.homeKey(await Encryption.unlockHome(me, keys[id], id)),
        read = async (x, place) => JSON.stringify(await Encryption.decrypt(k, plain(x), id, place)),
        // Read the last 5 minutes again: a save can become visible after a more recent save.
        seen = a.seen?.[id],
        bills = await getList(a, 'homes/' + id, 'bills', seen && new Date(seen - 5 * 60e3).toISOString());
      return {
        id,
        text: await read(d, 'home'),
        bills: await Promise.all(
          bills.map(async (b) => [lastPart(b.name), isGone(b) ? null : await read(b, lastPart(b.name))]),
        ),
        seen: Math.max(seen ?? 0, ...bills.map((b) => Date.parse(b.fields.t.timestampValue))),
      };
    }),
  );
  return merge(a, keys, news);
}
/* Put the changes into the saved data. This function has no "await": thus, no other change can occur in the middle.
   An item that this device changed and did not send yet stays as it is. The next step sends it. */
function merge(old, keys, news) {
  const now = localStorage.getItem(KEY),
    was = now && JSON.parse(now);
  // A different tab saved data, and this tab does not have it yet.
  if (JSON.stringify([was?.homes, was?.bills]) !== JSON.stringify([homes, real])) load();
  const a = getAccount();
  if (a?.link !== old.link || linkId !== a.link) throw Problem('stop');
  const before = JSON.stringify([homes, real]),
    homeText = (h) => JSON.stringify({ n: h.n, off: h.off ?? [] }),
    billText = ({ id, h, ...b }) => JSON.stringify(b),
    alive = news.filter((x) => !x.lost),
    find = (id) => homes.find((h) => a.ids[h.id] === id);
  real ??= [];
  if (a.fresh) {
    // First connection of this device: find the same homes and the same bills.
    const name = (n) => (/^(home|casa)$/i.test(n) ? 'home' : n.toLowerCase()),
      same = (b) => [b.u, b.t, b.a, b.b, b.q, b.c].join();
    for (const x of alive) {
      const n = name(JSON.parse(x.text).n),
        h = find(x.id) ?? homes.find((z) => !Object.hasOwn(a.ids, z.id) && name(z.n) === n);
      if (!h) continue;
      a.ids[h.id] = x.id;
      const there = new Set(x.bills.map(([id]) => id));
      for (const [id, s] of x.bills) {
        if (s === null || real.some((b) => b.h === h.id && b.id === id)) continue;
        const b = real.find((z) => z.h === h.id && !there.has(z.id) && same(z) === same(JSON.parse(s)));
        if (b) b.id = id;
      }
    }
    if (alive.length)
      homes = homes.filter(
        (h) => h.id !== 'casa' || Object.hasOwn(a.ids, h.id) || real.some((b) => b.h === h.id),
      );
    delete a.fresh;
  }
  /* The new text applies only if this device did not change the item. */
  const news1 = (p, s, local, apply) => {
    const base = a.sent[p];
    if (s === (base ?? null)) return;
    if (local === base) apply();
    if (s === null) delete a.sent[p];
    else a.sent[p] = s;
  };
  for (const x of news) {
    const place = 'homes/' + x.id;
    let h = find(x.id);
    if (x.lost) {
      const mine = h ? real.filter((b) => b.h === h.id) : [],
        changed =
          h &&
          (a.sent[place] !== homeText(h) ||
            mine.some((b) => a.sent[`${place}/bills/${b.id}`] !== billText(b)));
      // A different device deleted the home. If this device has changes for it, keep it as a new home.
      if (h && x.gone && !changed) {
        homes = homes.filter((z) => z !== h);
        real = real.filter((b) => b.h !== h.id);
      }
      for (const p in a.sent) if (p === place || p.startsWith(place + '/')) delete a.sent[p];
      if (h) delete a.ids[h.id];
      delete a.keys[x.id];
      continue;
    }
    a.keys[x.id] = keys[x.id];
    news1(place, x.text, h && homeText(h), () => {
      if (!h) {
        homes.push((h = { id: x.id }));
        a.ids[h.id] = x.id;
      }
      Object.assign(h, JSON.parse(x.text));
    });
    for (const [id, s] of x.bills) {
      const p = `${place}/bills/${id}`,
        i = h ? real.findIndex((b) => b.h === h.id && b.id === id) : -1,
        next = s && { id, h: h?.id, ...JSON.parse(s) };
      // If this version of the app does not know the item, do not touch it.
      if (h && next && !clean(next)) continue;
      news1(p, s, i < 0 ? undefined : billText(real[i]), () => {
        if (!h) return;
        if (!next) real.splice(i, 1);
        else if (i < 0) real.push(next);
        else real[i] = next;
      });
    }
    (a.seen ??= {})[x.id] = x.seen;
  }
  if (!homes.length) homes = [{ id: 'casa', n: T('Home') }];
  const changed = before !== JSON.stringify([homes, real]);
  if (!home()) S.h = homes[0].id;
  // First the data, then the list "sent". In the opposite sequence, a failure looks like a deletion.
  store(true);
  if (!canSave) throw Problem('key');
  a.at = Date.now();
  setAccount(a);
  if (changed) {
    S.y = S.k = null;
    draw();
    if ($('dH').open && $('hF').hidden) hV();
    if ($('dD').open) dataV();
  }
  return a;
}

/* The rules of the database examine each item. Small groups stay below their limits. */
const GROUP = 20;
let received = 0;
async function sendAll() {
  let c = connected();
  if (!c) return;
  if (c.a.again) throw Problem('again');
  const me = await keyBox('readonly', (s) => s.get('me')).catch(() => null);
  if (!me) throw Problem('key');
  const name = await documents();
  const noKey = (h) => !Object.hasOwn(c.a.ids, h.id) || !Object.hasOwn(c.a.keys, c.a.ids[h.id]);
  if (!c.a.made) c.a = await makeUser(c.a, me, name);
  else if (c.a.fresh || Date.now() - received > 30e3 || c.saved.homes.some(noKey)) {
    // Before a new home gets a key, make sure that a different device did not make a new code.
    await receive(c.a, me);
    received = Date.now();
    c = connected();
    if (!c) return;
  }

  // A new home gets a random id and a random key. The first home has the same id on all devices.
  const add = c.saved.homes.filter(noKey);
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
      await alone(sendAll);
    } catch (e) {
      problem = e.kind ?? 'server';
      if (!e.kind) console.warn('The app did not save the data in the account.', e.name);
    }
  } while (sendAgain);
  sending = false;
  if (problem === 'net' || problem === 'server') retry = setTimeout(saveAccount, 60e3);
  showAccount();
}

/* Connect this device after the user confirms the code. "user" is the document of an account that has data. */
async function connect(code, user) {
  const a = getAccount(),
    link = user ? user.fields.id.stringValue : randomId(),
    me = await Encryption.keyFromCode(code),
    // With a new code from a different device, this device keeps the list of the items that it sent.
    same = user && connected() && Object.keys(a.sent).length;
  if (user) await checkCode(a, me, user);
  await keyBox('readwrite', (s) => s.put(me, 'me'));
  if (!a || !(await keyBox('readonly', (s) => s.get('me')))) throw Problem('key');
  received = 0;
  setAccount(
    same
      ? { ...a, link }
      : { ...a, link, made: !!user, fresh: !!user, ids: {}, keys: {}, sent: {}, seen: {} },
  );
  linkId = link;
  real ??= []; // no example data with an account
  store(); // this also starts the exchange of data
  if (connected()) return;
  await disconnect();
  throw Problem('key');
}
/* The document of the user contains its id, locked with the personal key. */
async function checkCode(a, me, user) {
  try {
    const x = await Encryption.decrypt(me, plain(user), a.uid, 'account');
    if (x.id === user.fields.id.stringValue) return;
  } catch (e) {}
  throw Problem('wrong');
}
/* Only one tab at a time changes the account. */
const alone = (work) => (navigator.locks ? navigator.locks.request(ACC_KEY, work) : work());
/* Lock all the keys of the homes with a new code. Then the old code is not valid. */
const renewCode = (code) =>
  alone(async () => {
    const c = connected();
    if (!c?.a.made) throw Problem('stop');
    const old = await keyBox('readonly', (s) => s.get('me')),
      me = await Encryption.keyFromCode(code),
      user = await getUser(c.a),
      name = await documents(),
      link = randomId(),
      keys = {};
    if (!user || user.fields.id.stringValue !== c.a.link) throw Problem('code');
    for (const d of await getList(c.a, 'users/' + c.a.uid, 'keys')) {
      const id = lastPart(d.name);
      keys[id] = await Encryption.lockHome(me, await Encryption.unlockHome(old, plain(d), id), id);
    }
    const check = lockedFields(await Encryption.encrypt(me, { id: link }, c.a.uid, 'account'));
    // All the changes occur together, and only if no other device changed the code at the same time.
    await commit(c.a, [
      {
        update: { name: `${name}/users/${c.a.uid}`, fields: { ...check, id: text(link) } },
        updateTransforms: TIME,
        currentDocument: { updateTime: user.updateTime },
      },
      ...Object.entries(keys).map(([id, k]) => ({
        update: { name: `${name}/users/${c.a.uid}/keys/${id}`, fields: lockedFields(k) },
        updateTransforms: TIME,
      })),
    ]);
    await keyBox('readwrite', (s) => s.put(me, 'me'));
    const a = changeAccount(c.a, (x) => Object.assign(x, { link, keys }));
    linkId = a.link;
    store(true);
  });
/* Delete the data of the account, also the marks of the deleted homes and bills. The data on this device stays. */
async function emptyAccount() {
  const a = getAccount(),
    name = (await documents()) + '/',
    remove = async (paths) => {
      for (let i = 0; i < paths.length; i += GROUP)
        await commit(
          a,
          paths.slice(i, i + GROUP).map((p) => ({ delete: p })),
        );
    },
    user = `${name}users/${a.uid}`,
    keyIds = (await getList(a, 'users/' + a.uid, 'keys')).map((d) => lastPart(d.name)),
    homeIds = new Set([...keyIds, ...(await getHomes(a))]);
  // Sequence: bills, homes, keys, user. The rules read the home of each bill.
  for (const id of homeIds) {
    if (await getDocument(a, 'homes/' + id)) {
      await remove((await getList(a, 'homes/' + id, 'bills')).map((d) => d.name));
      await remove([`${name}homes/${id}`]);
    }
    await remove([`${user}/keys/${id}`]);
  }
  await remove([user]);
}
/* Delete the account: first its data, then the access. Google deletes the access only if the user signed in a short
   time before. Thus, examine this first: the data must not go away if the access stays. */
const signedInNow = () => token?.uid === getAccount()?.uid && Date.now() - token.at < 4 * 60e3;
const deleteAccount = () =>
  alone(async () => {
    if (!signedInNow()) throw Problem('old');
    const { apiKey } = await getProject();
    received = 0; // if a step fails, examine the account before the next save
    await emptyAccount();
    try {
      await askJson('https://identitytoolkit.googleapis.com/v1/accounts:delete?key=' + apiKey, {
        idToken: await getToken(getAccount()),
      });
    } catch (e) {
      if (/TOO_OLD/.test(e.text)) throw Problem('old');
      // The reply to an earlier request was possibly lost. Then the account is not there.
      if (!/USER_NOT_FOUND/.test(e.text)) throw e;
    }
    await disconnect();
  });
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
