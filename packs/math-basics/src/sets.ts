/**
 * Sets (grade 6): a set by extension and by comprehension, kinds of sets by their number of elements (empty, unit,
 * finite, infinite), membership, inclusion, operations, and Venn-diagram word problems.
 *
 * Every set is a set of natural numbers. A comprehension is a property plus a condition written with < or ≤
 * ("3 < x < 15"). Zero never decides a question: a lower bound always excludes it, and the only description without
 * a lower bound is "x is a prime number, x < b".
 */
import { defineExercise, OPEN_FIRST, rat } from "@exammaker/core";
import type { Distractor, InstanceBody, MessageRef, Rng, SelectOption, SolutionStep } from "@exammaker/core";
import { type Cand, atLevel, cand, finish, variant } from "@exammaker/kit-math/kit";

// ---------------------------------------------------------------------------------------------
// Descriptions by comprehension

export type Prop = "nat" | "even" | "odd" | "multiple" | "square" | "prime" | "divisor" | "digit" | "evenprime";
/** lo/hi: bounds, both strict (<) or both inclusive (≤); plus: x + a = b. */
interface Cond {
  lo?: number;
  hi?: number;
  incl?: boolean;
  plus?: [number, number];
}
export interface Desc {
  prop: Prop;
  k?: number;
  cond?: Cond;
}

const isPrime = (x: number) => {
  if (x < 2) return false;
  for (let d = 2; d * d <= x; d++) if (x % d === 0) return false;
  return true;
};
const isSquare = (x: number) => Math.round(Math.sqrt(x)) ** 2 === x;

const condText = (c: Cond): string => {
  if (c.plus) return `x + ${c.plus[0]} = ${c.plus[1]}`;
  const lt = c.incl ? "≤" : "<", gt = c.incl ? "≥" : ">";
  if (c.lo !== undefined && c.hi !== undefined) return `${c.lo} ${lt} x ${lt} ${c.hi}`;
  if (c.lo !== undefined) return `x ${gt} ${c.lo}`;
  return `x ${lt} ${c.hi}`;
};

function holds(d: Desc, x: number): boolean {
  switch (d.prop) {
    case "nat":
      return true;
    case "even":
      return x % 2 === 0;
    case "odd":
      return x % 2 === 1;
    case "multiple":
      return x % d.k! === 0;
    case "square":
      return isSquare(x);
    case "prime":
      return isPrime(x);
    case "divisor":
      return d.k! % x === 0;
    case "digit":
      return String(d.k).includes(String(x)) && x < 10;
    case "evenprime":
      return x === 2;
  }
}

function inCond(c: Cond | undefined, x: number): boolean {
  if (!c) return true;
  if (c.plus) return x + c.plus[0] === c.plus[1];
  if (c.lo !== undefined && (c.incl ? x < c.lo : x <= c.lo)) return false;
  if (c.hi !== undefined && (c.incl ? x > c.hi : x >= c.hi)) return false;
  return true;
}

const infinite = (d: Desc) => d.cond !== undefined && !d.cond.plus && d.cond.hi === undefined;

/** The first `n` elements (all of them when the set is finite and smaller). */
function firstMembers(d: Desc, n: number): number[] {
  if (d.prop === "digit") return [...new Set(String(d.k).split("").map(Number))].sort((a, b) => a - b).slice(0, n);
  const top = d.prop === "divisor" ? d.k! : d.prop === "evenprime" ? 2 : d.cond!.plus ? Math.max(0, d.cond!.plus[1] - d.cond!.plus[0]) : (d.cond!.hi ?? Number.POSITIVE_INFINITY);
  const out: number[] = [];
  for (let x = 1; x <= top && out.length < n; x++) if (holds(d, x) && inCond(d.cond, x)) out.push(x);
  return out;
}

/** Every element of a finite set (callers keep sets small), or null when the set is infinite. */
const members = (d: Desc): number[] | null => (infinite(d) ? null : firstMembers(d, 100_000));

export type SetClass = "empty" | "unit" | "finite" | "infinite";
function classOf(d: Desc): SetClass {
  if (infinite(d)) return "infinite";
  const n = firstMembers(d, 2).length;
  return n === 0 ? "empty" : n === 1 ? "unit" : "finite";
}

/** A description as an option: the message, and a stable fallback text. */
function descItem(d: Desc): { display: string; displayMessage: MessageRef } {
  const params: Record<string, string> = {};
  if (d.cond) params.cond = condText(d.cond);
  if (d.k !== undefined) params.k = String(d.k);
  const fallback = `{x | ${d.prop}${d.k !== undefined ? ` ${d.k}` : ""}${d.cond ? `, ${condText(d.cond)}` : ""}}`;
  return { display: fallback, displayMessage: { key: `set.desc.${d.prop}`, params } };
}
const descParams = (d: Desc) => descItem(d).displayMessage.params!;

/** Shown in extension: {4, 6, 8} or, for an infinite set, its first four elements and an ellipsis. */
function extension(d: Desc): { display: string; math: string; elements: number[]; infinite: boolean } {
  const inf = infinite(d);
  const els = inf ? firstMembers(d, 4) : members(d)!;
  return { ...listed(els, inf), elements: els, infinite: inf };
}
function listed(els: number[], more = false): { display: string; math: string } {
  if (!els.length) return { display: "∅", math: "\\varnothing" };
  return { display: `{${els.join(", ")}${more ? ", …" : ""}}`, math: `\\{${els.join(", ")}${more ? ", \\ldots" : ""}\\}` };
}
/** Two descriptions name the same set when they have the same elements (infinite ones: the same first eight). */
const setKey = (d: Desc) => (infinite(d) ? `inf:${firstMembers(d, 8).join(",")}` : members(d)!.join(","));

const valid = (d: Desc) => {
  const c = d.cond;
  if (!c || c.plus) return true;
  if (c.lo !== undefined && c.lo < (c.incl ? 1 : 0)) return false;
  return c.lo === undefined || c.hi === undefined || c.lo < c.hi;
};

/** Bounds around a run of elements: strict bounds anywhere in the gap before and after, inclusive ones on or inside it. */
function boundsAround(rng: Rng, first: number, last: number, gapBefore: number, gapAfter: number, incl: boolean): Cond {
  return incl
    ? { lo: Math.max(1, first - rng.int(0, gapBefore - 1)), hi: last + rng.int(0, gapAfter - 1), incl }
    : { lo: Math.max(0, first - rng.int(1, gapBefore)), hi: last + rng.int(1, gapAfter), incl };
}

const DIGITS_SAMPLE = (rng: Rng) => {
  // 5 or 6 digits, 3 to 5 different ones, at least one repeated.
  const len = rng.int(5, 6), distinct = rng.int(3, Math.min(5, len - 1));
  const pool = rng.shuffle([0, 1, 2, 3, 4, 5, 6, 7, 8, 9]).slice(0, distinct);
  const ds = [...pool, ...Array.from({ length: len - distinct }, () => rng.pick(pool))];
  const shuffled = rng.shuffle(ds);
  if (shuffled[0] === 0) return null;
  return Number(shuffled.join(""));
};

