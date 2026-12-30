"""Tests of the app with invented data. To start them: python3 tests/test_app.py"""
import functools, hashlib, http.server, json, pathlib, re, shutil, threading
from playwright.sync_api import sync_playwright
from fake_google import GOOGLE_ID, Google, token as google_token
import fake_pdf

ROOT = pathlib.Path(__file__).resolve().parent.parent
HEADERS = json.load(open(ROOT / 'firebase.json'))['hosting']['headers'][0]['headers']

class Site(http.server.SimpleHTTPRequestHandler):
    """Supply public/ with the same protections as the real site."""
    def end_headers(self):
        for h in HEADERS: self.send_header(h['key'], h['value'])
        super().end_headers()
    def log_message(self, *a): pass

server = http.server.ThreadingHTTPServer(('127.0.0.1', 0), functools.partial(Site, directory=str(ROOT / 'public')))
threading.Thread(target=server.serve_forever, daemon=True).start()
PAGE = f'http://127.0.0.1:{server.server_port}/'
OUTPUT = pathlib.Path('/tmp/consumi-tests'); OUTPUT.mkdir(exist_ok=True)
results = []

def ok(name, passed, seen=''):
    results.append(bool(passed)); print('ok ' if passed else 'NO ', name, '' if passed else f'-> {seen!r}')

def add_bill(p, first, last, consumption, total, **other):
    p.click('.add:visible')
    for i, v in dict(ia=first, ib=last, iq=consumption, ic=total, **other).items(): p.fill('#' + i, v)
    p.click('#fS')

def add_home(p, name):
    p.click('#bHome'); p.click('#hN'); p.fill('#hI', name); p.click('#hS')

def until(p, condition):
    """Wait for a condition. The protections of the site do not permit wait_for_function."""
    for _ in range(100):
        if p.evaluate(condition): return
        p.wait_for_timeout(50)
    raise TimeoutError(condition)

