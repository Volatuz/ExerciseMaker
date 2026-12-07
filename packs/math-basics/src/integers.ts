/**
 * Integers: addition and subtraction, multiplication and division, order of operations, absolute value,
 * ordering, powers, exact roots and logarithms. Every answer is an integer.
 */
import { defineExercise, OPEN_FIRST, rational, STANDARD_FORMATS } from "@exammaker/core";
import type { InstanceBody, Rational, Rng, SolutionStep } from "@exammaker/core";
import { type Cand, R, cand, distinctInts, finish, int, intTex, orderBody, orderSteps, variant } from "@exammaker/kit-math/kit";

const { add, sub, mul, div } = rational;

const CALC = (rng: Rng) => variant(rng, "calc.prompt", 4);
const onlyIntegers = { keep: (r: Rational) => r.den === 1 && Math.abs(r.num) <= 1_000_000 };
const nz = (rng: Rng, lo: number, hi: number) => {
  let v = 0;
  while (v === 0) v = rng.int(lo, hi);
  return v;
};

// ---------------------------------------------------------------------------------------------
// integers.add-subtract

type Op = "+" | "-";
const apply = (a: number, op: Op, b: number) => (op === "+" ? a + b : a - b);

// Nested grouping signs: ( ) inside [ ] inside { }, worked from the inside out.

type Leaf = { n: number };
type Group = { left: number; op: Op; inner: Leaf | Group; depth: number };
const isLeaf = (x: Leaf | Group): x is Leaf => "n" in x;
const GROUP_TEX: ((s: string) => string)[] = [(s) => `\\left(${s}\\right)`, (s) => `\\left[${s}\\right]`, (s) => `\\left\\{${s}\\right\\}`];

/** Value of a group, worked correctly. */
function groupValue(g: Group): number {
  return apply(g.left, g.op, isLeaf(g.inner) ? g.inner.n : groupValue(g.inner));
}
/**
 * a − (p op q) with the classic slip: the minus changes only the first term inside, so the brackets are just
 * dropped (a − p op q). Groups further in are worked with the same slip.
 */
function minusGroup(a: number, g: Group): number {
  if (isLeaf(g.inner)) return apply(a - g.left, g.op, g.inner.n);
  return g.op === "-" ? minusGroup(a - g.left, g.inner) : a - g.left + groupSlipValue(g.inner);
}
/** A group's value when every minus in front of a group inside it is worked with the slip. */
function groupSlipValue(g: Group): number {
  if (isLeaf(g.inner)) return apply(g.left, g.op, g.inner.n);
  return g.op === "-" ? minusGroup(g.left, g.inner) : g.left + groupSlipValue(g.inner);
}

/** TeX of a group; groups deeper than `solved` levels are already replaced by their value. */
function groupTex(g: Group, solved: number): string {
  if (g.depth < solved) return intTex(groupValue(g));
  const inner = isLeaf(g.inner) ? intTex(g.inner.n) : groupTex(g.inner, solved);
  return GROUP_TEX[g.depth]!(`${g.left}${g.op}${inner}`);
}
const groupAscii = (g: Group): string => `((${g.left})${g.op}${isLeaf(g.inner) ? `(${g.inner.n})` : groupAscii(g.inner)})`;

/**
 * Levels 3 and 4 of integers.add-subtract: a ± {b ± [c ± (d ± e)]} ± f with two (level 3) or three (level 4)
 * nested grouping signs, and numbers up to 250 (level 3) or 999 (level 4). At least one group has a minus in
 * front, so forgetting to change the signs inside is a real (and modelled) mistake.
 */
function nestedAddSubtract(rng: Rng, depth: number, lim: number, op: () => Op) {
  let g: Group = { left: nz(rng, -lim, lim), op: op(), inner: { n: nz(rng, -lim, lim) }, depth: 0 };
  for (let d = 1; d < depth; d++) g = { left: nz(rng, -lim, lim), op: op(), inner: g, depth: d };
  const a = nz(rng, -lim, lim), f = nz(rng, -lim, lim), o1: Op = rng.chance(0.7) ? "-" : "+", o2 = op();
  const v = groupValue(g);
  const value = apply(apply(a, o1, v), o2, f);
  const slipped = apply(o1 === "-" ? minusGroup(a, g) : a + groupSlipValue(g), o2, f);
  if (slipped === value) return null;
  const tex = (solved: number) => `${a}${o1}${groupTex(g, solved)}${o2}${intTex(f)}`;
  const ignoredSigns = apply(apply(Math.abs(a), o1, Math.abs(v)), o2, Math.abs(f));
  const steps: SolutionStep[] = [];
  for (let solved = 1; solved <= depth; solved++) steps.push({ message: { key: ["oo.step.parentheses", "oo.step.brackets", "oo.step.braces"][solved - 1]! }, math: `=${tex(solved)}` });
  return {
    math: tex(0),
    expr: `(${a})${o1}${groupAscii(g)}${o2}(${f})`,
    value,
    candidates: [cand(slipped, "int-distribute-minus"), cand(-value, "int-sign-of-result"), cand(ignoredSigns, "int-ignored-signs")],
    steps,
  };
}

export const integerAddSubtract = defineExercise({
  id: "integers.add-subtract",
  topic: "arithmetic.integers",
  tags: ["integers", "addition", "subtraction", "signs"],
  curriculum: ["US.CCSS.7.NS.A.1"],
  description:
    "Add and subtract integers. Level 0: two terms; level 1: three terms with subtraction of negatives; level 2: four terms with a parenthesised group; level 3: parentheses inside square brackets, numbers up to 250; level 4: ( ) inside [ ] inside { }, numbers up to 999.",
  levels: 5,
  formats: OPEN_FIRST,
  generate({ rng, level }) {
    const op = (): Op => (rng.chance(0.5) ? "+" : "-");
    if (level >= 3) {
      const built = level === 3 ? nestedAddSubtract(rng, 2, 250, op) : nestedAddSubtract(rng, 3, 999, op);
      if (!built) return null;
      return finish(rng, {
        prompt: CALC(rng),
        math: built.math,
        params: { expr: built.expr },
        answer: R(built.value),
        fmt: "frac",
        candidates: built.candidates,
        pick: onlyIntegers,
        solution: [...built.steps, { message: { key: "int.addsub.step.sum" }, math: `=${built.value}` }],
        hint: "hint.grouping",
      });
    }
    if (level < 2) {
      const n = level === 0 ? 2 : 3, lim = level === 0 ? 20 : 30;
      const nums = Array.from({ length: n }, () => nz(rng, -lim, lim));
      const ops = Array.from({ length: n - 1 }, op);
      if (!nums.some((v) => v < 0)) return null;
      if (level === 1 && !ops.some((o, i) => o === "-" && nums[i + 1]! < 0)) return null;
      const value = ops.reduce((acc, o, i) => apply(acc, o, nums[i + 1]!), nums[0]!);
      const tex = nums.map((v, i) => (i === 0 ? String(v) : `${ops[i - 1] === "+" ? "+" : "-"}${intTex(v)}`)).join("");
      const ascii = nums.map((v, i) => (i === 0 ? `(${v})` : `${ops[i - 1]}(${v})`)).join("");
      const signed = nums.map((v, i) => (i === 0 ? v : ops[i - 1] === "+" ? v : -v));
      const ignoredSigns = ops.reduce((acc, o, i) => apply(acc, o, Math.abs(nums[i + 1]!)), Math.abs(nums[0]!));
      const minusNeg = ops.reduce((acc, o, i) => (o === "-" && nums[i + 1]! < 0 ? acc + nums[i + 1]! : apply(acc, o, nums[i + 1]!)), nums[0]!);
      return finish(rng, {
        prompt: CALC(rng),
        math: tex,
        params: { expr: ascii },
        answer: R(value),
        fmt: "frac",
        candidates: [cand(ignoredSigns, "int-ignored-signs"), cand(minusNeg, "int-minus-negative"), cand(-value, "int-sign-of-result")],
        pick: onlyIntegers,
        solution: [
          { message: { key: "int.addsub.step.opposite" }, math: `${tex}=${signed.map((v, i) => (i === 0 ? String(v) : `+${intTex(v)}`)).join("")}` },
          { message: { key: "int.addsub.step.sum" }, math: `=${value}` },
        ],
        hint: "hint.int.addsub",
      });
    }
    // a op1 (b op2 c) op3 d
    const [a, b, c, d] = [nz(rng, -40, 40), nz(rng, -40, 40), nz(rng, -40, 40), nz(rng, -40, 40)];
    const [o1, o2, o3] = [op(), op(), op()];
    const inner = apply(b, o2, c);
    const value = apply(apply(a, o1, inner), o3, d);
    const tex = `${a}${o1}\\left(${b}${o2}${intTex(c)}\\right)${o3}${intTex(d)}`;
    const ascii = `(${a})${o1}((${b})${o2}(${c}))${o3}(${d})`;
    // Forgetting that a minus in front of the parentheses changes the sign of every term inside.
    const noDistribute = o1 === "-" ? apply(a - b, o2 === "+" ? "+" : "-", -c) : value;
    const ignoredSigns = apply(apply(Math.abs(a), o1, apply(Math.abs(b), o2, Math.abs(c))), o3, Math.abs(d));
    return finish(rng, {
      prompt: CALC(rng),
      math: tex,
      params: { expr: ascii },
      answer: R(value),
      fmt: "frac",
      candidates: [cand(noDistribute, "int-distribute-minus"), cand(ignoredSigns, "int-ignored-signs"), cand(-value, "int-sign-of-result")],
      pick: onlyIntegers,
      solution: [
        { message: { key: "int.addsub.step.parentheses" }, math: `${b}${o2}${intTex(c)}=${inner}` },
        { message: { key: "int.addsub.step.opposite" }, math: `${a}${o1}${intTex(inner)}${o3}${intTex(d)}` },
        { message: { key: "int.addsub.step.sum" }, math: `=${value}` },
      ],
      hint: "hint.int.addsub",
    });
  },
});

