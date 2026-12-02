/**
 * Oracles for grouping signs, repeating decimals, fractions and percentages, and perimeters. Independent of the
 * generators: expressions are parsed from the text the student sees and evaluated with exact fractions; repeating
 * decimals are read digit by digit; perimeters are measured on the figure and scaled by its labels.
 */
import type { Oracle } from "@exammaker/verify";

type Inst = Parameters<Oracle>[0];
type El = NonNullable<Inst["figure"]>["elements"][number];
type F = { n: bigint; d: bigint };

const g = (a: bigint, b: bigint): bigint => (b === 0n ? (a < 0n ? -a : a) : g(b, a % b));
const F = (n: bigint, d = 1n): F => {
  if (d === 0n) throw new Error("division by zero");
  const k = g(n, d) * (d < 0n ? -1n : 1n);
  return { n: n / k, d: d / k };
};
const fadd = (a: F, b: F) => F(a.n * b.d + b.n * a.d, a.d * b.d);
const fsub = (a: F, b: F) => F(a.n * b.d - b.n * a.d, a.d * b.d);
const fmul = (a: F, b: F) => F(a.n * b.n, a.d * b.d);
const fdiv = (a: F, b: F) => F(a.n * b.d, a.d * b.n);
const isNatural = (x: F) => x.d === 1n && x.n >= 0n;

/** The answer as a JS number. */
function answerNumber(inst: Inst): number {
  const a = inst.answer;
  if (a.kind !== "rational") throw new Error(`unexpected answer kind ${a.kind}`);
  return a.value.num / a.value.den;
}

// ---- Grouping signs

/** Parse and evaluate "3 × (4 + 5) − [2 ÷ 1]" with exact fractions. */
export function evalExpr(text: string): F {
  const toks = text.replace(/\s+/g, "").match(/\d+|[+−×÷()[\]]/g) ?? [];
  if (toks.join("") !== text.replace(/\s+/g, "")) throw new Error(`cannot read ${text}`);
  let i = 0;
  const peek = () => toks[i];
  const primary = (): F => {
    const t = toks[i++];
    if (t === "(" || t === "[") {
      const v = sum();
      const close = toks[i++];
      if ((t === "(" && close !== ")") || (t === "[" && close !== "]")) throw new Error(`unbalanced ${text}`);
      return v;
    }
    if (t === undefined || !/^\d+$/.test(t)) throw new Error(`unexpected ${t} in ${text}`);
    return F(BigInt(t));
  };
  const product = (): F => {
    let v = primary();
    while (peek() === "×" || peek() === "÷") v = toks[i++] === "×" ? fmul(v, primary()) : fdiv(v, primary());
    return v;
  };
  const sum = (): F => {
    let v = product();
    while (peek() === "+" || peek() === "−") v = toks[i++] === "+" ? fadd(v, product()) : fsub(v, product());
    return v;
  };
  const v = sum();
  if (i !== toks.length) throw new Error(`trailing tokens in ${text}`);
  return v;
}

/** Every way to put one pair of parentheses (or, nested, brackets around parentheses) in the plain expression. */
function groupings(plain: string, nested: boolean): string[] {
  const parts = plain.split(" ");
  const nums = parts.filter((_, k) => k % 2 === 0), ops = parts.filter((_, k) => k % 2 === 1);
  const n = nums.length;
  const spans: [number, number][] = [];
  for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) if (i !== 0 || j !== n - 1) spans.push([i, j]);
  const write = (open: Map<number, string>, close: Map<number, string>) =>
    nums.map((x, k) => `${open.get(k) ?? ""}${x}${close.get(k) ?? ""}`).reduce((s, x, k) => (k === 0 ? x : `${s} ${ops[k - 1]} ${x}`), "");
  const out: string[] = [];
  for (const [i, j] of spans) {
    if (!nested) out.push(write(new Map([[i, "("]]), new Map([[j, ")"]])));
    else
      for (const [a, b] of spans) {
        if (a < i || b > j || (a === i && b === j)) continue;
        const open = new Map<number, string>(), close = new Map<number, string>();
        open.set(i, "[");
        open.set(a, `${open.get(a) ?? ""}(`);
        close.set(b, ")");
        close.set(j, `${close.get(j) ?? ""}]`);
        out.push(write(open, close));
      }
  }
  return out;
}

const plainOf = (text: string) => text.replace(/[()[\]]/g, "");
const sameValue = (a: F, b: F) => a.n === b.n && a.d === b.d;

