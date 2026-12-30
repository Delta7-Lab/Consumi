/* Read the values of a bill from a PDF file, on the device. This file does not change the page and does not save data.
   PDF.js (folder pdfjs) gives the text. The app loads it only when the user selects a file. */
'use strict';

const PdfReader = (() => {
  /* u = the utilities that the supplier can have on a bill. The other fields are special rules. */
  const SUPPLIERS = [
      { n: 'Hera', p: /\bhera\b|heracomm|gruppohera/gi, u: ['luce', 'gas', 'acqua'] },
      { n: 'Enel', p: /\benel\b|enelenergia/gi, u: ['luce', 'gas'] },
      { n: 'Eni Plenitude', p: /plenitude|\beni\b/gi, u: ['luce', 'gas'] },
      {
        n: 'Elca',
        p: /\belca\b/gi,
        u: ['acqua'],
        period: [/^dal\b/i], // the word "period" is only in the image of the page
        before: true, // the unit is before the number: mc 15
        sameDay: true, // the last day of a bill is also the first day of the next one
        sum: true, // the total has no label: find it from the other amounts
      },
    ],
    UNIT = { luce: 'kWh', gas: '(?:Smc|Sm3|Sm³)', acqua: '(?:mc|m3|m³)' },
    /* A number with the Italian format that is not part of a date, a code or a longer number. */
    N = '(?<![\\d.,/])-?(?:\\d{1,3}(?:\\.\\d{3})+|\\d+)(?:,\\d+)?(?![\\d/]|[.,]\\d)',
    MONTH = 'gen|feb|mar|apr|mag|giu|lug|ago|set|ott|nov|dic',
    NAME = `(?:${MONTH})[a-z]*\\.?`,
    DATE = `(?:\\d{1,2}[/.-]\\d{1,2}[/.-](?:\\d{4}|\\d{2})|\\d{1,2}°?\\s+${NAME}\\s+\\d{4})(?!\\d)`,
    RANGE = new RegExp(`(${DATE})[^\\d]{1,14}(${DATE})`, 'i'),
    MONTHS_ONLY = new RegExp(
      `\\b(${NAME})(?:\\s*(\\d{4}))?(?:\\s*(?:-|–|/|e|a)\\s*(${NAME}))?\\s*(\\d{4})\\b`,
      'i',
    ),
    /* These words show a value of a different type or period. */
    NOT =
      /annu|medi[oa]\b|giornalier|stimat|storic|preced|ultimi|12 mesi|ricalcol|offerta|contratt|scadut|insolut|esclus|valori applicati/i;

  /* Labels, from the most reliable to the least reliable. */
  const LABELS = {
    period: [
      /period\w*\s+(?:oggetto\s+)?(?:di\s+|della\s+)?(?:fatturazione|bolletta|fattura)/i,
      /period\w*\s+(?:di\s+)?(?:fornitura|consumo|competenza)/i,
      /\bperiodo\b(?!\s+di\s+riferimento)/i, // this is the title of a column with many periods
    ],
    consumption: [
      /consum\w*\s+(?:total\w*\s+|complessiv\w*\s+)?fatturat\w*/i,
      /total\w*\s+consum\w*(?:\s+fatturat\w*)?/i,
      /consum\w*\s+(?:total\w*\s+)?(?:del|nel)\s+periodo/i,
      /consum\w*\s+total\w*/i,
      /quota\s+(?:per\s+)?consumi/i,
    ],
    /* The total of one utility, without the license fee and without other items. */
    bill: [/totale\s*bolletta(?:\/contratto)?(?!\s*da\s+pagare)/i],
    pay: [
      /total\w*\s+(?:bolletta\s+)?da\s+pagare/i,
      /importo\s+(?:totale\s+)?da\s+pagare/i,
      /totale\s+(?:fattura|documento)/i,
    ],
    fee: [/canone\s+(?:di\s+)?(?:abbonamento\s+)?(?:alla\s+)?(?:televisione|televisivo|rai|tv)\b/i],
    estimated: [/consum\w*\s+stimat\w*|di\s+cui\s+stimat\w*/i],
  };
  const ESTIMATED = /consum\w*\s+fatturat\w*\s+stimat\w*|fatturat\w*\s+consum\w*\s+presunt\w*/i;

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

  /* Some PDF files contain one bill for each utility. The title of each page then tells the utility. */
  const TITLE = {
      luce: /^bolletta\s+(?:energia\s+elettrica|luce)\b/i,
      gas: /^bolletta\s+gas\b/i,
      acqua: /^bolletta\s+(?:acqua|servizio\s+idrico|idric)/i,
    },
    MARK = { luce: /^luce$/i, gas: /^gas$/i, acqua: /^acqua$/i };
  const pageUtility = (rows) => {
    const top = rows.slice(0, 10);
    for (const row of top)
      for (const c of row.cells) {
        const u = Object.keys(TITLE).find((k) => TITLE[k].test(c.s));
        if (u) return u;
        if (!/^bolletta$/i.test(c.s)) continue;
        // the word "Bolletta", and below it the names of the utilities
        const below = top
            .filter((r) => r.y < row.y && row.y - r.y < 30)
            .flatMap((r) => r.cells.filter((z) => z.x < c.r + 40 && z.r > c.x - 40)),
          found = Object.keys(MARK).filter((k) => below.some((z) => MARK[k].test(z.s)));
        return found.length === 1 ? found[0] : null;
      }
    return null;
  };
  const getSections = (rows) => {
    const sections = {};
    for (const page of new Set(rows.map((r) => r.page))) {
      const l = rows.filter((r) => r.page === page),
        u = pageUtility(l);
      if (u) (sections[u] ??= []).push(...l);
    }
    return Object.entries(sections);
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
     A label at the start of a cell is better than a label in a sentence. A value in the same cell is better than the others.
     The result is { v, s }, { many: true } or null. s contains only the label and the value, no other text of the bill. */
  const find = (rows, labels, get, not = NOT) => {
    for (const start of [true, false])
      for (const label of labels) {
        const found = [];
        rows.forEach((row, i) => {
          for (const cell of row.cells) {
            const m = label.exec(cell.s);
            if (!m || (m.index === 0) !== start) continue;
            const before = cell.s.slice(Math.max(0, m.index - 25), m.index),
              list = places(rows, i, cell, cell.s.slice(m.index + m[0].length));
            for (const [k, text] of list.entries()) {
              const r = get(text);
              if (!r) continue;
              const between = text.slice(0, r[2]);
              if (between.length < 90 && !not?.test(before + between) && !/\bF[123]\b/.test(between))
                found.push({ same: k === 0, v: r[0], s: (m[0] + ' ' + r[1]).replace(/\s+/g, ' ') });
              break;
            }
          }
        });
        if (!found.length) continue;
        const near = found.some((f) => f.same) ? found.filter((f) => f.same) : found,
          { v, s } = near[0];
        return near.every((f) => String(f.v) === String(v)) ? { v, s } : { many: true };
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
    getQuantity = (u, before) =>
      getNumber(new RegExp(before ? `${UNIT[u]}\\s*(${N})` : `(${N})\\s*${UNIT[u]}(?![a-z0-9])`, 'i')),
    getEuros = getNumber(
      /(?:€\s*)?(?<![\d.,/])(-?(?:\d{1,3}(?:\.\d{3})+|\d+),\d\d)(?!\d)(?:\s*(?:€|euro))?/i,
    );

  const numbers = (t) => (t.match(new RegExp(N, 'g')) ?? []).map(parse),
    total = (v) => v[0] + v[1] + v[2],
    bandText = (v) => v.map((n, i) => `F${i + 1} ${nf(n, Number.isInteger(n) ? 0 : 1)}`).join(', '),
    bandHead = (row) => [1, 2, 3].map((n) => row.cells.find((c) => new RegExp(`\\bF${n}$`).test(c.s))),
    bandRow = (row, n) => new RegExp(`^(?:fascia\\s+)?F${n}\\b`, 'i').test(row.s),
    /* The numbers below the names of the bands. */
    under = (head, row) =>
      head.flatMap((h) => numbers(row.cells.find((c) => overlap(c, h))?.s ?? '').slice(0, 1));

  /* Time bands. The PDF also contains the readings of the meter for F1, F2 and F3.
     Thus, use three numbers only if their total is the consumption. */
  const getBands = (rows, q) => {
    const lists = [],
      add = (l) => l.length === 3 && l.every((v) => v >= 0) && lists.push(l);
    rows.forEach((row, i) => {
      // on one row: F1 104 kWh F2 97 kWh F3 111 kWh
      const one = [1, 2, 3].map((n) => new RegExp(`\\bF${n}\\b[^\\dF]{0,20}(${N})`).exec(row.s));
      if (one.every(Boolean)) add(one.map((m) => parse(m[1])));
      const near = rows.slice(i + 1, i + 6).filter((r) => r.page === row.page),
        head = bandHead(row);
      // a table with the bands in the first row
      if (head.every(Boolean)) for (const r of near) add(under(head, r));
      // a table with one row for each band
      const r2 = near.find((r) => bandRow(r, 2)),
        r3 = near.find((r) => bandRow(r, 3));
      if (bandRow(row, 1) && r2 && r3) {
        const [x, y, z] = [row, r2, r3].map((r) => numbers(r.s.replace(/F[123]\b/i, '')));
        if (x.length === y.length && y.length === z.length) x.forEach((v, k) => add([v, y[k], z[k]]));
      }
    });
    // If the price is the same for all the bands, some bills write the full consumption in F1. Ignore these numbers.
    const good = lists.filter((l) => Math.abs(total(l) - q) <= 2 && l.filter((v) => v > 0).length > 1),
      different = new Set(good.map((l) => l.join()));
    if (different.size > 1) return { many: true };
    return different.size ? { v: good[0], s: bandText(good[0]) } : fromReadings(rows, q);
  };
  /* The difference between two readings of the meter, if its total is the consumption. */
  const fromReadings = (rows, q) => {
    const list = [],
      found = new Map();
    rows.forEach((row, i) => {
      const near = rows.slice(i + 1, i + 9).filter((r) => r.page === row.page),
        head = bandHead(row);
      // a table with one row for each date
      if (head.every(Boolean))
        for (const r of near)
          if (new RegExp(DATE, 'i').test(r.s)) {
            const v = under(head, r);
            if (v.length === 3) list.push(v);
          }
      // a table with one row for each band: the first two numbers are the previous reading and the current reading
      const r2 = near.slice(0, 4).find((r) => bandRow(r, 2)),
        r3 = near.slice(0, 4).find((r) => bandRow(r, 3));
      if (bandRow(row, 1) && r2 && r3) {
        const l = [row, r2, r3].map((r) => numbers(r.s.replace(/F[123]\b/i, '')));
        if (l.every((n) => n.length > 1)) list.push(...[0, 1].map((k) => l.map((n) => n[k])));
      }
    });
    list.forEach((b, j) =>
      list.slice(0, j).forEach((a) => {
        const v = b.map((n, k) => Math.round((n - a[k]) * 1000) / 1000);
        if (v.every((n) => n >= 0) && Math.abs(total(v) - q) <= 1) found.set(v.join(), v);
      }),
    );
    if (found.size !== 1) return null;
    const [v] = found.values();
    return { v, s: bandText(v), readings: true };
  };

  /* A bill without a label for the total: on the first page, one amount is there two times and is the sum of the others. */
  const getSum = (rows) => {
    const l = rows
      .filter((r) => r.page === 1)
      .flatMap((r) => r.cells.filter((c) => /^-?[\d.]+,\d\d$/.test(c.s)).map((c) => parse(c.s)));
    for (const v of new Set(l)) {
      const rest = l.filter((n) => n !== v);
      if (l.length - rest.length > 1 && rest.length && Math.abs(rest.reduce((t, n) => t + n, 0) - v) < 0.02)
        return { v, s: rest.map((n) => nf(n, 2)).join(' + ') + ' = ' + nf(v, 2) };
    }
    return null;
  };

  /* Find the values of one bill. title = the utility in the title of the pages, or null. The result can be a status. */
  const readBill = (rows, supplier, title) => {
    const text = rows.map((r) => r.s).join('\n'),
      q = {};
    for (const u of title ? [title] : supplier.u) {
      // The meter of the gas also counts m³. Thus, a bill for water must contain a word for water.
      if (!title && u === 'acqua' && supplier.u.length > 1 && !/idric|acquedotto/i.test(text)) continue;
      const labels = u === 'acqua' ? [...LABELS.consumption, /\bconsum[oi]\b/i] : LABELS.consumption,
        r =
          (supplier.before && find(rows, labels, getQuantity(u, true))) || find(rows, labels, getQuantity(u));
      if (r) q[u] = r;
    }
    const utilities = Object.keys(q);
    if (utilities.length > 1) return 'many';
    const words = { luce: /energia\s+elettrica/i, gas: /gas\s+naturale/i, acqua: /idric|acquedotto/i },
      named = supplier.u.filter((k) => supplier.u.length === 1 || words[k].test(text)),
      u = title ?? utilities[0] ?? (named.length === 1 ? named[0] : null),
      result = {
        u,
        period: find(rows, LABELS.period, getPeriod) ?? find(rows, supplier.period ?? [], getPeriod),
        q: q[u] ?? null,
        c: null,
        x: null,
        f: u === 'luce' && q[u]?.v > 0 ? getBands(rows, q[u].v) : null,
        e: null,
      };
    const [a, b] = result.period?.v ?? [];
    if (supplier.sameDay && a < b)
      result.period = { v: [a, iso(num(b) - 1)], s: result.period.s, sameDay: true };

    /* If the bill has a total for the utility, use it. The total to pay can also contain other items.
       If the total contains the license fee, the app must subtract the fee. */
    const bill = find(rows, LABELS.bill, getEuros),
      pay = find(rows, LABELS.pay, getEuros);
    result.c = bill ?? pay ?? (supplier.sum ? getSum(rows) : null);
    if (bill && !bill.many && pay && !pay.many && Math.abs(pay.v - bill.v) > 0.01)
      result.other = Math.max(0, Math.round((pay.v - bill.v) * 100) / 100);
    else if (u === 'luce') result.x = find(rows, LABELS.fee, getEuros, null);

    const e = u && find(rows, LABELS.estimated, getQuantity(u), null),
      sentence = ESTIMATED.exec(text);
    if (e?.v > 0 || e?.many) result.e = e;
    else if (sentence) result.e = { v: 1, s: sentence[0].replace(/\s+/g, ' ') };
    return result.period || result.q || result.c ? result : 'unknown';
  };

  /* Find the bills in the rows of a PDF file. status: ok, empty (no text), unknown (supplier) or many (utilities). */
  const readRows = (rows) => {
    const text = rows.map((r) => r.s).join('\n');
    if (text.replace(/\s/g, '').length < 40) return { status: 'empty' };
    const supplier = SUPPLIERS.map((s) => ({ ...s, c: (text.match(s.p) ?? []).length })).sort(
      (a, b) => b.c - a.c,
    )[0];
    if (!supplier.c) return { status: 'unknown' };
    const sections = getSections(rows),
      bills = sections.length
        ? sections.map(([u, l]) => readBill(l, supplier, u))
        : [readBill(rows, supplier, null)];
    // If the app cannot read one of the bills, tell the user. Do not hide it.
    if (bills.some((b) => typeof b === 'string')) return { status: bills.length > 1 ? 'many' : bills[0] };
    return { status: 'ok', supplier: supplier.n, bills };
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
