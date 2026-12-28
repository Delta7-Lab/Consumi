"""Tests of the app with invented data. To start them: python3 tests/test_app.py"""
import functools, http.server, json, pathlib, re, shutil, threading
from playwright.sync_api import sync_playwright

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
    source = ''.join(f.read_text() for f in (ROOT / 'public').glob('*.js') if f.name != 'language.js') + "T('1 bill') T('{0} bills') T('1 cost') T('{0} costs') T('{0} and {1}')"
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

    # encryption: the page does not use it yet
    p.add_script_tag(url=PAGE + 'encryption.js')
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
