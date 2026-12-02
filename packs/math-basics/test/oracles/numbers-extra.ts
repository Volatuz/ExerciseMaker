/**
 * Oracles for integer word problems, ordering rationals, rationals on the number line, scientific notation, sequences
 * and estimation. Independent of the generators: word problems are recomputed from the numbers the prompt shows,
 * ordered lists from the items' own text, number lines from the tick marks of the figure, sequences by finding the
 * rule again from the visible terms, and estimates with their own rounding in exact BigInt fractions.
 */
import type { Oracle } from "@exammaker/verify";
import { Q, same } from "./exact.js";

type Inst = Parameters<Oracle>[0];
type El = NonNullable<Inst["figure"]>["elements"][number];

const q = (x: unknown) => Q.of(String(x));
const pp = (inst: Inst) => (inst.prompt.params ?? {}) as Record<string, string | number>;

// ---- Integers in context: from the prompt's numbers and its wording (rise or fall).

export const integerWordProblemsOracle: Oracle = (inst) => {
  const p = pp(inst);
  const kind = String((inst.params as { kind: string }).kind);
  const n = (k: string) => q(p[k]);
  const up = p.dir === "up";
  let x: Q;
  switch (kind) {
    case "temp-change":
      x = up ? n("start").add(n("d")) : n("start").sub(n("d"));
      break;
    case "depth-change":
      x = up ? n("depth").neg().add(n("d")) : n("depth").neg().sub(n("d"));
      break;
    case "bc-years":
      x = n("early").sub(n("late"));
      break;
    case "temp-difference":
    case "altitude-difference":
      x = n("high").add(n("low"));
      break;
    case "account":
      x = n("start").sub(n("a")).add(n("b")).sub(n("c"));
      break;
    case "points":
      x = n("a").sub(n("b")).sub(n("c"));
      break;
    case "temp-day":
      x = n("start").add(n("a")).sub(n("b")).sub(n("c"));
      break;
    case "share-debt":
      x = n("debt").neg().div(n("n"));
      break;
    case "rate-temp":
      x = n("start").sub(n("rate").mul(n("times")));
      break;
    case "rate-depth":
      x = n("depth").neg().sub(n("rate").mul(n("times")));
      break;
    case "mean-temp": {
      const xs = String(p.list).split("; ").map(q);
      if (xs.length !== Number(p.n)) return "the list does not have n values";
      x = xs.reduce((s, v) => s.add(v), new Q(0n)).div(Q.of(xs.length));
      break;
    }
    case "two-steps":
      x = n("depth").neg().sub(n("rate").mul(n("times"))).add(n("rise"));
      break;
    default:
      return `unknown kind ${kind}`;
  }
  if (!x.isInt()) return `not an integer: ${x}`;
  return same(inst, x);
};

// ---- Rationals written as "−1 5/8", "7/5", "−0.25" or "3"

function parseShown(s: string): Q {
  const t = s.replace(/−/g, "-").trim();
  const mixed = /^(-?)(\d+) (\d+)\/(\d+)$/.exec(t);
  if (mixed) {
    const v = Q.of(mixed[2]!).add(new Q(BigInt(mixed[3]!), BigInt(mixed[4]!)));
    return mixed[1] ? v.neg() : v;
  }
  return Q.of(t);
}
const cmp = (a: Q, b: Q) => (a.lt(b) ? -1 : b.lt(a) ? 1 : 0);

export const rationalOrderOracle: Oracle = (inst) => {
  const a = inst.answer;
  if (a.kind === "order") {
    const vals = a.items.map((it) => parseShown(it.display));
    const dir = (inst.params as { direction: string }).direction;
    for (let k = 1; k < a.order.length; k++) {
      const c = cmp(vals[a.order[k - 1]!]!, vals[a.order[k]!]!);
      if (c === 0 || (dir === "asc" ? c > 0 : c < 0)) return `items out of order at ${k}`;
    }
    return null;
  }
  if (a.kind !== "rational") return "unexpected answer kind";
  const vals = (inst.params as { numbers: string[] }).numbers.map((s) => Q.of(s));
  const shown = [a.display, ...inst.distractors.map((d) => d.display)].map(parseShown);
  for (const v of shown) if (!vals.some((x) => x.eq(v))) return `option ${v} is not one of the numbers`;
  const ask = (inst.params as { ask: string }).ask;
  const best = vals.reduce((m, v) => (ask === "greatest" ? (m.lt(v) ? v : m) : v.lt(m) ? v : m));
  return parseShown(a.display).eq(best) ? null : `expected ${best}`;
};

// ---- A rational on the number line: count the tick marks.

export const rationalNumberLineOracle: Oracle = (inst) => {
  const els: El[] = inst.figure?.elements ?? [];
  const ticks = els.filter((e): e is Extract<El, { type: "segment" }> => e.type === "segment" && e.from.x === e.to.x).map((e) => e.from.x).sort((a, b) => a - b);
  const labels = els.filter((e): e is Extract<El, { type: "text" }> => e.type === "text" && e.message?.key === "fig.num").map((t) => ({ x: t.at.x, v: q((t.message!.params as { x: number }).x) }));
  const point = els.find((e): e is Extract<El, { type: "point" }> => e.type === "point");
  if (!point || labels.length < 2 || ticks.length < 3) return "incomplete figure";
  const tickOf = (x: number) => ticks.reduce((best, t, i) => (Math.abs(t - x) < Math.abs(ticks[best]! - x) ? i : best), 0);
  const L = labels.sort((a, b) => a.x - b.x);
  const first = L[0]!, last = L[L.length - 1]!;
  const i0 = tickOf(first.x), i1 = tickOf(last.x), ip = tickOf(point.at.x);
  if (Math.abs(ticks[ip]! - point.at.x) > 0.02) return "the point is not on a mark";
  const step = last.v.sub(first.v).div(Q.of(i1 - i0));
  for (const l of L) if (!first.v.add(step.mul(Q.of(tickOf(l.x) - i0))).eq(l.v)) return `label ${l.v} is not at its mark`;
  return same(inst, first.v.add(step.mul(Q.of(ip - i0))));
};