/** A set to describe, per level: what extension-to-comprehension and comprehension-to-extension ask about. */
function describeTarget(rng: Rng, level: number): Desc | null {
  const incl = level > 0 && rng.chance(0.5);
  const run = (prop: Prop, step: number, first: number, count: number, k?: number): Desc => {
    const last = first + step * (count - 1);
    return { prop, ...(k !== undefined && { k }), cond: boundsAround(rng, first, last, step, step, incl) };
  };
  if (level === 0) {
    const prop = rng.pick(["nat", "even", "odd"] as const);
    if (prop === "nat") return run("nat", 1, rng.int(1, 20), rng.int(4, 7));
    const first = 2 * rng.int(1, 10) - (prop === "odd" ? 1 : 0);
    return run(prop, 2, first, rng.int(4, 6));
  }
  const prop = rng.pick(level === 1 ? (["multiple", "square", "prime", "divisor", "even", "odd"] as const) : (["multiple", "square", "prime", "divisor", "digit", "infinite"] as const));
  switch (prop) {
    case "even":
    case "odd":
      return run(prop, 2, 2 * rng.int(10, 40) - (prop === "odd" ? 1 : 0), rng.int(4, 6));
    case "multiple": {
      const k = level === 1 ? rng.int(3, 9) : rng.int(6, 15);
      const d = run("multiple", k, k * rng.int(2, level === 1 ? 8 : 12), rng.int(3, 5), k);
      return members(d)!.at(-1)! <= (level === 1 ? 100 : 200) ? d : null;
    }
    case "square": {
      const r0 = level === 1 ? rng.int(2, 6) : rng.int(5, 15), rl = r0 + rng.int(2, 3);
      return {
        prop: "square",
        cond: incl ? { lo: rng.int((r0 - 1) ** 2 + 1, r0 * r0), hi: rng.int(rl * rl, (rl + 1) ** 2 - 1), incl } : { lo: rng.int((r0 - 1) ** 2, r0 * r0 - 1), hi: rng.int(rl * rl + 1, (rl + 1) ** 2), incl },
      };
    }
    case "prime": {
      const lo = level === 1 ? rng.int(1, 40) : rng.int(30, 150);
      const d: Desc = { prop: "prime", cond: { lo, hi: lo + rng.int(8, level === 1 ? 20 : 30), incl } };
      const n = members(d)!.length;
      return valid(d) && n >= 3 && n <= 6 ? d : null;
    }
    case "divisor": {
      const k = level === 1 ? rng.int(10, 60) : rng.int(60, 200);
      const n = members({ prop: "divisor", k })!.length;
      return n >= (level === 1 ? 4 : 6) && n <= (level === 1 ? 8 : 10) ? { prop: "divisor", k } : null;
    }
    case "digit": {
      const k = DIGITS_SAMPLE(rng);
      return k === null ? null : { prop: "digit", k };
    }
    case "infinite": {
      const p = rng.pick(["nat", "even", "odd", "multiple"] as const);
      const k = p === "multiple" ? rng.int(3, 12) : undefined;
      return { prop: p, ...(k !== undefined && { k }), cond: { lo: rng.int(5, 60), incl: rng.chance(0.5) } };
    }
  }
}

/** Plausible wrong descriptions of the same set, each tagged with the mistake. */
function mutations(d: Desc): { d: Desc; errorType: string }[] {
  const out: { d: Desc; errorType: string }[] = [];
  const add = (nd: Desc, errorType: string) => valid(nd) && out.push({ d: nd, errorType });
  const c = d.cond;
  const step = d.prop === "even" || d.prop === "odd" ? 2 : d.prop === "multiple" ? d.k! : 1;
  if (c && !c.plus && c.lo !== undefined && c.hi !== undefined) {
    add({ ...d, cond: { ...c, incl: !c.incl } }, "set-boundary");
    add({ ...d, cond: { ...c, lo: c.lo + step } }, "set-boundary");
    add({ ...d, cond: { ...c, hi: c.hi - step } }, "set-boundary");
    add({ ...d, cond: { ...c, hi: c.hi + step } }, "set-boundary");
    add({ ...d, cond: { lo: c.lo, incl: c.incl } }, "set-finite-infinite");
  }
  if (c && infinite(d)) {
    const els = firstMembers(d, 4);
    add({ ...d, cond: { ...c, hi: els[3]! + (c.incl ? 0 : 1) } }, "set-finite-infinite");
    add({ ...d, cond: { ...c, lo: c.lo! + step } }, "set-boundary");
  }
  switch (d.prop) {
    case "nat":
      add({ ...d, prop: "even" }, "set-property");
      add({ ...d, prop: "odd" }, "set-property");
      break;
    case "even":
    case "odd":
      add({ ...d, prop: d.prop === "even" ? "odd" : "even" }, "set-property");
      add({ ...d, prop: "nat" }, "set-property");
      break;
    case "multiple":
      add({ ...d, k: d.k! + 1 }, "set-property");
      if (d.k! > 2) add({ ...d, k: d.k! - 1 }, "set-property");
      add({ ...d, k: 2 * d.k! }, "set-property");
      if (!infinite(d)) add({ prop: "divisor", k: members(d)!.at(-1)! }, "set-multiple-divisor");
      break;
    case "square":
      add({ ...d, prop: "nat" }, "set-property");
      add({ ...d, prop: "odd" }, "set-property");
      break;
    case "prime":
      add({ ...d, prop: "odd" }, "set-prime-odd");
      break;
    case "divisor":
      add({ prop: "multiple", k: d.k!, cond: { lo: d.k!, hi: 4 * d.k!, incl: true } }, "set-multiple-divisor");
      add({ prop: "divisor", k: 2 * d.k! }, "set-property");
      add({ prop: "nat", cond: { lo: 1, hi: Math.ceil(d.k! / 2), incl: true } }, "set-property");
      break;
    case "digit": {
      // All the numbers from the smallest digit to the largest; or the digits of the number with a repeated digit
      // read as another one.
      const els = members(d)!;
      add({ prop: "nat", cond: { lo: els[0]!, hi: els.at(-1)!, incl: true } }, "set-property");
      if (els[0]! > 0) add({ prop: "nat", cond: { lo: els[0]!, hi: els.at(-1)! } }, "set-boundary");
      const s = String(d.k);
      const i = [...s].findIndex((ch, j) => s.indexOf(ch) !== j);
      const fresh = [1, 2, 3, 4, 5, 6, 7, 8, 9].find((x) => !els.includes(x));
      if (i > 0 && fresh !== undefined) add({ prop: "digit", k: Number(s.slice(0, i) + fresh + s.slice(i + 1)) }, "set-digit-misread");
      break;
    }
  }
  return out;
}

/** `count` mutations with sets that differ from the target and from each other, different mistakes first. */
function pickWrong(rng: Rng, d: Desc, count: number, keep: (m: Desc) => boolean = () => true): { d: Desc; errorType: string }[] | null {
  const target = setKey(d);
  const keys = new Set([target]);
  const out: { d: Desc; errorType: string }[] = [];
  const all = rng.shuffle(mutations(d)).filter((m) => keep(m.d) && (infinite(m.d) || members(m.d)!.length <= 400));
  for (const pass of [0, 1])
    for (const m of all) {
      if (out.length >= count || (pass === 0 && out.some((o) => o.errorType === m.errorType))) continue;
      const key = setKey(m.d);
      if (keys.has(key) || key === "") continue;
      keys.add(key);
      out.push(m);
    }
  return out.length === count ? out : null;
}

