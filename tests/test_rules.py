"""Tests of firestore.rules with the Firestore emulator and invented data. To start them:
npx firebase-tools@16.0.1 emulators:exec --only firestore --project demo-bills "python3 tests/test_rules.py" """
import functools, http.client, http.server, json, os, pathlib, shutil, threading
from playwright.sync_api import sync_playwright
from fake_google import PROJECT, Google, access_token

ROOT = pathlib.Path(__file__).resolve().parent.parent
PORT = int(os.environ.get('FIRESTORE_EMULATOR_HOST', '127.0.0.1:8080').split(':')[-1])
BASE = f'projects/{PROJECT}/databases/(default)/documents'
results = []

def ok(name, passed, seen=''):
    results.append(bool(passed)); print('ok ' if passed else 'NO ', name, '' if passed else f'-> {seen!r}')

def request(method, path, user, body=None, provider='google.com'):
    c = http.client.HTTPConnection('127.0.0.1', PORT); h = {'Content-Type': 'application/json'}
    if user: h['Authorization'] = 'Bearer ' + (user if user == 'owner' else access_token(user, provider))
    c.request(method, path, json.dumps(body) if body else None, h); r = c.getresponse(); r.read(); return r.status

def http_json(path):
    """All the documents of a collection, also the empty ones that contain other documents."""
    c = http.client.HTTPConnection('127.0.0.1', PORT); c.request('GET', path, headers={'Authorization': 'Bearer owner'}); return json.loads(c.getresponse().read()).get('documents', [])

def value(x):
    if isinstance(x, bool): return {'booleanValue': x}
    if isinstance(x, int): return {'integerValue': str(x)}
    if isinstance(x, list): return {'arrayValue': {'values': [value(y) for y in x]}}
    return {'stringValue': x}

def write(user, path, data, time=True, **other):
    w = {'update': {'name': f'{BASE}/{path}', 'fields': {k: value(v) for k, v in data.items()}}}
    if time: w['updateTransforms'] = [{'fieldPath': 't', 'setToServerValue': 'REQUEST_TIME'}]
    return request('POST', f'/v1/{BASE}:commit', user, {'writes': [w]}, **other)

def find_homes(user, member=None):
    q = {'from': [{'collectionId': 'homes'}]}
    if member: q['where'] = {'fieldFilter': {'field': {'fieldPath': 'members'}, 'op': 'ARRAY_CONTAINS', 'value': value(member)}}
    return request('POST', f'/v1/{BASE}:runQuery', user, {'structuredQuery': q})

read = lambda user, path, **other: request('GET', f'/v1/{BASE}/{path}', user, **other)
delete = lambda user, path: request('DELETE', f'/v1/{BASE}/{path}', user)
L = {'v': 1, 'iv': 'A' * 16, 'd': 'B' * 60}; HOME = {**L, 'members': ['anna']}

assert request('DELETE', f'/emulator/v1/{BASE}', 'owner') == 200
ok('a person makes the personal document', write('anna', 'users/anna', {**L, 'id': 'x'}) == 200)
ok('a person makes a home, its key and a bill', [write('anna', p, d) for p, d in (('homes/h1', HOME), ('users/anna/keys/h1', L), ('homes/h1/bills/b1', L))] == [200] * 3)
ok('a person reads the personal data', [read('anna', p) for p in ('users/anna', 'users/anna/keys/h1', 'homes/h1', 'homes/h1/bills/b1', 'homes/h1/bills')] == [200] * 5)
for who, other in ((None, {}), ('bruno', {}), ('anna', {'provider': 'password'})):
    name = 'no access' if not who else 'a different person' if who == 'bruno' else 'a different type of access'
    v = [read(who, p, **other) for p in ('users/anna', 'users/anna/keys/h1', 'homes/h1', 'homes/h1/bills/b1', 'homes/h1/bills', 'homes', 'users')]
    ok(f'{name}: the database gives no data', v == [403] * 7, v)
    v = [write(who, p, d, **other) for p, d in (('users/anna', {**L, 'id': 'y'}), ('users/anna/keys/h1', L), ('homes/h1', HOME), ('homes/h1/bills/b1', L), ('homes/h1/bills/b2', L))]
    ok(f'{name}: the database accepts no change', v == [403] * 5, v)
