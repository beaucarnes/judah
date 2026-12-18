const COMPACT_SUFFIXES = ['', 'K', 'M', 'B', 'T', 'Qa', 'Qi', 'Sx', 'Sp', 'Oc'];

/**
 * Clamp a numeric value to the inclusive range [min, max].
 */
export function clamp(val: number, min: number, max: number): number {
  if (Number.isNaN(val)) return min;
  return Math.min(max, Math.max(min, val));
}

/**
 * Format a number into a crisp compact string without currency symbol:
 * 0, 450, 12.5K, 3.45M, 78.9B, 1.00T, 4.20Qa
 */
export function formatCompact(n: number): string {
  if (!Number.isFinite(n)) return '0';

  const negative = n < 0;
  const abs = Math.abs(n);
  const sign = negative ? '-' : '';

  if (abs < 1000) {
    return `${sign}${Math.floor(abs)}`;
  }

  let tier = Math.floor(Math.log10(abs) / 3);
  if (tier >= COMPACT_SUFFIXES.length) {
    tier = COMPACT_SUFFIXES.length - 1;
  }

  let scaled = abs / Math.pow(1000, tier);

  // Determine precision: <10 -> 2 decimals, <100 -> 1 decimal, >=100 -> 0 decimals
  let decimals = scaled < 10 ? 2 : scaled < 100 ? 1 : 0;

  // Guard against rounding up to 1000 (e.g., 999.96 -> 1000K should become 1.00M)
  const rounded = Number(scaled.toFixed(decimals));
  if (rounded >= 1000 && tier < COMPACT_SUFFIXES.length - 1) {
    tier += 1;
    scaled = abs / Math.pow(1000, tier);
    decimals = 2;
  }

  return `${sign}${scaled.toFixed(decimals)}${COMPACT_SUFFIXES[tier]}`;
}

/**
 * Format a dollar amount into crisp money notation:
 * $0, $450, $12.5K, $3.45M, $78.9B, $1.00T, $4.20Qa
 */
export function formatMoney(amount: number): string {
  if (!Number.isFinite(amount)) return '$0';
  if (amount < 0) {
    return `-$${formatCompact(Math.abs(amount))}`;
  }
  return `$${formatCompact(amount)}`;
}