const hintsFor = (general: string, errorTypes: (string | undefined)[]): InstanceBody["hints"] => {
  const hints: InstanceBody["hints"] = { general: { key: general } };
  for (const e of errorTypes) if (e) hints[e] = { key: `hint.${e}` };
  return hints;
};

const DESCRIBE_DESC =
  "Level 0: consecutive, even or odd numbers between strict bounds; level 1: multiples, perfect squares, primes, divisors, and bounds with ≤; level 2: larger numbers, the digits of a number, and infinite sets.";

// ---------------------------------------------------------------------------------------------
// sets.extension-to-comprehension

export const setExtensionToComprehension = defineExercise({
  id: "sets.extension-to-comprehension",
  topic: "sets.notation",
  tags: ["sets", "set-notation", "comprehension"],
  curriculum: ["CO.MEN.6.PNS"],
  description: `A set is given by extension; pick its description by comprehension. ${DESCRIBE_DESC} Wrong options move a bound or confuse < with ≤, change the property (even and odd, multiple and divisor, prime and odd), or drop the upper bound.`,
  levels: 3,
  formats: ["choice", "true-false"],
  generate({ rng, level }) {
    const d = describeTarget(rng, level);
    if (!d || !valid(d)) return null;
    const ext = extension(d);
    if (ext.elements.length < 3) return null;
    const wrong = pickWrong(rng, d, 3);
    if (!wrong) return null;
    const item = descItem(d);
    const distractors: Distractor[] = wrong.map((w) => ({ ...descItem(w.d), errorType: w.errorType }));
    return {
      prompt: variant(rng, "set.e2c", 3),
      math: `A = ${ext.math}`,
      params: { kind: d.prop, elements: ext.elements, infinite: ext.infinite },
      answer: { kind: "keyword", accepted: [item.display], display: item.display, displayMessage: item.displayMessage },
      distractors,
      hints: hintsFor("hint.set.describe", distractors.map((x) => x.errorType)),
      solution: [
        { message: { key: ext.infinite ? "set.step.pattern.infinite" : "set.step.pattern" }, math: `A = ${ext.math}` },
        { message: { key: `set.step.desc.${d.prop}`, params: descParams(d) } },
      ],
    };
  },
});

// ---------------------------------------------------------------------------------------------
// sets.comprehension-to-extension

export const setComprehensionToExtension = defineExercise({
  id: "sets.comprehension-to-extension",
  topic: "sets.notation",
  tags: ["sets", "set-notation", "extension"],
  curriculum: ["CO.MEN.6.PNS"],
  description: `A set is given by comprehension; write it by extension (pick the right listing) or tick the numbers that belong to it. ${DESCRIBE_DESC} Wrong options are the elements of a nearby description: a bound moved or included, another property, no upper bound.`,
  levels: 3,
  formats: ["choice", "true-false", "multi-select"],
  generate({ rng, level, format }) {
    const d = describeTarget(rng, level);
    if (!d || !valid(d)) return null;
    const ext = extension(d);
    if (ext.elements.length < 3) return null;
    const params = descParams(d);
    const solution: SolutionStep[] = [
      { message: { key: `set.step.find.${d.prop}`, params } },
      { message: { key: ext.infinite ? "set.step.list.infinite" : "set.step.list" }, math: `A = ${ext.math}` },
    ];

    if (format === "multi-select") {
      const target = new Set(firstMembers(d, 40));
      const pool = firstMembers(d, 8);
      const right = rng.shuffle(pool).slice(0, rng.int(2, Math.min(4, pool.length)));
      const wrongs: { x: number; errorType: string }[] = [];
      for (const m of rng.shuffle(mutations(d))) {
        const extra = firstMembers(m.d, 12).filter((x) => !target.has(x) && x <= Math.max(...pool) + 3 * (d.k ?? 2) && !wrongs.some((w) => w.x === x));
        if (extra.length) wrongs.push({ x: rng.pick(extra), errorType: m.errorType });
      }
      if (wrongs.length < 2) return null;
      const chosen = wrongs.slice(0, Math.min(wrongs.length, rng.int(2, 4)));
      const options: SelectOption[] = rng.shuffle([...right.map((x) => ({ x, ok: true, e: "" })), ...chosen.map((w) => ({ x: w.x, ok: false, e: w.errorType }))]).map((o) => ({
        display: String(o.x),
        correct: o.ok,
        ...(!o.ok && { errorType: o.e }),
      }));
      return {
        prompt: variant(rng, `set.c2e.select.${d.prop}`, 3, params),
        params: { kind: d.prop, numbers: options.map((o) => Number(o.display)) },
        answer: { kind: "select", options },
        distractors: [],
        hints: hintsFor("hint.set.describe", options.map((o) => o.errorType)),
        solution,
      };
    }

    const wrong = pickWrong(rng, d, 3, (m) => firstMembers(m, 1).length > 0 && (infinite(m) || members(m)!.length <= 12));
    if (!wrong || (!ext.infinite && ext.elements.length > 12)) return null;
    const distractors: Distractor[] = [];
    for (const w of wrong) {
      const e = extension(w.d);
      if (e.display === ext.display || distractors.some((x) => x.display === e.display)) return null;
      distractors.push({ display: e.display, math: e.math, errorType: w.errorType });
    }
    return {
      prompt: variant(rng, `set.c2e.choice.${d.prop}`, 3, params),
      params: { kind: d.prop, elements: ext.elements, infinite: ext.infinite },
      answer: { kind: "expression", canonical: ext.display, display: ext.display, math: ext.math, equivalence: "normalized-string" },
      distractors,
      hints: hintsFor("hint.set.describe", distractors.map((x) => x.errorType)),
      solution,
    };
  },
});

// ---------------------------------------------------------------------------------------------
// sets.cardinality: empty, unit, finite and infinite sets

const CLASSES: SetClass[] = ["empty", "unit", "finite", "infinite"];

/** Consecutive primes p < q with no prime between them and q − p ≥ 4, from `from` on. */
function primeGap(rng: Rng, from: number, to: number): [number, number] | null {
  for (let t = 0; t < 20; t++) {
    let p = rng.int(from, to);
    while (!isPrime(p)) p++;
    let q = p + 1;
    while (!isPrime(q)) q++;
    if (q - p >= 4) return [p, q];
  }
  return null;
}

