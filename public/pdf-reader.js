/* Read the values of a bill from a PDF file, on the device. This file does not change the page and does not save data.
   PDF.js (folder pdfjs) gives the text. The app loads it only when the user selects a file. */
'use strict';

const PdfReader = (() => {
  /* u = the utilities that the supplier can have on a bill. */
  const SUPPLIERS = [
      { n: 'Hera', p: /\bhera\b|heracomm|gruppohera/gi, u: ['luce', 'gas', 'acqua'] },
      { n: 'Enel', p: /\benel\b|enelenergia/gi, u: ['luce', 'gas'] },
      { n: 'Eni Plenitude', p: /plenitude|\beni\b/gi, u: ['luce', 'gas'] },
      { n: 'Elca', p: /\belca\b/gi, u: ['acqua'] },
    ],
    UNIT = { luce: 'kWh', gas: '(?:Smc|Sm3|Sm³)', acqua: '(?:mc|m3|m³)' },
    /* A number with the Italian format that is not part of a date, a code or a longer number. */
    N = '(?<![\\d.,/])-?(?:\\d{1,3}(?:\\.\\d{3})+|\\d+)(?:,\\d+)?(?![\\d/]|[.,]\\d)',
    MONTH = 'gen|feb|mar|apr|mag|giu|lug|ago|set|ott|nov|dic',
    NAME = `(?:${MONTH})[a-z]*\\.?`,
    DATE = `(?:\\d{1,2}[/.-]\\d{1,2}[/.-](?:\\d{4}|\\d{2})|\\d{1,2}°?\\s+${NAME}\\s+\\d{4})(?!\\d)`,
    RANGE = new RegExp(`(${DATE})[^\\d]{1,14}(${DATE})`, 'i'),
    MONTHS_ONLY = new RegExp(
      `\\b(${NAME})(?:\\s+(\\d{4}))?(?:\\s*(?:-|–|/|e|a)\\s*(${NAME}))?\\s+(\\d{4})\\b`,
      'i',
    ),
    /* These words show a value of a different type or period. */
    NOT =
      /annu|medi[oa]\b|giornalier|stimat|storic|preced|ultimi|12 mesi|ricalcol|offerta|contratt|scadut|insolut|esclus/i;

  /* Labels, from the most reliable to the least reliable. */
  const LABELS = {
    period: [
      /period\w*\s+(?:oggetto\s+)?(?:di\s+|della\s+)?(?:fatturazione|bolletta|fattura)/i,
      /period\w*\s+(?:di\s+)?(?:fornitura|consumo|competenza|riferimento)/i,
      /\bperiodo\b/i,
    ],
    consumption: [
      /consum\w*\s+(?:total\w*\s+|complessiv\w*\s+)?fatturat\w*/i,
      /total\w*\s+consum\w*(?:\s+fatturat\w*)?/i,
      /consum\w*\s+(?:total\w*\s+)?(?:del|nel)\s+periodo/i,
      /consum\w*\s+total\w*/i,
    ],
    total: [
      /total\w*\s+(?:bolletta\s+)?da\s+pagare/i,
      /importo\s+(?:totale\s+)?da\s+pagare/i,
      /totale\s+(?:bolletta|fattura|documento)/i,
    ],
    fee: [/canone\s+(?:di\s+)?(?:abbonamento\s+)?(?:alla\s+)?(?:televisione|televisivo|rai|tv)\b/i],
    estimated: [/consum\w*\s+stimat\w*|di\s+cui\s+stimat\w*/i],
  };

  /* Text of the PDF: rows from top to bottom. Each row has cells, with their position on the page. */
  const getRows = (items, page) => {
    const parts = items
        .filter((i) => i.str.trim() && !i.transform[1])
        .map((i) => ({
          s: i.str,
          x: i.transform[4],
          r: i.transform[4] + i.width,
          y: i.transform[5],
          h: Math.abs(i.transform[3]) || i.height || 10,
        }))
        .sort((a, b) => b.y - a.y || a.x - b.x),
      rows = [];
    for (const p of parts) {
      const row = rows.at(-1);
      if (row && row.y - p.y < 0.4 * Math.min(row.h, p.h)) row.parts.push(p);
      else rows.push({ y: p.y, h: p.h, page, parts: [p] });
    }
    for (const row of rows) {
      row.cells = [];
      for (const p of row.parts.sort((a, b) => a.x - b.x)) {
        const c = row.cells.at(-1),
          gap = c ? p.x - c.r : 0;
        if (!c || gap > 0.9 * p.h) row.cells.push({ s: p.s, x: p.x, r: p.r });
        else if (p.x === c.last && c.s.endsWith(p.s))
          continue; // bold text that the PDF writes two times
        else {
          c.s += (gap > 0.12 * p.h ? ' ' : '') + p.s;
          c.r = Math.max(c.r, p.r);
        }
        row.cells.at(-1).last = p.x;
      }
      for (const c of row.cells) c.s = c.s.replace(/\s+/g, ' ').trim();
      row.s = row.cells.map((c) => c.s).join(' ');
    }
    return rows;
  };

  const overlap = (a, b) => a.x < b.r + 4 && a.r > b.x - 4;
  /* Texts where the value of a label can be: after it, in the next cells, then below it. */
  const places = (rows, i, cell, rest) => {
    const row = rows[i],
      list = [rest];
    let text = rest;
    for (const c of row.cells.slice(row.cells.indexOf(cell) + 1).slice(0, 3)) {
      list.push((text += ' ' + c.s));
      if (/[a-z]{5}/i.test(c.s.replace(new RegExp(NAME, 'gi'), ''))) break;
    }
    for (const next of rows.slice(i + 1, i + 4)) {
      if (next.page !== row.page || row.y - next.y > 5 * row.h + 20) break;
      const c = next.cells.filter((z) => overlap(z, cell));
      if (c.length) list.push(c.map((z) => z.s).join(' '));
    }
    return list;
  };

  /* Find a value for a list of labels. get(text) gives [value, text of the value, position] or null.
     The result is { v, s }, { many: true } or null. s contains only the label and the value, no other text of the bill. */
  const find = (rows, labels, get, not = NOT) => {
    for (const label of labels) {
      const found = new Map();
      rows.forEach((row, i) => {
        for (const cell of row.cells) {
          const m = label.exec(cell.s);
          if (!m) continue;
          const before = cell.s.slice(Math.max(0, m.index - 25), m.index);
          for (const text of places(rows, i, cell, cell.s.slice(m.index + m[0].length))) {
            const r = get(text);
            if (!r) continue;
            const between = text.slice(0, r[2]);
            if (between.length < 90 && !not?.test(before + between) && !/\bF[123]\b/.test(between))
              found.set(String(r[0]), { v: r[0], s: (m[0] + ' ' + r[1]).replace(/\s+/g, ' ') });
            break;
          }
        }
      });
      if (found.size) return found.size === 1 ? [...found.values()][0] : { many: true };
    }
    return null;
  };

  const month = (t) => MONTH.split('|').indexOf(t.slice(0, 3).toLowerCase()),
    two = (n) => String(n).padStart(2, '0'),
    toDate = (t) => {
      const m = /^(\d{1,2})[/.-](\d{1,2})[/.-](\d+)$/.exec(t),
        w = /^(\d{1,2})°?\s+(\S+)\s+(\d{4})$/.exec(t),
        d = m
          ? `${m[3].length === 2 ? '20' + m[3] : m[3]}-${two(m[2])}-${two(m[1])}`
          : w
            ? `${w[3]}-${two(month(w[2]) + 1)}-${two(w[1])}`
            : '';
      return okDate(d) ? d : null;
    },
    getPeriod = (t) => {
      let m = RANGE.exec(t);
      if (m) {
        const a = toDate(m[1]),
          b = toDate(m[2]);
        return a && b && a <= b && num(b) - num(a) < 400 ? [[a, b], m[0], m.index] : null;
      }
      if ((m = MONTHS_ONLY.exec(t))) {
        const last = +m[4] * 12 + month(m[3] ?? m[1]),
          start = +(m[2] ?? m[4]) * 12 + month(m[1]),
          k = start > last ? start - 12 : start; // "dicembre - gennaio 2026" starts in 2025
        return last - k < 13 ? [[iso(first(k)), iso(first(last + 1) - 1)], m[0], m.index] : null;
      }
      return null;
    },
    getNumber = (pattern) => (t) => {
      const m = pattern.exec(t);
      return m ? [parse(m[1]), m[0].trim(), m.index] : null;
    },
    getQuantity = (u) => getNumber(new RegExp(`(${N})\\s*${UNIT[u]}(?![a-z0-9])`, 'i')),
    getEuros = getNumber(
      /(?:€\s*)?(?<![\d.,/])(-?(?:\d{1,3}(?:\.\d{3})+|\d+),\d\d)(?!\d)(?:\s*(?:€|euro))?/i,
    );

  /* Time bands. The PDF also contains the readings of the meter for F1, F2 and F3.
     Thus, use three numbers only if their total is the consumption. */
  const getBands = (rows, q) => {
    const lists = [],
      numbers = (t) => (t.match(new RegExp(N, 'g')) ?? []).map(parse),
      add = (l, s) => l.length === 3 && l.every((v) => v >= 0) && lists.push({ v: l, s });
    rows.forEach((row, i) => {
      // on one row: F1 104 kWh F2 97 kWh F3 111 kWh
      const one = [1, 2, 3].map((n) => new RegExp(`\\bF${n}\\b[^\\dF]{0,20}(${N})`).exec(row.s));
      if (one.every(Boolean)) add(one.map((m) => parse(m[1])));
      const near = rows.slice(i + 1, i + 6).filter((r) => r.page === row.page),
        head = [1, 2, 3].map((n) => row.cells.find((c) => new RegExp(`\\bF${n}$`).test(c.s)));
      // a table with the bands in the first row
      if (head.every(Boolean))
        for (const r of near)
          add(head.flatMap((h) => numbers(r.cells.find((c) => overlap(c, h))?.s ?? '').slice(0, 1)));
      // a table with one row for each band
      const start = (r, n) => new RegExp(`^(?:fascia\\s+)?F${n}\\b`, 'i').test(r.s),
        r2 = near.find((r) => start(r, 2)),
        r3 = near.find((r) => start(r, 3));
      if (start(row, 1) && r2 && r3) {
        const [x, y, z] = [row, r2, r3].map((r) => numbers(r.s.replace(/F[123]\b/i, '')));
        if (x.length === y.length && y.length === z.length) x.forEach((v, k) => add([v, y[k], z[k]]));
      }
    });
    const good = lists.filter((l) => Math.abs(l.v[0] + l.v[1] + l.v[2] - q) <= 2),
      different = new Set(good.map((l) => l.v.join()));
    if (!different.size) return null;
    if (different.size > 1) return { many: true };
    const v = good[0].v;
    return { v, s: v.map((n, i) => `F${i + 1} ${nf(n, Number.isInteger(n) ? 0 : 1)}`).join(', ') };
  };

  /* Find the values in the rows of a bill. status: ok, empty (no text), unknown (supplier) or many (utilities). */
  const readRows = (rows) => {
    const text = rows.map((r) => r.s).join('\n');
    if (text.replace(/\s/g, '').length < 40) return { status: 'empty' };
    const supplier = SUPPLIERS.map((s) => ({ ...s, c: (text.match(s.p) ?? []).length })).sort(
      (a, b) => b.c - a.c,
    )[0];
    if (!supplier.c) return { status: 'unknown' };

    const q = {};
    for (const u of supplier.u) {
      // The meter of the gas also counts m³. Thus, a bill for water must contain a word for water.
      if (u === 'acqua' && supplier.u.length > 1 && !/idric|acquedotto/i.test(text)) continue;
      const labels = u === 'acqua' ? [...LABELS.consumption, /\bconsum[oi]\b/i] : LABELS.consumption;
      const r = find(rows, labels, getQuantity(u));
      if (r) q[u] = r;
    }
    const utilities = Object.keys(q);
    if (utilities.length > 1) return { status: 'many' };
    const words = { luce: /energia elettrica/i, gas: /gas naturale/i, acqua: /idric|acquedotto/i },
      named = supplier.u.filter((k) => supplier.u.length === 1 || words[k].test(text)),
      u = utilities[0] ?? (named.length === 1 ? named[0] : null),
      result = {
        status: 'ok',
        supplier: supplier.n,
        u,
        period: find(rows, LABELS.period, getPeriod),
        q: q[u] ?? null,
        c: find(rows, LABELS.total, getEuros),
        x: u === 'luce' ? find(rows, LABELS.fee, getEuros, null) : null,
        f: u === 'luce' && q[u]?.v > 0 ? getBands(rows, q[u].v) : null,
        e: null,
      };
    const e = u && find(rows, LABELS.estimated, getQuantity(u), null);
    if (e?.v > 0 || e?.many) result.e = e;
    return result.period || result.q || result.c ? result : { status: 'unknown' };
  };

  let library = null;
  const load = () =>
    (library ??= import('./pdfjs/pdf.min.js').then(
      (l) => {
        l.GlobalWorkerOptions.workerSrc = 'pdfjs/pdf.worker.min.js';
        return l;
      },
      (e) => {
        library = null; // try again with the next file
        throw e;
      },
    ));

  /* Read a file. Other values of status: load (no PDF.js), password and damaged. */
  const read = async (file) => {
    let lib;
    try {
      lib = await load();
    } catch (e) {
      return { status: 'load' };
    }
    let task;
    try {
      task = lib.getDocument({
        data: new Uint8Array(await file.arrayBuffer()),
        useWasm: false,
        disableFontFace: true,
        verbosity: 0,
      });
      const pdf = await task.promise,
        rows = [];
      for (let i = 1; i <= Math.min(pdf.numPages, 20); i++)
        rows.push(...getRows((await (await pdf.getPage(i)).getTextContent()).items, i));
      return readRows(rows);
    } catch (e) {
      return { status: e?.name === 'PasswordException' ? 'password' : 'damaged' };
    } finally {
      task?.destroy().catch(() => {});
    }
  };
  return { read, suppliers: SUPPLIERS.map((s) => s.n) };
})();
