/**
 * Grouping signs with natural numbers (grade 6): the same numbers and operations give different results depending on
 * where the parentheses go. The student picks the grouping that gives a result, finds the largest result one pair of
 * parentheses can give, or pairs groupings with their results.
 *
 * Every grouping of a drawn expression gives natural numbers all the way: no negative differences and only exact
 * divisions, so whatever grouping the student tries can be worked out.
 */
import { defineExercise } from "@exammaker/core";
import type { Distractor, InstanceBody, Rng, SolutionStep } from "@exammaker/core";
import { cand, finish, R, variant } from "@exammaker/kit-math/kit";

export type Op = "+" | "-" | "*" | "/";
/** A group spans the numbers i..j (inclusive). Groups are nested or disjoint. */
export type Span = [number, number];

const OP_TEXT: Record<Op, string> = { "+": " + ", "-": " − ", "*": " × ", "/": " ÷ " };
const OP_TEX: Record<Op, string> = { "+": "+", "-": "-", "*": "\\times ", "/": "\\div " };

const inside = (a: Span, b: Span) => b[0] <= a[0] && a[1] <= b[1] && (a[0] !== b[0] || a[1] !== b[1]);

/** Natural-number value of nums[i..j] with the groups inside it, or null (negative, inexact or by zero). */
export function evaluate(nums: number[], ops: Op[], groups: Span[], i = 0, j = nums.length - 1): number | null {
  const range: Span = [i, j];
  const inner = groups.filter((g) => inside(g, range));
  const top = inner.filter((g) => !inner.some((h) => inside(g, h)));
  const vals: number[] = [];
  const os: Op[] = [];
  for (let k = i; k <= j; ) {
    const g = top.find((t) => t[0] === k);
    if (g) {
      const v = evaluate(nums, ops, groups.filter((h) => inside(h, g)), g[0], g[1]);
      if (v === null) return null;
      vals.push(v);
      k = g[1] + 1;
    } else {
      vals.push(nums[k]!);
      k++;
    }
    if (k <= j) os.push(ops[k - 1]!);
  }
  return flat(vals, os);
}

function flat(vals: number[], os: Op[]): number | null {
  const v = [vals[0]!];
  const add: Op[] = [];
  for (let k = 0; k < os.length; k++) {
    const o = os[k]!, x = vals[k + 1]!;
    if (o === "*") v[v.length - 1] = v[v.length - 1]! * x;
    else if (o === "/") {
      if (x === 0 || v[v.length - 1]! % x !== 0) return null;
      v[v.length - 1] = v[v.length - 1]! / x;
    } else {
      add.push(o);
      v.push(x);
    }
  }
  let r = v[0]!;
  for (let k = 0; k < add.length; k++) {
    r = add[k] === "+" ? r + v[k + 1]! : r - v[k + 1]!;
    if (r < 0) return null;
  }
  return r;
}

/** Text and LaTeX of the expression; a group holding another group is written with square brackets. */
export function render(nums: number[], ops: Op[], groups: Span[], tex: boolean, brackets = false): string {
  const outer = (g: Span) => brackets || groups.some((h) => inside(h, g));
  const sorted = [...groups].sort((a, b) => b[1] - b[0] - (a[1] - a[0]));
  let s = "";
  nums.forEach((n, k) => {
    for (const g of sorted) if (g[0] === k) s += outer(g) ? (tex ? "\\left[" : "[") : tex ? "\\left(" : "(";
    s += String(n);
    for (const g of [...sorted].reverse()) if (g[1] === k) s += outer(g) ? (tex ? "\\right]" : "]") : tex ? "\\right)" : ")";
    if (k < ops.length) s += tex ? OP_TEX[ops[k]!] : OP_TEXT[ops[k]!];
  });
  return s.trim();
}

/** Every single pair of parentheses around two or more numbers but not the whole expression. */
export function singles(n: number): Span[][] {
  const out: Span[][] = [];
  for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) if (i !== 0 || j !== n - 1) out.push([[i, j]]);
  return out;
}

/** Brackets around parentheses: [ ... ( ... ) ... ], the brackets not around the whole expression. */
export function nested(n: number): Span[][] {
  const out: Span[][] = [];
  const spans = singles(n).map((g) => g[0]!);
  for (const o of spans) for (const g of spans) if (inside(g, o)) out.push([o, g]);
  return out;
}

interface Row {
  count: number;
  max: number;
  ops: Op[];
  /** Needs at least one of each kind of operation. */
  nested?: boolean;
}

