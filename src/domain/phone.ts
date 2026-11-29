/**
 * Indian mobile numbers. Stored as digits with the country code ("919825011111") so they drop straight into wa.me links.
 * Accepts "98250 11111", "+91 98250 11111", "91-9825011111" and "09825011111".
 */
export function normaliseIndianMobile(raw: string | number | null | undefined): string | null {
  if (raw === null || raw === undefined) return null;
  let d = String(raw).replace(/\D/g, '');
  if (d.length === 12 && d.startsWith('91')) d = d.slice(2);
  else if (d.length === 11 && d.startsWith('0')) d = d.slice(1);
  return /^[6-9]\d{9}$/.test(d) ? `91${d}` : null;
}

/** "919825011111" → "+91 98250 11111" */
export function formatIndianMobile(stored: string): string {
  const n = normaliseIndianMobile(stored);
  if (!n) return stored;
  return `+91 ${n.slice(2, 7)} ${n.slice(7)}`;
}