/** A description of the given class, per level; level 0 is direct, higher levels hide the class behind the property. */
function classSample(rng: Rng, cls: SetClass, level: number): Desc | null {
  const incl = rng.chance(0.5);
  const pick = <T>(xs: readonly T[]) => rng.pick(xs);
  switch (cls) {
    case "empty": {
      const how = level === 0 ? pick(["between", "plus"] as const) : pick(["prime", "square", "multiple", ...(level === 2 ? (["between"] as const) : [])] as const);
      if (how === "between") {
        const lo = level === 0 ? rng.int(3, 50) : rng.int(100, 999);
        return { prop: "nat", cond: { lo, hi: lo + 1 } };
      }
      if (how === "plus") {
        const b = rng.int(2, 15);
        return { prop: "nat", cond: { plus: [b + rng.int(1, 9), b] } };
      }
      if (how === "prime") {
        const g = primeGap(rng, level === 1 ? 20 : 80, level === 1 ? 70 : 400);
        return g && (incl ? { prop: "prime", cond: { lo: g[0] + 1, hi: g[1] - 1, incl } } : { prop: "prime", cond: { lo: g[0], hi: g[1] } });
      }
      if (how === "square") {
        const r = level === 1 ? rng.int(3, 9) : rng.int(10, 30);
        return incl ? { prop: "square", cond: { lo: r * r + 1, hi: (r + 1) ** 2 - 1, incl } } : { prop: "square", cond: { lo: r * r, hi: (r + 1) ** 2 } };
      }
      const k = level === 1 ? rng.int(6, 12) : rng.int(12, 25), m = rng.int(3, 15);
      return incl ? { prop: "multiple", k, cond: { lo: k * m + 1, hi: k * (m + 1) - 1, incl } } : { prop: "multiple", k, cond: { lo: k * m, hi: k * (m + 1) } };
    }
    case "unit": {
      const how = level === 0 ? "plus" : pick(level === 1 ? (["evenprime", "square", "multiple"] as const) : (["digit", "divisor-one", "prime", "square", "multiple"] as const));
      if (how === "plus") {
        const a = rng.int(2, 20);
        return { prop: "nat", cond: { plus: [a, a + rng.int(1, 20)] } };
      }
      if (how === "evenprime") return { prop: "evenprime" };
      if (how === "digit") return { prop: "digit", k: Number(String(rng.int(1, 9)).repeat(rng.int(3, 5))) };
      if (how === "divisor-one") return { prop: "divisor", k: 1 };
      if (how === "square") {
        const r = level === 1 ? rng.int(3, 9) : rng.int(10, 30);
        return incl ? { prop: "square", cond: { lo: rng.int((r - 1) ** 2 + 1, r * r), hi: rng.int(r * r, (r + 1) ** 2 - 1), incl } } : { prop: "square", cond: { lo: rng.int((r - 1) ** 2, r * r - 1), hi: rng.int(r * r + 1, (r + 1) ** 2) } };
      }
      if (how === "multiple") {
        const k = rng.int(5, level === 1 ? 12 : 25), m = rng.int(2, 12);
        return incl ? { prop: "multiple", k, cond: { lo: k * (m - 1) + 1 + rng.int(0, k - 2), hi: k * m + rng.int(0, k - 1), incl } } : { prop: "multiple", k, cond: { lo: k * (m - 1) + rng.int(0, k - 1), hi: k * m + rng.int(1, k), incl } };
      }
      // A prime alone between two others' gaps: p with no prime in (p − 4, p) nor (p, p + 4).
      for (let t = 0; t < 20; t++) {
        const p = rng.int(50, 400);
        if (!isPrime(p)) continue;
        const d: Desc = { prop: "prime", cond: { lo: p - rng.int(1, 3), hi: p + rng.int(1, 3) } };
        if (members(d)!.length === 1) return d;
      }
      return null;
    }
    case "finite": {
      const how = level === 0 ? pick(["nat", "even", "odd"] as const) : pick(level === 1 ? (["divisor", "prime-below", "multiple"] as const) : (["big", "digit", "prime-below", "multiple"] as const));
      if (how === "nat" || how === "even" || how === "odd") {
        const lo = rng.int(1, 30);
        return { prop: how, cond: { lo, hi: lo + rng.int(5, 12) } };
      }
      if (how === "divisor") return { prop: "divisor", k: rng.int(6, 60) };
      if (how === "prime-below") return { prop: "prime", cond: { hi: level === 1 ? rng.int(10, 40) : rng.int(100, 999), incl } };
      if (how === "multiple") {
        const k = rng.int(3, 15), lo = rng.int(1, 100);
        return { prop: "multiple", k, cond: { lo, hi: lo + k * rng.int(3, level === 1 ? 6 : 60), incl } };
      }
      if (how === "digit") {
        const k = DIGITS_SAMPLE(rng);
        return k === null ? null : { prop: "digit", k };
      }
      return { prop: rng.pick(["nat", "even", "odd"] as const), cond: { lo: rng.int(1, 9), hi: 1000 * rng.int(1, 9), incl } };
    }
    case "infinite": {
      const prop = level === 0 ? pick(["nat", "even", "odd"] as const) : level === 1 ? pick(["multiple", "square", "odd"] as const) : pick(["prime", "square", "multiple"] as const);
      const lo = level === 2 ? rng.int(100, 9999) : rng.int(3, 60);
      return { prop, ...(prop === "multiple" && { k: rng.int(3, 15) }), cond: { lo, incl } };
    }
  }
}

export const setCardinality = defineExercise({
  id: "sets.cardinality",
  topic: "sets.notation",
  tags: ["sets", "empty-set", "unit-set", "finite-set", "infinite-set"],
  curriculum: ["CO.MEN.6.PNS"],
  description:
    "Kinds of sets by their number of elements: empty, unit (one element), finite with more than one element, infinite. Match four sets to their kind, or tick every set of one kind. Level 0: the kind shows directly (7 < x < 8, x + 3 = 8, x > 5); level 1: it depends on the property (no prime or square between the bounds, the even prime, the primes below 30); level 2: traps (the digits of 7777, the divisors of 1, numbers up to 9000 are still finite, primes above 1000 are infinite).",
  levels: 3,
  formats: ["match", "multi-select"],
  generate({ rng, level, format }) {
    const sample = (cls: SetClass) => {
      const d = classSample(rng, cls, level);
      return d && valid(d) && classOf(d) === cls ? d : null;
    };
    if (format === "match") {
      const descs = CLASSES.map(sample);
      if (descs.some((d) => !d)) return null;
      let order = rng.shuffle([0, 1, 2, 3]);
      if (order.every((c, i) => c === i)) order = [1, 0, 2, 3];
      return {
        prompt: variant(rng, "set.class.match", 3),
        params: { kind: "match", sets: order.map((c) => descItem(descs[c]!).display), classes: order.map((c) => CLASSES[c]!) },
        answer: {
          kind: "match",
          left: order.map((c) => descItem(descs[c]!)),
          right: CLASSES.map((c) => ({ display: c, displayMessage: { key: `set.class.${c}` } })),
          pairs: order,
        },
        distractors: [],
        hints: { general: { key: "hint.set.class" } },
        solution: order.map((c) => ({ message: { key: `set.step.class.${descs[c]!.prop}`, params: { ...descParams(descs[c]!), cls: CLASSES[c]! } } })),
      };
    }
    const kind = rng.pick(["empty", "unit", "infinite"] as const);
    const right = rng.int(2, 3), total = level === 0 ? 5 : 6;
    const picked: { d: Desc; cls: SetClass }[] = [];
    const seen = new Set<string>();
    const others = CLASSES.filter((c) => c !== kind);
    for (let t = 0; t < 60 && picked.length < total; t++) {
      const cls = picked.length < right ? kind : others[(picked.length - right) % others.length]!;
      const d = sample(cls);
      if (!d) continue;
      const key = JSON.stringify(descItem(d).displayMessage);
      if (seen.has(key)) continue;
      seen.add(key);
      picked.push({ d, cls });
    }
    if (picked.length < total) return null;
    const options: SelectOption[] = rng.shuffle(picked).map((p) => ({ ...descItem(p.d), correct: p.cls === kind, ...(p.cls !== kind && { errorType: `set-is-${p.cls}` }) }));
    return {
      prompt: variant(rng, `set.class.select.${kind}`, 3),
      params: { kind, sets: options.map((o) => o.display) },
      answer: { kind: "select", options },
      distractors: [],
      hints: hintsFor("hint.set.class", options.map((o) => o.errorType)),
      solution: [{ message: { key: `set.step.which.${kind}` } }],
    };
  },
});

