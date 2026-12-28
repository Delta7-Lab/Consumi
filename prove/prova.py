"""Prove dell'app con dati inventati. Uso: python3 prove/prova.py"""
import functools, http.server, json, pathlib, shutil, threading
from playwright.sync_api import sync_playwright

RADICE = pathlib.Path(__file__).resolve().parent.parent
TESTATE = json.load(open(RADICE / 'firebase.json'))['hosting']['headers'][0]['headers']

class Sito(http.server.SimpleHTTPRequestHandler):
    """Serve public/ con le stesse protezioni del sito vero."""
    def end_headers(self):
        for h in TESTATE: self.send_header(h['key'], h['value'])
        super().end_headers()
    def log_message(self, *a): pass

server = http.server.ThreadingHTTPServer(('127.0.0.1', 0), functools.partial(Sito, directory=str(RADICE / 'public')))
threading.Thread(target=server.serve_forever, daemon=True).start()
PAGINA = f'http://127.0.0.1:{server.server_port}/'
FOTO = pathlib.Path('/tmp/prove'); FOTO.mkdir(exist_ok=True)
esiti = []

def ok(nome, vero, visto=''):
    esiti.append(bool(vero)); print('ok ' if vero else 'NO ', nome, '' if vero else f'-> {visto!r}')

def bolletta(p, dal, al, consumo, totale, **altro):
    p.click('.add:visible')
    for i, v in dict(ia=dal, ib=al, iq=consumo, ic=totale, **altro).items(): p.fill('#' + i, v)
    p.click('#fS')

def nuova_casa(p, nome):
    p.click('#bHome'); p.click('#hN'); p.fill('#hI', nome); p.click('#hS')