// ---------------------------------------------------------------------------------------------
// integers.multiply-divide

type MD = "*" | "/";
const md = (a: Rational, o: MD, b: Rational) => (o === "*" ? mul(a, b) : div(a, b));
const mdTex = (o: MD) => (o === "*" ? "\\times " : "\\div ");

export const integerMultiplyDivide = defineExercise({
  id: "integers.multiply-divide",
  topic: "arithmetic.integers",
  tags: ["integers", "multiplication", "division", "signs"],
  curriculum: ["US.CCSS.7.NS.A.2"],
  description:
    "Multiply and divide integers with the rule of signs. Level 0: one product or exact quotient; level 1: three numbers; level 2: four numbers worked left to right.",
  levels: 3,
  formats: OPEN_FIRST,
  generate({ rng, level }) {
    const n = level + 2;
    const pickNum = () => {
      let v = 0;
      while (Math.abs(v) < 2) v = rng.int(level === 0 ? -12 : -9, level === 0 ? 12 : 9);
      return v;
    };
    const nums = Array.from({ length: n }, pickNum);
    const ops: MD[] = Array.from({ length: n - 1 }, () => (rng.chance(0.5) ? "*" : "/"));
    if (!nums.some((v) => v < 0)) return null;
    // Make every quotient exact: the dividend so far must be a multiple of the divisor.
    let acc = R(nums[0]!);
    for (let i = 0; i < ops.length; i++) {
      if (ops[i] === "/" && acc.num % nums[i + 1]! !== 0) {
        if (i === 0) {
          nums[0] = nums[0]! * nums[1]!; // a ÷ b with a = k·b
          acc = R(nums[0]!);
        } else return null;
      }
      acc = md(acc, ops[i]!, R(nums[i + 1]!));
    }
    if (acc.den !== 1 || Math.abs(acc.num) > 5000 || acc.num === 0) return null;
    const value = acc.num;
    const tex = nums.map((v, i) => (i === 0 ? String(v) : `${mdTex(ops[i - 1]!)}${intTex(v)}`)).join("");
    const ascii = nums.map((v, i) => (i === 0 ? `(${v})` : `${ops[i - 1]}(${v})`)).join("");
    // Multiplying first ("a × b ÷ c × d" read as "(a × b) ÷ (c × d)"), only when the operators differ.
    let grouped: Rational | null = null;
    if (n >= 3 && ops.some((o) => o === "/") && ops.some((o) => o === "*")) {
      const firstDiv = ops.indexOf("/");
      const left = nums.slice(0, firstDiv + 1).reduce((p, v) => p * v, 1);
      const right = nums.slice(firstDiv + 1).reduce((p, v) => p * v, 1);
      grouped = div(R(left), R(right));
    }
    const negatives = nums.filter((v) => v < 0).length;
    const steps: SolutionStep[] = [
      { message: { key: "int.muldiv.step.sign", params: { count: negatives } } },
      { message: { key: "int.muldiv.step.magnitude" }, math: `${nums.map((v, i) => (i === 0 ? String(Math.abs(v)) : `${mdTex(ops[i - 1]!)}${Math.abs(v)}`)).join("")}=${Math.abs(value)}` },
      { message: { key: "int.muldiv.step.result" }, math: `${tex}=${value}` },
    ];
    const candidates: Cand[] = [cand(-value, "int-sign-rule")];
    if (grouped) candidates.push(cand(grouped, "int-left-to-right"));
    if (n === 2) candidates.push(cand(ops[0] === "*" ? nums[0]! + nums[1]! : nums[0]! - nums[1]!, "int-wrong-operation"));
    else if (ops.includes("/")) candidates.push(cand(nums.reduce((p, v) => p * v, 1), "int-wrong-operation"));
    return finish(rng, {
      prompt: CALC(rng),
      math: tex,
      params: { expr: ascii },
      answer: R(value),
      fmt: "frac",
      candidates,
      pick: onlyIntegers,
      solution: steps,
      hint: "hint.int.muldiv",
    });
  },
});

// ---------------------------------------------------------------------------------------------
// integers.order-of-operations

interface Built {
  tex: string;
  ascii: string;
  value: Rational;
  wrong: Cand[];
  steps: SolutionStep[];
}

const q = (n: number) => R(n);
const T = (n: number) => intTex(n);