// ---------------------------------------------------------------------------------------------
// Sets by extension: membership, inclusion, operations

type Named = Record<string, number[]>;
const sortNum = (xs: Iterable<number>) => [...new Set(xs)].sort((a, b) => a - b);
/** n distinct numbers from [lo, hi], sorted. */
function someOf(rng: Rng, n: number, lo: number, hi: number): number[] {
  return sortNum(rng.shuffle(Array.from({ length: hi - lo + 1 }, (_, i) => lo + i)).slice(0, n));
}
const setsMath = (sets: Named) =>
  Object.entries(sets)
    .map(([name, xs]) => `${name} = ${listed(xs).math}`)
    .join(",\\quad ");

// ---- sets.membership

type Stmt = { display: string; math: string; correct: boolean; errorType?: string };

const SET_OPS = {
  "∪": { tex: "\\cup", f: (a: Set<number>, b: Set<number>, x: number) => a.has(x) || b.has(x) },
  "∩": { tex: "\\cap", f: (a: Set<number>, b: Set<number>, x: number) => a.has(x) && b.has(x) },
  "−": { tex: "-", f: (a: Set<number>, b: Set<number>, x: number) => a.has(x) && !b.has(x) },
} as const;

export const setMembership = defineExercise({
  id: "sets.membership",
  topic: "sets.relations",
  tags: ["sets", "membership", "element-of"],
  curriculum: ["CO.MEN.6.PNS"],
  description:
    "Membership: tick every true statement x ∈ A or x ∉ A. Level 0: one set; level 1: two sets, with elements of one asked about the other; level 2: the union, intersection and difference of two sets, and the difference between an element (3 ∈ A) and a subset ({3} ⊂ A, never {3} ∈ A).",
  levels: 3,
  formats: ["multi-select"],
  generate({ rng, level }) {
    const A = someOf(rng, rng.int(5, 7), 1, level === 0 ? 30 : 50);
    const sets: Named = { A };
    if (level > 0) {
      const shared = rng.shuffle(A).slice(0, rng.int(2, 3));
      const B = sortNum([...shared, ...someOf(rng, rng.int(3, 4), 1, 50)]);
      if (B.length < 4 || B.length === A.length) return null;
      sets.B = B;
    }
    const sA = new Set(A), sB = new Set(sets.B ?? []);
    const universe = sortNum([...A, ...(sets.B ?? []), ...someOf(rng, 4, 1, level === 0 ? 30 : 50)]);
    const total = level === 0 ? 5 : 6;
    const stmts: Stmt[] = [];
    const add = (s: Stmt) => !stmts.some((t) => t.display === s.display) && stmts.push(s);
    for (let t = 0; t < 80 && stmts.length < total; t++) {
      const x = rng.pick(universe);
      const neg = rng.chance(0.4);
      const sym = neg ? "∉" : "∈", tex = neg ? "\\notin" : "\\in";
      // Level 2: mostly operations, and at most one statement of each kind about {x}.
      const roll = level === 0 ? 0 : level === 1 ? rng.int(0, 1) : [0, 2, 2, 2, 3][rng.int(0, 4)]!;
      if (roll <= 1) {
        const name = roll === 0 || level === 0 ? "A" : "B";
        const inSet = (name === "A" ? sA : sB).has(x), inOther = (name === "A" ? sB : sA).has(x);
        const truth = neg ? !inSet : inSet;
        add({
          display: `${x} ${sym} ${name}`,
          math: `${x} ${tex} ${name}`,
          correct: truth,
          ...(!truth && { errorType: neg ? "set-is-member" : level > 0 && inOther ? "set-other-set" : "set-not-member" }),
        });
      } else if (roll === 2) {
        const op = rng.pick(Object.keys(SET_OPS) as (keyof typeof SET_OPS)[]);
        const inIt = SET_OPS[op].f(sA, sB, x);
        const truth = neg ? !inIt : inIt;
        const err = op === "∪" ? "set-union" : op === "∩" ? "set-intersection" : "set-difference";
        add({ display: `${x} ${sym} A ${op} B`, math: `${x} ${tex} A ${SET_OPS[op].tex} B`, correct: truth, ...(!truth && { errorType: err }) });
      } else {
        // {x} ⊂ A is true when x ∈ A; {x} ∈ A is never true (the elements of A are numbers, not sets).
        const asElement = rng.chance(0.5);
        if (stmts.some((t) => t.display.startsWith("{") && t.display.includes(asElement ? "∈" : "⊂"))) continue;
        if (asElement) add({ display: `{${x}} ∈ A`, math: `\\{${x}\\} \\in A`, correct: false, errorType: "set-element-vs-subset" });
        else add({ display: `{${x}} ⊂ A`, math: `\\{${x}\\} \\subset A`, correct: sA.has(x), ...(!sA.has(x) && { errorType: "set-not-member" }) });
      }
    }
    const right = stmts.filter((s) => s.correct).length;
    if (stmts.length < total || right < 2 || right > total - 2) return null;
    if (level === 2 && (stmts.filter((s) => s.display.includes(" B")).length < 2 || !stmts.some((s) => s.display.startsWith("{")))) return null;
    const options: SelectOption[] = stmts.map((s) => ({ display: s.display, math: s.math, correct: s.correct, ...(s.errorType && { errorType: s.errorType }) }));
    return {
      prompt: variant(rng, "set.member.select", 3),
      math: setsMath(sets),
      params: { sets },
      answer: { kind: "select", options },
      distractors: [],
      hints: hintsFor("hint.set.member", options.map((o) => o.errorType)),
      solution: [
        { message: { key: "set.step.member" } },
        ...options.map((o) => ({ message: { key: o.correct ? "set.step.true" : "set.step.false" }, math: o.math! })),
      ],
    };
  },
});

// ---- sets.inclusion

const isSubset = (x: number[], y: number[]) => x.every((v) => y.includes(v));