v = [delete('bruno', p) for p in ('users/anna', 'users/anna/keys/h1', 'homes/h1', 'homes/h1/bills/b1')]; ok('a different person deletes nothing', v == [403] * 4, v)
ok('a person cannot join a home', write('bruno', 'homes/h1', {**L, 'members': ['anna', 'bruno']}) == 403 and write('bruno', 'homes/h2', HOME) == 403)
ok('a person cannot add persons without an invitation', write('anna', 'homes/h1', {**L, 'members': ['anna', 'bruno']}) == 403 and write('anna', 'homes/h3', {**L, 'members': ['anna', 'bruno']}) == 403)
bad = {'readable data': {**L, 'q': 295}, 'no encrypted data': {'q': 295}, 'too much data': {**L, 'd': 'B' * 2001}, 'a different version': {**L, 'v': 2}, 'an incorrect initial value': {**L, 'iv': 'A'}, 'a deleted bill with data': {**L, 'gone': True}}
for name, d in bad.items(): v = write('anna', 'homes/h1/bills/b3', d); ok('the database rejects ' + name, v == 403, v)
ok('the database rejects a time that is not from the server', write('anna', 'homes/h1/bills/b3', L, time=False) == 403)
ok('the database rejects a bill without a home', write('anna', 'homes/none/bills/b1', L) == 403)
ok('the database rejects a different collection', write('anna', 'other/x', L) == 403)
v = [write('anna', 'homes/h1/bills/b1', {'gone': True}), write('anna', 'homes/h1', {'gone': True, 'members': ['anna']})]; ok('a person marks a bill and a home as deleted', v == [200] * 2, v)
ok('a person finds the personal homes, also the deleted ones', find_homes('anna', 'anna') == 200)
v = [find_homes(*x) for x in (('anna',), ('bruno',), ('bruno', 'anna'), (None, 'anna'))]; ok('a person cannot find the homes of other persons', v == [403] * 4, v)
v = [delete('anna', p) for p in ('homes/h1/bills/b1', 'homes/h1', 'users/anna/keys/h1', 'users/anna')]; ok('a person deletes all the personal data', v == [200] * 4, v)