/** Each template draws its numbers and returns the expression, its value and the values that typical mistakes give. */
const OO_TEMPLATES: Record<number, ((rng: Rng) => Built | null)[]> = {
  0: [
    (rng) => {
      const a = rng.int(1, 20), b = rng.int(2, 9), c = rng.int(2, 9);
      return {
        tex: `${a}+${b}\\times ${c}`, ascii: `${a}+${b}*${c}`, value: q(a + b * c),
        wrong: [cand((a + b) * c, "precedence")],
        steps: [{ message: { key: "oo.step.multiply" }, math: `${a}+${b * c}` }],
      };
    },
    (rng) => {
      const a = rng.int(10, 40), b = rng.int(2, 9), c = rng.int(2, 9);
      return {
        tex: `${a}-${b}\\times ${c}`, ascii: `${a}-${b}*${c}`, value: q(a - b * c),
        wrong: [cand((a - b) * c, "precedence"), cand(a + b * c, "int-sign-of-result")],
        steps: [{ message: { key: "oo.step.multiply" }, math: `${a}-${b * c}` }],
      };
    },
    (rng) => {
      const [a, b, c, d] = [rng.int(2, 9), rng.int(2, 9), rng.int(2, 9), rng.int(2, 9)];
      return {
        tex: `${a}\\times ${b}+${c}\\times ${d}`, ascii: `${a}*${b}+${c}*${d}`, value: q(a * b + c * d),
        wrong: [cand((a * b + c) * d, "precedence"), cand(a * (b + c) * d, "precedence")],
        steps: [{ message: { key: "oo.step.multiply" }, math: `${a * b}+${c * d}` }],
      };
    },
    (rng) => {
      const a = rng.int(1, 30), c = rng.int(2, 9), b = c * rng.int(2, 9);
      return {
        tex: `${a}+${b}\\div ${c}`, ascii: `${a}+${b}/${c}`, value: q(a + b / c),
        wrong: [cand(div(q(a + b), q(c)), "precedence")],
        steps: [{ message: { key: "oo.step.multiply" }, math: `${a}+${b / c}` }],
      };
    },
    (rng) => {
      const b = rng.int(2, 9), a = b * rng.int(2, 12), c = rng.int(1, 15);
      return {
        tex: `${a}\\div ${b}-${c}`, ascii: `${a}/${b}-${c}`, value: q(a / b - c),
        wrong: b !== c ? [cand(div(q(a), q(b - c)), "precedence")] : [],
        steps: [{ message: { key: "oo.step.multiply" }, math: `${a / b}-${c}` }],
      };
    },
  ],
  1: [
    (rng) => {
      const [a, b, c, d] = [nz(rng, -9, 9), nz(rng, -9, 9), nz(rng, -9, 9), nz(rng, -9, 9)];
      return {
        tex: `\\left(${a}-${T(b)}\\right)\\times ${T(c)}+${T(d)}`, ascii: `((${a})-(${b}))*(${c})+(${d})`, value: q((a - b) * c + d),
        wrong: [cand(a - b * c + d, "ignored-parentheses"), cand((a - b) * (c + d), "precedence")],
        steps: [
          { message: { key: "oo.step.parentheses" }, math: `${T(a - b)}\\times ${T(c)}+${T(d)}` },
          { message: { key: "oo.step.multiply" }, math: `${T((a - b) * c)}+${T(d)}` },
        ],
      };
    },
    (rng) => {
      const [a, b, c, d] = [nz(rng, -12, 12), nz(rng, -9, 9), nz(rng, -9, 9), nz(rng, -9, 9)];
      return {
        tex: `${a}-${T(b)}\\times\\left(${c}+${T(d)}\\right)`, ascii: `(${a})-(${b})*((${c})+(${d}))`, value: q(a - b * (c + d)),
        wrong: [cand(a - b * c + d, "ignored-parentheses"), cand((a - b) * (c + d), "precedence")],
        steps: [
          { message: { key: "oo.step.parentheses" }, math: `${a}-${T(b)}\\times ${T(c + d)}` },
          { message: { key: "oo.step.multiply" }, math: `${a}-${T(b * (c + d))}` },
        ],
      };
    },
    (rng) => {
      const [a, b, d] = [nz(rng, -9, 9), nz(rng, -9, 9), nz(rng, -6, 6)];
      if (Math.abs(d) < 2) return null;
      const c = d * nz(rng, -9, 9);
      return {
        tex: `${a}\\times ${T(b)}-${T(c)}\\div ${T(d)}`, ascii: `(${a})*(${b})-(${c})/(${d})`, value: q(a * b - c / d),
        wrong: [cand(div(q(a * b - c), q(d)), "precedence"), cand(a * b + c / d, "int-minus-negative")],
        steps: [{ message: { key: "oo.step.multiply" }, math: `${T(a * b)}-${T(c / d)}` }],
      };
    },
    (rng) => {
      const c = nz(rng, -6, 6);
      if (Math.abs(c) < 2) return null;
      const s = c * nz(rng, -6, 6), a = nz(rng, -15, 15), b = s - a, d = nz(rng, -9, 9);
      return {
        tex: `\\left(${a}+${T(b)}\\right)\\div ${T(c)}-${T(d)}`, ascii: `((${a})+(${b}))/(${c})-(${d})`, value: q(s / c - d),
        wrong: [cand(sub(add(q(a), div(q(b), q(c))), q(d)), "ignored-parentheses"), cand(s / c + d, "int-sign-of-result")],
        steps: [
          { message: { key: "oo.step.parentheses" }, math: `${T(s)}\\div ${T(c)}-${T(d)}` },
          { message: { key: "oo.step.multiply" }, math: `${T(s / c)}-${T(d)}` },
        ],
      };
    },
  ],
  2: [
    (rng) => {
      const a = nz(rng, -20, 20), b = nz(rng, -5, 5), c = rng.int(2, 5);
      return {
        tex: `${a}+${T(b)}\\times ${c}^{2}`, ascii: `(${a})+(${b})*${c}^2`, value: q(a + b * c * c),
        wrong: [cand(a + (b * c) ** 2, "power-precedence"), cand((a + b) * c * c, "precedence"), cand(a + b * c * 2, "power-times-exponent")],
        steps: [
          { message: { key: "oo.step.power" }, math: `${a}+${T(b)}\\times ${c * c}` },
          { message: { key: "oo.step.multiply" }, math: `${a}+${T(b * c * c)}` },
        ],
      };
    },
    (rng) => {
      const a = nz(rng, -9, 9), b = nz(rng, -9, 9), d = nz(rng, -15, 15);
      const sq = (a - b) ** 2;
      const divisors = [2, 3, 4, 5, 6, 8, 9].filter((k) => sq % k === 0);
      if (sq === 0 || divisors.length === 0) return null;
      const c = rng.pick(divisors);
      return {
        tex: `\\left(${a}-${T(b)}\\right)^{2}\\div ${c}+${T(d)}`, ascii: `((${a})-(${b}))^2/${c}+(${d})`, value: q(sq / c + d),
        wrong: [cand(add(div(q(a * a - b * b), q(c)), q(d)), "power-of-difference"), ...(c + d !== 0 ? [cand(div(q(sq), q(c + d)), "precedence")] : [])],
        steps: [
          { message: { key: "oo.step.parentheses" }, math: `${T(a - b)}^{2}\\div ${c}+${T(d)}` },
          { message: { key: "oo.step.power" }, math: `${sq}\\div ${c}+${T(d)}` },
          { message: { key: "oo.step.multiply" }, math: `${sq / c}+${T(d)}` },
        ],
      };
    },
    (rng) => {
      const a = nz(rng, -20, 20), b = rng.int(2, 6), c = nz(rng, -5, 5), d = nz(rng, -5, 5);
      if (c === d || Math.abs(c - d) > 6) return null;
      const p = (c - d) ** 2;
      return {
        tex: `${a}-${b}\\times\\left(${c}-${T(d)}\\right)^{2}`, ascii: `(${a})-${b}*((${c})-(${d}))^2`, value: q(a - b * p),
        wrong: [cand((a - b) * p, "precedence"), cand(a - (b * (c - d)) ** 2, "power-precedence"), cand(a - b * (c * c - d * d), "power-of-difference")],
        steps: [
          { message: { key: "oo.step.parentheses" }, math: `${a}-${b}\\times ${T(c - d)}^{2}` },
          { message: { key: "oo.step.power" }, math: `${a}-${b}\\times ${p}` },
          { message: { key: "oo.step.multiply" }, math: `${a}-${b * p}` },
        ],
      };
    },
    (rng) => {
      const a = rng.int(2, 6), b = nz(rng, -9, 9), c = nz(rng, -9, 9);
      return {
        tex: `-${a}^{2}+${T(b)}\\times ${T(c)}`, ascii: `-(${a}^2)+(${b})*(${c})`, value: q(-a * a + b * c),
        wrong: [cand(a * a + b * c, "power-sign"), cand((-a * a + b) * c, "precedence"), cand(-2 * a + b * c, "power-times-exponent")],
        steps: [
          { message: { key: "oo.step.power-sign", params: { a } }, math: `-${a * a}+${T(b)}\\times ${T(c)}` },
          { message: { key: "oo.step.multiply" }, math: `-${a * a}+${T(b * c)}` },
        ],
      };
    },
  ],
};

