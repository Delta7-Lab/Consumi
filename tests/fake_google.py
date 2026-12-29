"""Replies of Google and Firebase for the tests, with invented data. The tests do not use the real services."""
import base64, datetime, http.client, json, re, time, urllib.parse

PROJECT = 'demo-bills'
GOOGLE_ID = 'test-app.apps.googleusercontent.com'
CORS = {'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': '*'}

def token(claims):
    """A token without a signature. The app does not examine the signature, and the emulator accepts this token."""
    part = lambda x: base64.urlsafe_b64encode(json.dumps(x).encode()).decode().rstrip('=')
    return part({'alg': 'none', 'typ': 'JWT'}) + '.' + part(claims) + '.'

def access_token(uid, provider='google.com'):
    now = int(time.time())
    return token({'sub': uid, 'user_id': uid, 'aud': PROJECT, 'iss': 'https://securetoken.google.com/' + PROJECT, 'iat': now,
                  'auth_time': now, 'exp': now + 3600, 'firebase': {'sign_in_provider': provider, 'identities': {}}})

class Google:
    """Connect it to a browser context. If "emulator" is a port, the database requests go to the Firestore emulator.
    Two contexts with the same "docs" are two devices with one account."""
    def __init__(self, context, page, emulator=None, docs=None):
        self.page, self.emulator, self.docs, self.commits, self.sent = page, emulator, {} if docs is None else docs, [], []
        self.uid, self.email, self.online, self.expired, self.reply, self.lost, self.users, self.old = 'user1', 'mario.rossi@example.com', True, False, {}, False, {'user1'}, False
        context.route('**/__/firebase/init.json', lambda r: r.fulfill(json={'apiKey': 'test-key', 'projectId': PROJECT}))
        context.route('**/account.js', self.with_id)
        context.route('https://accounts.google.com/**', self.sign_in)
        context.route(re.compile(r'https://(identitytoolkit|securetoken|firestore)\.googleapis\.com/'), self.answer)

    def with_id(self, route):
        r = route.fetch(); body, n = re.subn(r"(let GOOGLE_ID = )'[^']*'", rf"\1'{GOOGLE_ID}'", r.text()); assert n == 1
        route.fulfill(response=r, body=body)

    def sign_in(self, route):
        q = self.query = dict(urllib.parse.parse_qsl(urllib.parse.urlparse(route.request.url).query))
        back = {'state': q['state'], 'id_token': token({'aud': q['client_id'], 'nonce': q['nonce'], 'email': self.email})} | self.reply
        route.fulfill(status=302, headers={'Location': q['redirect_uri'] + '#' + urllib.parse.urlencode({k: v for k, v in back.items() if v})})

    def answer(self, route):
        q = route.request
        if q.method == 'OPTIONS': return route.fulfill(status=204, headers=CORS)
        if not self.online: return route.abort()
        self.sent.append(q.url + ' ' + (q.post_data or ''))
        status, body = self.database(q) if 'firestore' in q.url else self.access(q)
        if self.lost and ':commit' in q.url: self.lost = False; return route.abort()
        route.fulfill(status=status, json=body, headers=CORS)

    def access(self, q):
        if self.expired: return 400, {'error': {'message': 'TOKEN_EXPIRED'}}
        if 'accounts:delete' in q.url:
            if self.old: return 400, {'error': {'message': 'CREDENTIAL_TOO_OLD_LOGIN_AGAIN'}}
            part = json.loads(q.post_data)['idToken'].split('.')[1]; self.users.discard(json.loads(base64.urlsafe_b64decode(part + '=='))['sub']); return 200, {}
        if 'securetoken' in q.url:
            uid = dict(urllib.parse.parse_qsl(q.post_data))['refresh_token'].split('-')[1]
            if uid not in self.users: return 400, {'error': {'message': 'USER_NOT_FOUND'}}
            return 200, {'id_token': access_token(uid), 'refresh_token': 'refresh2-' + uid, 'expires_in': '3600'}
        new = self.uid not in self.users; self.users.add(self.uid)
        return 200, {'isNewUser': new, 'localId': self.uid, 'email': self.email, 'idToken': access_token(self.uid), 'refreshToken': 'refresh1-' + self.uid, 'expiresIn': '3600'}

    def database(self, q):
        if self.emulator:
            c = http.client.HTTPConnection('127.0.0.1', self.emulator)
            c.request(q.method, urllib.parse.urlparse(q.url).path, q.post_data, {'Content-Type': 'application/json', 'Authorization': q.headers['authorization']})
            r = c.getresponse(); body = json.loads(r.read())
            if q.url.endswith(':commit'): self.commits.append((r.status, json.loads(q.post_data)['writes'], body))
            return r.status, body
        path = lambda name: urllib.parse.unquote(name.split('/documents/')[1])
        out = lambda p: {'name': f'projects/{PROJECT}/databases/(default)/documents/{p}', 'fields': self.docs[p], 'updateTime': self.docs[p]['t']['timestampValue']}
        if q.method == 'GET': return (200, out(path(q.url))) if path(q.url) in self.docs else (404, {'error': {'message': 'NOT_FOUND'}})
        body = json.loads(q.post_data)
        if q.url.endswith(':runQuery'):
            s = body['structuredQuery']
            if s['from'][0]['collectionId'] == 'homes':
                # The real database needs an index for a list of members with a sequence.
                if 'orderBy' in s: return 400, {'error': {'message': 'FAILED_PRECONDITION'}}
                who = s['where']['fieldFilter']['value']
                return 200, [{'document': out(p)} for p, d in list(self.docs.items()) if who in d.get('members', {}).get('arrayValue', {}).get('values', [])] or [{'readTime': 'now'}]
            at = path(q.url[:-9]) + '/' + s['from'][0]['collectionId'] + '/'
            after = s['where']['fieldFilter']['value']['timestampValue'] if 'where' in s else ''
            return 200, [{'document': out(p)} for p, d in list(self.docs.items()) if p.startswith(at) and d['t']['timestampValue'] > after] + [{'readTime': 'now'}]
        writes = body['writes']; self.commits.append((200, writes, {}))
        for w in writes:
            c, p = w.get('currentDocument', {}), path(w.get('delete') or w['update']['name'])
            if c.get('exists') is False and p in self.docs: return 409, {'error': {'message': 'ALREADY_EXISTS'}}
            if 'updateTime' in c and c['updateTime'] != self.docs.get(p, {}).get('t', {}).get('timestampValue'): return 400, {'error': {'message': 'FAILED_PRECONDITION'}}
        t = {'timestampValue': datetime.datetime.now(datetime.timezone.utc).strftime('%Y-%m-%dT%H:%M:%S.%fZ')}
        for w in writes:
            if 'delete' in w: self.docs.pop(path(w['delete']), None); continue
            p, f, mask = path(w['update']['name']), w['update']['fields'], w.get('updateMask')
            old = {k: v for k, v in self.docs.get(p, {}).items() if k not in mask['fieldPaths']} if mask else {}
            self.docs[p] = {**old, **f, 't': t}
        return 200, {}