# The app itself, with the emulator as its database
class Site(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a): pass
server = http.server.ThreadingHTTPServer(('127.0.0.1', 0), functools.partial(Site, directory=str(ROOT / 'public')))
threading.Thread(target=server.serve_forever, daemon=True).start()
with sync_playwright() as pw:
    b = pw.chromium.launch(executable_path=shutil.which('google-chrome') or shutil.which('chromium'), args=['--no-sandbox'])
    c = b.new_context(locale='en-US'); p = c.new_page(); g = Google(c, p, emulator=PORT)
    p.goto(f'http://127.0.0.1:{server.server_port}/#account')
    p.evaluate('''() => { homes = Array.from({ length: 25 }, (_, i) => ({ id: 'h' + i, n: 'Home ' + i })); S.h = 'h0';
      real = demo.flatMap((b) => ['h0', 'h1'].map((h) => ({ ...b, id: nid(), h }))); store() }''')
    p.click('#bData'); p.click('#aG'); p.wait_for_selector('#dA[open]')
    code = p.locator('#aK li').evaluate_all('l => l.map((e) => e.lastChild.data)'); p.click('#aN'); p.click('#aPa')
    for i in '12': p.fill('#aI' + i, code[int(p.inner_text('#aL' + i).split()[1]) - 1])
    p.click('#aY')
    def saved():
        for _ in range(300):
            p.wait_for_timeout(100)
            if p.evaluate('!!getAccount()?.made && !sending'): break
        return p.evaluate('[pending(), problem]') == [0, None] and all(s == 200 for s, *_ in g.commits)
    v = saved(); ok('the rules accept the first save of the app, with 25 homes and many bills', v, [(s, x) for s, _, x in g.commits if s != 200][:1])
    p.evaluate("real[0].q = 1; real.splice(5, 30); homes.splice(1, 3); real = real.filter((b) => b.h === 'h0'); store()")
    v = saved(); ok('the rules accept the changes and the deletions of the app', v, [(s, x) for s, _, x in g.commits if s != 200][:1])

    # a second device, a new code and the deletion of the account data
    c2 = b.new_context(locale='en-US'); q = c2.new_page(); g2 = Google(c2, q, emulator=PORT); q.goto(f'http://127.0.0.1:{server.server_port}/#account'); q.click('#bData')
    def open_with(code):
        q.click('#aG') if q.is_visible('#aG') else q.click('#aU'); q.wait_for_selector('#aJ:visible'); q.fill('#aJ', '-'.join(code)); q.click('#aJb')
        for _ in range(300):
            q.wait_for_timeout(100)
            if q.evaluate('!!getAccount()?.link && !getAccount().fresh && !sending'): break
        return q.evaluate('[pending(), problem]') == [0, None]
    count = lambda x: x.evaluate('[homes.length, real.length]')
    v = open_with(code); ok('the rules let a second device open all the data', v and count(p) == count(q) and count(q)[0] == 22, (count(p), count(q)))
    q.evaluate("real[0].q = 5; real.pop(); store()"); q.wait_for_function('!sending'); p.evaluate('received = 0; saveAccount()'); v = saved(); ok('the rules let a device get only the new changes', v and count(p) == count(q) and p.evaluate('real.some((b) => b.q === 5)'), (count(p), count(q)))
    p.click('#aNw'); p.wait_for_selector('#dA[open]'); code = p.locator('#aK li').evaluate_all('l => l.map((e) => e.lastChild.data)'); p.click('#aN')
    for i in '12': p.fill('#aI' + i, code[int(p.inner_text('#aL' + i).split()[1]) - 1])
    p.click('#aY'); p.click('#aFi'); p.wait_for_selector('#dA', state='hidden'); p.evaluate('received = 0; saveAccount()'); v = saved(); ok('the rules accept a new code', v, p.evaluate('problem'))
    q.evaluate('received = 0; saveAccount()'); q.wait_for_function("problem === 'code'"); q.wait_for_selector('#aU:visible'); v = open_with(code); ok('the second device continues with the new code', v and count(p) == count(q), q.evaluate('problem'))
    v = q.evaluate('emptyAccount().then(() => true, (e) => e.status + e.text)'); ok('the rules let the user empty the account', v is True and read('owner', 'users/user1') == 404 and read('user1', 'users/user1') == 404, v)
    left = lambda: http_json(f'/v1/{BASE}/homes?pageSize=300&showMissing=true')
    v = left(); ok('no home and no mark stays, also from the homes that the user deleted before', not v, v)

    # the deletion of the account
    q.click('#aX') if q.is_visible('#aX') else None; q.click('#aO') if q.is_visible('#aO') else None; q.wait_for_timeout(300); q.click('#aG'); q.wait_for_selector('#dA[open]')
    code = q.locator('#aK li').evaluate_all('l => l.map((e) => e.lastChild.data)'); q.click('#aN'); q.fill('#aJ2', '-'.join(code)); q.click('#aJ2b'); q.wait_for_function('!!getAccount()?.made && !sending && !pending()')
    q.evaluate('homes.pop(); real = real.filter((b) => homes.some((h) => h.id === b.h)); real.pop(); store()'); q.wait_for_function('!sending && !pending()'); q.click('#aDl'); q.click('#aDg'); q.wait_for_selector('#aDy:visible'); q.click('#aDy'); q.wait_for_selector('#aDf:visible, #aDe:visible')
    v = (q.is_visible('#aDf'), left(), read('owner', 'users/user1')); ok('the rules let the user delete the account with all the marks', v == (True, [], 404) and 'user1' not in g2.users, v)
    b.close()
print(f'{sum(results)} of {len(results)}'); raise SystemExit(0 if all(results) else 1)
