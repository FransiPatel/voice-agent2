/** Indian digit grouping: 485000 -> "4,85,000". */
export function groupIndian(n: number): string {
  const neg = n < 0;
  const [int, frac] = Math.abs(Math.round(n * 100) / 100).toFixed(2).split('.');
  let out: string;
  if (int.length <= 3) out = int;
  else {
    const last3 = int.slice(-3);
    const rest = int.slice(0, -3).replace(/\B(?=(\d{2})+(?!\d))/g, ',');
    out = `${rest},${last3}`;
  }
  if (frac !== '00') out += '.' + frac;
  return (neg ? '-' : '') + out;
}

/** "₹4,85,000" */
export function formatINR(n: number): string {
  return (n < 0 ? '-₹' : '₹') + groupIndian(Math.abs(n));
}

/** Parse amounts as they appear in book exports: "60,000.00 Dr", "₹ 42,000", "Rs. 9800", "(1,200)". */
export function parseMoney(raw: string): number | null {
  const s = raw.replace(/[₹,\s]/g, '').replace(/^rs\.?/i, '').replace(/(dr|cr)$/i, '');
  if (!s) return null;
  const neg = /^\(.*\)$/.test(s);
  const v = Number(s.replace(/[()]/g, ''));
  if (!Number.isFinite(v)) return null;
  return neg ? -v : v;
}