export const setInclusion = defineExercise({
  id: "sets.inclusion",
  topic: "sets.relations",
  tags: ["sets", "subset", "inclusion"],
  curriculum: ["CO.MEN.6.PNS"],
  description:
    "Inclusion: tick every true statement X ⊂ Y or X ⊄ Y, for sets given by extension (⊂ means subset; no two sets are equal). Level 0: three sets, one inside another; level 1: four sets, a chain C ⊂ A and D ⊂ C, overlapping and disjoint sets; level 2: also the empty set, which is a subset of every set. Wrong statements reverse an inclusion, take sets that only share some elements, or deny that ∅ is a subset.",
  levels: 3,
  formats: ["multi-select"],
  generate({ rng, level }) {
    const hi = level === 0 ? 20 : 40;
    const A = someOf(rng, rng.int(6, 8), 1, hi);
    const C = sortNum(rng.shuffle(A).slice(0, rng.int(2, 4)));
    const outside = Array.from({ length: hi }, (_, i) => i + 1).filter((x) => !A.includes(x));
    const B = sortNum([...rng.shuffle(A).slice(0, rng.int(1, 3)), ...rng.shuffle(outside).slice(0, rng.int(2, 3))]);
    const sets: Named = { A, B, C };
    if (level > 0) sets.D = rng.chance(0.6) ? sortNum(rng.shuffle(C).slice(0, C.length - 1)) : sortNum(rng.shuffle(outside.filter((x) => !B.includes(x))).slice(0, 2));
    const names = Object.keys(sets);
    const lists = Object.values(sets).map((s) => s.join(","));
    if (new Set(lists).size !== lists.length || sets.D?.length === 0) return null;
    const stmts: Stmt[] = [];
    const add = (s: Stmt) => !stmts.some((t) => t.display === s.display) && stmts.push(s);
    const total = level === 0 ? 5 : 6;
    if (level === 2) {
      const X = rng.pick(names), neg = rng.chance(0.5);
      add({ display: `∅ ${neg ? "⊄" : "⊂"} ${X}`, math: `\\varnothing ${neg ? "\\not\\subset" : "\\subset"} ${X}`, correct: !neg, ...(neg && { errorType: "set-empty-subset" }) });
    }
    for (let t = 0; t < 80 && stmts.length < total; t++) {
      const [X, Y] = rng.shuffle(names).slice(0, 2) as [string, string];
      const sub = isSubset(sets[X]!, sets[Y]!);
      // Lean on the pairs that teach something: real inclusions and their reversals.
      if (!sub && !isSubset(sets[Y]!, sets[X]!) && rng.chance(0.4)) continue;
      const neg = rng.chance(0.35);
      const truth = neg ? !sub : sub;
      const shares = sets[X]!.some((v) => sets[Y]!.includes(v));
      const errorType = neg ? "set-subset-missed" : isSubset(sets[Y]!, sets[X]!) ? "set-subset-reversed" : shares ? "set-subset-partial" : "set-subset-disjoint";
      add({ display: `${X} ${neg ? "⊄" : "⊂"} ${Y}`, math: `${X} ${neg ? "\\not\\subset" : "\\subset"} ${Y}`, correct: truth, ...(!truth && { errorType }) });
    }
    const right = stmts.filter((s) => s.correct).length;
    if (stmts.length < total || right < 2 || right > total - 2) return null;
    const options: SelectOption[] = rng.shuffle(stmts).map((s) => ({ display: s.display, math: s.math, correct: s.correct, ...(s.errorType && { errorType: s.errorType }) }));
    return {
      prompt: variant(rng, "set.subset.select", 3),
      math: setsMath(sets),
      params: { sets },
      answer: { kind: "select", options },
      distractors: [],
      hints: hintsFor("hint.set.subset", options.map((o) => o.errorType)),
      solution: [
        { message: { key: "set.step.subset" } },
        ...options.map((o) => ({ message: { key: o.correct ? "set.step.true" : "set.step.false" }, math: o.math! })),
      ],
    };
  },
});

// ---- sets.operations

/** An operation on named sets: a set name, a complement (in U), or a binary operation. */
type Op = string | { c: Op } | { op: "∪" | "∩" | "−" | "Δ"; a: Op; b: Op };

const OP_TEX: Record<string, string> = { "∪": "\\cup", "∩": "\\cap", "−": "-", "Δ": "\\triangle" };
function opText(e: Op, top = true): string {
  if (typeof e === "string") return e;
  if ("c" in e) return typeof e.c === "string" ? `${e.c}′` : `(${opText(e.c)})′`;
  const s = `${opText(e.a, false)} ${e.op} ${opText(e.b, false)}`;
  return top ? s : `(${s})`;
}
function opTex(e: Op, top = true): string {
  if (typeof e === "string") return e;
  if ("c" in e) return typeof e.c === "string" ? `${e.c}'` : `(${opTex(e.c)})'`;
  const s = `${opTex(e.a, false)} ${OP_TEX[e.op]} ${opTex(e.b, false)}`;
  return top ? s : `\\left(${s}\\right)`;
}
function evalOp(e: Op, sets: Named): number[] {
  if (typeof e === "string") return sets[e]!;
  if ("c" in e) {
    const inner = evalOp(e.c, sets);
    return sets.U!.filter((x) => !inner.includes(x));
  }
  const a = evalOp(e.a, sets), b = evalOp(e.b, sets);
  switch (e.op) {
    case "∪":
      return sortNum([...a, ...b]);
    case "∩":
      return a.filter((x) => b.includes(x));
    case "−":
      return a.filter((x) => !b.includes(x));
    case "Δ":
      return sortNum([...a.filter((x) => !b.includes(x)), ...b.filter((x) => !a.includes(x))]);
  }
}

/** The operation asked at each level, with its kind. */
function opFor(rng: Rng, level: number): { e: Op; kind: string } {
  const bin = (op: "∪" | "∩" | "−" | "Δ", a: Op, b: Op): Op => ({ op, a, b });
  switch (level) {
    case 0:
      return rng.chance(0.5) ? { e: bin("∪", "A", "B"), kind: "union" } : { e: bin("∩", "A", "B"), kind: "intersection" };
    case 1:
      return rng.chance(0.6) ? { e: rng.chance(0.5) ? bin("−", "A", "B") : bin("−", "B", "A"), kind: "difference" } : { e: bin(rng.pick(["∪", "∩"] as const), "A", "B"), kind: "union-intersection" };
    case 2:
      return rng.chance(0.6) ? { e: { c: rng.pick(["A", "B"]) }, kind: "complement" } : { e: bin("−", ...(rng.shuffle(["A", "B"]) as [string, string])), kind: "difference" };
    case 3: {
      const [x, y, z] = rng.shuffle(["A", "B", "C"]) as [string, string, string];
      const ops = ["∪", "∩", "−"] as const;
      const o1 = rng.pick(ops), o2 = rng.pick(ops.filter((o) => o !== o1));
      return rng.chance(0.5) ? { e: bin(o2, bin(o1, x, y), z), kind: "two-operations" } : { e: bin(o2, x, bin(o1, y, z)), kind: "two-operations" };
    }
    default: {
      const roll = rng.int(0, 2);
      if (roll === 0) return { e: { c: bin(rng.pick(["∪", "∩"] as const), "A", "B") }, kind: "complement-of-operation" };
      if (roll === 1) return { e: bin(rng.pick(["∪", "∩"] as const), { c: "A" }, "B"), kind: "with-complement" };
      return { e: bin("Δ", "A", "B"), kind: "symmetric-difference" };
    }
  }
}

