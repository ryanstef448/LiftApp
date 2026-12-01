// Number formatting shared by the nutrition components.

/** Whole number with thousands separators: 1500 -> "1,500". */
export const fmtInt = (n) => Math.round(Number(n) || 0).toLocaleString('en-US');

/** At most one decimal, no trailing ".0": 59.5 -> "59.5", 60 -> "60". */
export const fmt1 = (n) => {
  const r = Math.round((Number(n) || 0) * 10) / 10;
  return r.toLocaleString('en-US', { maximumFractionDigits: 1 });
};

/** Parse a form value as a number; returns NaN for blanks so validation can catch them. */
export const toNumber = (value) => (String(value).trim() === '' ? NaN : Number(value));
