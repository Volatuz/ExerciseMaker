/**
 * Oracles for frequency tables, the mean of a frequency table, population and sample, the multiplication principle
 * and experimental probability. Independent of the generators: frequencies are counted again from the raw data,
 * the mean, median and mode from the data written out one by one, the restricted counts by listing every number,
 * and the events of a die by testing each face.
 */
import type { Oracle } from "@exammaker/verify";
import { Q, same } from "./exact.js";

type Inst = Parameters<Oracle>[0];
const P = (inst: Inst) => inst.params as Record<string, unknown>;
const q = (x: unknown) => Q.of(String(x));
const nums = (x: unknown) => (x as unknown[]).map(Number);
const total = (xs: number[]) => xs.reduce((a, b) => a + b, 0);

const guard =
  (f: Oracle): Oracle =>
  (inst) => {
    try {
      return f(inst);
    } catch (e) {
      return (e as Error).message;
    }
  };

/** The table in the question shows exactly these values and frequencies. */
function tableShows(inst: Inst, xs: string[], fs: string[]): string | null {
  const m = inst.math ?? "";
  return m.includes(`x_i&${xs.join("&")}\\\\`) && m.includes(`&${fs.join("&")}\\end{array}`) ? null : "the table does not show the values";
}

// ---- Frequency tables

export const frequencyTableOracle: Oracle = guard((inst) => {
  const p = P(inst);
  const v = Number(p.v);
  switch (p.kind) {
    case "absolute":
    case "relative":
    case "percent": {
      const data = nums(p.data);
      if ((inst.prompt.params?.data as string) !== data.join(", ")) return "the prompt does not show the data";
      const f = data.filter((x) => x === v).length, n = data.length;
      if (f === 0) return "the value is not in the data";
      return same(inst, p.kind === "absolute" ? Q.of(f) : p.kind === "relative" ? Q.of(f).div(Q.of(n)) : Q.of(100 * f).div(Q.of(n)));
    }
    case "cumulative":
    case "cumulative-percent": {
      const xs = nums(p.xs), fs = nums(p.fs);
      if (xs.some((x, i) => i > 0 && x <= xs[i - 1]!)) return "values not in order";
      const t = tableShows(inst, xs.map(String), fs.map(String));
      if (t) return t;
      const F = total(fs.filter((_, i) => xs[i]! <= v));
      if (F === total(fs)) return "the cumulative frequency is the whole total";
      return same(inst, p.kind === "cumulative" ? Q.of(F) : Q.of(100 * F).div(Q.of(total(fs))));
    }
    case "missing": {
      const fs = p.fs as (number | string)[];
      if (fs.filter((g) => g === "?").length !== 1) return "exactly one frequency must be missing";
      const t = tableShows(inst, nums(p.xs).map(String), fs.map(String));
      if (t) return t;
      const f = Number(p.n) - total(fs.filter((g) => g !== "?").map(Number));
      if (f < 1) return "the missing frequency is not positive";
      return same(inst, Q.of(f));
    }
    case "missing-relative": {
      const hs = p.hs as string[];
      if (hs.filter((h) => h === "?").length !== 1) return "exactly one relative frequency must be missing";
      const rest = Q.of(1).sub(hs.filter((h) => h !== "?").map(q).reduce((a, b) => a.add(b), Q.of(0)));
      if (rest.n <= 0n) return "the missing relative frequency is not positive";
      return same(inst, rest);
    }
    case "from-relative": {
      const hs = (p.hs as string[]).map(q), n = Q.of(Number(p.n));
      if (!hs.reduce((a, b) => a.add(b), Q.of(0)).eq(Q.of(1))) return "the relative frequencies do not add up to 1";
      if (hs.some((h) => h.mul(n).d !== 1n)) return "a relative frequency does not give a whole count";
      const i = nums(p.xs).indexOf(v);
      if (i < 0) return "the value is not in the table";
      return same(inst, hs[i]!.mul(n));
    }
    default:
      return `unknown kind ${p.kind}`;
  }
});