/** Mistaken readings of an operation, each tagged. */
function opMistakes(e: Op): { e: Op; errorType: string }[] {
  if (typeof e === "string") return [];
  if ("c" in e) {
    const out = [{ e: e.c, errorType: "set-complement-forgot" }];
    if (typeof e.c !== "string" && "op" in e.c && (e.c.op === "∪" || e.c.op === "∩")) out.push({ e: { op: e.c.op, a: { c: e.c.a }, b: { c: e.c.b } }, errorType: "set-complement-distributed" });
    return out;
  }
  const out: { e: Op; errorType: string }[] = [];
  const swap: Record<string, "∪" | "∩"> = { "∪": "∩", "∩": "∪" };
  if (swap[e.op]) out.push({ e: { ...e, op: swap[e.op]! }, errorType: "set-union-intersection" });
  if (e.op === "∪") out.push({ e: { ...e, op: "Δ" }, errorType: "set-union-dropped-common" });
  if (e.op === "−") out.push({ e: { op: "−", a: e.b, b: e.a }, errorType: "set-difference-reversed" }, { e: { op: "∩", a: e.a, b: e.b }, errorType: "set-difference-common" });
  if (e.op === "Δ") out.push({ e: { op: "∪", a: e.a, b: e.b }, errorType: "set-symmetric-union" }, { e: { op: "∩", a: e.a, b: e.b }, errorType: "set-symmetric-intersection" });
  // Grouping: (x o1 y) o2 z read as x o1 (y o2 z), and the other way round.
  if (typeof e.a !== "string" && "op" in e.a) out.push({ e: { op: e.a.op, a: e.a.a, b: { op: e.op, a: e.a.b, b: e.b } }, errorType: "set-grouping" });
  if (typeof e.b !== "string" && "op" in e.b) out.push({ e: { op: e.b.op, a: { op: e.op, a: e.a, b: e.b.a }, b: e.b.b }, errorType: "set-grouping" });
  for (const side of ["a", "b"] as const) for (const m of opMistakes(e[side])) out.push({ e: { ...e, [side]: m.e }, errorType: m.errorType });
  return out;
}

const OPS_LEVELS: { hi: number; size: [number, number] }[] = [
  { hi: 15, size: [3, 6] },
  { hi: 20, size: [4, 7] },
  { hi: 12, size: [3, 6] },
  { hi: 20, size: [4, 7] },
  { hi: 15, size: [4, 7] },
];

export const setOperations = defineExercise({
  id: "sets.operations",
  topic: "sets.operations",
  tags: ["sets", "union", "intersection", "difference", "complement"],
  curriculum: ["CO.MEN.6.PNS"],
  description:
    "Operations with sets given by extension: pick the resulting set, or tick its elements. Level 0: union and intersection; level 1: differences A − B and B − A; level 2: the complement in a universal set U, and differences; level 3: two operations on three sets, with parentheses; level 4: the complement of a union or intersection, A′ ∪ B and A′ ∩ B, and the symmetric difference A Δ B. Wrong options swap ∪ and ∩, reverse a difference, forget a complement or the parentheses.",
  levels: 5,
  formats: ["choice", "true-false", "multi-select"],
  generate({ rng, level, format }) {
    const L = atLevel(OPS_LEVELS, level);
    const U = Array.from({ length: L.hi }, (_, i) => i + 1);
    const names = level === 3 ? ["A", "B", "C"] : ["A", "B"];
    const sets: Named = {};
    if (level === 2 || level === 4) sets.U = U;
    for (const n of names) sets[n] = someOf(rng, rng.int(L.size[0], L.size[1]), 1, L.hi);
    const lists = names.map((n) => sets[n]!.join(","));
    if (new Set(lists).size !== lists.length) return null;
    // Overlapping, but no set inside another: every region of the diagram has something in it.
    for (const x of names) for (const y of names) if (x !== y && (isSubset(sets[x]!, sets[y]!) || !sets[x]!.some((v) => sets[y]!.includes(v)))) return null;
    const { e, kind } = opFor(rng, level);
    const result = evalOp(e, sets);
    if (result.length === 0 || (sets.U && result.length === U.length)) return null;
    if (names.some((n) => sets[n]!.join(",") === result.join(","))) return null;
    const op = opText(e), tex = opTex(e);
    const math = setsMath(sets);
    const mistakes = rng.shuffle(opMistakes(e)).map((m) => ({ ...m, r: evalOp(m.e, sets) }));
    const ans = listed(result);
    const solution: SolutionStep[] = [{ message: { key: `set.op.step.${kind}` } }, { message: { key: "set.op.step.result" }, math: `${tex} = ${ans.math}` }];

    if (format === "multi-select") {
      const pool = sortNum(names.flatMap((n) => sets[n]!));
      // Wrong options: numbers of the sets that are left out first, then other numbers of the range.
      const leftOut = rng.shuffle(pool.filter((x) => !result.includes(x)));
      const others = rng.shuffle(U.filter((x) => !result.includes(x) && !pool.includes(x)));
      const right = rng.shuffle(result).slice(0, Math.min(result.length, rng.int(2, 4)));
      const wrong = [...leftOut, ...others].slice(0, rng.int(2, 4));
      if (wrong.length < 2 || right.length < 1) return null;
      const errOf = (x: number) => mistakes.find((m) => m.r.includes(x))?.errorType ?? "set-extra-element";
      const options: SelectOption[] = sortNum([...right, ...wrong]).map((x) => ({ display: String(x), correct: result.includes(x), ...(!result.includes(x) && { errorType: errOf(x) }) }));
      return {
        prompt: variant(rng, "set.op.select", 3, { op }),
        math,
        params: { kind, op, sets },
        answer: { kind: "select", options },
        distractors: [],
        hints: hintsFor("hint.set.op", options.map((o) => o.errorType)),
        solution,
      };
    }

    const distractors: Distractor[] = [];
    const shown = new Set([ans.display]);
    const consider = (r: number[], errorType: string) => {
      const l = listed(r);
      if (distractors.length >= 3 || shown.has(l.display)) return;
      shown.add(l.display);
      distractors.push({ ...l, errorType });
    };
    for (const pass of [0, 1]) for (const m of mistakes) if (pass === 1 || !distractors.some((d) => d.errorType === m.errorType)) consider(m.r, m.errorType);
    // Slips: one element left out, or one too many.
    const extra = (sets.U ? U : sortNum(names.flatMap((n) => sets[n]!))).filter((x) => !result.includes(x));
    const dropped = rng.pick(result);
    if (result.length > 1) consider(result.filter((x) => x !== dropped), "set-missing-element");
    if (extra.length) consider(sortNum([...result, rng.pick(extra)]), "set-extra-element");
    if (distractors.length < 3 || distractors.filter((d) => !d.errorType.startsWith("set-missing") && !d.errorType.startsWith("set-extra")).length < 1) return null;
    return {
      prompt: variant(rng, "set.op.choice", 3, { op }),
      math,
      params: { kind, op, sets },
      answer: { kind: "expression", canonical: ans.display, display: ans.display, math: ans.math, equivalence: "normalized-string" },
      distractors,
      hints: hintsFor("hint.set.op", distractors.map((d) => d.errorType)),
      solution,
    };
  },
});

// ---------------------------------------------------------------------------------------------
// sets.venn-problems

const VENN_CONTEXTS = ["sports", "languages", "pets"] as const;

/** Regions of a two- or three-set diagram: only, pairs, all, none. */
interface Regions {
  a: number;
  b: number;
  c: number;
  ab: number;
  ac: number;
  bc: number;
  abc: number;
  none: number;
}

const VENN_LEVELS: { three: boolean; region: [number, number]; none: [number, number]; asks: string[] }[] = [
  { three: false, region: [2, 15], none: [0, 8], asks: ["onlyA", "onlyB"] },
  { three: false, region: [3, 25], none: [1, 15], asks: ["neither", "union", "exactlyOne"] },
  { three: false, region: [5, 60], none: [2, 30], asks: ["both", "exactlyOne"] },
  { three: true, region: [2, 15], none: [0, 10], asks: ["onlyA", "neither"] },
  { three: true, region: [2, 25], none: [1, 15], asks: ["exactlyOne", "exactlyTwo", "atLeastTwo"] },
];