with sync_playwright() as pw:
    chrome = shutil.which('google-chrome') or shutil.which('chromium')
    b = pw.chromium.launch(executable_path=chrome, args=['--no-sandbox'])
    c = b.new_context(viewport={'width': 375, 'height': 760}, locale='en-US', accept_downloads=True)
    p = c.new_page(); errors, external = [], []
    p.on('pageerror', lambda e: errors.append(str(e)))
    p.on('console', lambda m: errors.append(m.text) if m.type == 'error' and 'favicon' not in m.text + str(m.location) else None)
    p.on('request', lambda r: external.append(r.url) if not r.url.startswith((PAGE, 'data:', 'blob:')) else None)
    p.goto(PAGE)

    ok('the page shows the name of the app', p.title() == 'Track my Bills', p.title())

    # example data
    ok('the app shows the example data and does not save it', p.is_visible('#demo') and p.evaluate('localStorage.length') == 0)
    for theme in ('light', 'dark'):
        p.emulate_media(color_scheme=theme)
        for u in ('luce', 'gas', 'acqua', 'other'):
            p.click(f'#tabs [data-u={u}]'); p.screenshot(path=OUTPUT / f'{u}-{theme}.png', full_page=True)
            v = p.evaluate('''() => { const light = (c) => { const [r, g, b] = c.match(/[\\d.]+/g).slice(0, 3).map((v) => (v /= 255) <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4); return 0.2126 * r + 0.7152 * g + 0.0722 * b };
              const s = getComputedStyle(document.querySelector('#top')), t = getComputedStyle(document.querySelector('#tabs [aria-pressed=false]')), n = getComputedStyle(document.querySelector('#tabs'));
              return [[s.color, s.backgroundColor], [t.color, n.backgroundColor]].map((x) => { const [a, b] = x.map(light).sort((a, b) => a - b); return (b + 0.05) / (a + 0.05) }) }''')
            ok(f'the text of the top band is easy to read: {u}, {theme}', min(v) >= 4.5, v)
    p.emulate_media(color_scheme='light'); p.click('#tabs [data-u=luce]')
    for w in (320, 360, 375, 1200):
        p.set_viewport_size({'width': w, 'height': 760}); v = p.evaluate('document.documentElement.scrollWidth')
        ok(f'the page fits a screen of {w} px', v <= w, v)
        v = p.evaluate("[...document.querySelectorAll('#tabs button, #met button')].filter(e => e.scrollWidth > e.clientWidth).map(e => e.innerText)")
        ok(f'the button text fits a screen of {w} px', not v, v)
        # some phones have a wide system font: add 8% to the size of the text
        v = p.evaluate("""() => { const t = document.querySelector('#tabs'); t.style.fontSize = parseFloat(getComputedStyle(t).fontSize) * 1.08 + 'px';
          const r = [...t.children].filter(e => e.scrollWidth > e.clientWidth).map(e => e.innerText); t.style.fontSize = ''; return r }""")
        ok(f'the tab text fits a screen of {w} px with a wide font', not v, v)
    p.set_viewport_size({'width': 375, 'height': 760})

    # numbers
    for t, expected in {'1.234,5': 1234.5, '1.234': 1234, '0.5': .5, '84,30': 84.3, '': None}.items():
        v = p.evaluate('t => parse(t)', t); ok(f'number "{t}"', v == expected, v)

    # bills and comparisons
    add_bill(p, '2025-01-01', '2025-02-28', '590', '200')
    ok('the first bill removes the example data', not p.is_visible('#demo'))
    p.click('.add:visible'); v = [p.input_value('#ia'), p.input_value('#ib')]; p.click('#fX')
    ok('the form shows the next period', v == ['2025-03-01', '2025-04-30'], v)
    add_bill(p, '2026-01-01', '2026-02-28', '295', '118', ix='18')
    m = p.evaluate("(() => { const o = months('luce'); return [o[2026*12].q, o[2026*12+1].q, o[2026*12].c + o[2026*12+1].c] })()")
    ok('the app divides the bill by days', [round(x, 6) for x in m] == [155, 140, 100], m)
    v = p.inner_text('#fig'); ok('comparison with the previous year, without the license fee', v.count('50% less than the previous year') == 2 and '100 €' in v, v)
    add_bill(p, '2026-02-20', '2026-03-05', '50', '20')
    ok('the app shows a warning if two periods overlap', p.is_visible('#er') and p.inner_text('#fS') == 'Save anyway'); p.click('#fX')
    add_bill(p, '2026-03-01', '2026-02-01', '50', '20'); ok('the app rejects dates in the wrong sequence', p.is_visible('#er')); p.click('#fX')
    p.reload(); ok('the bills stay after a reload', p.locator('#list button').count() == 2)

    # homes
    add_home(p, '<b>Beach</b>')
    ok('the name of the home stays text', p.inner_text('#hn') == '<b>Beach</b>' and p.locator('#hn b').count() == 0)
    ok('the new home is empty', p.is_visible('#empty'))
    add_bill(p, '2026-01-01', '2026-01-31', '100', '30'); ok('the bill goes into the selected home', p.locator('#list button').count() == 1)

    # backup
    copy = OUTPUT / 'backup.json'
    ok('the app shows the backup reminder', p.is_visible('#warn'))
    p.click('#bData')
    with p.expect_download() as d: p.click('#xJ')
    ok('the name of the backup file is in .gitignore', d.value.suggested_filename.startswith('consumi-backup-') and 'consumi-backup-*.json' in (ROOT / '.gitignore').read_text().split(), d.value.suggested_filename)
    d.value.save_as(copy); j = json.load(open(copy))
    ok('the backup contains all homes', len(j['homes']) == 2 and len(j['bills']) == 3)
    p.wait_for_timeout(200); ok('the backup removes the reminder', p.locator('#warn').is_hidden())
    p.click('[data-d=all]'); p.click('#cy'); ok('the app deletes all data from the device', p.evaluate('localStorage.length') == 0)
    for expected in ('3 bills restored', '0 bills restored, 3 already in the app'):
        p.set_input_files('#ff', copy); p.wait_for_timeout(300)
        v = p.inner_text('#toast'); ok('restore: ' + expected, v.startswith(expected), v)
    p.click('#dX'); p.click('#bHome'); p.locator('.ed').nth(1).click(); p.click('#hD'); p.click('#hD')
    v = json.loads(p.evaluate("localStorage['consumi.v1']")); ok('the deletion of a home deletes only its bills', len(v['bills']) == 2 and len(v['homes']) == 1, v)

    # visible sections
    p.locator('.ed').first.click(); v = p.locator('#hU input').count(); ok('the home shows all sections at the start', v == p.locator('#hU input:checked').count() == 4, v)
    for u in ('luce', 'gas', 'acqua', 'other'): p.uncheck(f'#hU [value={u}]')
    p.click('#hS'); ok('the app does not hide all sections', p.is_visible('#hE') and p.locator('#tabs button:visible').count() == 4)
    p.check('#hU [value=gas]'); v = p.inner_text('#hU'); ok('the form shows that the app keeps the hidden bills', 'Hidden, 2 bills saved' in v, v)
    for w in (320, 375):
        p.set_viewport_size({'width': w, 'height': 760}); v = p.evaluate("[document.querySelector('#dH').scrollWidth, document.querySelector('#dH').clientWidth]")
        ok(f'the section list fits a screen of {w} px', v[0] <= v[1], v); p.screenshot(path=OUTPUT / f'sections-{w}.png')
    p.click('#hS'); p.click('#hX')
    v = p.locator('#tabs button:visible').all_inner_texts(); ok('the page shows only the visible section', [t.strip() for t in v] == ['Gas'] and p.evaluate('S.u') == 'gas', v)
    p.screenshot(path=OUTPUT / 'one-section.png')
    p.reload(); v = p.locator('#tabs button:visible').count(); ok('the visible sections stay after a reload', v == 1 and p.evaluate('real.length') == 2, v)
    p.click('.add:visible'); v = p.locator('#iu option').all_inner_texts(); p.click('#fX'); ok('the form shows only the visible utilities', v == ['Gas'], v)
    p.click('#bData'); ok('the user can delete the data of a hidden section', p.is_visible('[data-d=luce]'))
    with p.expect_download() as d: p.click('#xJ')
    hidden = OUTPUT / 'backup-hidden.json'; d.value.save_as(hidden); v = json.load(open(hidden))
    ok('the backup contains the hidden bills', len(v['bills']) == 2 and v['homes'][0]['off'] == ['luce', 'acqua', 'other'], v['homes'])
    p.wait_for_timeout(200); p.click('[data-d=all]'); p.click('#cy'); p.set_input_files('#ff', hidden); p.wait_for_timeout(300)
    v = p.evaluate('[real.length, shown()]'); ok('the restore keeps the selected sections', v == [2, ['gas']], v)
    p.evaluate("homes[0].off = []; store()"); p.set_input_files('#ff', hidden); p.wait_for_timeout(300)
    v = p.evaluate('shown().length'); ok('the restore does not change the sections of a home on the device', v == 4, v)
    p.click('#dX'); add_home(p, 'Lake'); p.click('#bHome'); p.locator('.ed').nth(1).click(); p.uncheck('#hU [value=luce]'); p.click('#hS'); p.locator('#hL [data-h]').first.click()
    p.click('#tabs [data-u=luce]'); p.locator('#list button').first.click(); p.select_option('#ih', label='Lake')
    v = p.input_value('#iu'); ok('a move to a different home does not change the utility', v == 'luce', v)
    p.click('#fS'); v = p.evaluate('[home().n, S.u, shown().includes("luce")]'); ok('a move to a hidden section shows that section', v == ['Lake', 'luce', True], v)
    p.locator('#list button').first.click(); p.select_option('#ih', label='Home'); p.click('#fS')
    p.click('#bHome'); p.locator('.ed').nth(1).click(); p.click('#hD'); p.click('#hD')

    # two tabs open at the same time
    p2 = c.new_page(); p2.goto(PAGE); n = p.locator('#list button').count()
    p.click('#hX'); add_bill(p2, '2026-04-01', '2026-04-30', '80', '25'); p.wait_for_timeout(300)
    add_bill(p, '2026-05-01', '2026-05-31', '90', '28')
    v = json.loads(p.evaluate("localStorage['consumi.v1']")); ok('two tabs do not delete the bills of each other', len(v['bills']) == n + 2, (n, len(v['bills']))); p2.close()

    # damaged data: the app keeps a copy
    p.evaluate("localStorage.setItem('consumi.v1', '{broken')"); p.reload()
    ok('the app keeps a copy of damaged data', p.evaluate("localStorage['consumi.v1.guasto']") == '{broken' and p.is_visible('#demo'))

    # old format, without homes
    p.evaluate("localStorage.setItem('consumi.v1', JSON.stringify({v:1,bills:[{id:'x',u:'luce',a:'2025-01-01',b:'2025-01-31',q:1,c:1,x:0,f:null,e:false}]}))")
    p.reload(); ok('the app opens the data of the first version', p.inner_text('#hn') == 'Home' and p.locator('#list button').count() == 1)

    # data and backups from the Italian version of the app
    italian = {'v': 2, 'homes': [{'id': 'casa', 'n': 'Casa'}], 'bills': [
        dict(id=u, h='casa', u=u, a='2025-01-01', b='2025-01-31', q=10, c=20, x=0, f=None, e=False) for u in ('luce', 'gas', 'acqua')]}
    p.evaluate("j => localStorage.setItem('consumi.v1', JSON.stringify(j))", {**italian, 'cur': 'casa', 'bk': None}); p.reload()
    def italian_ok():
        if p.inner_text('#hn') != 'Casa': return False
        for u in ('luce', 'gas', 'acqua'):
            p.click(f'#tabs [data-u={u}]')
            if p.locator('#list button').count() != 1: return False
        return True
    ok('the app opens the saved data of the Italian version', italian_ok())
    p.evaluate('localStorage.clear()'); p.reload(); p.click('#bData')
    p.set_input_files('#ff', {'name': 'consumi-copia-2026-12-01.json', 'mimeType': 'application/json', 'buffer': json.dumps({'app': 'consumi', **italian}).encode()})
    p.wait_for_timeout(300); v = p.inner_text('#toast'); p.click('#dX')
    ok('the app restores a backup of the Italian version', v == '3 bills restored.' and italian_ok() and p.evaluate('homes.length') == 1, v)

    # other costs
    oc = b.new_context(viewport={'width': 375, 'height': 760}, locale='en-US', accept_downloads=True); o = oc.new_page()
    o.on('pageerror', lambda e: errors.append(str(e))); o.goto(PAGE); o.click('#tabs [data-u=other]')
    def add_cost(category, first, last, total):
        o.click('.add:visible')
        if category: o.check(f'#cC [value={category}]')
        o.fill('#cA', first); o.fill('#cB', last); o.fill('#cE', total); o.click('#cS')
    ok('the example data contains other costs', o.locator('#catL .ct').count() == 4 and o.locator('#list button').count() == 6 and o.evaluate('localStorage.length') == 0)
    ok('other costs do not show a consumption', not any(o.is_visible(i) for i in ('#met', '#two', '#trs', '#fs', '#all')))
    for w in (320, 370, 375, 1200):
        o.set_viewport_size({'width': w, 'height': 760}); v = o.evaluate('''() => { const t = document.createRange(); t.selectNodeContents(document.querySelector('#body h2'));
          const a = t.getBoundingClientRect(), b = document.querySelector('#yr').getBoundingClientRect(); return [a.right, b.left, a.bottom, b.top] }''')
        ok(f'the year does not hide the title on a screen of {w} px', v[0] <= v[1] or v[2] <= v[3], v)
    o.set_viewport_size({'width': 375, 'height': 760})
    add_cost('', '2024-01-01', '2024-12-31', '240'); ok('the app rejects a cost without a category', o.inner_text('#cR') == 'Select a category.'); o.click('#cX')
    add_cost('waste', '2024-01-01', '2024-12-31', '366'); add_cost('waste', '2025-01-01', '2025-12-31', '401,5')
    m = o.evaluate("(() => { const o = costMonths(); return [o[2024*12].c, o[2024*12+1].c, o[2025*12+1].c] })()")
    ok('the app divides the cost by days', [round(x, 6) for x in m] == [31, 29, 30.8], m)
    v = o.inner_text('#fig'); ok('comparison of the other costs', '402 €' in v and '10% more than the previous year' in v and '33 €' in v and o.is_hidden('#cov'), v)
    add_cost('internet', '2025-01-01', '2025-12-31', '240')
    v = o.inner_text('#hero'); ok('a new category does not change the comparison', '642 €' in v and '10% more' in v and 'only these categories: Waste tax (TARI).' in v, v)
    v = o.inner_text('#catL'); ok('each category shows its total and its comparison', '10% more' in v and 'No comparison with the previous year' in v and v.index('Waste') < v.index('Internet'), v)
    add_cost('heating', '2025-03-01', '2025-03-31', '50'); ok('different categories can have the same days', not o.is_visible('#dC'))
    add_cost('waste', '2025-06-01', '2026-05-31', '90'); ok('the app shows a warning if the same category has the same days', o.is_visible('#cR') and o.inner_text('#cS') == 'Save anyway'); o.click('#cX')
    o.click('.add:visible'); o.check('#cC [value=waste]'); v = [o.input_value('#cA'), o.input_value('#cB')]; ok('the form shows the next period of the category', v == ['2026-01-01', '2026-12-31'], v)
    for w in (320, 375):
        o.set_viewport_size({'width': w, 'height': 760}); v = o.evaluate("[document.querySelector('#dC'), ...document.querySelectorAll('#cC span')].filter((e) => e.scrollWidth > e.clientWidth).map((e) => e.innerText)")
        ok(f'the cost form fits a screen of {w} px', not v, v); o.screenshot(path=OUTPUT / f'cost-form-{w}.png')
    o.click('#cX')
    day = lambda n: o.evaluate('n => iso(now() + n)', n)
    add_cost('insurance', day(0), day(364), '365'); v = o.evaluate("[kn(ym(now())), document.querySelector('#per').innerText, S.y * 12 + S.k === ym(now())]")
    ok('a cost can have a last day in the future', not o.is_visible('#dC') and o.locator('#list button').count() == 5)
    ok('the summary stops at the current month', v[0].lower() in v[1].lower() and v[2], v)
    add_cost('boiler', day(0), day(1101), '50'); ok('the app rejects a last day that is too far in the future', o.is_visible('#cR')); o.click('#cX')
    o.click('#tabs [data-u=luce]'); add_bill(o, day(0), day(30), '100', '30'); ok('the app rejects a bill with a last day in the future', o.inner_text('#er') == 'The last day is in the future.')
    ok('the bill form does not contain the other costs', o.locator('#iu option').count() == 3); o.click('#fX')
    add_bill(o, '2025-01-01', '2025-01-31', '100', '30'); o.click('#bHome'); v = o.inner_text('#hL'); ok('the home shows the number of bills and costs', '1 bill and 5 costs' in v, v); o.click('#hX')
    o.click('#bData')
    with o.expect_download() as d: o.click('#xC')
    d.value.save_as(OUTPUT / 'costs.csv'); v = (OUTPUT / 'costs.csv').read_text(encoding='utf-8-sig').splitlines()
    ok('the Excel file contains the categories', v[0].endswith('Reading;Category') and any(x.endswith(';366;0;;Waste tax (TARI)') for x in v) and len({x.count(';') for x in v}) == 1, v)
    with o.expect_download() as d: o.click('#xJ')
    costs = OUTPUT / 'backup-costs.json'; d.value.save_as(costs); o.wait_for_timeout(200); o.click('[data-d=all]'); o.click('#cy')
    for n in (6, 0):
        o.set_input_files('#ff', costs); o.wait_for_timeout(300)
        v = o.evaluate("[real.length, real.filter((b) => b.t === 'waste').length]"); ok(f'the restore of other costs adds {n} items', v == [6, 2], v)
    j = json.load(open(costs)); j['bills'] = [{**j['bills'][0], 'a': '2020-01-01', 'b': '2020-01-31', 't': t} for t in ('constructor', None, '<b>')]
    o.set_input_files('#ff', {'name': 'x.json', 'mimeType': 'application/json', 'buffer': json.dumps(j).encode()}); o.wait_for_timeout(300)
    ok('the app rejects an unknown category', o.evaluate('real.length') == 6)
    o.click('#dX'); o.click('#tabs [data-u=other]'); o.locator('#list button', has_text='Other heating').click(); o.fill('#cE', '55'); o.click('#cS')
    ok('the user can change a cost', '55,00 €' in o.inner_text('#list') and o.evaluate('real.length') == 6)
    o.locator('#list button', has_text='Other heating').click(); o.click('#cD'); o.click('#cD'); ok('the user can delete a cost', o.evaluate('real.length') == 5)
    o.click('#bHome'); o.click('.ed')
    for u in ('luce', 'gas', 'acqua'): o.uncheck(f'#hU [value={u}]')
    o.click('#hS'); o.click('#hX'); v = o.inner_text('#tabs').strip(); ok('a home can show only the other costs', v == 'Other costs', v)
    o.reload(); ok('the other costs stay after a reload', o.locator('#list button').count() == 4); oc.close()

    # languages
    keys = p.evaluate('[Object.keys(IT), FIXED.map((f) => f[0]).concat(Object.values(U).flatMap((u) => [u.n, u.s, u.h].filter(Boolean)), Object.values(CAT))]')
    gc = b.new_context(viewport={'width': 375, 'height': 760}, locale='it-IT'); q = gc.new_page(); q.on('pageerror', lambda e: errors.append(str(e))); q.on('request', lambda r: external.append(r.url) if not r.url.startswith(PAGE) else None)
    q.goto(PAGE); q.click('#bData'); q.click('#dD .lk'); q.wait_for_selector('#gB'); keys[1] += q.evaluate('FIXED.map((f) => f[0])')
    ok('"Your data" opens the guide in the language of the app', q.title() == 'Track my Bills: guida' and q.inner_text('h1') == 'Guida', q.title())
    v = q.inner_text('body'); ok('the guide shows the account and its deletion to all users', 'Come eliminare l’account' in v and 'Schermata Home' in v, v)
    q.click('[data-l=en]'); v = [q.title(), q.inner_text('h1')]; q.click('#gB'); q.wait_for_selector('#bData'); ok('the guide changes the language of the app', v == ['Track my Bills: guide', 'Guide'] and q.inner_text('#bData') == 'Your data', v)
    for lang in ('it', 'en'):
        q.goto(PAGE + 'guide.html'); q.click(f'[data-l={lang}]'); v = q.evaluate("[...document.querySelectorAll('nav a')].filter((a) => !a.offsetWidth || !document.getElementById(a.hash.slice(1))?.offsetWidth).map((a) => a.hash)"); ok(f'each link of the guide shows its subject, {lang}', not v and q.locator('nav a').count() == 11, v)
        for w in (320, 375):
            q.set_viewport_size({'width': w, 'height': 760}); v = q.evaluate("[document.documentElement.scrollWidth, ...[...document.querySelectorAll('nav a, #gB, #lang button')].map((e) => e.offsetHeight >= 44)]"); ok(f'the guide fits a screen of {w} px, {lang}', v[0] <= w and all(v[1:]), v)
            for theme in ('light', 'dark'): q.emulate_media(color_scheme=theme); q.screenshot(path=OUTPUT / f'guide-{lang}-{w}-{theme}.png', full_page=True)
    q.goto(PAGE); q.click('#bData'); q.click('#dD section a[href="privacy.html"] >> nth=0'); q.wait_for_selector('#rights'); keys[1] += q.evaluate('FIXED.map((f) => f[0])')
    for lang, words in (('it', ('titolare del trattamento', '180 giorni', 'Garante')), ('en', ('data controller', '180 days', 'complaint'))):
        q.click(f'[data-l={lang}]'); v = q.inner_text('body'); ok(f'the privacy page contains the necessary information, {lang}', all(x in v for x in words) and 'Alessandro - Delta7 LAB' in v and 'delta7lab@gmail.com' in v and q.title() == 'Track my Bills: privacy' and q.get_attribute('html', 'lang') == lang, v)
        for w in (320, 375):
            q.set_viewport_size({'width': w, 'height': 760}); v = q.evaluate("[document.documentElement.scrollWidth, ...[...document.querySelectorAll('.lk, #gB, #lang button')].map((e) => e.offsetHeight >= 44)]"); ok(f'the privacy page fits a screen of {w} px, {lang}', v[0] <= w and all(v[1:]), v)
            for theme in ('light', 'dark'): q.emulate_media(color_scheme=theme); q.screenshot(path=OUTPUT / f'privacy-{lang}-{w}-{theme}.png', full_page=True)
    q.click('#gB'); q.wait_for_selector('#bData'); ok('the privacy page goes back to the app', q.url.rstrip('/') == PAGE.rstrip('/'), q.url)
    gc.close()
    source = ''.join(f.read_text() for f in (ROOT / 'public').glob('*.js') if f.name != 'language.js') + "T('1 bill') T('{0} bills') T('1 cost') T('{0} costs') T('{0} and {1}') T('Track my Bills: guide') T('Track my Bills: privacy')"
    used = set(re.findall(r"\bT\(\s*'((?:[^'\\\\]|\\\\.)*)'", source)) | set(keys[1])
    ok('each text has a translation', not used - {'F1', 'F2', 'F3'} - set(keys[0]), used - set(keys[0]))
    ok('each translation is in use', not set(keys[0]) - used, set(keys[0]) - used)
    v = p.evaluate("Object.entries(IT).filter(([a, b]) => String(a.match(/{\\d}/g)?.sort()) !== String(b.match(/{\\d}/g)?.sort())).map((x) => x[0])")
    ok('each translation has the same values', not v, v)
    it = b.new_context(viewport={'width': 375, 'height': 760}, locale='it-IT'); q = it.new_page()
    q.on('pageerror', lambda e: errors.append(str(e))); q.goto(PAGE)
    ok('a device in Italian shows the app in Italian', q.inner_text('#hn') == 'Casa' and 'Luce' in q.inner_text('#tabs') and q.evaluate('document.documentElement.lang') == 'it')
    for u in ('luce', 'gas', 'acqua', 'other'):
        q.click(f'#tabs [data-u={u}]'); q.screenshot(path=OUTPUT / f'{u}-italian.png', full_page=True)
    q.click('#tabs [data-u=luce]')
    for w in (320, 375):
        q.set_viewport_size({'width': w, 'height': 760})
        v = q.evaluate("[document.documentElement, ...document.querySelectorAll('#tabs button, #met button')].filter(e => e.scrollWidth > e.clientWidth).map(e => e.innerText.slice(0, 40))")
        ok(f'the Italian text fits a screen of {w} px', not v, v)
    add_bill(q, '2025-01-01', '2025-01-31', '100', '30'); add_bill(q, '2026-01-01', '2026-01-31', '50', '15')
    v = q.inner_text('#fig'); ok('the comparison is in Italian', v.count('50% in meno dell’anno prima') == 2, v)
    q.click('#bData'); q.screenshot(path=OUTPUT / 'language.png'); q.click('[data-l=en]'); q.click('#dX')
    ok('the user can change the language', 'Electricity' in q.inner_text('#tabs') and '50% less' in q.inner_text('#fig'))
    ok('a change of language does not change the bills and the name of the home', q.locator('#list button').count() == 2 and q.inner_text('#hn') == 'Casa')
    q.reload(); ok('the app keeps the selected language', 'Electricity' in q.inner_text('#tabs')); it.close()

    # the button at the bottom stays above the chart
    q = b.new_context(viewport={'width': 375, 'height': 700}, reduced_motion='reduce').new_page(); q.goto(PAGE); q.evaluate('real = demo.map((b) => ({ ...b, h: S.h })); draw()')
    q.evaluate('''() => { const n = document.querySelector('#plot .g span').getBoundingClientRect(), f = document.querySelector('#fab button').getBoundingClientRect();
      scrollBy(0, n.top + n.height / 2 - f.top - f.height / 2) }''')
    q.wait_for_timeout(100); clip = q.locator('#fab button').bounding_box(); v = q.locator('#plot .g span').first.bounding_box()
    shot = lambda: q.screenshot(clip=clip)
    one = shot(); q.add_style_tag(content='#plot .g span { visibility: hidden }')
    ok('the chart numbers do not go above the button', clip['y'] < v['y'] < clip['y'] + clip['height'] and one == shot(), [clip, v]); q.context.close()

    # the button "Close" is always visible
    q = b.new_context(viewport={'width': 320, 'height': 480}, locale='it-IT').new_page(); q.goto(PAGE)
    top = """(i) => { const d = document.querySelector(i); d.querySelector('details')?.setAttribute('open', ''); const was = d.scrollTop; d.scrollTop = 1e5;
      const c = d.querySelector('.hd button'), r = c.getBoundingClientRect(), n = document.elementFromPoint(r.left + r.width - 5, r.top + r.height / 2);
      return [d.scrollTop > was, n === c, r.top >= 0 && r.height >= 44, d.scrollWidth <= d.clientWidth] }"""
    for name, steps, dialog, close in (('bill', ['.add:visible'], '#dF', '#fX'), ('cost', ['#tabs [data-u=other]', '.add:visible'], '#dC', '#cX'), ('data', ['#bData'], '#dD', '#dX'), ('homes', ['#bHome', '#hN'], '#dH', '#hX')):
        for x in steps: q.click(x)
        v = q.evaluate(top, dialog); q.screenshot(path=OUTPUT / f'close-{name}.png'); ok(f'the button "Close" stays visible in the dialog "{name}"', all(v), v)
        if name == 'homes':
            v = q.evaluate("[...document.querySelectorAll('#hU .se')].map((e, i) => e.querySelector('svg').innerHTML === document.querySelectorAll('#tabs button svg')[i].innerHTML)")
            ok('each section in the home dialog has its own icon', v == [True] * 4, v)
        q.click(close); ok(f'the button "Close" closes the dialog "{name}"', not q.is_visible(dialog))
    q.context.close()

    # version and "Update"
    q = b.new_context(viewport={'width': 320, 'height': 760}, locale='it-IT', service_workers='block').new_page()
    q.on('pageerror', lambda e: errors.append(str(e))); q.goto(PAGE); q.wait_for_timeout(200)
    add_bill(q, '2026-01-01', '2026-01-31', '100', '30')
    ok('no update message for the same version', not q.is_visible('#upd'))
    q.click('#bData'); q.click('#vB'); q.wait_for_timeout(200); v = q.inner_text('#vM')
    ok('"Update" tells that the version is the latest', v == 'Hai già l’ultima versione.', v)
    q.route('**/version.js', lambda r: r.abort()); q.click('#vB'); q.wait_for_timeout(200); v = q.inner_text('#vM')
    ok('"Update" tells that the site does not reply', v.startswith('Il sito non risponde'), v)
    new = "'use strict';\nconst VERSION = '2027-01-01 10:00, abc1234';"
    q.unroute('**/version.js'); q.route('**/version.js', lambda r: r.fulfill(body=new, content_type='text/javascript'))
    q.click('#dX'); q.evaluate('lastCheck = 0; lookForNew()'); q.wait_for_timeout(200)
    ok('the app shows a message for a new version', q.is_visible('#upd'))
    ok('the message fits a screen of 320 px', q.evaluate('document.documentElement.scrollWidth') <= 320)
    q.screenshot(path=OUTPUT / 'update-320.png')
    q.evaluate('canSave = false'); q.click('#uB'); v = q.inner_text('#vM')
    ok('"Update" does not delete bills that are not saved', q.evaluate('VERSION') == 'local' and v.startswith('Questo browser non salva'), v)
    q.evaluate('canSave = true')
    with q.expect_navigation(): q.click('#vB')
    q.wait_for_timeout(200)
    ok('"Update" loads the new version and keeps the bills', q.evaluate('VERSION').endswith('abc1234') and q.locator('#list button').count() == 1 and not q.is_visible('#upd'))
    q.set_viewport_size({'width': 375, 'height': 760}); q.click('#bData'); q.locator('#vB').scroll_into_view_if_needed(); q.screenshot(path=OUTPUT / 'version-375.png')

    # button that loads the page again
    q.click('#dX'); q.set_viewport_size({'width': 320, 'height': 760})
    q.evaluate("homes[0].n = 'A home with a very long name'; draw()")
    v = q.evaluate("[...document.querySelectorAll('#bar button')].map((e) => { const r = e.getBoundingClientRect(); return [r.left, r.right, r.height] })")
    ok('the refresh button fits a screen of 320 px', all(a[1] <= z[0] for a, z in zip(v, v[1:])) and v[-1][1] <= 320 and v[1][2] >= 44, v)
    ok('the refresh button has a name in Italian', q.get_attribute('#bR', 'aria-label') == 'Aggiorna la pagina')
    q.evaluate('window.old = 1')
    with q.expect_navigation(): q.click('#bR')
    q.wait_for_timeout(200); ok('the refresh button loads the page again and keeps the bills', q.evaluate('window.old === undefined') and q.locator('#list button').count() == 1)
    q.evaluate('window.old = 1; canSave = false'); q.click('#bR'); q.wait_for_timeout(300)
    ok('the refresh button does not delete bills that are not saved', q.evaluate('window.old') == 1 and q.inner_text('#vM').startswith('Questo browser non salva')); q.click('#dX')
    q.evaluate('canSave = true'); q.unroute('**/version.js'); q.route('**/version.js', lambda r: r.abort()); q.click('#bR'); q.wait_for_timeout(300)
    ok('without a connection, the refresh button keeps the open page', q.evaluate('window.old') == 1 and q.inner_text('#toast').startswith('Il sito non risponde'), q.inner_text('#toast'))

    # icon for the Home screen
    j = json.load(open(ROOT / 'public' / 'manifest.webmanifest'))
    sizes = {i['src']: i['sizes'] for i in j['icons']} | {'icon-180.png': '180x180'}
    v = {n: 'x'.join(str(int.from_bytes((ROOT / 'public' / n).read_bytes()[i:i + 4], 'big')) for i in (16, 20)) for n in sizes}
    ok('the icons have the correct size', v == sizes, v)
    ok('the publication can write the version', "VERSION = 'local'" in (ROOT / 'public' / 'version.js').read_text())

    # account: access with Google, recovery code and encrypted save
    ac = b.new_context(viewport={'width': 375, 'height': 760}, locale='en-US', accept_downloads=True); a = ac.new_page(); g = Google(ac, a)
    a.on('pageerror', lambda e: errors.append(str(e))); a.goto(PAGE)
    def saved(page=None): until(page or a, '!sending && !pending()')
    def sign_in(): a.click('#aG'); a.wait_for_selector('#dA[open], #aV:visible')
    def confirm():
        c = a.locator('#aK li').evaluate_all('l => l.map((e) => e.lastChild.data)'); a.click('#aN'); a.click('#aPa') if a.is_visible('#aPa') else None
        for i in '12': a.fill('#aI' + i, c[int(a.inner_text('#aL' + i).split()[1]) - 1].lower())
        a.click('#aY'); until(a, "getAccount().link && (code === null || !document.querySelector('[data-step=keep]').hidden)"); a.click('#aFi') if a.is_visible('#aFi') else None; return '-'.join(c)
    # Record the codes that the app offers to the password manager of the browser.
    OFFERS = "window.offers = []; navigator.credentials.store = async (c) => { offers.push([c.id, c.password]) }; 0"
    forms = '''() => [...document.querySelectorAll('#dA form')].filter((f) => f.offsetWidth).map((f) => [f.querySelector('[name=username]')?.value, ...[...f.querySelectorAll('[name=password]')].map((e) => [e.type, e.autocomplete, e.value])])[0]'''
    add_bill(a, '2025-01-01', '2025-01-31', '4321', '98,76'); a.click('#bData')
    ok('all users see the section "Account" and its privacy link, and the app sends nothing', a.is_visible('#aG') and a.is_visible('#dD [href="privacy.html"]') and not g.sent)
    a.evaluate("localStorage.setItem('consumi.preview', '1')"); a.goto('about:blank'); a.goto(PAGE + '#account'); a.click('#bData')
    ok('the old special address continues to work and its mark goes away', a.is_visible('#aG') and a.evaluate('location.hash') == '' and a.evaluate("localStorage.getItem('consumi.preview')") is None)
    g.reply = {'error': 'access_denied', 'id_token': None}; sign_in(); v = a.inner_text('#aV'); ok('the user can cancel the access', v == 'You canceled the access.' and a.is_visible('#aG'), v)
    g.reply = {'state': 'wrong'}; sign_in(); v = a.inner_text('#aV'); ok('the app rejects a reply that it did not ask for', v.startswith('The access did not work') and not g.sent, v)
    g.reply = {'id_token': google_token({'aud': GOOGLE_ID, 'nonce': 'wrong'})}; sign_in(); ok('the app rejects a token for a different request', a.is_visible('#aG') and not g.sent)
    g.reply = {}; sign_in()
    ok('the app asks Google only for the email', g.query['scope'] == 'openid email', g.query['scope'])
    ok('the reply of Google does not stay in the address', a.evaluate('location.href') == PAGE)
    ok('the app shows the recovery code before it saves data', a.locator('#aK li').count() == 7 and not g.commits)
    with a.expect_download() as d: a.click('#aF')
    d.value.save_as(OUTPUT / 'code.txt'); first_code = a.evaluate('code')
    ok('the file contains the code and its name is in .gitignore', first_code in (OUTPUT / 'code.txt').read_text() and d.value.suggested_filename.startswith('track-my-bills-code') and 'track-my-bills-code*.txt' in (ROOT / '.gitignore').read_text().split())
    a.evaluate(OFFERS); v = a.evaluate(forms); ok('a password manager can save the code with the email', v == [g.email, ['password', 'new-password', first_code]], v)
    a.click('#aN'); v = [a.evaluate('offers'), a.evaluate(forms)]; ok('the app offers the code and lets the password manager fill it in', v == [[[g.email, first_code]], [g.email, ['password', 'current-password', '']]], v)
    a.click('#aJ2b'); v = a.is_visible('#aJ2e'); a.fill('#aJ2', a.evaluate('Encryption.newCode()')); a.click('#aJ2b'); ok('the app rejects an empty code and a different code', v and a.is_visible('#aJ2e') and not g.commits and a.evaluate('!getAccount().link'))
    a.click('[data-show=aJ2]'); v = [a.get_attribute('#aJ2', 'type'), a.inner_text('[data-show=aJ2]')]; a.click('[data-show=aJ2]'); ok('the user can see the characters of the code', v == ['text', 'Hide'] and a.get_attribute('#aJ2', 'type') == 'password', v)
    with ac.expect_page() as x: a.click('#aGu')
    x = x.value; x.wait_for_load_state(); v = [x.url, x.evaluate("Math.round(document.querySelector('#keep').getBoundingClientRect().top)")]; ok('the dialog opens the guide at the correct subject and keeps the code', v[0].endswith('?tab#keep') and 0 <= v[1] < 400 and a.evaluate('!!code') and a.is_visible('#aJ2'), v)
    x.on('pageerror', lambda e: errors.append(str(e))); n = len(ac.pages); x.evaluate("setTimeout(() => document.querySelector('#gB').click())"); a.wait_for_timeout(800); ok('the guide closes its tab', len(ac.pages) == n - 1, len(ac.pages))
    a.click('#aPa'); a.fill('#aI1', 'AAAA'); a.fill('#aI2', 'AAAA'); a.click('#aY')
    ok('the save does not start with an incorrect code', a.is_visible('#aW') and not g.commits and a.evaluate('!getAccount().link')); a.click('#aC'); a.click('#aC'); a.click('#aC')
    a.click('#aM'); a.wait_for_selector('#dA[open]'); ok('the app makes a new code each time', a.evaluate('code') != first_code)
    recovery = confirm(); saved()
    kinds = lambda: sorted('/'.join(p.split('/')[::2]) + ('/gone' if 'gone' in d else '') for p, d in g.docs.items())
    ok('the app saves the user, the key, the home and the bill', kinds() == ['homes', 'homes/bills', 'users', 'users/keys'], kinds())
    v = ' '.join(g.sent); ok('the app sends no readable data', not any(x in v for x in ('4321', '98.76', '2025-01', 'luce', '"Home"', 'casa', recovery, recovery.replace('-', ''))))
    v = a.evaluate('JSON.stringify(localStorage)'); ok('the app does not keep the code', recovery not in v and recovery.replace('-', '') not in v and a.evaluate('code') is None)
    v = a.evaluate("[...document.querySelectorAll('#dA [name=password], #aI1, #aI2')].map((e) => e.value).join('') + document.querySelector('#aK').textContent"); ok('the closed dialog does not contain the code', v == '', v)
    # Open the data of the database only with the code, as a second phone does.
    read = '''async ([code, docs]) => { const plain = (d) => ({ v: 1, iv: d.iv.stringValue, d: d.d.stringValue }), me = await Encryption.keyFromCode(code), r = [];
      for (const [p, d] of Object.entries(docs)) { const [, home, , bill] = p.split('/'); if (!p.startsWith('homes/') || d.gone) continue;
        const k = await Encryption.homeKey(await Encryption.unlockHome(me, plain(Object.entries(docs).find(([x]) => x.endsWith('/keys/' + home))[1]), home));
        r.push([bill ? 'bill' : 'home', await Encryption.decrypt(k, plain(d), home, bill ?? 'home')]) }
      const u = docs['users/user1']; r.push(['link', (await Encryption.decrypt(me, plain(u), 'user1', 'account')).id === u.id.stringValue]); return r }'''
    content = lambda: a.evaluate(read, [recovery, g.docs])
    v = content(); ok('the code opens the data of the database', ['home', {'n': 'Home', 'off': []}] in v and ['link', True] in v and [x[1]['q'] for x in v if x[0] == 'bill'] == [4321], v)
    v = a.inner_text('#aBox') + a.inner_text('#where'); ok('the section shows that all data is saved', g.email in v and 'All data is saved' in v and '1 bill. The app also saves it' in v, v)
    ok('the backup reminder does not show with an account', a.locator('#warn').is_hidden())

    n = len(g.commits); a.reload(); a.wait_for_timeout(300); ok('a reload does not send the same data again', len(g.commits) == n and a.evaluate('!!connected()'))
    g.online = False; add_bill(a, '2025-02-01', '2025-02-28', '77', '20'); until(a, '!sending'); a.click('#bData'); v = a.inner_text('#aBox')
    ok('without a connection, the app shows the changes to save', '1 change to save' in v and 'when the connection is back' in v, v)
    a.screenshot(path=OUTPUT / 'account-offline.png'); a.click('#aX'); ok('the sign-out shows a warning for the changes', a.inner_text('#aQ') == '1 change is not in your account yet.'); a.click('#aB2')
    g.online = True; a.evaluate("dispatchEvent(new Event('online'))"); saved(); ok('the app saves the changes when the connection is back', len([1 for x in content() if x[0] == 'bill']) == 2)
    a.click('#dX'); a.locator('#list button').first.click(); a.fill('#iq', '78'); a.click('#fS'); saved(); ok('the app saves a changed bill', 78 in [x[1].get('q') for x in content() if x[0] == 'bill'])
    a.locator('#list button').first.click(); a.click('#fD'); a.click('#fD'); saved(); ok('the app marks a deleted bill and removes its data', kinds().count('homes/bills/gone') == 1 and [set(d) for d in g.docs.values() if 'gone' in d] == [{'gone', 't'}], kinds())
    add_home(a, 'Beach'); add_bill(a, '2025-01-01', '2025-01-31', '5', '9'); saved(); v = kinds(); ok('a new home gets its own key', v.count('users/keys') == 2 and v.count('homes') == 2, v)
    a.click('#bHome'); a.locator('.ed').nth(1).click(); a.click('#hD'); a.click('#hD'); a.click('#hX'); saved(); v = kinds()
    ok('a deleted home loses its key and its data', v.count('users/keys') == 1 and v.count('homes/gone') == 1 and v.count('homes/bills/gone') == 2 and len(a.evaluate('Object.keys(getAccount().ids)')) == 1, v)
    ok('the list of the persons does not change', all(d['members'] == {'arrayValue': {'values': [{'stringValue': 'user1'}]}} for p, d in g.docs.items() if p.count('/') == 1 and p.startswith('homes')))

    # an old tab must not delete the bills of a different tab
    a2 = ac.new_page(); a2.goto(PAGE); a2.evaluate("real = []; homes = [{ id: 'casa', n: 'Home' }]"); add_bill(a, '2025-03-01', '2025-03-31', '6', '9'); saved()
    a2.evaluate('real = []; saveAccount()'); saved(a2); ok('an old tab does not delete the bills of the account', len([1 for x in content() if x[0] == 'bill']) == 2); a2.close()
    # damaged data must not delete the bills of the account
    n = len(g.commits); keep = a.evaluate("localStorage['consumi.v1']"); a.evaluate("localStorage.setItem('consumi.v1', '{broken')"); a.reload(); add_bill(a, '2025-05-01', '2025-05-31', '1', '1'); a.wait_for_timeout(300)
    a.click('#bData'); v = a.inner_text('#aS'); ok('damaged data does not delete the bills of the account', len(g.commits) == n and v.startswith('This device is not connected'), v)
    a.evaluate("k => localStorage.setItem('consumi.v1', k)", keep); a.reload()

    # the access is not valid
    g.expired = True; add_bill(a, '2025-04-01', '2025-04-30', '7', '9'); until(a, '!sending'); a.click('#bData'); ok('the app asks for a new access', a.is_visible('#aR') and '1 change to save' in a.inner_text('#aBox'), a.inner_text('#aBox'))
    g.expired = False; g.uid = 'user2'; a.click('#aR'); a.wait_for_selector('#aV:visible'); v = a.inner_text('#aV'); ok('the app rejects a different account', v.startswith('This device uses a different account') and a.evaluate('getAccount().uid') == 'user1', v)
    g.uid = 'user1'; a.click('#aR'); until(a, "document.querySelector('#dD').open && !sending && !pending()"); ok('after the new access, the app saves the changes', len([1 for x in content() if x[0] == 'bill']) == 3 and not a.is_visible('#aR'))

    # sign out, then an account that has data
    a.click('#aX'); a.check('#aD2'); a.click('#aO'); a.wait_for_timeout(200)
    v = a.evaluate("[Object.keys(localStorage), real]"); ok('the sign-out can delete all data from the device', v == [[], None], v)
    v = a.evaluate("keyBox('readonly', (s) => s.count())"); ok('the sign-out deletes the personal key', v == 0, v)
    ok('the sign-out does not delete the data of the account', len([1 for x in content() if x[0] == 'bill']) == 3)
    n = len(g.commits); sign_in(); ok('the app does not replace the data of a different device', a.inner_text('#aT') == 'Open your bills' and len(g.commits) == n); a.click('#aC'); a.click('#aX'); a.wait_for_timeout(200)
    ok('the user can sign out without the code', a.is_visible('#aG') and a.evaluate('getAccount()') is None)

    # the reply to the first save is lost, or a different device was first
    g.docs.clear(); sign_in(); g.lost = True; confirm(); until(a, '!sending'); a.evaluate('saveAccount()'); saved(); ok('the first save continues after a lost reply', kinds() == ['homes', 'users', 'users/keys'], kinds())
    a.click('#aX'); a.click('#aO'); a.wait_for_timeout(200); g.docs.clear(); sign_in(); g.docs['users/user1'] = {'id': {'stringValue': 'other'}, 't': {'timestampValue': 'x'}}; confirm(); until(a, '!sending'); a.click('#bData', force=True) if not a.is_visible('#dD') else None
    v = a.inner_text('#aS'); ok('the first save does not replace a different device', v.startswith('A different device started') and len(g.docs) == 1, v); ac.close()

    # a second phone: two devices with one account
    docs = {}
    def device(name):
        c2 = b.new_context(viewport={'width': 375, 'height': 760}, locale='en-US'); d = c2.new_page(); d.g = Google(c2, d, docs=docs)
        d.on('pageerror', lambda e: errors.append(name + ': ' + str(e))); d.goto(PAGE + '#account'); return d
    def sync(*devices):
        for d in devices: d.evaluate('received = 0; saveAccount()'); until(d, '!sending')
    def write_code(d, c): d.fill('#aJ', c); d.click('#aJb'); until(d, "!document.querySelector('#aJb').disabled")
    state = lambda d: d.evaluate("[homes.map((h) => h.n).sort(), (real ?? []).map((b) => homes.find((h) => h.id === b.h).n + ' ' + b.a + ' ' + b.q).sort()]")
    clean_state = lambda d: d.evaluate('[pending(), problem]') == [0, None]
    A = a = device('A'); add_bill(A, '2025-01-01', '2025-01-31', '10', '1'); add_bill(A, '2025-02-01', '2025-02-28', '20', '2'); A.click('#bData'); sign_in(); code1 = confirm(); saved()
    ok('with an account, the app shows no example data', not A.is_visible('#demo'))
    B = a = device('B'); add_bill(B, '2025-02-01', '2025-02-28', '20', '2'); add_bill(B, '2025-03-01', '2025-03-31', '30', '3'); B.click('#bData'); n = len(B.g.commits); sign_in()
    ok('the app asks for the code if the account has data', B.inner_text('#aT') == 'Open your bills' and '2 bills' in B.inner_text('#aJn'))
    write_code(B, code1[:-1] + ('2' if code1[-1] != '2' else '3')); v = B.inner_text('#aJe'); ok('the app finds a typing error in the code', v.startswith('The code is not correct'), v)
    other = B.evaluate('Encryption.newCode()'); write_code(B, other); v = B.inner_text('#aJe'); ok('the app rejects the code of a different account', v.startswith('This code is not for this account') and not B.evaluate('getAccount().link'), v)
    ok('without the correct code, the app sends no data', len(B.g.commits) == n)
    B.evaluate("window.realFetch = fetch; let n = 0; window.fetch = (u, o) => (String(u).includes('runQuery') && n++ > 0 ? Promise.reject(Error('x')) : realFetch(u, o))")
    write_code(B, ' ' + code1.lower().replace('-', ' ')); until(B, '!sending')
    ok('if the first exchange fails, the app deletes and sends nothing', len(B.g.commits) == n and len(state(B)[1]) == 2 and B.evaluate('getAccount().fresh'), state(B))
    B.evaluate('window.fetch = realFetch'); sync(B, A); want = [['Home'], ['Home 2025-01-01 10', 'Home 2025-02-01 20', 'Home 2025-03-01 30']]
    ok('the second phone opens the data and adds its bills without duplicates', state(A) == state(B) == want and clean_state(A) and clean_state(B), (state(A), state(B)))
    ok('the page of the second phone shows the bills', B.locator('#list button').count() == 3)
    n = len(A.g.commits) + len(B.g.commits); sync(A, B, A, B); ok('without changes, the devices send nothing', len(A.g.commits) + len(B.g.commits) == n)
    edit = lambda d, day, q: d.evaluate("([day, q]) => { real = real.map((b) => (b.a === day ? { ...b, q } : b)); store() }", [day, q])
    remove = lambda d, day: d.evaluate("(day) => { real = real.filter((b) => b.a !== day); store() }", day)
    edit(B, '2025-01-01', 11); until(B, '!sending'); sync(A); ok('a change goes to the other device', 'Home 2025-01-01 11' in state(A)[1], state(A))
    remove(A, '2025-03-01'); until(A, '!sending'); sync(B); ok('a deletion goes to the other device', state(B)[1] == state(A)[1] == ['Home 2025-01-01 11', 'Home 2025-02-01 20'], state(B))
    B.click('#dX') if B.is_visible('#dD') else None
    B.evaluate("Object.defineProperty(document, 'hidden', { value: false, configurable: true })"); edit(A, '2025-02-01', 21); until(A, '!sending'); B.evaluate("received = 0; document.dispatchEvent(new Event('visibilitychange'))"); until(B, '!sending')
    ok('the app gets the changes when the user opens it again', '21' in B.inner_text('#list'), B.inner_text('#list'))
    A.g.online = False; edit(A, '2025-01-01', 12); until(A, '!sending'); edit(B, '2025-01-01', 13); until(B, '!sending'); A.g.online = True; sync(A, B, A)
    ok('if two devices change the same bill, the last save is the valid one', state(A) == state(B) and 'Home 2025-01-01 12' in state(A)[1], (state(A), state(B)))
    A.g.online = False; edit(A, '2025-01-01', 14); until(A, '!sending'); remove(B, '2025-01-01'); until(B, '!sending'); A.g.online = True; sync(A, B)
    ok('a change that was not sent stays, although the other device deleted the bill', state(A) == state(B) and 'Home 2025-01-01 14' in state(A)[1], (state(A), state(B)))

    # homes
    B.evaluate("homes.push({ id: 'b1', n: 'Beach', off: ['gas'] }); real.push({ ...real[0], id: 'beach1', h: 'b1', q: 50 }); store()"); until(B, '!sending'); sync(A)
    ok('a new home goes to the other device with its hidden sections', state(A) == state(B) and A.evaluate("homes.find((h) => h.n === 'Beach').off") == ['gas'], state(A))
    A.evaluate("homes.find((h) => h.n === 'Beach').n = 'Lake'; store()"); until(A, '!sending'); sync(B); ok('a new name goes to the other device', state(B)[0] == ['Home', 'Lake'], state(B))
    drop = "homes = homes.filter((h) => h.n !== 'Lake'); real = real.filter((b) => homes.some((h) => h.id === b.h)); if (!home()) S.h = homes[0].id; store()"
    B.evaluate("S.h = homes.find((h) => h.n === 'Lake').id"); A.evaluate(drop); until(A, '!sending'); sync(B); ok('the deletion of a home goes to the other device', state(A) == state(B) and state(B)[0] == ['Home'] and B.evaluate('!!home()'), state(B))
    B.evaluate("homes.push({ id: 'b2', n: 'Lake' }); real.push({ ...real[0], id: 'lake1', h: 'b2', q: 60 }); store()"); until(B, '!sending'); sync(A)
    B.g.online = False; B.evaluate("real.push({ ...real[0], id: 'lake2', h: 'b2', a: '2025-06-01', b: '2025-06-30', q: 61 }); store()"); until(B, '!sending'); A.evaluate(drop); until(A, '!sending'); B.g.online = True; sync(B, A)
    v = state(A); ok('a home with a change that was not sent stays', state(A) == state(B) and v[0] == ['Home', 'Lake'] and len([x for x in v[1] if x.startswith('Lake')]) == 2, (state(A), state(B)))

    # a new code
    a = A; A.click('#bData') if not A.is_visible('#dD') else None; A.click('#aNw'); A.wait_for_selector('#dA[open]'); v = A.is_visible('#aOld'); B.g.online = False; edit(B, '2025-02-01', 22); until(B, '!sending')
    A.screenshot(path=OUTPUT / 'account-new-code.png'); A.click('#aC'); ok('the user can cancel the new code', v and docs['users/user1']['id'] == {'stringValue': A.evaluate('getAccount().link')})
    A.evaluate(OFFERS); A.click('#aNw'); A.wait_for_selector('#dA[open]'); v = A.evaluate(forms)[1][2]; A.click('#aN'); ok('the app does not offer a new code before it is active', v == '' and not A.evaluate('offers')); A.click('#aC')
    code2 = confirm(); v = A.evaluate('offers'); ok('the app offers the new code when it is active', [x[1] for x in v] == [code2], v); until(A, "!document.querySelector('#dA').open"); sync(A); ok('the device with the new code continues to work', clean_state(A) and code2 != code1, A.evaluate('problem'))
    B.g.online = True; n = len(B.g.commits); sync(B); B.click('#bData') if not B.is_visible('#dD') else None; v = B.inner_text('#aS'); ok('the other device asks for the new code and sends nothing', v.startswith('A different device made a new recovery code') and len(B.g.commits) == n and B.is_visible('#aU'), v)
    a = B; B.click('#aU'); B.wait_for_selector('#dA[open]'); write_code(B, code1); ok('the old code is not valid', B.is_visible('#aJe')); write_code(B, code2); until(B, '!sending'); sync(A)
    ok('with the new code, the device sends its changes', clean_state(B) and state(A) == state(B) and 'Home 2025-02-01 22' in state(A)[1], (state(A), state(B)))
    C = a = device('C'); C.click('#bData'); sign_in(); C.evaluate(OFFERS); v = C.evaluate(forms); ok('a password manager can fill in the code on a second phone', v == [C.g.email, ['password', 'current-password', '']], v)
    write_code(C, code2); until(C, '!sending'); ok('a phone without bills opens all the data', state(C) == state(A) and not C.is_visible('#demo'), state(C)); v = C.evaluate('offers'); ok('the second phone offers only a correct code', [x[1] for x in v] == [code2], v)
    before = state(C); C.click('#aX'); C.click('#aO'); C.wait_for_timeout(200); sign_in(); write_code(C, code2); until(C, '!sending'); sync(A); ok('a sign-out and a new sign-in make no duplicates', state(C) == before == state(A), state(C))

    # the user lost the code
    D = a = device('D'); D.click('#bData'); sign_in(); D.click('#aLo'); D.click('#aC'); ok('the user can go back to the code', D.is_visible('#aJ')); D.click('#aLo'); D.click('#aEm')
    ok('the database contains marks of deleted homes', any('gone' in x for p, x in docs.items() if p.count('/') == 1))
    ok('the user must confirm the deletion of the account data', 'Confirm' in D.inner_text('#aEm') and 'users/user1' in docs); D.click('#aEm'); D.wait_for_selector('[data-step=code]:visible')
    ok('the empty account contains no data and no marks', not docs, list(docs))
    sync(A); A.click('#bData') if not A.is_visible('#dD') else None; v = A.inner_text('#aS'); ok('the other devices keep their bills after the deletion', state(A) == before and v.startswith('The account has no data now'), (state(A), v))
    a.click('#aN'); a.fill('#aJ2', a.evaluate('code').lower().replace('-', ' ')); code3 = a.evaluate('code'); a.click('#aJ2b'); until(a, 'getAccount().link && code === null'); ok('the full code starts the save', a.evaluate('!!connected()')); until(D, '!sending'); sync(A); a = A; A.click('#aU'); A.wait_for_selector('#dA[open]'); write_code(A, code3); until(A, '!sending'); sync(D, A)
    ok('a different device puts its bills into the new account', state(A)[1] == state(D)[1] == before[1] and clean_state(A), (state(A), state(D)))
    for d in (A, B, C, D): d.context.close()

    # deletion of the account
    docs = {}; A = a = device('A'); add_bill(A, '2025-01-01', '2025-01-31', '10', '1'); add_bill(A, '2025-02-01', '2025-02-28', '20', '2'); A.click('#bData'); sign_in(); code = confirm(); saved()
    A.evaluate("homes.push({ id: 'x1', n: 'Lake' }); real.push({ ...real[0], id: 'lake1', h: 'x1' }); store()"); saved(); A.evaluate("homes.pop(); real.pop(); real.pop(); store()"); saved()
    docs['homes/other'] = {'members': {'arrayValue': {'values': [{'stringValue': 'user2'}]}}, 't': {'timestampValue': 'x'}}
    B = a = device('B'); B.click('#bData'); sign_in(); write_code(B, code); until(B, '!sending'); before = state(B)
    n = [len([1 for x in docs.values() if 'gone' in x]), len(docs)]; a = A; A.click('#bData') if not A.is_visible('#dD') else None
    A.click('#aDl'); v = A.is_visible('#aDy'); A.click('#aC'); ok('the first step deletes nothing and asks for a new access', not v and len(docs) == n[1] and n[0] == 3, n)
    def again(): A.click('#aDl'); A.click('#aDg'); A.wait_for_selector('#aDy:visible, #aV:visible')
    A.g.uid = 'user2'; again(); v = A.inner_text('#aV'); ok('a different account cannot start the deletion, and the app does not keep it', v.startswith('This device uses a different account') and 'user2' not in A.g.users and len(docs) == n[1], v); A.g.uid = 'user1'
    A.g.reply = {'error': 'access_denied', 'id_token': None}; again(); ok('the user can cancel the access before the deletion', A.inner_text('#aV') == 'You canceled the access.' and len(docs) == n[1]); A.g.reply = {}
    again(); ok('Google receives the email of the account for the new access', A.g.query.get('login_hint') == A.g.email); A.click('#aDn'); ok('the user can keep the account', not A.is_visible('#dA') and len(docs) == n[1])
    again(); A.evaluate('token.at -= 5 * 60e3'); A.click('#aDy'); A.wait_for_selector('#aDe:visible'); ok('with an old access, the app deletes nothing', A.inner_text('#aDe').startswith('The access is too old') and len(docs) == n[1] and A.is_enabled('#aDy')); A.click('#aC')
    again(); A.g.online = False; A.click('#aDy'); A.wait_for_selector('#aDe:visible'); ok('without a connection, the deletion is not complete', A.inner_text('#aDe').startswith('The deletion is not complete') and A.evaluate('!!connected()')); A.g.online = True
    A.g.old = True; A.click('#aDy'); A.wait_for_selector('#aDe:visible'); n = len(A.g.commits); sync(A); ok('if Google keeps the access, the app sends no bills again', len(A.g.commits) == n and list(docs) == ['homes/other'] and 'user1' in A.g.users, list(docs)); A.g.old = False
    A.click('#aDy'); A.wait_for_selector('#aDf:visible'); ok('the deletion removes the data, all the marks and the access, but not the homes of other persons', list(docs) == ['homes/other'] and 'user1' not in A.g.users, list(docs))
    A.click('#aDf'); v = A.evaluate("keyBox('readonly', (s) => s.count())"); ok('after the deletion, the bills stay on the device without a connection', state(A) == before and A.is_visible('#aG') and v == 0 and A.evaluate("[getAccount(), JSON.parse(localStorage['consumi.v1']).ac ?? null]") == [None, None], state(A))
    a = B; sync(B); B.click('#bData') if not B.is_visible('#dD') else None; v = B.inner_text('#aS'); ok('the other device keeps its bills and sends nothing', v.startswith('The account has no data now') and state(B) == before and list(docs) == ['homes/other'], v)
    B.g.users.clear(); B.evaluate('token = null'); sync(B); v = B.inner_text('#aS'); ok('the other device tells that the account is deleted', v.startswith('This account is deleted') and not B.is_visible('#aR') and not B.is_visible('#aDl') and B.is_visible('#aX'), v)
    B.click('#aX'); B.click('#aO'); B.wait_for_timeout(200); ok('after the sign-out, the bills stay', state(B) == before and B.is_visible('#aG'))
    docs.clear(); a = A; sign_in(); confirm(); saved(); A.click('#aDl'); A.click('#aDg'); A.wait_for_selector('#aDy:visible'); A.check('#aD3'); A.click('#aDy'); A.wait_for_selector('#aDf:visible'); v = A.evaluate('[Object.keys(localStorage), real]')
    ok('the user can delete the account and also the bills of the device', v == [[], None] and not docs and not A.is_visible('#aDk'), (v, list(docs)))
    A.click('#aDf'); A.g.uid = 'user3'; sign_in(); ok('a user without a code can start the deletion', A.is_visible('#aK')); A.click('#aC'); again(); A.click('#aDy'); A.wait_for_selector('#aDf:visible'); ok('a user without a code can delete the account', 'user3' not in A.g.users and A.evaluate('getAccount()') is None)
    for d in (A, B): d.context.close()

    # The browser tells the app late that a dialog closed. A fast reply must not remove the new code.
    ac = b.new_context(viewport={'width': 375, 'height': 760}, locale='en-US'); a = ac.new_page(); g = Google(ac, a); a.goto(PAGE + '#account'); a.click('#bData'); sign_in()
    a.evaluate("window.emptyAccount = async () => {}; window.getDocument = async () => null; openStep('lost'); document.querySelector('#aEm').textContent = T('Confirm: delete all the data of the account'); document.querySelector('#aEm').click()")
    a.wait_for_selector('[data-step=code]:visible'); a.wait_for_timeout(200); v = a.evaluate("[!!code, document.querySelectorAll('#aK li').length, document.querySelector('#aS1').value === code]"); ok('a new code stays after the user empties the account', v == [True, 7, True], v); ac.close()

    # screens of the account
    for lang in ('it-IT', 'en-US'):
        ac = b.new_context(viewport={'width': 375, 'height': 760}, locale=lang); a = ac.new_page(); g = Google(ac, a); a.on('pageerror', lambda e: errors.append(str(e)))
        a.goto(PAGE + '#account'); add_bill(a, '2025-01-01', '2025-01-31', '10', '9'); a.click('#bData')
        def screens(name, box):
            for w in (320, 375):
                for theme in ('light', 'dark'):
                    a.set_viewport_size({'width': w, 'height': 760}); a.emulate_media(color_scheme=theme); a.screenshot(path=OUTPUT / f'account-{name}-{lang[:2]}-{w}-{theme}.png')
                v = a.evaluate("(i) => [document.querySelector(i), ...document.querySelectorAll(i + ' button')].filter((e) => e.scrollWidth > e.clientWidth).map((e) => e.innerText)", box)
                ok(f'the account screen "{name}" fits a screen of {w} px, {lang}', not v, v)
        screens('start', '#dD'); sign_in(); screens('code', '#dA'); a.click('#aN'); screens('check', '#dA'); a.click('#aPa'); a.fill('#aI1', 'x'); a.click('#aY'); screens('confirm', '#dA'); a.click('#aC'); a.click('#aC'); confirm(); saved()
        a.mouse.move(0, 0); screens('saved', '#dD'); a.click('#aNw'); a.wait_for_selector('#dA[open]'); screens('new-code', '#dA'); c = a.locator('#aK li').evaluate_all('l => l.map((e) => e.lastChild.data)'); a.click('#aN')
        for i in '12': a.fill('#aI' + i, c[int(a.inner_text('#aL' + i).split()[1]) - 1])
        a.click('#aY'); a.wait_for_selector('#aFi:visible'); screens('new-code-active', '#dA'); a.click('#aFi'); saved(); a.click('#aX'); screens('sign-out', '#dA'); a.click('#aO'); a.wait_for_timeout(200); sign_in(); screens('open-empty', '#dA'); a.fill('#aJ', '7K3M-Q9TX-2WBE-H5RJ-8NVC-4PZD-6YGB'); a.click('[data-show=aJ]'); a.click('#aJb'); a.wait_for_selector('#aJe:visible'); screens('open', '#dA'); a.click('#aLo'); screens('lost', '#dA'); a.click('#aC'); a.click('#aC'); a.click('#aDl'); screens('delete', '#dA'); a.click('#aDg'); a.wait_for_selector('#aDy:visible'); screens('delete-confirm', '#dA'); a.click('#aDy'); a.wait_for_selector('#aDf:visible'); a.mouse.move(0, 0); screens('deleted', '#dA'); ac.close()

    # bills from PDF files, with invented files
    pc = b.new_context(viewport={'width': 375, 'height': 760}, locale='en-US'); a = pc.new_page(); asked = []
    a.on('pageerror', lambda e: errors.append(str(e))); a.on('request', lambda r: (asked.append(r), None if r.url.startswith((PAGE, 'data:', 'blob:')) else external.append(r.url)))
    a.goto(PAGE); ok('the app does not load the PDF reader at the start', not any('pdfjs' in r.url for r in asked))
    v = [hashlib.sha256((ROOT / 'public/pdfjs' / f).read_bytes()).hexdigest()[:16] for f in ('pdf.min.js', 'pdf.worker.min.js')]; ok('the files of PDF.js are the files of version 6.2.108', v == ['9fab0c910bf14848', 'bc0d1b88ea0b6619'], v)
    PDF_NOTES = ['nA', 'nQ', 'nF', 'nC', 'nX', 'nE']
    def select(content):
        a.locator('#pF').set_input_files({'name': 'bill.pdf', 'mimeType': 'application/pdf', 'buffer': content})
        until(a, "document.querySelector('#pW').hidden || !document.querySelector('#dP').open")
    def fields(): return [a.input_value('#' + i) for i in ('iu', 'ia', 'ib', 'iq', 'f1', 'f2', 'f3', 'ic', 'ix')] + [a.is_checked('#ie')]
    def notes(): return {i: a.inner_text('#' + i) for i in PDF_NOTES if a.is_visible('#' + i)}
    def open_pdf(content): a.click('.add:visible'); a.click('#fR'); select(content)
    a.click('.add:visible'); a.click('#fR')
    ok('before the file, a notice recommends BlackoutPDF', a.is_visible('#pN') and a.locator('#pN a').get_attribute('href') == 'https://blackout-pdf.web.app' and 'personal data' in a.inner_text('#pN') and 'We made this app.' in a.inner_text('#pN'))
    ok('the notice tells that the file stays on the device', 'stays on your device' in a.inner_text('#pN'))
    a.click('#pH'); ok('the user can write the values by hand', a.is_visible('#iq') and not a.is_visible('#dP')); a.click('#fX')
    SEP, OCT = '2026-09-01', '2026-10-31'
    for name, file, expected in (
        ('Hera, electricity', fake_pdf.HERA_POWER, ['luce', SEP, OCT, '312', '104', '97', '111', '102,30', '18,00', False]),
        ('Enel, gas', fake_pdf.ENEL_GAS, ['gas', SEP, OCT, '84,5', '', '', '', '1096,70', '', True]),
        ('Eni Plenitude, electricity', fake_pdf.ENI_POWER, ['luce', SEP, OCT, '312', '104', '97', '111', '84,30', '', False]),
        ('Elca, water', fake_pdf.ELCA_WATER, ['acqua', '2026-07-02', '2026-11-01', '18', '', '', '', '64,20', '', True]),
        ('Enel, electricity since July 2025', fake_pdf.ENEL_POWER_NEW, ['luce', SEP, OCT, '390', '150', '130', '110', '118,60', '', False]),
        ('Enel, gas details without the consumption', fake_pdf.ENEL_GAS_DETAILS, ['gas', SEP, OCT, '', '', '', '', '46,30', '', False]),
    ):
        open_pdf(file); v = fields() if not a.is_visible('#dP') else a.inner_text('#pE'); ok(f'the app reads the invented bill: {name}', v == expected, v)
        t = a.inner_text('#dF'); ok(f'the app does not show personal data: {name}', not re.search('INVENTATO|PROVA|0000|NVN', t, re.I), t)
        a.click('#fX') if a.is_visible('#fX') else a.click('#pX')
    open_pdf(fake_pdf.HERA_POWER); v = notes()
    ok('the app shows where it found each value', v.get('nQ') == 'In the PDF file: "Consumo totale fatturato 312 kWh"' and '01/09/2026 - 31/10/2026' in v['nA'] and '102,30 €' in v['nC'] and 'F1 104, F2 97, F3 111' in v['nF'] and '18,00 €' in v['nX'], v)
    ok('the app does not save before the confirmation', a.evaluate('localStorage.getItem(KEY)') is None and a.inner_text('#fT') == 'Examine the values')
    a.fill('#iq', '313'); a.fill('#f3', '112'); a.click('#fS'); v = a.evaluate('real')
    ok('the app saves only the values that the user sees', len(v) == 1 and {k: x for k, x in v[0].items() if k != 'id'} == {'h': 'casa', 'u': 'luce', 'a': SEP, 'b': OCT, 'q': 313, 'c': 102.3, 'x': 18, 'f': [104, 97, 112], 'e': False}, v)
    v = a.evaluate('JSON.stringify([{ ...localStorage }, { ...sessionStorage }])'); ok('the device keeps no other text of the PDF', not re.search('Hera|INVENTATO|IT001E|canone', v, re.I), v)
    ok('the app sends nothing when it reads a PDF', all(r.method == 'GET' and r.url.startswith((PAGE, 'data:', 'blob:')) for r in asked), [r.url for r in asked])
    open_pdf(fake_pdf.HERA_POWER); a.click('#fS'); ok('the app shows a warning for a PDF that is already saved', a.inner_text('#fS') == 'Save anyway'); a.click('#fX')
    a.click('.add:visible'); ok('a bill by hand has no notes of the PDF', notes() == {} and a.is_visible('#fP') and a.is_visible('#qh') and a.inner_text('#fT') == 'New bill', notes()); a.click('#fX')
    a.click('#list button'); ok('a saved bill does not show the PDF button', not a.is_visible('#fP')); a.click('#fX')
    open_pdf(fake_pdf.DIFFERENT_VALUES); v = fields(), notes()
    ok('if two totals are different, the user writes the total', v[0][7] == '' and 'different values' in v[1]['nC'], v); ok('if a value is not in the PDF, the field is empty', v[0][1:3] == ['', ''] and 'Not found' in v[1]['nA'], v)
    a.click('#fS'); ok('the app does not save a bill with missing values', a.is_visible('#er')); a.click('#fX')
    # the text of BlackoutPDF is not visible, but the app can read it
    open_pdf(fake_pdf.pdf([(40, 50, 16, 'Elca'), (40, 100, 10, 'Periodo 01/07/2026 - 31/10/2026'), (40, 120, 10, 'Consumo 38 mc'), (40, 140, 10, 'Totale da pagare 92,40 €')], hidden=True))
    v = fields(); ok('the app reads text that is not visible', v[:4] == ['acqua', '2026-07-01', '2026-10-30', '38'], v)
    ok('the app explains the last day of a bill from Elca', 'first day of the next bill' in notes()['nA'], notes()); a.click('#fX')
    # one file with two bills: the list
    def select_all(*files):
        """Select more than one file. Each item is the content, or (name, content)."""
        l = [f if isinstance(f, tuple) else (f'bill-{i + 1}.pdf', f) for i, f in enumerate(files)]
        a.locator('#pF').set_input_files([{'name': n, 'mimeType': 'application/pdf', 'buffer': f} for n, f in l]); until(a, "!document.querySelector('#dP').open")
    def open_list(*files): a.click('.add:visible'); a.click('#fR'); select_all(*files)
    def groups(): return dict(a.evaluate("[...document.querySelectorAll('#lG section')].map((s) => [s.querySelector('h3').innerText, [...s.querySelectorAll('.bl')].map((e) => e.innerText.replace(/\\s*\\n+\\s*/g, ' | ').trim())])"))
    def row(text): return a.locator('#lG .bl', has_text=text)
    def simple(first, last, q='10', c='20,00', unit='Smc', *more): return fake_pdf.pdf([(40, 50, 16, 'Enel Energia S.p.A.'), (40, 100, 10, f'Periodo di fatturazione {first} - {last}'), (40, 120, 10, f'Consumo fatturato {q} {unit}'), (40, 140, 10, f'Totale da pagare {c} €'), *more])
    n = a.evaluate('real.length'); open_pdf(fake_pdf.HERA_TWO_BILLS); v = groups()
    ok('a file with two bills opens the list. The dates of electricity are already saved', a.is_visible('#dL') and v == {'Ready: 1': ['Gas | 1 Sep 2026 – 31 Oct 2026 | 8,25 Smc, 30,10 €'], 'Already there: 1': ['Electricity | 1 Sep 2026 – 31 Oct 2026 | 170 kWh, 95,40 € | The saved bill has different values: 313 kWh, 102,30 €. | bill.pdf']}, v)
    ok('the list does not save before the confirmation', a.evaluate('real.length') == n)
    row('Gas').locator('button').click(); v = fields(); ok('a tap opens the bill of the list', v == ['gas', SEP, OCT, '8,25', '', '', '', '30,10', '', False] and a.inner_text('#fS') == 'Add to the list' and 'bill.pdf' in a.inner_text('#fI') and not a.is_visible('#fO'), v)
    a.fill('#iq', '8,3'); a.click('#fS'); ok('the user can correct a bill of the list', '8,3 Smc' in row('Gas').inner_text() and a.evaluate('real.length') == n)
    row('Electricity').locator('button').click(); v = notes(); ok('the app calculates the bands from the readings and tells it', 'From the readings' in v['nF'], v); ok('the app tells that the license fee is not in the total', '27,00 €' in a.inner_text('#nO') and 'nX' not in v, v)
    a.click('#fS'); ok('the list does not accept a bill that is already saved', 'already there' in a.inner_text('#er') and a.is_visible('#dF')); a.click('#fX'); ok('"Close" goes back to the list', a.is_visible('#dL') and not a.is_visible('#dF'))
    a.click('#lZ'); v = a.evaluate('real'); ok('the app saves the ready bills and closes the list', len(v) == n + 1 and v[-1]['u'] == 'gas' and v[-1]['q'] == 8.3 and not a.is_visible('#dL') and a.inner_text('#toast') == 'The bill is saved.', v)
    a.click('.add:visible'); ok('the next bill by hand does not continue the list', a.inner_text('#fS') == 'Save bill' and not a.is_visible('#fK') and not a.is_visible('#nO') and not a.is_visible('#fM')); a.click('#fX')
    a.evaluate('real = []; store(true); draw()'); open_pdf(fake_pdf.ENI_TWO_BILLS); v = groups()
    ok('the app reads the names of the utilities at the top of the pages', v == {'Ready: 2': ['Gas | 1 Sep 2026 – 31 Oct 2026 | 22 Smc, 38,20 €', 'Electricity | 1 Sep 2026 – 31 Oct 2026 | 340 kWh, 85,50 €']}, v)
    row('Electricity').locator('button').click(); v = fields(); ok('the list keeps the bands of a bill', v == ['luce', SEP, OCT, '340', '170', '90', '80', '85,50', '', False] and '18,00 €' in a.inner_text('#nO'), v)
    a.click('#fK'); ok('the user can leave out a bill', not row('Electricity').locator('input').is_checked() and a.inner_text('#lZ') == 'Save 1 bill')
    a.click('#lZ'); v = a.evaluate('real'); ok('the app does not save a bill that the user left out', [e['u'] for e in v] == ['gas'] and v[0]['e'] is True, v)

    # more than one file
    a.evaluate('real = []; store(true); draw()')
    open_list(('power.pdf', fake_pdf.HERA_POWER), ('again.pdf', fake_pdf.HERA_POWER), ('<b>name</b>.pdf', b'This is not a PDF file.'), ('gas.pdf', fake_pdf.ENEL_GAS), ('no-consumption.pdf', fake_pdf.ENEL_GAS_DETAILS), ('two-totals.pdf', fake_pdf.DIFFERENT_VALUES), ('images.pdf', fake_pdf.ONLY_IMAGES), ('water.pdf', fake_pdf.ELCA_WATER))
    v = groups(); names = list(v)
    ok('the list has a group for each result', names == ['Ready: 3', 'To complete: 2', 'Already there: 1', 'Files that the app cannot read: 2'], v)
    ok('the summary tells the number of files, bills and problems', a.inner_text('#lS') == 'Selected files: 8. Bills found: 6. Files that the app cannot read: 2.', a.inner_text('#lS'))
    ok('after a damaged file, the app reads the other files', any('64,20 €' in e for e in v['Ready: 3']) and any('1.096,70 €' in e for e in v['Ready: 3']), v)
    ok('the list shows the license fee that the app subtracts', '18,00 €' in v['Ready: 3'][0], v)
    ok('the list tells which value is missing', 'The consumption is missing.' in v['To complete: 2'][0] and 'The dates are missing. | The total is missing.' in v['To complete: 2'][1], v)
    ok('the same bill in two files is ready only one time', 'again.pdf' in v['Already there: 1'][0] and 'also in the file "power.pdf"' in v['Already there: 1'][0], v)
    ok('the list explains the files that the app cannot read', '<b>name</b>.pdf | The app cannot open this file.' in v[names[3]][0] and 'BlackoutPDF' in v[names[3]][1], v)
    ok('the app saves nothing before the confirmation', a.evaluate('real.length') == 0 and 'again.pdf' not in a.evaluate('JSON.stringify({ ...localStorage })'))
    a.locator('#lG input').first.uncheck(); v = groups(); ok('without the first file, the second one is ready', a.inner_text('#lZ') == 'Save 3 bills' and 'Already there: 1' not in v, v)
    a.locator('#lG input').first.check(); ok('the box keeps the focus', a.evaluate("document.activeElement.matches('#lG input')") and a.inner_text('#lZ') == 'Save 3 bills')
    row('no-consumption.pdf').locator('button').click(); ok('the dialog tells which value is missing', a.inner_text('#fT') == 'Complete the bill' and a.inner_text('#fM') == 'The consumption is missing.')
    a.fill('#iq', '16'); a.click('#fS'); ok('the list does not include the same dates two times', 'already there' in a.inner_text('#er'))
    a.fill('#ia', '2026-07-01'); a.fill('#ib', '2026-08-31'); a.click('#fS'); ok('a complete bill goes to the ready bills', a.inner_text('#lZ') == 'Save 4 bills' and not a.is_visible('#dF'), groups())
    a.click('#lX'); ok('before the list closes, the app shows a warning', a.is_visible('#lC') and '5 bills are not saved' in a.inner_text('#lW') and a.is_visible('#dL'), a.inner_text('#lW'))
    a.click('#lK'); a.keyboard.press('Escape'); ok('the key "Escape" also shows the warning', a.is_visible('#lC') and a.is_visible('#dL')); a.click('#lK')
    a.click('#lZ'); v = a.evaluate("real.map((e) => [e.u, e.a, e.q, e.c, e.x])"); ok('one button saves all the ready bills', sorted(v) == [['acqua', '2026-07-02', 18, 64.2, 0], ['gas', '2026-07-01', 16, 46.3, 0], ['gas', SEP, 84.5, 1096.7, 0], ['luce', SEP, 312, 102.3, 18]], v)
    ok('after the save, the list keeps the items that are not saved', a.is_visible('#dL') and 'Saved bills: 4.' in a.inner_text('#lV') and list(groups()) == ['To complete: 1', 'Already there: 1', 'Files that the app cannot read: 2'] and not a.is_visible('#lZ'), groups())
    ok('the device does not keep the names of the files', not re.search('power|again|name|images', a.evaluate('JSON.stringify([{ ...localStorage }, { ...sessionStorage }])')))
    row('two-totals.pdf').locator('button').click(); a.click('#fK'); ok('a bill that is not complete can be left out', 'Not included: 1' in groups(), groups())
    a.click('#lX'); ok('without other bills to save, the list closes immediately', not a.is_visible('#dL'))
    ok('the page shows the saved bills', a.is_visible('#hero') and a.locator('#list button').count() > 0)

    open_list(fake_pdf.ENEL_GAS_DETAILS, fake_pdf.HERA_POWER); v = groups(); ok('a saved bill with a missing value is also already there', list(v) == ['Already there: 2'] and a.locator('#lF').is_hidden(), v); a.click('#lX')

    # the same days in a different period
    a.evaluate("real = [{ id: 'one', h: 'casa', u: 'gas', a: '2026-06-01', b: '2026-07-31', q: 20, c: 40, x: 0, f: null, e: false }]; store(true); draw()")
    open_list(simple('01/07/2026', '31/08/2026'), simple('01/08/2026', '30/09/2026'), simple('01/06/2026', '31/07/2026', '20', '40,00')); v = groups()
    ok('a bill with some days in common is not ready', list(v) == ['Ready: 1', 'Days in common: 1', 'Already there: 1'] and '1 Jun 2026 – 31 Jul 2026' in v['Days in common: 1'][0] and '1 Aug 2026' in v['Ready: 1'][0], v)
    row('bill-1.pdf').locator('button').click(); a.click('#fS'); ok('the user must confirm the days in common', a.inner_text('#fS') == 'Add anyway' and 'two times' in a.inner_text('#er')); a.click('#fS')
    v = groups(); ok('after the confirmation, the bill is ready', v.get('Ready: 2') and 'Days in common: 1' not in v, v)
    a.evaluate("real.push({ id: 'two', h: 'casa', u: 'gas', a: '2026-08-01', b: '2026-09-30', q: 10, c: 20, x: 0, f: null, e: false })"); a.click('#lZ')
    ok('if the saved data changed, the app shows the list again before the save', a.evaluate('real.length') == 2 and a.is_visible('#dL') and a.inner_text('#lZ') != 'Save 2 bills', groups())
    a.click('#lX'); a.click('#lY') if a.is_visible('#lY') else None; a.wait_for_timeout(100); ok('the user can close the list without a save', a.evaluate('real.length') == 2 and not a.is_visible('#dL') and a.evaluate('pdfBills.length') == 0)

    # an uncertain license fee must not change the cost without a message
    open_list(simple('01/01/2026', '28/02/2026', '100', '50,00', 'kWh', (40, 160, 9, 'Canone di abbonamento alla televisione'), (300, 160, 9, '18,00 €'), (40, 300, 9, 'Canone di abbonamento alla televisione'), (300, 300, 9, '9,00 €')), fake_pdf.ELCA_WATER)
    a.evaluate("pdfBills[0].r.x = { many: true }; pdfBills[0].v[9] = ''; drawList()"); v = groups(); ok('a bill with an uncertain license fee is not ready', 'different values' in v['To complete: 1'][0], v)
    row('bill-1.pdf').locator('button').click(); a.click('#fS'); ok('after the user examines it, the bill is ready', 'Ready: 2' in groups(), groups()); a.click('#lX'); a.click('#lY')

    # more than one home, and 24 bills in one operation
    a.evaluate("homes.push({ id: 'sea', n: '<i>Sea</i>' }); real = [{ id: 'one', h: 'casa', u: 'gas', a: '2024-01-01', b: '2024-01-31', q: 20, c: 40, x: 0, f: null, e: false }]; store(true); draw()")
    import calendar
    files = [simple(f'01/{m:02}/{y}', f'{calendar.monthrange(y, m)[1]}/{m:02}/{y}', str(10 + m), f'{20 + m},50') for y in (2024, 2025) for m in range(1, 13)]
    open_list(*files); ok('24 files: one bill is already saved', a.inner_text('#lZ') == 'Save 23 bills' and 'Already there: 1' in groups(), list(groups()))
    a.select_option('#lO', 'sea'); ok('the home applies to all the bills', a.inner_text('#lZ') == 'Save 24 bills', list(groups()))
    row('1 Feb 2024').locator('button').click(); a.select_option('#ih', 'casa'); a.click('#fS'); ok('the user can change the home of one bill', 'Home: ' in row('1 Feb 2024').inner_text(), row('1 Feb 2024').inner_text())
    a.click('#lZ'); v = a.evaluate("['casa', 'sea'].map((h) => real.filter((b) => b.h === h).length)"); ok('the app saves 24 bills in one operation', v == [2, 23] and a.inner_text('#toast') == '24 bills are saved.' and a.inner_text('#hn') == '<i>Sea</i>', v)
    open_list(*files); a.select_option('#lO', 'sea'); v = list(groups()); a.click('#lX'); ok('the app does not save the same files again', v == ['Ready: 1', 'Already there: 23'], v); a.click('#lY')
    a.evaluate("homes.pop(); real = [{ id: 'one', h: 'casa', u: 'luce', a: '2026-09-01', b: '2026-10-31', q: 20, c: 40, x: 0, f: null, e: false }]; S.h = 'casa'; store(true); draw()")
    PROBLEMS = {'only-images': (fake_pdf.ONLY_IMAGES, 'only images'), 'supplier': (fake_pdf.OTHER_SUPPLIER, 'does not know'), 'two-utilities': (fake_pdf.TWO_UTILITIES, 'more than one utility'), 'password': (fake_pdf.PASSWORD, 'has a password'), 'damaged': (b'This is not a PDF file.', 'cannot open this file')}
    for k, (file, text) in PROBLEMS.items():
        open_pdf(file); v = a.inner_text('#pE'); ok(f'the app explains the problem: {k}', a.is_visible('#pE') and text in v and a.is_visible('#pL') == (k == 'only-images') and a.is_visible('#pK') == (k == 'supplier'), v)
        a.click('#pH'); a.click('#fX')
    a.click('.add:visible'); a.click('#fR'); a.evaluate("void (PdfReader.read = () => new Promise((r) => (window.reply = r)))"); a.locator('#pF').set_input_files({'name': 'bill.pdf', 'mimeType': 'application/pdf', 'buffer': b'x'})
    a.click('#pX'); a.evaluate("reply({ status: 'unknown' })"); a.wait_for_timeout(100); ok('if the user closes the dialog, the app ignores the file', not a.is_visible('#dP')); a.click('#fX'); a.reload()
    # a hidden section must not change the utility of the bill
    a.evaluate("real = real.filter((b) => b.u !== 'gas'); homes[0].off = ['gas']; store(true); draw()"); open_pdf(fake_pdf.ENEL_GAS); v = [a.input_value('#iu')]; a.dispatch_event('#ih', 'change'); v.append(a.input_value('#iu')); ok('a PDF for a hidden section keeps its utility', v == ['gas', 'gas'], v); ok('a change of the home keeps the dates of the PDF', a.input_value('#ia') == SEP and a.input_value('#ib') == OCT)
    a.click('#fS'); ok('the app shows the section again after the save', a.locator('#tabs [data-u=gas]').is_visible())
    a.click('#bData'); a.uncheck('#pO'); a.click('#dX'); a.reload(); a.click('.add:visible'); ok('the user can hide the PDF button', not a.is_visible('#fP')); a.click('#fX')
    a.click('#bData'); ok('the app keeps the selection', not a.is_checked('#pO')); a.check('#pO'); a.click('#dX'); a.click('.add:visible'); ok('the user can show the PDF button again', a.is_visible('#fP')); pc.close()
    pc = b.new_context(viewport={'width': 375, 'height': 760}, locale='en-US'); a = pc.new_page(); a.goto(PAGE); pc.route('**/pdfjs/**', lambda r: r.abort()); open_pdf(fake_pdf.HERA_POWER)
    ok('without a connection, the app explains the problem', 'cannot load the PDF reader' in a.inner_text('#pE')); pc.close()
    for lang in ('it-IT', 'en-US'):
        pc = b.new_context(locale=lang); a = pc.new_page(); a.on('pageerror', lambda e: errors.append(str(e)))
        for w in (320, 375):
            a.set_viewport_size({'width': w, 'height': 760}); a.goto(PAGE)
            def picture(name, box):
                for theme in ('light', 'dark'): a.emulate_media(color_scheme=theme); a.screenshot(path=OUTPUT / f'pdf-{name}-{lang[:2]}-{w}-{theme}.png')
                v = a.evaluate("(i) => [document.querySelector(i), ...document.querySelectorAll(i + ' button')].filter((e) => e.scrollWidth > e.clientWidth || (e.tagName === 'BUTTON' && e.offsetHeight && e.offsetHeight < 44)).map((e) => e.id)", box)
                ok(f'the PDF screen "{name}" fits a screen of {w} px, {lang}', not v, v)
            a.click('.add:visible'); picture('new-bill', '#dF'); a.click('#fR'); picture('notice', '#dP')
            for k, (file, text) in PROBLEMS.items(): select(file); picture(k, '#dP')
            a.evaluate("real = [{ id: 'one', h: 'casa', u: 'gas', a: '2026-09-01', b: '2026-10-31', q: 84.5, c: 1096.7, x: 0, f: null, e: false }, { id: 'two', h: 'casa', u: 'acqua', a: '2026-04-01', b: '2026-07-31', q: 20, c: 40, x: 0, f: null, e: false }]")
            select_all(('power.pdf', fake_pdf.HERA_POWER), ('gas-summer.pdf', simple('01/07/2026', '31/08/2026', '18', '41,70')), ('gas-spring.pdf', simple('01/05/2026', '30/06/2026', '46', '72,05')), ('power-october.pdf', fake_pdf.DIFFERENT_VALUES), ('gas.pdf', fake_pdf.ENEL_GAS), ('water.pdf', fake_pdf.ELCA_WATER), ('scan-january.pdf', fake_pdf.ONLY_IMAGES), ('a-very-long-name-of-a-file-from-a-new-supplier.pdf', fake_pdf.OTHER_SUPPLIER), ('protected.pdf', fake_pdf.PASSWORD))
            picture('list', '#dL')
            for k in range(2, 6): a.evaluate(f"document.querySelector('#lG section:nth-child({k})').scrollIntoView()"); picture(f'list-{k}', '#dL')
            a.click('#lX'); picture('list-close', '#dL'); a.click('#lK'); row('power-october.pdf').locator('button').click(); picture('list-bill', '#dF'); a.click('#fX'); a.click('#lX'); a.click('#lY'); a.evaluate('real = null; draw()'); a.click('.add:visible'); a.click('#fR')
            select(fake_pdf.HERA_POWER); picture('values', '#dF'); a.evaluate("document.querySelector('#dF').scrollTop = 1e4"); picture('values-end', '#dF')
        pc.close()

    # encryption
    r = p.evaluate('''async () => {
      const fails = async (f) => { try { await f(); return false } catch (e) { return true } };
      const code = await Encryption.newCode(), me = await Encryption.keyFromCode(code), bytes = Encryption.newHome();
      const home = await Encryption.homeKey(bytes), data = { q: 295, c: 118.5, n: 'Città €' };
      const x = await Encryption.encrypt(home, data, 'A', '1'), y = await Encryption.encrypt(home, data, 'A', '1');
      const locked = await Encryption.lockHome(me, bytes, 'A');
      const later = await Encryption.homeKey(await Encryption.unlockHome(await Encryption.keyFromCode(' ' + code.toLowerCase().replace(/-/g, ' ')), locked, 'A'));
      const inv = Encryption.newInvitation(), shared = await Encryption.lockHome(await Encryption.keyFromInvitation(inv), bytes, 'A');
      const friend = await Encryption.homeKey(await Encryption.unlockHome(await Encryption.keyFromInvitation(inv), shared, 'A'));
      const other = await Encryption.keyFromCode(await Encryption.newCode()), otherHome = await Encryption.homeKey(Encryption.newHome());
      const same = async (k) => JSON.stringify(await Encryption.decrypt(k, x, 'A', '1')) === JSON.stringify(data);
      const changed = { ...x, d: (x.d[0] === 'A' ? 'B' : 'A') + x.d.slice(1) };
      const wrong = (code[0] === '2' ? '3' : '2') + code.slice(1);
      return {
        'the code opens the bills again': await same(later),
        'the invitation opens the home': await same(friend),
        'the encrypted data is not readable': !JSON.stringify(x).includes('295') && !atob(x.d).includes('118.5'),
        'the same data has a different result each time': x.d !== y.d && x.iv !== y.iv,
        'a different code does not open the home': await fails(() => Encryption.unlockHome(other, locked, 'A')),
        'the key of a different home does not open the data': await fails(() => Encryption.decrypt(otherHome, x, 'A', '1')),
        'changed data is rejected': await fails(() => Encryption.decrypt(home, changed, 'A', '1')),
        'moved data is rejected': await fails(() => Encryption.decrypt(home, x, 'A', '2')),
        'an incorrect code is rejected': !(await Encryption.isCodeValid(wrong)),
        'format of the code': /^([0-9A-HJKMNP-TV-Z]{4}-){6}[0-9A-HJKMNP-TV-Z]{4}$/.test(code),
        'the personal key is not exportable': await fails(() => crypto.subtle.exportKey('raw', me)),
      } }''')
    for k, v in r.items(): ok('encryption: ' + k, v)
    # This sample was made with the first version of the file. It shows that the encrypted format did not change.
    r = p.evaluate('''async (f) => {
      const open = async (key, locked) => Encryption.homeKey(await Encryption.unlockHome(key, locked, 'A'));
      const read = async (k) => (await Encryption.decrypt(k, f.bill, 'A', '1')).q;
      return [await read(await open(await Encryption.keyFromCode(f.code), f.byCode)), await read(await open(await Encryption.keyFromInvitation(f.invitation), f.byInvitation))];
    }''', json.load(open(ROOT / 'tests' / 'encryption-sample.json')))
    ok('encryption: data of the first version opens', r == [295, 295], r)

    ok('no requests to other sites', not external, external); ok('no errors', not errors, errors)
    b.close()
print(f'{sum(results)} of {len(results)}'); raise SystemExit(0 if all(results) else 1)