// ---- Mean, median and mode of a frequency table

const partValue = (inst: Inst, i: number) => {
  const a = inst.answer;
  if (a.kind !== "multi") return null;
  const x = a.parts[i]?.answer;
  return x?.kind === "rational" ? new Q(BigInt(x.value.num), BigInt(x.value.den)) : null;
};

export const frequencyMeanOracle: Oracle = guard((inst) => {
  const p = P(inst);
  const xs = (p.xs as string[]).map(q), fs = nums(p.fs);
  // Every datum written out, in order.
  const data = xs.flatMap((x, i) => Array.from({ length: fs[i]! }, () => x));
  const n = data.length;
  const mean = data.reduce((a, b) => a.add(b), Q.of(0)).div(Q.of(n));
  const top = Math.max(...fs);
  if (fs.filter((f) => f === top).length !== 1) return "the mode is not unique";
  const mode = xs[fs.indexOf(top)]!;
  const a = inst.answer;
  if (a.kind !== "multi") return "expected separate answers";
  const keys = a.parts.map((x) => x.label.key).join();
  if (!partValue(inst, 0)?.eq(mean)) return `the mean should be ${mean}`;
  if (p.kind === "grouped") {
    if (keys !== "mmm.part.mean,fmean.part.modal-mark") return "expected the mean and the modal mark";
    if (!partValue(inst, 1)?.eq(mode)) return `the modal mark should be ${mode}`;
    return null;
  }
  if (keys !== "mmm.part.mean,mmm.part.median,mmm.part.mode") return "expected mean, median and mode";
  const median = n % 2 ? data[(n - 1) / 2]! : data[n / 2 - 1]!.add(data[n / 2]!).div(Q.of(2));
  if (!partValue(inst, 1)?.eq(median)) return `the median should be ${median}`;
  if (!partValue(inst, 2)?.eq(mode)) return `the mode should be ${mode}`;
  if (mean.eq(median) || mean.eq(mode)) return "two answers are the same";
  return null;
});

// ---- Population and sample

const CONCEPTS = ["population", "sample", "variable", "individual", "datum"];

export const populationSampleOracle: Oracle = guard((inst) => {
  const p = P(inst);
  const a = inst.answer;
  if (a.kind !== "match") return "expected a match answer";
  const phrases = p.phrases as string[];
  const used = CONCEPTS.slice(0, a.right.length);
  if (a.right.length < 3 || a.right.map((r) => r.display).join() !== used.join()) return "the concepts are not the first ones in order";
  if ([...phrases].sort().join() !== [...used].sort().join()) return "each concept must have one phrase";
  for (let i = 0; i < a.left.length; i++) {
    if (a.left[i]!.displayMessage?.key !== `pop.${p.kind}.${phrases[i]}`) return `phrase ${i} is not from the study`;
    if (a.right[a.pairs[i]!]!.display !== phrases[i]) return `phrase ${i} is matched with the wrong concept`;
  }
  if (inst.prompt.key !== `pop.${p.kind}.study`) return "the prompt is not the study";
  if (!(Number(p.n) < Number(p.N))) return "the sample is not smaller than the population";
  return null;
});

// ---- Multiplication principle

/** Numbers with `len` digits (no leading zero), counted one by one; only even ones if asked. */
function countNumbers(len: number, even: boolean): number {
  let c = 0;
  for (let x = 10 ** (len - 1); x < 10 ** len; x++) if (!even || x % 2 === 0) c++;
  return c;
}

/** Codes of `len` symbols from `set`, listed one by one. */
function countCodes(set: number, len: number, rep: boolean): number {
  let c = 0;
  const walk = (used: number[]) => {
    if (used.length === len) return void c++;
    for (let s = 0; s < set; s++) if (rep || !used.includes(s)) walk([...used, s]);
  };
  walk([]);
  return c;
}