const Pa = (x: string) => `\\left(${x}\\right)`;
const Br = (x: string) => `\\left[${x}\\right]`;
const Bc = (x: string) => `\\left\\{${x}\\right\\}`;

// Level 3: parentheses inside square brackets. Level 4: ( ) inside [ ] inside { }, with powers and exact divisions.
OO_TEMPLATES[3] = [
  (rng) => {
    const a = nz(rng, -30, 30), b = nz(rng, -9, 9), c = nz(rng, -12, 12), d = nz(rng, -12, 12), e = nz(rng, -20, 20);
    const inner = b * (c - d) + e;
    return {
      tex: `${a}-${Br(`${b}\\times ${Pa(`${c}-${T(d)}`)}+${T(e)}`)}`, ascii: `(${a})-((${b})*((${c})-(${d}))+(${e}))`, value: q(a - inner),
      wrong: [cand(a - b * (c - d) + e, "int-distribute-minus"), cand(a - (b * c - d + e), "ignored-parentheses")],
      steps: [
        { message: { key: "oo.step.parentheses" }, math: `${a}-${Br(`${b}\\times ${T(c - d)}+${T(e)}`)}` },
        { message: { key: "oo.step.multiply" }, math: `${a}-${Br(`${b * (c - d)}+${T(e)}`)}` },
        { message: { key: "oo.step.brackets" }, math: `${a}-${T(inner)}` },
      ],
    };
  },
  (rng) => {
    const a = nz(rng, -30, 30), b = nz(rng, -9, 9), c = nz(rng, -12, 12), d = nz(rng, -12, 12), e = nz(rng, -9, 9);
    const inner = a + b * (c - d);
    if (Math.abs(e) < 2 || inner === 0 || inner % e !== 0) return null;
    return {
      tex: `${Br(`${a}+${T(b)}\\times ${Pa(`${c}-${T(d)}`)}`)}\\div ${T(e)}`, ascii: `((${a})+(${b})*((${c})-(${d})))/(${e})`, value: q(inner / e),
      wrong: [cand(div(q((a + b) * (c - d)), q(e)), "precedence"), cand(add(q(a), div(q(b * (c - d)), q(e))), "ignored-parentheses")],
      steps: [
        { message: { key: "oo.step.parentheses" }, math: `${Br(`${a}+${T(b)}\\times ${T(c - d)}`)}\\div ${T(e)}` },
        { message: { key: "oo.step.brackets" }, math: `${T(inner)}\\div ${T(e)}` },
      ],
    };
  },
  (rng) => {
    const a = nz(rng, -6, 6), b = nz(rng, -30, 30), c = nz(rng, -6, 6), d = nz(rng, -6, 6), e = nz(rng, -30, 30);
    if (c === d || Math.abs(a) < 2) return null;
    const p = (c - d) ** 2;
    return {
      tex: `${a}\\times ${Br(`${b}-${Pa(`${c}-${T(d)}`)}^{2}`)}+${T(e)}`, ascii: `(${a})*((${b})-((${c})-(${d}))^2)+(${e})`, value: q(a * (b - p) + e),
      wrong: [cand(a * (b - (c * c - d * d)) + e, "power-of-difference"), cand(a * b - p + e, "precedence")],
      steps: [
        { message: { key: "oo.step.parentheses" }, math: `${a}\\times ${Br(`${b}-${T(c - d)}^{2}`)}+${T(e)}` },
        { message: { key: "oo.step.power" }, math: `${a}\\times ${Br(`${b}-${p}`)}+${T(e)}` },
        { message: { key: "oo.step.brackets" }, math: `${a}\\times ${T(b - p)}+${T(e)}` },
        { message: { key: "oo.step.multiply" }, math: `${T(a * (b - p))}+${T(e)}` },
      ],
    };
  },
];

OO_TEMPLATES[4] = [
  (rng) => {
    const a = nz(rng, -50, 50), b = nz(rng, -50, 50), c = nz(rng, -12, 12), d = nz(rng, -15, 15), e = nz(rng, -15, 15), f = nz(rng, -40, 40), g = nz(rng, -9, 9);
    const br = c * (d - e) - f;
    if (Math.abs(g) < 2 || br === 0 || br % g !== 0) return null;
    const brace = b + br / g;
    return {
      tex: `${a}-${Bc(`${b}+${Br(`${c}\\times ${Pa(`${d}-${T(e)}`)}-${T(f)}`)}\\div ${T(g)}`)}`,
      ascii: `(${a})-((${b})+((${c})*((${d})-(${e}))-(${f}))/(${g}))`,
      value: q(a - brace),
      wrong: [cand(a - b + br / g, "int-distribute-minus"), cand(sub(q(a), add(q(b + c * (d - e)), div(q(-f), q(g)))), "precedence")],
      steps: [
        { message: { key: "oo.step.parentheses" }, math: `${a}-${Bc(`${b}+${Br(`${c}\\times ${T(d - e)}-${T(f)}`)}\\div ${T(g)}`)}` },
        { message: { key: "oo.step.brackets" }, math: `${a}-${Bc(`${b}+${T(br)}\\div ${T(g)}`)}` },
        { message: { key: "oo.step.braces" }, math: `${a}-${Bc(`${b}+${T(br / g)}`)}=${a}-${T(brace)}` },
      ],
    };
  },
  (rng) => {
    const a = nz(rng, -40, 40), b = nz(rng, -40, 40), c = nz(rng, -9, 9), d = nz(rng, -9, 9), e = nz(rng, -9, 9), f = nz(rng, -50, 50);
    if (c === d || Math.abs(e) < 2) return null;
    const p = (c - d) ** 2, br = b - p, brace = a - br;
    return {
      tex: `${Bc(`${a}-${Br(`${b}-${Pa(`${c}-${T(d)}`)}^{2}`)}`)}\\times ${T(e)}+${T(f)}`,
      ascii: `((${a})-((${b})-((${c})-(${d}))^2))*(${e})+(${f})`,
      value: q(brace * e + f),
      wrong: [cand((a - (b - (c * c - d * d))) * e + f, "power-of-difference"), cand((a - b - p) * e + f, "int-distribute-minus"), cand(a - br * e + f, "precedence")],
      steps: [
        { message: { key: "oo.step.parentheses" }, math: `${Bc(`${a}-${Br(`${b}-${T(c - d)}^{2}`)}`)}\\times ${T(e)}+${T(f)}` },
        { message: { key: "oo.step.power" }, math: `${Bc(`${a}-${Br(`${b}-${p}`)}`)}\\times ${T(e)}+${T(f)}` },
        { message: { key: "oo.step.brackets" }, math: `${Bc(`${a}-${T(br)}`)}\\times ${T(e)}+${T(f)}` },
        { message: { key: "oo.step.braces" }, math: `${T(brace)}\\times ${T(e)}+${T(f)}` },
        { message: { key: "oo.step.multiply" }, math: `${T(brace * e)}+${T(f)}` },
      ],
    };
  },
  (rng) => {
    const a = rng.int(2, 9), k = nz(rng, -9, 9), m = nz(rng, -12, 12), d = nz(rng, -15, 15), b = nz(rng, -30, 30), f = nz(rng, -30, 30), g = nz(rng, -6, 6);
    if (Math.abs(k) < 2 || Math.abs(g) < 2) return null;
    const c = k * m, e = d - k, br = m + f, brace = b - br;
    return {
      tex: `-${a}^{2}+${Bc(`${b}-${Br(`${c}\\div ${Pa(`${d}-${T(e)}`)}+${T(f)}`)}`)}\\times ${T(g)}`,
      ascii: `-(${a}^2)+((${b})-((${c})/((${d})-(${e}))+(${f})))*(${g})`,
      value: q(-a * a + brace * g),
      wrong: [cand(a * a + brace * g, "power-sign"), cand(-a * a + (b - m + f) * g, "int-distribute-minus"), cand(-a * a + b - br * g, "precedence")],
      steps: [
        { message: { key: "oo.step.parentheses" }, math: `-${a}^{2}+${Bc(`${b}-${Br(`${c}\\div ${T(k)}+${T(f)}`)}`)}\\times ${T(g)}` },
        { message: { key: "oo.step.brackets" }, math: `-${a}^{2}+${Bc(`${b}-${Br(`${T(m)}+${T(f)}`)}`)}\\times ${T(g)}=-${a}^{2}+${Bc(`${b}-${T(br)}`)}\\times ${T(g)}` },
        { message: { key: "oo.step.braces" }, math: `-${a}^{2}+${T(brace)}\\times ${T(g)}` },
        { message: { key: "oo.step.power-sign", params: { a } }, math: `-${a * a}+${T(brace * g)}` },
      ],
    };
  },
];