export const parenthesesOracle: Oracle = (inst) => {
  try {
    const p = inst.params as { kind: string; nums: number[]; ops: string; target?: number };
    const plain = p.nums.map(String).reduce((s, x, k) => (k === 0 ? x : `${s} ${({ "+": "+", "-": "−", "*": "×", "/": "÷" } as Record<string, string>)[p.ops[k - 1]!]} ${x}`), "");
    const nested = inst.level === 4;
    const all = groupings(plain, nested).map((t) => ({ t, v: evalExpr(t) }));
    if (all.some((o) => !isNatural(o.v))) return "a grouping does not give a natural number";
    const a = inst.answer;
    if (p.kind === "place") {
      if (a.kind !== "expression") return "expected an expression";
      if (plainOf(a.display) !== plain) return `answer ${a.display} is not a grouping of ${plain}`;
      const v = evalExpr(a.display);
      if (!sameValue(v, F(BigInt(p.target!)))) return `${a.display} gives ${v.n}, not ${p.target}`;
      if (all.filter((o) => sameValue(o.v, v)).length !== 1) return "more than one grouping gives the target";
      if (sameValue(evalExpr(plain), v)) return "the expression gives the target without parentheses";
      for (const d of inst.distractors) {
        if (plainOf(d.display) !== plain) return `option ${d.display} uses other numbers`;
        if (sameValue(evalExpr(d.display), v)) return `option ${d.display} also gives the target`;
      }
      return null;
    }
    if (p.kind === "largest") {
      const best = all.reduce((m, o) => (o.v.n > m ? o.v.n : m), -1n);
      if (all.filter((o) => o.v.n === best).length !== 1) return "the largest result is not unique";
      return answerNumber(inst) === Number(best) ? null : `answer ${answerNumber(inst)} but the largest is ${best}`;
    }
    if (a.kind !== "match") return "expected a match answer";
    for (let k = 0; k < a.left.length; k++) {
      const v = evalExpr(a.left[k]!.display);
      if (String(v.n) !== a.right[a.pairs[k]!]!.display) return `${a.left[k]!.display} is ${v.n}, paired with ${a.right[a.pairs[k]!]!.display}`;
      if (a.left.some((l, m) => m !== k && sameValue(evalExpr(l.display), v))) return "two groupings share a result";
    }
    const used = new Set(a.pairs);
    const extra = a.right.filter((_, k) => !used.has(k));
    if (extra.length !== 1 || a.left.some((l) => String(evalExpr(l.display).n) === extra[0]!.display)) return "the left-over result matches a grouping";
    return null;
  } catch (e) {
    return (e as Error).message;
  }
};

// ---- Repeating decimals

/** "1.2̅3̅" -> whole, digits that do not repeat, repeating block. */
function readRepeating(text: string): { int: string; pre: string; rep: string } {
  const [int, dec = ""] = text.split(".");
  let pre = "", rep = "";
  const chars = [...dec];
  for (let k = 0; k < chars.length; k++) {
    if (!/\d/.test(chars[k]!)) throw new Error(`cannot read ${text}`);
    if (chars[k + 1] === "̅") {
      rep += chars[k];
      k++;
    } else if (rep) throw new Error(`digits after the bar in ${text}`);
    else pre += chars[k];
  }
  return { int: int!, pre, rep };
}

/** Value of the decimal, by writing the block out many times. */
const approx = (r: { int: string; pre: string; rep: string }) => Number(`${r.int}.${r.pre}${r.rep.repeat(Math.ceil(30 / Math.max(1, r.rep.length)))}`);

export const repeatingOracle: Oracle = (inst) => {
  try {
    const p = inst.params as { direction: string; n: number; d: number; decimal?: string };
    const a = inst.answer;
    if (p.direction === "to-fraction") {
      if (a.kind !== "rational") return "expected a fraction";
      const r = readRepeating(p.decimal!);
      if (!r.rep) return "the decimal does not repeat";
      if (Math.abs(a.value.num / a.value.den - approx(r)) > 1e-12) return `${a.display} is not ${p.decimal}`;
      if (Number(g(BigInt(a.value.num), BigInt(a.value.den))) !== 1 || a.equivalence !== "reduced") return "the fraction must be in lowest terms";
      return null;
    }
    if (a.kind !== "expression") return "expected a decimal";
    const r = readRepeating(a.display);
    if (!r.rep) return "the answer does not repeat";
    if (Math.abs(approx(r) - p.n / p.d) > 1e-12) return `${a.display} is not ${p.n}/${p.d}`;
    // Written the shortest way: the block is not itself repeated, and its last digit could not move before the bar.
    for (let L = 1; L < r.rep.length; L++) if (r.rep.length % L === 0 && r.rep.slice(0, L).repeat(r.rep.length / L) === r.rep) return "the block repeats inside itself";
    if (r.pre && r.pre.at(-1) === r.rep.at(-1)) return "the bar could start earlier";
    for (const d of inst.distractors) if (Math.abs(approx(readRepeating(d.display)) - p.n / p.d) < 1e-12) return `distractor ${d.display} equals the answer`;
    return null;
  } catch (e) {
    return (e as Error).message;
  }
};

