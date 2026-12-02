/**
 * Oracles for numeral systems and number theory. Independent of the generators: BigInt arithmetic, a right-to-left
 * Roman numeral reader, a canonical-form regex, trial-division primality and Euclid's algorithm.
 */
import type { Oracle } from "@exammaker/verify";
import { Q, same } from "./exact.js";

type Inst = Parameters<Oracle>[0];

// ---- Roman numerals

const VALUE: Record<string, number> = { I: 1, V: 5, X: 10, L: 50, C: 100, D: 500, M: 1000 };
/** Canonical Roman numerals 1..3999 (no symbol four times, only the six subtractive pairs). */
const CANONICAL = /^M{0,3}(CM|CD|D?C{0,3})(XC|XL|L?X{0,3})(IX|IV|V?I{0,3})$/;

/** Value of a Roman numeral read right to left: a symbol smaller than the one after it is subtracted. */
function readRoman(r: string): number {
  let total = 0, after = 0;
  for (let i = r.length - 1; i >= 0; i--) {
    const v = VALUE[r[i]!];
    if (v === undefined) throw new Error(`not a Roman symbol: ${r[i]}`);
    total += v < after ? -v : v;
    after = Math.max(after, v);
  }
  return total;
}
const additive = (r: string) => [...r].reduce((s, c) => s + VALUE[c]!, 0);

/** params: { roman, thousands? }: the value, with the part under the bar times 1000. */
export const romanToArabicOracle: Oracle = (inst) => {
  const p = inst.params as { roman: string; thousands?: string };
  if (!CANONICAL.test(p.roman) || (p.thousands !== undefined && !CANONICAL.test(p.thousands))) return "numeral is not in canonical form";
  const n = readRoman(p.roman) + (p.thousands ? 1000 * readRoman(p.thousands) : 0);
  for (const d of inst.distractors) if (d.errorType === "roman-added-subtractive" && Number(d.display) !== additive(p.roman) + (p.thousands ? 1000 * additive(p.thousands) : 0)) return `${d.display} is not the additive reading`;
  return same(inst, new Q(BigInt(n)));
};

/** params: { n }: the canonical numeral of n; every wrong option is a numeral that is not the canonical numeral of n. */
export const arabicToRomanOracle: Oracle = (inst) => {
  const n = (inst.params as { n: number }).n;
  const a = inst.answer;
  if (a.kind !== "keyword" || a.accepted.length !== 1) return "expected one keyword answer";
  const r = a.accepted[0]!;
  if (!CANONICAL.test(r)) return `${r} is not canonical`;
  if (readRoman(r) !== n) return `${r} is ${readRoman(r)}, not ${n}`;
  for (const d of inst.distractors) {
    if (!/^[IVXLCDM]+$/.test(d.display)) return `${d.display} is not a Roman numeral`;
    if (d.errorType === "roman-repeated-four" && (additive(d.display) !== n || !/(IIII|XXXX|CCCC)/.test(d.display))) return `${d.display} does not repeat a symbol four times for ${n}`;
    if (d.errorType !== "roman-repeated-four" && d.errorType !== "roman-illegal-subtraction" && readRoman(d.display) === n) return `${d.display} also means ${n}`;
  }
  return null;
};

// ---- Positional systems

const parseIn = (digits: string, base: number): bigint => {
  let v = 0n;
  for (const c of digits) {
    const d = Number.parseInt(c, 16);
    if (Number.isNaN(d) || d >= base) throw new Error(`digit ${c} is not valid in base ${base}`);
    v = v * BigInt(base) + BigInt(d);
  }
  return v;
};

/** params: { digits, base }. */
export const baseReadOracle: Oracle = (inst) => {
  const p = inst.params as { digits: string; base: number };
  if (p.digits.startsWith("0")) return "leading zero";
  try {
    return same(inst, new Q(parseIn(p.digits, p.base)));
  } catch (e) {
    return (e as Error).message;
  }
};

/** params: { n }: the binary digits of n, and no wrong option has the value n. */
export const binaryWriteOracle: Oracle = (inst) => {
  const n = BigInt((inst.params as { n: number }).n);
  const a = inst.answer;
  if (a.kind !== "expression") return "expected an expression answer";
  if (a.canonical !== n.toString(2)) return `${a.canonical} is not ${n} in binary`;
  for (const d of inst.distractors) {
    if (!/^[01]+$/.test(d.display)) return `${d.display} is not binary`;
    if (parseIn(d.display, 2) === n) return `${d.display} is also ${n}`;
  }
  return null;
};

// ---- Whole numbers

const big = (x: unknown) => BigInt(x as number);
const bgcd = (a: bigint, b: bigint): bigint => (b === 0n ? (a < 0n ? -a : a) : bgcd(b, a % b));

/** params: { a, b }. */
export const longMultiplicationOracle: Oracle = (inst) => {
  const p = inst.params as { a: number; b: number };
  return same(inst, new Q(big(p.a) * big(p.b)));
};

