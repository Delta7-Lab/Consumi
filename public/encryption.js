/* Encryption of the bills for the accounts. The page does not use this file yet.
   This file uses only browser functions (WebCrypto) and no libraries. Refer to "Encryption" in CLAUDE.md.
   The labels 'consumi:', 'consumi/', 'recupero' (recovery), 'invito' (invitation) and 'casa/' (home) are part
   of the encrypted format. Do not translate them: if a label changes, the encrypted data does not open. */
'use strict';

const Encryption = (() => {
  const ALPHABET = '0123456789ABCDEFGHJKMNPQRSTVWXYZ', // without I, L, O, U: these letters are not easy to identify
    encoder = new TextEncoder(),
    decoder = new TextDecoder(),
    random = (n) => crypto.getRandomValues(new Uint8Array(n)),
    b64 = (u) => btoa(String.fromCharCode(...u)),
    from64 = (s) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));

  const base32 = (u) => {
    let bits = '';
    for (const x of u) bits += x.toString(2).padStart(8, '0');
    return bits
      .match(/.{1,5}/g)
      .map((x) => ALPHABET[parseInt(x.padEnd(5, '0'), 2)])
      .join('');
  };
  // Two check characters find a typing error immediately.
  const checkChars = async (c) => {
    const h = new Uint8Array(await crypto.subtle.digest('SHA-256', encoder.encode('consumi:' + c)));
    return ALPHABET[h[0] & 31] + ALPHABET[h[1] & 31];
  };
  const normalize = (s) =>
    String(s).toUpperCase().replace(/O/g, '0').replace(/[IL]/g, '1').replace(/[\s-]/g, '');

  // Recovery code: 128 random bits and the check characters, written as 7 groups of 4 characters.
  const newCode = async () => {
    const c = base32(random(16));
    return (c + (await checkChars(c))).match(/.{4}/g).join('-');
  };
  const isCodeValid = async (s) => {
    const c = normalize(s);
    return (
      c.length === 28 &&
      [...c].every((x) => ALPHABET.includes(x)) &&
      (await checkChars(c.slice(0, 26))) === c.slice(26)
    );
  };

  // Make a key that is not exportable from a random secret (code or invitation).
  // HKDF is sufficient because the secret has 128 random bits.
  const keyFrom = async (secret, use) => {
    const k = await crypto.subtle.importKey('raw', encoder.encode(secret), 'HKDF', false, ['deriveKey']);
    return crypto.subtle.deriveKey(
      { name: 'HKDF', hash: 'SHA-256', salt: new Uint8Array(32), info: encoder.encode('consumi/' + use) },
      k,
      { name: 'AES-GCM', length: 256 },
      false,
      ['encrypt', 'decrypt'],
    );
  };
  const keyFromCode = async (s) => {
    if (!(await isCodeValid(s))) throw new Error('the code is not valid');
    return keyFrom(normalize(s), 'recupero');
  };
  const newInvitation = () => base32(random(16));
  const keyFromInvitation = (s) => keyFrom(s, 'invito');

  const lock = async (k, bytes, place) => {
    const iv = random(12);
    const x = await crypto.subtle.encrypt(
      { name: 'AES-GCM', iv, additionalData: encoder.encode(place) },
      k,
      bytes,
    );
    return { v: 1, iv: b64(iv), d: b64(new Uint8Array(x)) };
  };
  const unlock = async (k, p, place) => {
    if (p.v !== 1) throw new Error('unknown version');
    return new Uint8Array(
      await crypto.subtle.decrypt(
        { name: 'AES-GCM', iv: from64(p.iv), additionalData: encoder.encode(place) },
        k,
        from64(p.d),
      ),
    );
  };

  // Each home has its own key. "place" attaches the data to its position: if the data moves, it does not open.
  const homeKey = (bytes) => crypto.subtle.importKey('raw', bytes, 'AES-GCM', false, ['encrypt', 'decrypt']);
  return {
    newCode,
    isCodeValid,
    keyFromCode,
    newInvitation,
    keyFromInvitation,
    newHome: () => random(32),
    homeKey,
    lockHome: (k, bytes, home) => lock(k, bytes, 'casa/' + home),
    unlockHome: (k, p, home) => unlock(k, p, 'casa/' + home),
    encrypt: (k, data, home, id) => lock(k, encoder.encode(JSON.stringify(data)), `${home}/${id}`),
    decrypt: async (k, p, home, id) => JSON.parse(decoder.decode(await unlock(k, p, `${home}/${id}`))),
  };
})();