export const integerOrderOfOperations = defineExercise({
  id: "integers.order-of-operations",
  topic: "arithmetic.integers",
  tags: ["integers", "order-of-operations", "parentheses", "powers"],
  curriculum: ["US.CCSS.6.EE.A.1", "US.CCSS.7.NS.A.3"],
  description:
    "Combined operations with integers. Level 0: products or quotients with a sum; level 1: negatives and parentheses; level 2: powers and the sign of -a²; level 3: parentheses inside square brackets; level 4: ( ) inside [ ] inside { }, with powers and exact divisions.",
  levels: 5,
  formats: OPEN_FIRST,
  generate({ rng, level }) {
    const built = rng.pick(OO_TEMPLATES[level]!)(rng);
    if (!built || built.value.den !== 1) return null;
    const v = built.value.num;
    return finish(rng, {
      prompt: CALC(rng),
      math: built.tex,
      params: { expr: built.ascii },
      answer: built.value,
      fmt: "frac",
      candidates: [...built.wrong, cand(-v, "int-sign-of-result")],
      pick: onlyIntegers,
      solution: [...built.steps, { message: { key: "oo.step.result" }, math: `=${v}` }],
      hint: level >= 3 ? "hint.grouping" : "hint.oo",
    });
  },
});

// ---------------------------------------------------------------------------------------------
// integers.absolute-value

const abs = (x: string) => `\\left|${x}\\right|`;

const ABS_TEMPLATES: Record<number, ((rng: Rng) => Built | null)[]> = {
  0: [
    (rng) => {
      const a = nz(rng, -25, 25), b = nz(rng, -25, 25);
      if (a > 0 && b > 0) return null;
      const v = Math.abs(a) + Math.abs(b);
      return {
        tex: `${abs(String(a))}+${abs(String(b))}`, ascii: `abs(${a})+abs(${b})`, value: q(v),
        wrong: [cand(a + b, "abs-not-applied"), cand(-v, "abs-negates")],
        steps: [{ message: { key: "abs.step.distance" }, math: `${Math.abs(a)}+${Math.abs(b)}` }],
      };
    },
    (rng) => {
      const a = nz(rng, -30, 30), b = nz(rng, -30, 30);
      if (a > 0 && b > 0) return null;
      const v = Math.abs(a) - Math.abs(b);
      return {
        tex: `${abs(String(a))}-${abs(String(b))}`, ascii: `abs(${a})-abs(${b})`, value: q(v),
        wrong: [cand(a - b, "abs-not-applied"), cand(Math.abs(a - b), "abs-split"), cand(Math.abs(a) + Math.abs(b), "int-sign-of-result")],
        steps: [{ message: { key: "abs.step.distance" }, math: `${Math.abs(a)}-${Math.abs(b)}` }],
      };
    },
  ],
  1: [
    (rng) => {
      const a = nz(rng, -30, 30), b = nz(rng, -30, 30);
      if (Math.sign(a) === Math.sign(b)) return null;
      const v = Math.abs(a - b);
      return {
        tex: abs(`${a}-${T(b)}`), ascii: `abs((${a})-(${b}))`, value: q(v),
        wrong: [cand(Math.abs(a) - Math.abs(b), "abs-split"), cand(a - b, "abs-not-applied"), cand(Math.abs(Math.abs(a) - Math.abs(b)), "abs-split")],
        steps: [
          { message: { key: "abs.step.inside" }, math: abs(String(a - b)) },
          { message: { key: "abs.step.distance" }, math: String(v) },
        ],
      };
    },
    (rng) => {
      const a = nz(rng, -20, 20), b = nz(rng, -20, 20), c = nz(rng, -20, 20);
      if (a > 0) return null;
      const v = -Math.abs(a) + Math.abs(b - c);
      return {
        tex: `-${abs(String(a))}+${abs(`${b}-${T(c)}`)}`, ascii: `-abs(${a})+abs((${b})-(${c}))`, value: q(v),
        wrong: [cand(Math.abs(a) + Math.abs(b - c), "abs-negates"), cand(-Math.abs(a) + Math.abs(b) - Math.abs(c), "abs-split"), cand(a + b - c, "abs-not-applied")],
        steps: [
          { message: { key: "abs.step.inside" }, math: `-${abs(String(a))}+${abs(String(b - c))}` },
          { message: { key: "abs.step.distance" }, math: `-${Math.abs(a)}+${Math.abs(b - c)}` },
        ],
      };
    },
  ],
  2: [
    (rng) => {
      const c = nz(rng, -9, 9);
      if (Math.abs(c) < 2) return null;
      const k = rng.int(1, 9), a = nz(rng, -30, 30), b = rng.chance(0.5) ? a - k * Math.abs(c) : a + k * Math.abs(c);
      const v = Math.abs(a - b) / Math.abs(c);
      return {
        tex: `${abs(`${a}-${T(b)}`)}\\div ${abs(String(c))}`, ascii: `abs((${a})-(${b}))/abs(${c})`, value: q(v),
        wrong: [cand(div(q(Math.abs(a) - Math.abs(b)), q(Math.abs(c))), "abs-split"), cand(div(q(a - b), q(c)), "abs-not-applied"), cand(-v, "abs-negates")],
        steps: [
          { message: { key: "abs.step.inside" }, math: `${abs(String(a - b))}\\div ${abs(String(c))}` },
          { message: { key: "abs.step.distance" }, math: `${Math.abs(a - b)}\\div ${Math.abs(c)}=${v}` },
        ],
      };
    },
    (rng) => {
      const a = nz(rng, -15, 15), b = nz(rng, -6, 6), c = nz(rng, -6, 6);
      const v = Math.abs(a + b * c);
      return {
        tex: abs(`${a}+${T(b)}\\times ${T(c)}`), ascii: `abs((${a})+(${b})*(${c}))`, value: q(v),
        wrong: [cand(Math.abs(a) + Math.abs(b) * Math.abs(c), "abs-split"), cand(a + b * c, "abs-not-applied"), cand(Math.abs((a + b) * c), "precedence")],
        steps: [
          { message: { key: "abs.step.inside" }, math: abs(`${a}+${T(b * c)}`) },
          { message: { key: "abs.step.distance" }, math: `${abs(String(a + b * c))}=${v}` },
        ],
      };
    },
    (rng) => {
      const a = nz(rng, -9, 9), b = nz(rng, -9, 9), c = nz(rng, -9, 9), d = nz(rng, -9, 9);
      const v = Math.abs(a) * Math.abs(b) - Math.abs(c * d);
      return {
        tex: `${abs(String(a))}\\times ${abs(String(b))}-${abs(`${c}\\times ${T(d)}`)}`, ascii: `abs(${a})*abs(${b})-abs((${c})*(${d}))`, value: q(v),
        wrong: [cand(a * b - c * d, "abs-not-applied"), cand(Math.abs(a) * Math.abs(b) + Math.abs(c * d), "int-sign-of-result"), cand(-v, "abs-negates")],
        steps: [{ message: { key: "abs.step.distance" }, math: `${Math.abs(a)}\\times ${Math.abs(b)}-${Math.abs(c * d)}` }],
      };
    },
  ],
};

