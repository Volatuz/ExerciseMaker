import type { Rational } from "./types.js";

export function gcd(a: number, b: number): number {
  a = Math.abs(a);
  b = Math.abs(b);
  while (b !== 0) [a, b] = [b, a % b];
  return a;
}

/** Normalised rational: reduced, denominator > 0. */
export function rat(num: number, den = 1): Rational {
  if (den === 0) throw new RangeError("rat: zero denominator");
  if (den < 0) {
    num = -num;
    den = -den;
  }
  const g = gcd(num, den) || 1;
  const out = { num: num / g, den: den / g };
  if (out.num === 0) out.num = 0; // normalise -0
  return out;
}

export const add = (a: Rational, b: Rational) => rat(a.num * b.den + b.num * a.den, a.den * b.den);
export const sub = (a: Rational, b: Rational) => rat(a.num * b.den - b.num * a.den, a.den * b.den);
export const mul = (a: Rational, b: Rational) => rat(a.num * b.num, a.den * b.den);
export const div = (a: Rational, b: Rational) => rat(a.num * b.den, a.den * b.num);
export const neg = (a: Rational) => rat(-a.num, a.den);
export const eq = (a: Rational, b: Rational) => a.num * b.den === b.num * a.den;
export const toNumber = (a: Rational) => a.num / a.den;

/** Plain text with a typographic minus: "−2/3". */
export function ratText(a: Rational): string {
  const n = a.num < 0 ? `−${-a.num}` : `${a.num}`;
  return a.den === 1 ? n : `${n}/${a.den}`;
}

/** LaTeX: "-\frac{2}{3}". */
export function ratLatex(a: Rational): string {
  if (a.den === 1) return `${a.num}`;
  return `${a.num < 0 ? "-" : ""}\\frac{${Math.abs(a.num)}}{${a.den}}`;
}

/**
 * Which decimal separators student input may use:
 *  - "either": "0.5" and "0,5" (the default, and what comma-decimal locales such as es get)
 *  - ".":      only "0.5"; a comma makes the input unparseable (en, where "3,500" means three thousand five hundred)
 */
export type DecimalInput = "either" | ".";

/** Parse student input: "3", "-2/4", "−0,5", "1 1/2", "\frac{-1}{2}". Returns null if not a number. */
export function parseRational(input: string, decimal: DecimalInput = "either"): Rational | null {
  let s = input.trim().replace(/[−–—]/g, "-").replace(/\s+/g, " ");
  const frac = /^(-?)\\frac\{(-?\d+)\}\{(\d+)\}$/.exec(s);
  if (frac) return safe(() => rat((frac[1] ? -1 : 1) * Number(frac[2]), Number(frac[3])));
  if (decimal === "." && s.includes(",")) return null;
  s = s.replace(/\s*\/\s*/g, "/").replace(",", ".");
  let m: RegExpExecArray | null;
  if ((m = /^(-?)(\d+) (\d+)\/(\d+)$/.exec(s))) {
    const whole = Number(m[2]);
    const value = rat(whole * Number(m[4]) + Number(m[3]), Number(m[4]));
    return safe(() => (m![1] ? neg(value) : value));
  }
  if ((m = /^(-?\d+)\/(-?\d+)$/.exec(s))) return safe(() => rat(Number(m![1]), Number(m![2])));
  if ((m = /^(-?)(\d*)\.(\d+)$/.exec(s))) {
    const scale = 10 ** (m[3] as string).length;
    const n = Number(`${m[2] || "0"}${m[3]}`);
    return rat((m[1] ? -1 : 1) * n, scale);
  }
  if ((m = /^-?\d+$/.exec(s))) return rat(Number(s));
  return null;
}

function safe(f: () => Rational): Rational | null {
  try {
    return f();
  } catch {
    return null;
  }
}
