// Hungarian number formatting without Intl, so browser and Node print exactly the same.

/** 1234567.8 -> "1 234 568" (thin grouping with a normal space, as in the UI). */
export function int(n) {
  const s = Math.round(n).toString();
  const neg = s.startsWith('-');
  const digits = neg ? s.slice(1) : s;
  return (neg ? '-' : '') + digits.replace(/\B(?=(\d{3})+(?!\d))/g, ' ');
}

/** 0.0138 -> "1,38%" */
export function pct(x, decimals = 2) {
  return `${(x * 100).toFixed(decimals).replace('.', ',')}%`;
}

/** 1.5 -> "1,5" */
export function dec(x, decimals = 1) {
  return x.toFixed(decimals).replace('.', ',');
}

/** 742.4 -> "742 Ft"; below 10 Ft two decimals: 0.65 -> "0,65 Ft". */
export function ft(x) {
  return Math.abs(x) < 10 && x !== 0 ? `${dec(x, 2)} Ft` : `${int(x)} Ft`;
}