export const integerAbsoluteValue = defineExercise({
  id: "integers.absolute-value",
  topic: "arithmetic.integers",
  tags: ["integers", "absolute-value"],
  curriculum: ["US.CCSS.6.NS.C.7"],
  description:
    "Evaluate expressions with absolute value. Level 0: sums and differences of absolute values; level 1: an operation inside the bars; level 2: products, quotients and order of operations inside the bars.",
  levels: 3,
  formats: OPEN_FIRST,
  generate({ rng, level }) {
    const built = rng.pick(ABS_TEMPLATES[level]!)(rng);
    if (!built || built.value.den !== 1) return null;
    const v = built.value.num;
    return finish(rng, {
      prompt: CALC(rng),
      math: built.tex,
      params: { expr: built.ascii },
      answer: built.value,
      fmt: "frac",
      candidates: built.wrong,
      pick: onlyIntegers,
      solution: [...built.steps, { message: { key: "oo.step.result" }, math: `=${v}` }],
      hint: "hint.abs",
    });
  },
});

// ---------------------------------------------------------------------------------------------
// integers.compare

/**
 * Levels 3 and 4 of integers.compare: `n` integers written with the same `digits` digits in different orders
 * (4053, −4035, 4503, −4350…), half of them negative or so. Only place value tells them apart.
 */
function sameDigitInts(rng: Rng, n: number, digits: number): number[] | null {
  const pool = rng.shuffle([0, 1, 2, 3, 4, 5, 6, 7, 8, 9]).slice(0, digits);
  const out: number[] = [];
  for (let t = 0; t < 60 && out.length < n; t++) {
    const ds = rng.shuffle(pool);
    if (ds[0] === 0) continue;
    const v = Number(ds.join("")) * (rng.chance(0.5) ? -1 : 1);
    if (!out.includes(v) && !out.includes(-v)) out.push(v);
  }
  return out.length === n ? out : null;
}

export const integerCompare = defineExercise({
  id: "integers.compare",
  topic: "arithmetic.integers",
  tags: ["integers", "order", "number-line"],
  curriculum: ["US.CCSS.6.NS.C.7"],
  description:
    "Order integers. Levels 0 and 1: pick the greatest or least of four integers (level 1 adds negatives with large absolute value); level 2: the number in a given position after ordering five integers; level 3: five four-digit integers written with the same digits, some negative; level 4: six five-digit integers with the same digits. In the order format: put the four (level 2 and 3: five; level 4: six) integers in order, from least to greatest or the other way round.",
  levels: 5,
  formats: ["order", ...STANDARD_FORMATS],
  generate({ rng, level, format }) {
    const n = level <= 1 ? 4 : level === 2 ? 5 : level === 3 ? 5 : 6;
    const nums = level <= 2 ? distinctInts(rng, n, -(level === 0 ? 10 : level === 1 ? 60 : 99), level === 0 ? 10 : level === 1 ? 60 : 99) : sameDigitInts(rng, n, level + 1);
    if (!nums || nums.filter((v) => v < 0).length < 2) return null;
    const asc = [...nums].sort((a, b) => a - b);
    const byAbs = [...nums].sort((a, b) => Math.abs(a) - Math.abs(b) || a - b);
    if (format === "order") {
      const direction = rng.chance(0.5) ? "asc" : "desc";
      return orderBody({
        values: nums.map((v) => R(v)),
        fmt: "frac",
        direction,
        prompt: variant(rng, `cmp.order.prompt.${direction}`, 3),
        params: { kind: "order", direction, numbers: nums },
        solution: orderSteps({ message: { key: "cmp.int.step.order" } }, asc.map((v) => R(v)), direction, "frac"),
        hint: "hint.cmp.int",
      });
    }
    let kind: string, k = 0, value: number, typed: Cand[];
    if (level < 2) {
      kind = rng.chance(0.5) ? "greatest" : "least";
      const maxPos = Math.max(0, ...nums.filter((v) => v > 0));
      if (level === 1 && !nums.some((v) => v < 0 && -v > maxPos)) return null;
      value = kind === "greatest" ? asc[n - 1]! : asc[0]!;
      const absPick = kind === "greatest" ? byAbs[n - 1]! : byAbs[0]!;
      typed = [cand(kind === "greatest" ? asc[0]! : asc[n - 1]!, "int-reversed-order"), cand(absPick, "int-abs-compare")];
    } else {
      kind = "position";
      k = rng.int(2, n - 1);
      value = asc[k - 1]!;
      typed = [cand(asc[n - k]!, "int-reversed-order"), cand(byAbs[k - 1]!, "int-abs-compare")];
    }
    // Every option is one of the given numbers; the first mistake that explains a number names it.
    const seen = new Set<number>([value]);
    const candidates: Cand[] = [];
    for (const c of [...typed, ...nums.map((v) => cand(v, "int-compare-misread"))]) {
      if (seen.has(c.value.num)) continue;
      seen.add(c.value.num);
      candidates.push(c);
    }
    const list = nums.map(int).join(", ");
    return finish(rng, {
      prompt: variant(rng, `cmp.int.prompt.${kind}`, 3, kind === "position" ? { list, k } : { list }),
      math: nums.join(",\\quad "),
      params: { kind, numbers: nums, ...(kind === "position" ? { k } : {}) },
      answer: R(value),
      fmt: "frac",
      candidates: candidates.slice(0, 3),
      fallbacks: candidates.slice(3),
      solution: [
        { message: { key: "cmp.int.step.order" }, math: asc.join("<") },
        { message: { key: `cmp.step.${kind}`, params: { k } }, math: String(value) },
      ],
      hint: "hint.cmp.int",
    });
  },
});

// ---------------------------------------------------------------------------------------------
// integers.powers

interface PowerDraw {
  tex: string;
  ascii: string;
  value: number;
  wrong: Cand[];
  steps: SolutionStep[];
  kind: string;
}