export const multiplicationPrincipleOracle: Oracle = guard((inst) => {
  const p = P(inst);
  const product = (xs: number[]) => xs.reduce((a, b) => a * b, 1);
  switch (p.kind) {
    case "two-stages":
    case "three-stages": {
      const ns = nums(p.ns);
      if (ns.length !== (p.kind === "two-stages" ? 2 : 3)) return "wrong number of stages";
      return same(inst, Q.of(product(ns)));
    }
    case "coins":
    case "quiz":
    case "spinner": {
      // Outcomes per stage: a coin has 2, a quiz question 2 to 4 options, a spinner 3 to 8 parts.
      const k = Number(p.k);
      const ok = p.kind === "coins" ? k === 2 : p.kind === "quiz" ? k >= 2 && k <= 4 : k >= 3 && k <= 8;
      if (!ok) return `${k} outcomes per stage is wrong for ${p.kind}`;
      if (inst.prompt.params?.k !== k || inst.prompt.params?.t !== Number(p.t)) return "the prompt does not show the numbers";
      return same(inst, Q.of(product(Array.from({ length: Number(p.t) }, () => k))));
    }
    case "coin-die":
      return same(inst, Q.of(product([...Array.from({ length: Number(p.coins) }, () => 2), ...Array.from({ length: Number(p.dice) }, () => 6)])));
    case "missing": {
      const [a, b, t] = [Number(p.a), Number(p.b), Number(p.total)];
      if (t % (a * b) !== 0) return "the total is not a multiple";
      return same(inst, Q.of(t / (a * b)));
    }
    case "codes":
      return same(inst, Q.of(countCodes(Number(p.set), Number(p.len), Boolean(p.rep))));
    case "or-and":
      return same(inst, Q.of((Number(p.a) + Number(p.b)) * Number(p.c)));
    case "restricted":
      return same(inst, Q.of(countNumbers(Number(p.len), Boolean(p.even))));
    default:
      return `unknown kind ${p.kind}`;
  }
});

// ---- Experimental probability

const EVENT: Record<string, (face: number) => boolean> = {
  even: (f) => f % 2 === 0,
  odd: (f) => f % 2 === 1,
  "more-than-4": (f) => f > 4,
  "less-than-3": (f) => f < 3,
  "at-least-3": (f) => f >= 3,
  multiple3: (f) => f % 3 === 0,
};

export const experimentalOracle: Oracle = guard((inst) => {
  const p = P(inst);
  switch (p.kind) {
    case "face":
    case "event":
    case "compare": {
      const fs = nums(p.fs), n = Number(p.n);
      if (fs.length !== 6 || total(fs) !== n) return "the counts do not add up to the throws";
      const t = tableShows(inst, ["1", "2", "3", "4", "5", "6"], fs.map(String));
      if (t) return t;
      if (p.kind === "face") return same(inst, Q.of(fs[Number(p.v) - 1]!).div(Q.of(n)));
      const test = EVENT[String(p.ev)];
      if (!test) return `unknown event ${p.ev}`;
      if (inst.prompt.params?.ev !== String(p.ev).replace(/-/g, "")) return "the prompt names another event";
      const faces = [1, 2, 3, 4, 5, 6].filter(test);
      const exp = Q.of(total(faces.map((f) => fs[f - 1]!))).div(Q.of(n));
      if (p.kind === "event") return same(inst, exp);
      return same(inst, exp.sub(Q.of(faces.length).div(Q.of(6))).abs());
    }
    case "expected": {
      const N = Q.of(Number(p.N));
      const prob = p.what === "even" ? Q.of(3).div(Q.of(6)) : p.what === "face" ? Q.of(1).div(Q.of(6)) : Q.of(1).div(Q.of(Number(p.parts)));
      if (p.what !== "spinner" && Number(p.parts) !== 6) return "a die has 6 faces";
      return same(inst, N.mul(prob));
    }
    case "estimate": {
      const [n, T, f] = [Number(p.n), Number(p.T), Number(p.f)];
      if (!(f > 0 && f < n)) return "the red draws are not between 0 and the draws";
      return same(inst, Q.of(T).mul(Q.of(f)).div(Q.of(n)));
    }
    default:
      return `unknown kind ${p.kind}`;
  }
});