/** Numbers, operations and grouping per level. */
const ROWS: Row[] = [
  { count: 4, max: 9, ops: ["+", "*"] },
  { count: 4, max: 12, ops: ["+", "-", "*"] },
  { count: 4, max: 20, ops: ["+", "-", "*", "/"] },
  { count: 5, max: 15, ops: ["+", "-", "*", "/"] },
  { count: 5, max: 12, ops: ["+", "-", "*", "/"], nested: true },
];

interface Draw {
  nums: number[];
  ops: Op[];
  /** Valid groupings with their values. */
  options: { groups: Span[]; value: number }[];
  plain: number;
}

function drawExpression(rng: Rng, level: number): Draw | null {
  const row = ROWS[level]!;
  const nums = Array.from({ length: row.count }, () => rng.int(2, row.max));
  // The operations each level must use, then random ones from its set, in random order.
  const must: Op[] = ([["+", "*"], ["-", "*"], ["/", rng.pick(["+", "-"] as Op[])], [rng.pick(["*", "/"] as Op[]), rng.pick(["+", "-"] as Op[])], [rng.pick(["*", "/"] as Op[]), rng.pick(["+", "-"] as Op[])]] as Op[][])[level]!;
  const ops = rng.shuffle([...must, ...Array.from({ length: row.count - 1 - must.length }, () => rng.pick(row.ops))]);
  // A division gets a dividend that is a multiple of the divisor, so at least the plain reading is exact.
  for (let k = ops.length - 1; k >= 0; k--)
    if (ops[k] === "/") {
      nums[k + 1] = rng.int(2, 9);
      nums[k] = nums[k + 1]! * rng.int(2, 6);
    }
  const plain = evaluate(nums, ops, []);
  if (plain === null) return null;
  // Every grouping the student might try must give a natural number (no negative steps, exact divisions).
  const options: { groups: Span[]; value: number }[] = [];
  for (const groups of row.nested ? nested(row.count) : singles(row.count)) {
    const value = evaluate(nums, ops, groups);
    if (value === null || value > 1500) return null;
    options.push({ groups, value });
  }
  return { nums, ops, options, plain };
}

/** Each group worked out, innermost first, then the rest of the expression. */
function steps(nums: number[], ops: Op[], groups: Span[]): SolutionStep[] {
  const out: SolutionStep[] = [];
  let ns = [...nums], os = [...ops];
  let gs = [...groups].sort((a, b) => a[1] - a[0] - (b[1] - b[0])).map((g) => [...g] as Span);
  let k = 0;
  while (gs.length) {
    const [g, ...rest] = gs as [Span, ...Span[]];
    const v = evaluate(ns, os, [], g[0], g[1])!;
    const width = g[1] - g[0];
    ns = [...ns.slice(0, g[0]), v, ...ns.slice(g[1] + 1)];
    os = [...os.slice(0, g[0]), ...os.slice(g[1])];
    gs = rest.map((h): Span => (h[0] > g[1] ? [h[0] - width, h[1] - width] : h[1] >= g[1] ? [h[0], h[1] - width] : h));
    out.push({ message: { key: k === 0 ? "paren.step.inner" : "paren.step.outer" }, math: `=${render(ns, os, gs, true, groups.length > 1)}` });
    k++;
  }
  out.push({ message: { key: "paren.step.rest" }, math: `=${evaluate(ns, os, [])}` });
  return out;
}

const expr = (d: Draw, groups: Span[]) => ({ display: render(d.nums, d.ops, groups, false), math: render(d.nums, d.ops, groups, true) });