/** Multi-select: every option right exactly when `test` holds. */
function selectRight(inst: Inst, test: (v: bigint) => boolean): string | null {
  const a = inst.answer;
  if (a.kind !== "select") return "expected a select answer";
  for (const o of a.options) if (test(BigInt(o.display)) !== o.correct) return `${o.display} is marked ${o.correct ? "right" : "wrong"}`;
  return null;
}

/** Match: right[pairs[i]] relates to left[i] and to no other left item; the unpaired right items relate to none. */
function matchUnique(inst: Inst, rel: (left: bigint, right: bigint) => boolean): string | null {
  const a = inst.answer;
  if (a.kind !== "match") return "expected a match answer";
  const L = a.left.map((x) => BigInt(x.display)), R = a.right.map((x) => BigInt(x.display));
  for (let j = 0; j < R.length; j++) {
    const owners = L.flatMap((l, i) => (rel(l, R[j]!) ? [i] : []));
    const paired = a.pairs.indexOf(j);
    if (paired === -1 ? owners.length !== 0 : owners.length !== 1 || owners[0] !== paired) return `${R[j]} does not belong to exactly its pair`;
  }
  return null;
}

export const multiplesOracle: Oracle = (inst) => {
  const p = inst.params as { n?: number };
  return inst.answer.kind === "match" ? matchUnique(inst, (l, r) => r % l === 0n) : selectRight(inst, (v) => v % big(p.n) === 0n);
};

export const divisorsOracle: Oracle = (inst) => {
  const p = inst.params as { n?: number };
  if (inst.answer.kind === "match") return matchUnique(inst, (l, r) => l % r === 0n && r > 1n && r < l);
  const n = big(p.n);
  const bad = selectRight(inst, (v) => n % v === 0n);
  if (bad) return bad;
  for (const o of inst.answer.kind === "select" ? inst.answer.options : []) if (o.correct && (o.display === "1" || BigInt(o.display) === n)) return "1 or the number itself is offered as a divisor";
  return null;
};

const prime = (v: bigint) => {
  if (v < 2n) return false;
  if (v < 4n) return true;
  if (v % 2n === 0n || v % 3n === 0n) return false;
  for (let d = 5n; d * d <= v; d += 6n) if (v % d === 0n || v % (d + 2n) === 0n) return false;
  return true;
};

/** params: { kind: "next" | "previous", n } or a multi-select of primes. */
export const primesOracle: Oracle = (inst) => {
  if (inst.answer.kind === "select") return selectRight(inst, prime);
  const p = inst.params as { kind: string; n: number };
  let m = big(p.n);
  do m += p.kind === "next" ? 1n : -1n;
  while (!prime(m));
  for (const d of inst.distractors) if (d.errorType === "prime-odd-composite" && prime(BigInt(d.display))) return `${d.display} is prime`;
  return same(inst, new Q(m));
};

/** "2³ · 3 · 5²" → [[2,3],[3,1],[5,2]]; any factor may be composite (it is checked separately). */
function readProduct(text: string): [bigint, bigint][] {
  const SUP: Record<string, string> = { "⁰": "0", "¹": "1", "²": "2", "³": "3", "⁴": "4", "⁵": "5", "⁶": "6", "⁷": "7", "⁸": "8", "⁹": "9" };
  return text.split(" · ").map((f) => {
    const m = /^(\d+)([⁰¹²³⁴⁵⁶⁷⁸⁹]*)$/.exec(f);
    if (!m) throw new Error(`cannot read factor ${f}`);
    const e = m[2] ? [...m[2]].map((c) => SUP[c]).join("") : "1";
    return [BigInt(m[1]!), BigInt(e)];
  });
}

/** Typed: the exponent of each listed prime, which together give n. Choice: the right factorization, and none of the wrong ones is one. */
export const primeFactorizationOracle: Oracle = (inst) => {
  const p = inst.params as { n: number; primes?: number[] };
  const n = big(p.n);
  const a = inst.answer;
  if (a.kind === "multi") {
    const primes = p.primes!.map(BigInt);
    if (!primes.every(prime)) return "a listed number is not prime";
    let v = 1n;
    a.parts.forEach((part, i) => {
      if (part.answer.kind === "rational") v *= primes[i]! ** BigInt(part.answer.value.num);
    });
    return v === n ? null : `the exponents give ${v}, not ${n}`;
  }
  const isFactorization = (text: string) => {
    const fs = readProduct(text);
    return fs.every(([q]) => prime(q)) && fs.reduce((v, [q, e]) => v * q ** e, 1n) === n;
  };
  if (a.kind !== "expression" || !isFactorization(a.display)) return `${a.kind === "expression" ? a.display : a.kind} is not the prime factorization of ${n}`;
  for (const d of inst.distractors) if (isFactorization(d.display)) return `${d.display} is also a prime factorization of ${n}`;
  return null;
};

export const gcdOracle: Oracle = (inst) => same(inst, new Q((inst.params as { numbers: number[] }).numbers.map(BigInt).reduce(bgcd)));

export const lcmOracle: Oracle = (inst) => same(inst, new Q((inst.params as { numbers: number[] }).numbers.map(BigInt).reduce((x, y) => (x * y) / bgcd(x, y))));
