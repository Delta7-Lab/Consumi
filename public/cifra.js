/* Cifratura delle bollette per gli account. Non ancora collegata alla pagina.
   Solo funzioni del browser (WebCrypto), nessuna libreria. Spiegazione in CLAUDE.md, "Cifratura". */
'use strict';

const Cifra = (() => {
  const ALFA = '0123456789ABCDEFGHJKMNPQRSTVWXYZ', // senza I, L, O, U: si confondono
    testo = new TextEncoder(),
    leggi = new TextDecoder(),
    caso = (n) => crypto.getRandomValues(new Uint8Array(n)),
    b64 = (u) => btoa(String.fromCharCode(...u)),
    da64 = (s) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));

  const base32 = (u) => {
    let bit = '';
    for (const x of u) bit += x.toString(2).padStart(8, '0');
    return bit
      .match(/.{1,5}/g)
      .map((x) => ALFA[parseInt(x.padEnd(5, '0'), 2)])
      .join('');
  };
  // due caratteri di controllo: un errore di battitura si scopre subito
  const controllo = async (c) => {
    const h = new Uint8Array(await crypto.subtle.digest('SHA-256', testo.encode('consumi:' + c)));
    return ALFA[h[0] & 31] + ALFA[h[1] & 31];
  };
  const pulisci = (s) =>
    String(s).toUpperCase().replace(/O/g, '0').replace(/[IL]/g, '1').replace(/[\s-]/g, '');

  // codice di recupero: 128 bit casuali, scritti come 7 gruppi di 4 caratteri
  const nuovoCodice = async () => {
    const c = base32(caso(16));
    return (c + (await controllo(c))).match(/.{4}/g).join('-');
  };
  const codiceValido = async (s) => {
    const c = pulisci(s);
    return (
      c.length === 28 &&
      [...c].every((x) => ALFA.includes(x)) &&
      (await controllo(c.slice(0, 26))) === c.slice(26)
    );
  };

  // da un segreto casuale (codice o invito) a una chiave non esportabile. HKDF basta perché il segreto è già di 128 bit
  const chiaveDa = async (segreto, uso) => {
    const k = await crypto.subtle.importKey('raw', testo.encode(segreto), 'HKDF', false, ['deriveKey']);
    return crypto.subtle.deriveKey(
      { name: 'HKDF', hash: 'SHA-256', salt: new Uint8Array(32), info: testo.encode('consumi/' + uso) },
      k,
      { name: 'AES-GCM', length: 256 },
      false,
      ['encrypt', 'decrypt'],
    );
  };
  const chiaveDaCodice = async (s) => {
    if (!(await codiceValido(s))) throw new Error('codice non valido');
    return chiaveDa(pulisci(s), 'recupero');
  };
  const nuovoInvito = () => base32(caso(16));
  const chiaveDaInvito = (s) => chiaveDa(s, 'invito');

  const blocca = async (k, byte, dove) => {
    const iv = caso(12);
    const x = await crypto.subtle.encrypt(
      { name: 'AES-GCM', iv, additionalData: testo.encode(dove) },
      k,
      byte,
    );
    return { v: 1, iv: b64(iv), d: b64(new Uint8Array(x)) };
  };
  const sblocca = async (k, p, dove) => {
    if (p.v !== 1) throw new Error('versione sconosciuta');
    return new Uint8Array(
      await crypto.subtle.decrypt(
        { name: 'AES-GCM', iv: da64(p.iv), additionalData: testo.encode(dove) },
        k,
        da64(p.d),
      ),
    );
  };

  // ogni casa ha una chiave propria. "dove" lega il dato al suo posto: spostato altrove non si apre più
  const chiaveCasa = (byte) => crypto.subtle.importKey('raw', byte, 'AES-GCM', false, ['encrypt', 'decrypt']);
  return {
    nuovoCodice,
    codiceValido,
    chiaveDaCodice,
    nuovoInvito,
    chiaveDaInvito,
    nuovaCasa: () => caso(32),
    chiaveCasa,
    bloccaCasa: (k, byte, casa) => blocca(k, byte, 'casa/' + casa),
    sbloccaCasa: (k, p, casa) => sblocca(k, p, 'casa/' + casa),
    cifra: (k, dato, casa, id) => blocca(k, testo.encode(JSON.stringify(dato)), `${casa}/${id}`),
    decifra: async (k, p, casa, id) => JSON.parse(leggi.decode(await sblocca(k, p, `${casa}/${id}`))),
  };
})();