export const setVennProblems = defineExercise({
  id: "sets.venn-problems",
  topic: "sets.operations",
  tags: ["sets", "venn-diagram", "word-problems", "inclusion-exclusion"],
  curriculum: ["CO.MEN.6.PNS"],
  description:
    "Surveys solved with a Venn diagram (sports, languages, pets). Level 0: two sets, how many in only one (subtract the overlap); level 1: how many in neither, in at least one, or in exactly one; level 2: the overlap from the total and those in neither, or exactly one, with larger numbers; level 3: three sets with every overlap given, how many in only the first or in none; level 4: three sets, how many in exactly one, exactly two, or at least two. Wrong options forget to subtract or add back an overlap.",
  levels: 5,
  formats: OPEN_FIRST,
  generate({ rng, level }) {
    const L = atLevel(VENN_LEVELS, level);
    const r = (lo = L.region[0]) => rng.int(lo, L.region[1]);
    const g: Regions = L.three
      ? { a: r(), b: r(), c: r(), ab: r(), ac: r(), bc: r(), abc: r(), none: rng.int(L.none[0], L.none[1]) }
      : { a: r(), b: r(), c: 0, ab: r(), ac: 0, bc: 0, abc: 0, none: rng.int(L.none[0], L.none[1]) };
    const nA = g.a + g.ab + g.ac + g.abc, nB = g.b + g.ab + g.bc + g.abc, nC = g.c + g.ac + g.bc + g.abc;
    const iAB = g.ab + g.abc, iAC = g.ac + g.abc, iBC = g.bc + g.abc;
    const total = g.a + g.b + g.c + g.ab + g.ac + g.bc + g.abc + g.none;
    const union = total - g.none;
    const ask = rng.pick(L.asks);
    const ctx = rng.pick(VENN_CONTEXTS);
    let answer: number;
    const cands: Cand[] = [];
    // What the problem states: totals of each set and of each overlap, as in a survey.
    let given: Record<string, number>;
    if (!L.three) {
      given = ask === "both" ? { t: total, a: nA, b: nB, n: g.none } : { t: total, a: nA, b: nB, ab: iAB };
      switch (ask) {
        case "onlyA":
          answer = g.a;
          cands.push(cand(nA, "venn-not-subtracted"), cand(g.b, "venn-other-set"), cand(nA + iAB, "venn-added-overlap"), cand(total - nA, "venn-complement"));
          break;
        case "onlyB":
          answer = g.b;
          cands.push(cand(nB, "venn-not-subtracted"), cand(g.a, "venn-other-set"), cand(nB + iAB, "venn-added-overlap"), cand(total - nB, "venn-complement"));
          break;
        case "neither":
          answer = g.none;
          cands.push(cand(total - nA - nB, "venn-double-subtracted"), cand(union, "venn-union-not-none"), cand(total - nA - nB + 2 * iAB, "venn-overlap-twice"));
          break;
        case "union":
          answer = union;
          cands.push(cand(nA + nB, "venn-overlap-counted-twice"), cand(nA + nB - 2 * iAB, "venn-overlap-removed"), cand(g.none, "venn-union-not-none"));
          break;
        case "exactlyOne":
          answer = g.a + g.b;
          cands.push(cand(nA + nB - iAB, "venn-union-not-exactly"), cand(nA + nB, "venn-overlap-counted-twice"), cand(total - iAB, "venn-forgot-none"));
          break;
        default: // both, from the total and those in neither
          answer = iAB;
          cands.push(cand(nA + nB - total, "venn-forgot-none"), cand(total - g.none, "venn-union-not-none"), cand(nA + nB - g.none, "venn-overlap-sign"));
      }
    } else {
      given = { t: total, a: nA, b: nB, c: nC, ab: iAB, ac: iAC, bc: iBC, abc: g.abc };
      const pairs = iAB + iAC + iBC;
      switch (ask) {
        case "onlyA":
          answer = g.a;
          cands.push(cand(nA - iAB - iAC, "venn-not-added-back"), cand(nA - iAB - iAC - g.abc, "venn-triple-subtracted"), cand(nA, "venn-not-subtracted"));
          break;
        case "neither":
          answer = g.none;
          cands.push(cand(total - (nA + nB + nC - pairs), "venn-not-added-back"), cand(total - nA - nB - nC + pairs + 2 * g.abc, "venn-triple-subtracted"), cand(total - nA - nB - nC, "venn-double-subtracted"), cand(union, "venn-union-not-none"));
          break;
        case "exactlyOne":
          answer = g.a + g.b + g.c;
          cands.push(cand(nA + nB + nC - pairs + g.abc, "venn-union-not-exactly"), cand(nA + nB + nC - 2 * pairs, "venn-not-added-back"), cand(nA + nB + nC - pairs, "venn-overlap-removed"));
          break;
        case "exactlyTwo":
          answer = g.ab + g.ac + g.bc;
          cands.push(cand(pairs, "venn-not-subtracted"), cand(pairs - g.abc, "venn-triple-once"), cand(pairs + g.abc, "venn-added-overlap"));
          break;
        default: // at least two
          answer = g.ab + g.ac + g.bc + g.abc;
          cands.push(cand(pairs, "venn-not-subtracted"), cand(pairs - 3 * g.abc, "venn-triple-subtracted"), cand(g.ab + g.ac + g.bc, "venn-exactly-not-at-least"));
      }
    }
    // Never an answer the problem already states, nor 0 or 1.
    if (answer <= 1 || Object.values(given).includes(answer)) return null;
    const key = `venn${L.three ? 3 : 2}.${ctx}.${ask}`;
    const solution: SolutionStep[] = L.three
      ? [
          { message: { key: "venn.step.center", params: { abc: g.abc } } },
          { message: { key: "venn.step.pairs3", params: { ab: g.ab, ac: g.ac, bc: g.bc } } },
          { message: { key: "venn.step.only3", params: { a: g.a, b: g.b, c: g.c } } },
          { message: { key: "venn.step.none", params: { n: g.none } } },
          { message: { key: `venn.step.ask.${ask}`, params: { x: answer } } },
        ]
      : [
          { message: { key: ask === "both" ? "venn.step.both-from-total" : "venn.step.overlap", params: { ab: iAB, t: total, n: g.none, u: union, sa: nA, sb: nB } } },
          { message: { key: "venn.step.only2", params: { a: g.a, b: g.b } } },
          { message: { key: "venn.step.none", params: { n: g.none } } },
          { message: { key: `venn.step.ask.${ask}`, params: { x: answer } } },
        ];
    return finish(rng, {
      prompt: { key, params: given },
      params: { kind: ask, context: ctx, three: L.three, given },
      answer: rat(answer),
      fmt: "frac",
      candidates: cands,
      pick: { keep: (v) => v.den === 1 && v.num > 0 },
      solution,
      hint: L.three ? "hint.venn3" : "hint.venn2",
      minModelled: 2,
    });
  },
});

export const sets = [setExtensionToComprehension, setComprehensionToExtension, setCardinality, setMembership, setInclusion, setOperations, setVennProblems];
