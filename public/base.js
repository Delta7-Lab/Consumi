/* Constants, dates, numbers and text. This file does not use the saved data. */
'use strict';

const $ = (i) => document.getElementById(i),
  KEY = 'consumi.v1',
  M = [
    'January',
    'February',
    'March',
    'April',
    'May',
    'June',
    'July',
    'August',
    'September',
    'October',
    'November',
    'December',
  ],
  /* luce = electricity, acqua = water. These codes are in the saved data. Do not change them. */
  U = {
    luce: { n: 'Electricity', un: 'kWh', d: 0, h: 'kWh on the bill for this period' },
    gas: { n: 'Gas', un: 'Smc', d: 0, h: 'Smc on the bill for this period, not the m³ on the meter' },
    acqua: { n: 'Water', un: 'm³', d: 1, h: 'Cubic meters on the bill for this period' },
  };
const DAY = 864e5,
  num = (s) => {
    const [a, b, c] = s.split('-').map(Number);
    return Date.UTC(a, b - 1, c) / DAY;
  },
  iso = (n) => new Date(n * DAY).toISOString().slice(0, 10),
  ym = (n) => {
    const d = new Date(n * DAY);
    return d.getUTCFullYear() * 12 + d.getUTCMonth();
  },
  first = (k) => Date.UTC(Math.floor(k / 12), k % 12, 1) / DAY,
  dim = (k) => first(k + 1) - first(k),
  nf = (v, d = 0) =>
    v.toLocaleString('it-IT', { minimumFractionDigits: d, maximumFractionDigits: d, useGrouping: 'always' }),
  eu = (v, d = 2) => nf(v, d) + ' €',
  dt = (s) => {
    const [a, b, c] = s.split('-');
    return +c + ' ' + M[b - 1].slice(0, 3) + ' ' + a;
  },
  kn = (k) => M[k % 12] + ' ' + Math.floor(k / 12),
  now = () => {
    const d = new Date();
    return Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / DAY;
  };
/* Italian number format, as on the bills: 1.234,5 -> 1234.5 ; 1.234 -> 1234 ; 0.5 -> 0.5 */
const parse = (s) => {
  s = String(s).replace(/[\s€']/g, '');
  if (!s) return null;
  if (s.includes(',')) s = s.replace(/\./g, '').replace(',', '.');
  else if (/^-?[1-9]\d{0,2}(\.\d{3})+$/.test(s)) s = s.replace(/\./g, '');
  return /^-?\d+(\.\d+)?$/.test(s) ? +s : NaN;
};
const okDate = (s) =>
  /^\d{4}-\d\d-\d\d$/.test(s) && iso(num(s)) === s && s >= '1990-01-01' && s <= '2100-01-01';
const nid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
const esc = (t) => String(t).replace(/[&<>"']/g, (c) => '&#' + c.charCodeAt() + ';'),
  hName = (t) =>
    String(t ?? '')
      .replace(/\s+/g, ' ')
      .trim()
      .slice(0, 30);