/** One power expression of the level, with its value, the modelled mistakes and the worked steps; null to redraw. */
function drawPower(rng: Rng, level: number): PowerDraw | null {
  let tex: string, ascii: string, value: number, wrong: Cand[], steps: SolutionStep[], kind: string;
  if (level === 0) {
    kind = "basic";
    const a = rng.int(2, 10), n = rng.int(2, a <= 3 ? 6 : a <= 5 ? 4 : 3);
    value = a ** n;
    tex = `${a}^{${n}}`;
    ascii = `${a}^${n}`;
    wrong = [cand(a * n, "power-times-exponent"), cand(a ** (n - 1), "power-off-by-one"), cand(n ** a, "power-swapped"), cand(a ** (n + 1), "power-off-by-one")];
    steps = [{ message: { key: "pow.step.repeated", params: { a, n } }, math: `${Array(n).fill(a).join("\\times ")}=${value}` }];
  } else if (level === 1) {
    const a = rng.int(2, 6), n = rng.int(2, a <= 3 ? 5 : 3);
    const zero = rng.chance(0.2);
    if (zero) {
      kind = "zero";
      const base = rng.chance(0.5) ? a : -a;
      value = 1;
      tex = `${intTex(base)}^{0}`;
      ascii = `(${base})^0`;
      wrong = [cand(0, "zero-exponent"), cand(base, "zero-exponent"), cand(-1, "power-sign")];
      steps = [{ message: { key: "pow.step.zero" }, math: `${tex}=1` }];
    } else if (rng.chance(0.5)) {
      kind = "negative-base";
      value = (-a) ** n;
      tex = `(-${a})^{${n}}`;
      ascii = `(-${a})^${n}`;
      wrong = [cand(-value, "power-sign"), cand(-a * n, "power-times-exponent"), cand((-a) ** (n - 1), "power-off-by-one")];
      steps = [{ message: { key: "pow.step.negative-base", params: { n } }, math: `${Array(n).fill(`(-${a})`).join("\\times ")}=${value}` }];
    } else {
      kind = "minus-power";
      value = -(a ** n);
      tex = `-${a}^{${n}}`;
      ascii = `-(${a}^${n})`;
      wrong = [cand(a ** n, "power-sign"), cand(-a * n, "power-times-exponent"), cand(-(a ** (n - 1)), "power-off-by-one")];
      steps = [{ message: { key: "pow.step.minus-power", params: { a, n } }, math: `-(${Array(n).fill(a).join("\\times ")})=${value}` }];
    }
  } else {
    const a = rng.int(2, 5);
    if (rng.chance(0.5)) {
      kind = "product-quotient";
      const m = rng.int(2, 8), k = rng.int(2, 6), e = rng.int(0, a === 2 ? 6 : 3), p = m + k - e;
      if (p < 1) return null;
      value = a ** e;
      tex = `${a}^{${m}}\\times ${a}^{${k}}\\div ${a}^{${p}}`;
      ascii = `${a}^${m}*${a}^${k}/${a}^${p}`;
      const mk = m * k - p;
      wrong = [cand(mk >= 0 && mk <= 12 ? a ** mk : a ** (e + 1), mk >= 0 && mk <= 12 ? "power-multiplied-exponents" : "power-off-by-one"), cand(a * e, "power-times-exponent"), cand(e, "power-exponent-only")];
      steps = [
        { message: { key: "pow.step.same-base" }, math: `${a}^{${m}+${k}-${p}}=${a}^{${e}}` },
        { message: { key: e === 0 ? "pow.step.zero" : "pow.step.evaluate" }, math: `${a}^{${e}}=${value}` },
      ];
    } else {
      kind = "power-of-power";
      const m = rng.int(2, 3), k = rng.int(2, 3);
      if (a ** (m * k) > 100000) return null;
      value = a ** (m * k);
      tex = `\\left(${a}^{${m}}\\right)^{${k}}`;
      ascii = `(${a}^${m})^${k}`;
      wrong = [cand(a ** (m + k), "power-added-exponents"), cand(a * m * k, "power-times-exponent"), cand(a ** (m * k - 1), "power-off-by-one")];
      steps = [
        { message: { key: "pow.step.power-of-power" }, math: `${a}^{${m}\\times ${k}}=${a}^{${m * k}}` },
        { message: { key: "pow.step.evaluate" }, math: `=${value}` },
      ];
    }
  }
  return { tex, ascii, value, wrong, steps, kind };
}