// ---- Fractions and percentages

export const fractionPercentOracle: Oracle = (inst) => {
  const p = inst.params as { direction?: string; n?: number; d?: number; percent?: string; kind?: string };
  const a = inst.answer;
  if (a.kind === "match") {
    for (let k = 0; k < a.left.length; k++) {
      const [n, d] = a.left[k]!.display.split("/").map(Number) as [number, number];
      const pct = Number(a.right[a.pairs[k]!]!.display.replace(" %", ""));
      if (Math.abs((100 * n) / (d ?? 1) - pct) > 1e-9) return `${a.left[k]!.display} paired with ${pct} %`;
    }
    return null;
  }
  if (a.kind !== "rational") return "expected a number";
  const got = a.value.num / a.value.den;
  if (p.direction === "to-percent") {
    const exact = (100 * p.n!) / p.d!;
    const tol = a.equivalence === "decimal" ? 0.05 + 1e-9 : 1e-9;
    if (Math.abs(got - exact) > tol) return `answer ${a.display} but ${p.n}/${p.d} is ${exact} %`;
    if (a.equivalence === "decimal" && Number.isInteger(exact * 10)) return "a rounded answer for an exact percentage";
    return null;
  }
  const want = Number(p.percent) / 100;
  if (Math.abs(got - want) > 1e-12) return `answer ${a.display} but ${p.percent} % is ${want}`;
  if (Number(g(BigInt(a.value.num), BigInt(a.value.den))) !== 1 || a.equivalence !== "reduced") return "the fraction must be in lowest terms";
  return null;
};

// ---- Perimeter

export const perimeterOracle: Oracle = (inst) => {
  try {
    const els = inst.figure?.elements ?? [];
    const poly = els.find((e): e is Extract<El, { type: "polygon" }> => e.type === "polygon");
    if (!poly) return "no polygon";
    const pts = poly.points;
    const sides = pts.map((q, i) => {
      const r = pts[(i + 1) % pts.length]!;
      return { mid: { x: (q.x + r.x) / 2, y: (q.y + r.y) / 2 }, len: Math.hypot(r.x - q.x, r.y - q.y) };
    });
    const texts = els.filter((e): e is Extract<El, { type: "text" }> => e.type === "text");
    const nearest = (t: { at: { x: number; y: number } }) => sides.reduce((b, s, i) => (Math.hypot(s.mid.x - t.at.x, s.mid.y - t.at.y) < Math.hypot(sides[b]!.mid.x - t.at.x, sides[b]!.mid.y - t.at.y) ? i : b), 0);
    // Lengths in cm from the labels.
    const known = new Map<number, number>();
    let unknown = -1;
    for (const t of texts) {
      const i = nearest(t);
      if (t.text === "x") unknown = i;
      else if (t.message?.key === "fig.len") {
        const { x, u } = t.message.params as { x: number; u: string };
        known.set(i, u === "m" ? Math.round(x * 10000) / 100 : x);
      }
    }
    const kind = (inst.params as { kind: string }).kind;
    const got = answerNumber(inst);
    if (kind === "regular-inverse") {
      if (Math.max(...sides.map((s) => s.len)) / Math.min(...sides.map((s) => s.len)) > 1.01) return "the sides are not equal";
      const P = (inst.prompt.params as { P: number }).P;
      return Math.abs(got * sides.length - P) < 1e-9 ? null : `${sides.length} sides of ${got} do not make ${P}`;
    }
    const scales = [...known].map(([i, cm]) => cm / sides[i]!.len);
    if (!scales.length) return "no labelled side";
    if (Math.max(...scales) / Math.min(...scales) > 1.01) return "the figure is not to scale";
    const k = scales.reduce((s, x) => s + x, 0) / scales.length;
    // Unlabelled sides are read to the tenth (whole centimeters when the sides are long: lengths in meters).
    const step = kind === "mixed-units" ? 1 : 0.1;
    const cm = sides.map((s, i) => known.get(i) ?? Math.round((s.len * k) / step) * step);
    if (kind === "rect-inverse") {
      if (unknown < 0) return "no side x";
      const P = (inst.prompt.params as { P: number }).P;
      const x = cm[unknown]!;
      if (Math.abs(cm.reduce((s, v) => s + v, 0) - P) > 1e-6) return `the sides add up to ${cm.reduce((s, v) => s + v, 0)}, not ${P}`;
      return Math.abs(got - x) < 1e-6 ? null : `answer ${got} but x measures ${x}`;
    }
    const P = Math.round(cm.reduce((s, v) => s + v, 0) * 100) / 100;
    return Math.abs(got - P) < 1e-6 ? null : `answer ${got} but the sides add up to ${P} (${cm.join(", ")})`;
  } catch (e) {
    return (e as Error).message;
  }
};