export const parentheses = defineExercise({
  id: "integers.parentheses",
  topic: "arithmetic.integers",
  tags: ["natural-numbers", "order-of-operations", "parentheses", "grouping-signs"],
  curriculum: ["CO.MEN.6.PNS", "US.CCSS.5.OA.A.1", "US.CCSS.6.EE.A.2.C"],
  description:
    "Where the parentheses go changes the result. Choice and true-false: which grouping gives a stated result; open: the largest result one pair of parentheses can give; match: pair groupings of the same expression with their results (one result matches none). Level 0: four numbers up to 9, additions and multiplications; level 1: four numbers up to 12, with subtraction too; level 2: four numbers with an exact division; level 3: five numbers and all four operations; level 4: five numbers with brackets around parentheses. Wrong options group other numbers, or leave the parentheses out.",
  levels: 5,
  formats: ["choice", "open", "true-false", "match"],
  generate({ rng, level, format }) {
    let d: Draw | null = null;
    for (let t = 0; t < 40 && !d; t++) d = drawExpression(rng, level);
    if (!d) return null;
    const nestedLevel = level === 4;
    const params = { kind: format === "open" ? "largest" : format === "match" ? "match" : "place", nums: d.nums, ops: d.ops.join("") };
    if (format === "match") return matchBody(rng, d, nestedLevel, params);
    if (format === "open") {
      const sorted = [...d.options].sort((a, b) => b.value - a.value);
      const best = sorted[0];
      if (!best || sorted[1]?.value === best.value || best.value <= d.plain) return null;
      return finish(rng, {
        prompt: variant(rng, nestedLevel ? "paren.max.nested" : "paren.max", 3),
        math: render(d.nums, d.ops, [], true),
        params,
        answer: R(best.value),
        fmt: "frac",
        candidates: [cand(d.plain, "paren-none"), ...sorted.slice(1).map((o) => cand(o.value, "paren-not-largest"))],
        pick: { keep: (r) => r.den === 1 && r.num >= 0 },
        solution: [{ message: { key: "paren.step.best" }, math: render(d.nums, d.ops, best.groups, true) }, ...steps(d.nums, d.ops, best.groups), { message: { key: "paren.step.none", params: { v: d.plain } } }],
        hint: "hint.paren.max",
        minModelled: 3,
      });
    }
    // choice and true-false: the grouping that gives the target.
    const target = rng.pick(d.options);
    if (target.value === 0 || target.value === d.plain || d.options.filter((o) => o.value === target.value).length !== 1) return null;
    const picked: Distractor[] = [];
    const seen = new Set<number>([target.value]);
    const wrong = rng.shuffle(d.options.filter((o) => o !== target));
    if (rng.chance(0.4)) wrong.unshift({ groups: [], value: d.plain });
    for (const o of wrong) {
      if (picked.length === 3 || seen.has(o.value)) continue;
      seen.add(o.value);
      picked.push({ ...expr(d, o.groups), errorType: o.groups.length ? "paren-wrong-group" : "paren-none" });
    }
    if (picked.length < 3) return null;
    const answer = expr(d, target.groups);
    const hints: InstanceBody["hints"] = { general: { key: "hint.paren" } };
    for (const p of picked) hints[p.errorType] = { key: `hint.${p.errorType}` };
    return {
      prompt: variant(rng, nestedLevel ? "paren.place.nested" : "paren.place", 3, { target: target.value }),
      math: `${render(d.nums, d.ops, [], true)}=${target.value}`,
      params: { ...params, target: target.value },
      answer: { kind: "expression", canonical: answer.display, display: answer.display, math: answer.math, equivalence: "normalized-string" },
      distractors: picked,
      hints,
      solution: [{ message: { key: "paren.step.try", params: { target: target.value } }, math: answer.math }, ...steps(d.nums, d.ops, target.groups)],
    };
  },
});

function matchBody(rng: Rng, d: Draw, nestedLevel: boolean, params: Record<string, unknown>): InstanceBody | null {
  const chosen: { groups: Span[]; value: number }[] = [];
  for (const o of rng.shuffle(d.options)) if (chosen.length < 4 && o.value !== d.plain && !chosen.some((c) => c.value === o.value)) chosen.push(o);
  if (chosen.length < 3) return null;
  const decoy = d.plain;
  const right = rng.shuffle([...chosen.map((c) => c.value), decoy]);
  const pairs = chosen.map((c) => right.indexOf(c.value));
  if (pairs.every((p, i) => p === i)) return null;
  return {
    prompt: variant(rng, nestedLevel ? "paren.match.nested" : "paren.match", 3),
    params: { ...params, groupings: chosen.map((c) => render(d.nums, d.ops, c.groups, false)), results: right },
    answer: { kind: "match", left: chosen.map((c) => expr(d, c.groups)), right: right.map((v) => ({ display: String(v), math: String(v) })), pairs },
    distractors: [],
    hints: { general: { key: "hint.paren" } },
    solution: [
      ...chosen.map((c) => ({ message: { key: "paren.step.pair" }, math: `${render(d.nums, d.ops, c.groups, true)}=${c.value}` })),
      { message: { key: "paren.step.decoy" }, math: `${render(d.nums, d.ops, [], true)}=${decoy}` },
    ],
  };
}