/** Plain-text power for a matching item: "2^5", "(−3)^4", "−2^4". */
const powerText = (ascii: string) => ascii.replace(/^-\((\d+\^\d+)\)$/, "-$1").replace(/-/g, "−").replace(/\*/g, " × ").replace(/\//g, " ÷ ");

/**
 * Match four powers of the level with their values; the fifth value is a typical mistake (a × n, a sign slip…)
 * made on one of them, and equals none of the four.
 */
function matchPowers(rng: Rng, level: number): InstanceBody | null {
  const draws: PowerDraw[] = [];
  for (let t = 0; t < 60 && draws.length < 4; t++) {
    const d = drawPower(rng, level);
    if (d && !draws.some((x) => x.value === d.value || x.ascii === d.ascii)) draws.push(d);
  }
  if (draws.length < 4) return null;
  const decoys = draws.flatMap((d) => d.wrong.filter((w) => w.value.den === 1 && !draws.some((x) => x.value === w.value.num)).map((w) => ({ value: w.value.num, errorType: w.errorType })));
  if (!decoys.length) return null;
  const decoy = rng.pick(decoys);
  const values = rng.shuffle([...draws.map((d) => d.value), decoy.value]);
  const pairs = draws.map((d) => values.indexOf(d.value));
  if (pairs.every((k, i) => k === i)) return null;
  return {
    prompt: variant(rng, "pow.match.prompt", 3),
    params: { kind: "match", powers: draws.map((d) => d.ascii), values, decoy: decoy.errorType },
    answer: {
      kind: "match",
      left: draws.map((d) => ({ display: powerText(d.ascii), math: d.tex })),
      right: values.map((v) => ({ display: int(v), math: String(v) })),
      pairs,
    },
    distractors: [],
    hints: { general: { key: "hint.pow" } },
    solution: [...draws.map((d) => ({ message: d.steps[0]!.message, math: `${d.tex}=${d.value}` })), { message: { key: "pow.match.step.decoy", params: { value: int(decoy.value) } }, math: String(decoy.value) }],
  };
}

export const integerPowers = defineExercise({
  id: "integers.powers",
  topic: "arithmetic.integers",
  tags: ["integers", "powers", "exponents"],
  curriculum: ["US.CCSS.6.EE.A.1", "US.CCSS.8.EE.A.1"],
  description:
    "Powers of integers. Level 0: positive bases; level 1: negative bases, -aⁿ versus (-a)ⁿ and zero exponents; level 2: product, quotient and power-of-a-power rules.",
  levels: 3,
  formats: [...OPEN_FIRST, "match"],
  generate({ rng, level, format }) {
    if (format === "match") return matchPowers(rng, level);
    const d = drawPower(rng, level);
    if (!d) return null;
    const { tex, ascii, value, wrong, steps, kind } = d;
    return finish(rng, {
      prompt: CALC(rng),
      math: tex,
      params: { kind, expr: ascii },
      answer: R(value),
      fmt: "frac",
      candidates: wrong,
      pick: onlyIntegers,
      solution: steps,
      hint: "hint.pow",
    });
  },
});

// ---------------------------------------------------------------------------------------------
// integers.roots

const rootTex = (index: number, x: number | string) => (index === 2 ? `\\sqrt{${x}}` : `\\sqrt[${index}]{${x}}`);
const rootAscii = (index: number, x: number) => (index === 2 ? `sqrt(${x})` : `root(${index},${x})`);

export const integerRoots = defineExercise({
  id: "integers.roots",
  topic: "arithmetic.integers",
  tags: ["integers", "roots", "square-root", "cube-root"],
  curriculum: ["US.CCSS.8.EE.A.2"],
  description:
    "Exact roots of integers. Level 0: square roots of perfect squares; level 1: cube and fourth roots, with negative radicands for odd indices; level 2: sums and products of roots.",
  levels: 3,
  formats: OPEN_FIRST,
  generate({ rng, level }) {
    let tex: string, ascii: string, value: number, wrong: Cand[], steps: SolutionStep[], kind: string;
    if (level === 0) {
      kind = "square";
      const k = rng.int(2, 20), x = k * k;
      value = k;
      tex = rootTex(2, x);
      ascii = rootAscii(2, x);
      wrong = [cand(x / 2, "root-divided-by-index"), cand(k + 1, "root-near-square"), cand(k - 1, "root-near-square"), cand(2 * k, "root-divided-by-index")];
      steps = [{ message: { key: "root.step.square", params: { k, x } }, math: `${k}^{2}=${x}\\Rightarrow ${tex}=${k}` }];
    } else if (level === 1) {
      const index = rng.chance(0.65) ? 3 : 4;
      kind = index === 3 ? "cube" : "fourth";
      const k = index === 3 ? rng.int(2, 9) : rng.int(2, 5), neg = index === 3 && rng.chance(0.5);
      const x = (neg ? -1 : 1) * k ** index;
      value = neg ? -k : k;
      tex = rootTex(index, x);
      ascii = rootAscii(index, x);
      wrong = [cand(-value, "root-sign"), cand(x / index, "root-divided-by-index"), cand(value * index, "root-divided-by-index")];
      steps = [{ message: { key: "root.step.power", params: { index } }, math: `${intTex(value)}^{${index}}=${x}\\Rightarrow ${tex}=${value}` }];
    } else {
      const p = rng.int(2, 15), c = rng.int(2, 6) * (rng.chance(0.5) ? -1 : 1);
      const a = p * p, b = c ** 3;
      if (rng.chance(0.5)) {
        kind = "sum";
        value = p - c;
        tex = `${rootTex(2, a)}-${rootTex(3, b)}`;
        ascii = `${rootAscii(2, a)}-${rootAscii(3, b)}`;
        wrong = [cand(p + c, "root-sign"), cand(a / 2 - c, "root-divided-by-index"), cand(-value, "int-sign-of-result")];
      } else {
        kind = "product";
        value = p * c;
        tex = `${rootTex(2, a)}\\times ${rootTex(3, b)}`;
        ascii = `${rootAscii(2, a)}*${rootAscii(3, b)}`;
        wrong = [cand(-value, "root-sign"), cand(p + c, "int-wrong-operation"), cand((a / 2) * c, "root-divided-by-index")];
      }
      steps = [
        { message: { key: "root.step.each" }, math: `${rootTex(2, a)}=${p},\\quad ${rootTex(3, b)}=${c}` },
        { message: { key: "oo.step.combine" }, math: `${kind === "sum" ? `${p}-${intTex(c)}` : `${p}\\times ${intTex(c)}`}=${value}` },
      ];
    }
    return finish(rng, {
      prompt: CALC(rng),
      math: tex,
      params: { kind, expr: ascii },
      answer: R(value),
      fmt: "frac",
      candidates: wrong,
      pick: onlyIntegers,
      solution: steps,
      hint: "hint.root",
    });
  },
});

// ---------------------------------------------------------------------------------------------
// integers.logarithms

const logTex = (b: number, x: string) => `\\log_{${b}}${x}`;

export const integerLogarithms = defineExercise({
  id: "integers.logarithms",
  topic: "arithmetic.integers",
  tags: ["logarithms", "powers"],
  curriculum: ["US.CCSS.HSF-BF.B.5"],
  description:
    "Logarithms with integer results. Level 0: bases 2, 3 and 10; level 1: bases up to 9, including log of 1 and of the base; level 2: negative results, an unknown base, and sums of logarithms.",
  levels: 3,
  formats: OPEN_FIRST,
  generate({ rng, level }) {
    let tex: string, ascii: string, value: number, wrong: Cand[], steps: SolutionStep[], kind: string;
    let prompt = CALC(rng);
    if (level <= 1) {
      kind = "basic";
      const b = level === 0 ? rng.pick([2, 3, 10]) : rng.int(2, 9);
      let n = level === 0 ? rng.int(1, b === 2 ? 7 : b === 3 ? 5 : 5) : rng.int(0, b <= 3 ? 7 : 4);
      if (level === 1 && n > 1 && rng.chance(0.15)) n = rng.int(0, 1);
      if (level === 0 && n === 1) return null;
      const x = b ** n;
      value = n;
      tex = logTex(b, String(x));
      ascii = `log(${b},${x})`;
      wrong =
        n === 0
          ? [cand(1, "log-of-one"), cand(b, "log-of-one")]
          : n === 1
            ? [cand(b, "log-of-base"), cand(0, "log-of-one")]
            : [cand(x / b, "log-divided-by-base"), cand(n + 1, "log-off-by-one"), cand(n - 1, "log-off-by-one")];
      steps = [{ message: { key: "log.step.power", params: { b, x } }, math: `${b}^{${n}}=${x}\\Rightarrow ${tex}=${n}` }];
    } else {
      const r = rng.int(0, 2);
      if (r === 0) {
        kind = "negative";
        const b = rng.int(2, 6), n = rng.int(1, b === 2 ? 6 : 3), x = b ** n;
        value = -n;
        tex = logTex(b, `\\frac{1}{${x}}`);
        ascii = `log(${b},1/${x})`;
        wrong = [cand(n, "log-sign"), cand(-x / b, "log-divided-by-base"), cand(-n - 1, "log-off-by-one")];
        steps = [{ message: { key: "log.step.reciprocal", params: { b } }, math: `\\frac{1}{${x}}=${b}^{-${n}}\\Rightarrow ${tex}=-${n}` }];
      } else if (r === 1) {
        kind = "unknown-base";
        const b = rng.int(2, 9), n = rng.int(2, b <= 3 ? 6 : 3), x = b ** n;
        value = b;
        prompt = variant(rng, "log.prompt.base", 3, { x, n });
        tex = `\\log_{b}${x}=${n}`;
        ascii = `root(${n},${x})`;
        wrong = [cand(x / n, "log-divided-by-exponent"), cand(n, "log-confused-unknown"), cand(b + 1, "log-off-by-one")];
        steps = [{ message: { key: "log.step.definition" }, math: `b^{${n}}=${x}\\Rightarrow b=${b}` }];
      } else {
        kind = "sum";
        const b = rng.int(2, 5), m = rng.int(1, b === 2 ? 5 : 3), k = rng.int(1, b === 2 ? 5 : 3);
        const x = b ** m, y = b ** k;
        value = m + k;
        tex = `${logTex(b, String(x))}+${logTex(b, String(y))}`;
        ascii = `log(${b},${x})+log(${b},${y})`;
        wrong = [cand(m * k, "log-multiplied"), cand(x / b + y / b, "log-divided-by-base"), cand(value + 1, "log-off-by-one")];
        steps = [
          { message: { key: "log.step.each" }, math: `${logTex(b, String(x))}=${m},\\quad ${logTex(b, String(y))}=${k}` },
          { message: { key: "oo.step.combine" }, math: `${m}+${k}=${value}` },
        ];
      }
    }
    return finish(rng, {
      prompt,
      math: tex,
      params: { kind, expr: ascii },
      answer: R(value),
      fmt: "frac",
      candidates: wrong,
      pick: onlyIntegers,
      solution: steps,
      hint: "hint.log",
    });
  },
});

export const integers = [
  integerAddSubtract,
  integerMultiplyDivide,
  integerOrderOfOperations,
  integerAbsoluteValue,
  integerCompare,
  integerPowers,
  integerRoots,
  integerLogarithms,
];