with sync_playwright() as pw:
    chrome = shutil.which('google-chrome') or shutil.which('chromium')
    b = pw.chromium.launch(executable_path=chrome, args=['--no-sandbox'])
    c = b.new_context(viewport={'width': 375, 'height': 760}, locale='it-IT', accept_downloads=True)
    p = c.new_page(); errori, fuori = [], []
    p.on('pageerror', lambda e: errori.append(str(e)))
    p.on('console', lambda m: errori.append(m.text) if m.type == 'error' and 'favicon' not in m.text + str(m.location) else None)
    p.on('request', lambda r: fuori.append(r.url) if not r.url.startswith((PAGINA, 'data:', 'blob:')) else None)
    p.goto(PAGINA)

    # esempi
    ok('gli esempi si vedono e non vengono salvati', p.is_visible('#demo') and p.evaluate('localStorage.length') == 0)
    for tema in ('light', 'dark'):
        p.emulate_media(color_scheme=tema)
        for u in ('luce', 'gas', 'acqua'):
            p.click(f'#tabs [data-u={u}]'); p.screenshot(path=FOTO / f'{u}-{tema}.png', full_page=True)
    p.emulate_media(color_scheme='light'); p.click('#tabs [data-u=luce]')
    for w in (320, 360, 375, 1200):
        p.set_viewport_size({'width': w, 'height': 760}); v = p.evaluate('document.documentElement.scrollWidth')
        ok(f'niente esce dallo schermo a {w} px', v <= w, v)
    p.set_viewport_size({'width': 375, 'height': 760})

    # numeri
    for t, atteso in {'1.234,5': 1234.5, '1.234': 1234, '0.5': .5, '84,30': 84.3, '': None}.items():
        v = p.evaluate('t => parse(t)', t); ok(f'numero "{t}"', v == atteso, v)

    # bollette e confronti
    bolletta(p, '2025-01-01', '2025-02-28', '590', '200')
    ok('gli esempi spariscono con la prima bolletta', not p.is_visible('#demo'))
    p.click('.add:visible'); v = [p.input_value('#ia'), p.input_value('#ib')]; p.click('#fX')
    ok('propone il periodo seguente', v == ['2025-03-01', '2025-04-30'], v)
    bolletta(p, '2026-01-01', '2026-02-28', '295', '118', ix='18')
    m = p.evaluate("(() => { const o = months('luce'); return [o[2026*12].q, o[2026*12+1].q, o[2026*12].c + o[2026*12+1].c] })()")
    ok('bolletta divisa in base ai giorni', [round(x, 6) for x in m] == [155, 140, 100], m)
    v = p.inner_text('#fig'); ok('confronto con l’anno prima, canone escluso', v.count('50% in meno') == 2 and '100 €' in v, v)
    bolletta(p, '2026-02-20', '2026-03-05', '50', '20')
    ok('avvisa se i periodi si sovrappongono', p.is_visible('#er') and p.inner_text('#fS') == 'Salva comunque'); p.click('#fX')
    bolletta(p, '2026-03-01', '2026-02-01', '50', '20'); ok('rifiuta date invertite', p.is_visible('#er')); p.click('#fX')
    p.reload(); ok('le bollette restano dopo la riapertura', p.locator('#list button').count() == 2)

    # case
    nuova_casa(p, '<b>Mare</b>')
    ok('il nome della casa resta testo', p.inner_text('#hn') == '<b>Mare</b>' and p.locator('#hn b').count() == 0)
    ok('la casa nuova è vuota', p.is_visible('#empty'))
    bolletta(p, '2026-01-01', '2026-01-31', '100', '30'); ok('la bolletta va nella casa scelta', p.locator('#list button').count() == 1)

    # copia
    ok('ricorda di scaricare la copia', p.is_visible('#avv'))
    p.click('#bData')
    with p.expect_download() as d: p.click('#xJ')
    d.value.save_as('/tmp/prove/copia.json'); j = json.load(open('/tmp/prove/copia.json'))
    ok('la copia ha tutte le case', len(j['homes']) == 2 and len(j['bills']) == 3)
    p.wait_for_timeout(200); ok('dopo la copia il promemoria sparisce', p.locator('#avv').is_hidden())
    p.click('[data-d=all]'); p.click('#cy'); ok('cancella tutto dal dispositivo', p.evaluate('localStorage.length') == 0)
    for atteso in ('3 bollette ripristinate', '0 bollette ripristinate, 3 già presenti'):
        p.set_input_files('#ff', '/tmp/prove/copia.json'); p.wait_for_timeout(300)
        v = p.inner_text('#toast'); ok('ripristino: ' + atteso, v.startswith(atteso), v)
    p.click('#dX'); p.click('#bHome'); p.locator('.ed').nth(1).click(); p.click('#hD'); p.click('#hD')
    v = json.loads(p.evaluate("localStorage['consumi.v1']")); ok('eliminare una casa toglie solo le sue bollette', len(v['bills']) == 2 and len(v['homes']) == 1, v)

    # due schede aperte insieme
    p2 = c.new_page(); p2.goto(PAGINA); n = p.locator('#list button').count()
    p.click('#hX'); bolletta(p2, '2026-04-01', '2026-04-30', '80', '25'); p.wait_for_timeout(300)
    bolletta(p, '2026-05-01', '2026-05-31', '90', '28')
    v = json.loads(p.evaluate("localStorage['consumi.v1']")); ok('due schede non si cancellano le bollette', len(v['bills']) == n + 2, (n, len(v['bills']))); p2.close()

    # dati illeggibili: messi da parte, non persi
    p.evaluate("localStorage.setItem('consumi.v1', '{rotto')"); p.reload()
    ok('dati illeggibili messi da parte', p.evaluate("localStorage['consumi.v1.guasto']") == '{rotto' and p.is_visible('#demo'))

    # formato vecchio, senza case
    p.evaluate("localStorage.setItem('consumi.v1', JSON.stringify({v:1,bills:[{id:'x',u:'luce',a:'2025-01-01',b:'2025-01-31',q:1,c:1,x:0,f:null,e:false}]}))")
    p.reload(); ok('apre i dati della prima versione', p.inner_text('#hn') == 'Casa' and p.locator('#list button').count() == 1)

    # cifratura, non ancora collegata alla pagina
    p.add_script_tag(url=PAGINA + 'cifra.js')
    r = p.evaluate('''async () => {
      const no = async (f) => { try { await f(); return false } catch (e) { return true } };
      const cod = await Cifra.nuovoCodice(), io = await Cifra.chiaveDaCodice(cod), byte = Cifra.nuovaCasa();
      const casa = await Cifra.chiaveCasa(byte), dato = { q: 295, c: 118.5, n: 'Città €' };
      const x = await Cifra.cifra(casa, dato, 'A', '1'), y = await Cifra.cifra(casa, dato, 'A', '1');
      const chiusa = await Cifra.bloccaCasa(io, byte, 'A');
      const dopo = await Cifra.chiaveCasa(await Cifra.sbloccaCasa(await Cifra.chiaveDaCodice(' ' + cod.toLowerCase().replace(/-/g, ' ')), chiusa, 'A'));
      const inv = Cifra.nuovoInvito(), perAltri = await Cifra.bloccaCasa(await Cifra.chiaveDaInvito(inv), byte, 'A');
      const amico = await Cifra.chiaveCasa(await Cifra.sbloccaCasa(await Cifra.chiaveDaInvito(inv), perAltri, 'A'));
      const altro = await Cifra.chiaveDaCodice(await Cifra.nuovoCodice()), estranea = await Cifra.chiaveCasa(Cifra.nuovaCasa());
      const uguale = async (k) => JSON.stringify(await Cifra.decifra(k, x, 'A', '1')) === JSON.stringify(dato);
      const rotto = { ...x, d: (x.d[0] === 'A' ? 'B' : 'A') + x.d.slice(1) };
      const sbagliato = (cod[0] === '2' ? '3' : '2') + cod.slice(1);
      return {
        'il codice riapre le bollette': await uguale(dopo),
        'l’invito apre la casa': await uguale(amico),
        'il dato cifrato non si legge': !JSON.stringify(x).includes('295') && !atob(x.d).includes('118.5'),
        'lo stesso dato cifrato due volte è diverso': x.d !== y.d && x.iv !== y.iv,
        'un altro codice non apre la casa': await no(() => Cifra.sbloccaCasa(altro, chiusa, 'A')),
        'la chiave di un’altra casa non apre': await no(() => Cifra.decifra(estranea, x, 'A', '1')),
        'un dato modificato viene rifiutato': await no(() => Cifra.decifra(casa, rotto, 'A', '1')),
        'un dato spostato viene rifiutato': await no(() => Cifra.decifra(casa, x, 'A', '2')),
        'un codice scritto male viene rifiutato': !(await Cifra.codiceValido(sbagliato)),
        'formato del codice': /^([0-9A-HJKMNP-TV-Z]{4}-){6}[0-9A-HJKMNP-TV-Z]{4}$/.test(cod),
        'la chiave personale non si può estrarre': await no(() => crypto.subtle.exportKey('raw', io)),
      } }''')
    for k, v in r.items(): ok('cifratura: ' + k, v)

    ok('nessuna richiesta ad altri siti', not fuori, fuori); ok('nessun errore', not errori, errori)
    b.close()
print(f'{sum(esiti)} su {len(esiti)}'); raise SystemExit(0 if all(esiti) else 1)