// ---- Scientific notation

export const scientificNotationOracle: Oracle = (inst) => {
  const p = inst.params as Record<string, string | number>;
  const ten = (e: number) => Q.of(10).pow(e);
  let value: Q;
  switch (p.kind) {
    case "to-sci-large":
    case "to-sci-small":
      value = q(p.number);
      break;
    case "from-sci":
      return same(inst, q(p.c).mul(ten(Number(p.e))));
    case "product":
      value = q(p.a).mul(ten(Number(p.p))).mul(q(p.b)).mul(ten(Number(p.q)));
      break;
    default:
      return `unknown kind ${p.kind}`;
  }
  let coef: Q, exp: number;
  const a = inst.answer;
  if (a.kind === "multi") {
    const [c, e] = a.parts.map((x) => (x.answer.kind === "rational" ? new Q(BigInt(x.answer.value.num), BigInt(x.answer.value.den)) : null));
    if (!c || !e || !e.isInt()) return "bad parts";
    [coef, exp] = [c, Number(e.n)];
  } else if (a.kind === "expression") {
    const m = /^([\d.]+) × 10\^([−-]?\d+)$/.exec(a.canonical);
    if (!m) return `cannot read ${a.canonical}`;
    [coef, exp] = [Q.of(m[1]!), Number(m[2]!.replace("−", "-"))];
    for (const d of inst.distractors) if (d.display === a.display) return "a distractor equals the answer";
  } else return "unexpected answer kind";
  if (coef.lt(Q.of(1)) || !coef.lt(Q.of(10))) return `coefficient ${coef} is not in [1, 10)`;
  return coef.mul(ten(exp)).eq(value) ? null : `${coef} × 10^${exp} is not ${value}`;
};

// ---- Sequences: find the rule again from the visible terms.

export const sequencesOracle: Oracle = (inst) => {
  const p = inst.params as { kind: string; terms: (string | null)[]; ask?: number; gap?: number; value?: number };
  // A missing term is null: the rule must come from the other terms.
  const known = p.terms.map((t) => (t === null ? null : q(t)));
  const all = known as Q[];
  const pairs: [number, Q][] = known.flatMap((t, k) => (t ? [[k + 1, t] as [number, Q]] : []));
  const consecutive = pairs.slice(1).filter(([k], i) => k === pairs[i]![0] + 1).map(([k, t]) => [t, known[k - 2]!] as [Q, Q]);
  const diffs = consecutive.map(([t, prev]) => t.sub(prev));
  const ratios = consecutive.some(([, prev]) => prev.n === 0n) ? [] : consecutive.map(([t, prev]) => t.div(prev));
  const allSame = (xs: Q[]) => xs.length > 1 && xs.every((x) => x.eq(xs[0]!));
  let term: (n: number) => Q;
  const [n1, t1] = pairs[0]!;
  if (allSame(diffs)) {
    if (p.kind === "missing") {
      // The first known term may not be term 1; arithmetic in its position.
      term = (n) => t1.add(diffs[0]!.mul(Q.of(n - n1)));
    } else term = (n) => t1.add(diffs[0]!.mul(Q.of(n - 1)));
  } else if (allSame(ratios)) {
    term = (n) => t1.mul(ratios[0]!.pow(n - 1));
  } else {
    const second = diffs.slice(1).map((d, i) => d.sub(diffs[i]!));
    if (!allSame(second)) return "no rule found";
    term = (n) => {
      let t = all[0]!, d = diffs[0]!;
      for (let k = 1; k < n; k++) {
        t = t.add(d);
        d = d.add(second[0]!);
      }
      return t;
    };
  }
  if (p.kind === "position") {
    const v = q(p.value);
    for (let n = 1; n <= 500; n++) if (term(n).eq(v)) return same(inst, Q.of(n));
    return `${v} is not a term`;
  }
  const want = term(p.kind === "missing" ? p.gap! : p.ask!);
  return same(inst, want);
};

// ---- Estimation: round each number by the rule, then calculate.

function roundQ(x: Q, rule: string): Q {
  let unit: Q;
  if (rule === "tens") unit = Q.of(10);
  else if (rule === "hundreds") unit = Q.of(100);
  else if (rule === "whole") unit = Q.of(1);
  else {
    // One significant digit: the largest power of ten not above x.
    unit = Q.of(1);
    while (!x.lt(unit.mul(Q.of(10)))) unit = unit.mul(Q.of(10));
    while (x.lt(unit)) unit = unit.div(Q.of(10));
  }
  const k = x.div(unit);
  const fl = k.n / k.d;
  const rest = k.sub(new Q(fl));
  const up = !rest.lt(new Q(1n, 2n));
  return new Q(up ? fl + 1n : fl).mul(unit);
}

export const estimationOracle: Oracle = (inst) => {
  const p = inst.params as { rule: string; op: string; numbers: string[] };
  const r = p.numbers.map((s) => roundQ(Q.of(s), p.rule));
  let x: Q;
  switch (p.op) {
    case "+":
      x = r.reduce((s, v) => s.add(v));
      break;
    case "-":
      x = r[0]!.sub(r[1]!);
      break;
    case "*":
      x = r[0]!.mul(r[1]!);
      break;
    case "/":
      x = r[0]!.div(r[1]!);
      break;
    default:
      return `unknown op ${p.op}`;
  }
  return same(inst, x);
};
