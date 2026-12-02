import { defineExercise, pickRationalDistractors, rat, ratLatex, ratText, rational, STANDARD_FORMATS } from "@exammaker/core";
import type { Distractor, FigureSpec, InstanceBody, Rational, RationalCandidate, Rng } from "@exammaker/core";

const { add, div, eq, neg, sub, toNumber } = rational;

type Pt = { x: Rational; y: Rational };

const PROMPT_VARIANTS = 6;
const R = (n: number, d = 1) => rat(n, d);
const frac = (r: Rational) => `${r.num}/${r.den}`;
const ptText = (name: string, p: Pt) => `${name}(${ratText(p.x)}, ${ratText(p.y)})`;

type Case = "general" | "horizontal" | "vertical";

function drawPoints(rng: Rng, level: number): { a: Pt; b: Pt; kind: Case } | null {
  const r = (lo: number, hi: number) => rng.int(lo, hi);
  if (level === 0) {
    // first quadrant, integer slope
    const x1 = r(0, 8), m = r(1, 4) * rng.sign(), dx = r(1, 4) * rng.sign(), y1 = r(0, 9);
    const x2 = x1 + dx, y2 = y1 + m * dx;
    if (x2 < 0 || y2 < 0 || x2 > 9 || y2 > 9) return null;
    return { a: { x: R(x1), y: R(y1) }, b: { x: R(x2), y: R(y2) }, kind: "general" };
  }
  if (level === 1) {
    const [x1, y1, x2, y2] = [r(-7, 7), r(-7, 7), r(-7, 7), r(-7, 7)];
    if (![x1, y1, x2, y2].some((v) => v < 0) || x1 === x2 || y1 === y2) return null;
    const m = div(sub(R(y2), R(y1)), sub(R(x2), R(x1)));
    if (Math.abs(m.num) === m.den) return null; // avoid |m| = 1
    return { a: { x: R(x1), y: R(y1) }, b: { x: R(x2), y: R(y2) }, kind: "general" };
  }
  if (rng.chance(0.25)) {
    const a = r(-6, 6), b = r(-6, 6), d = r(2, 6) * rng.sign();
    const horizontal = rng.chance(0.5);
    const x2 = horizontal ? a + d : a, y2 = horizontal ? b : b + d;
    if (Math.abs(x2) > 7 || Math.abs(y2) > 7) return null;
    return { a: { x: R(a), y: R(b) }, b: { x: R(x2), y: R(y2) }, kind: horizontal ? "horizontal" : "vertical" };
  }
  // halves
  const h = () => R(r(-9, 9), 2);
  const p: Pt = { x: h(), y: h() }, q: Pt = { x: h(), y: h() };
  if (![p.x, p.y, q.x, q.y].some((v) => v.den === 2) || eq(p.x, q.x) || eq(p.y, q.y)) return null;
  const m = div(sub(q.y, p.y), sub(q.x, p.x));
  if (Math.abs(m.num) === m.den) return null;
  return { a: p, b: q, kind: "general" };
}

export const slopeTwoPoints = defineExercise({
  id: "geometry.slope-two-points",
  topic: "analytic-geometry.linear-function",
  tags: ["slope", "coordinate-plane", "figure"],
  curriculum: ["US.CCSS.8.EE.B.5", "US.CCSS.HSG-GPE.B.5"],
  description:
    "Slope of the line through two points drawn on a coordinate plane. Level 0: first quadrant, integer slope; level 1: negative coordinates, fractional slope; level 2: half-integer coordinates, horizontal and vertical lines.",
  levels: 3,
  formats: STANDARD_FORMATS,
  generate({ rng, level }) {
    const drawn = drawPoints(rng, level);
    if (!drawn) return null;
    const { a, b, kind } = drawn;
    const dy = sub(b.y, a.y), dx = sub(b.x, a.x);

    let answer: InstanceBody["answer"];
    const wrong: RationalCandidate[] = [];
    const extraText: Distractor[] = [];
    let solution: InstanceBody["solution"];

    if (kind === "vertical") {
      answer = {
        kind: "keyword",
        accepted: ["undefined", "no slope", "does not exist", "infinite", "indefinida", "no existe", "no tiene pendiente", "infinita"],
        display: "undefined",
        displayMessage: UNDEFINED,
      };
      wrong.push({ value: R(0), errorType: "confused-horizontal" }, { value: dy, errorType: "forgot-run" }, { value: neg(dy), errorType: "forgot-run" }, { value: R(1), errorType: "arithmetic" });
      solution = [
        { message: { key: "slope.step.formula" }, math: `m=\\frac{y_2-y_1}{x_2-x_1}=\\frac{${ratLatex(dy)}}{0}` },
        { message: { key: "slope.step.vertical" } },
      ];
    } else {
      const m = div(dy, dx);
      answer = { kind: "rational", value: m, display: ratText(m), math: ratLatex(m), equivalence: "value" };
      if (kind === "horizontal") {
        extraText.push({ display: "undefined", displayMessage: UNDEFINED, errorType: "confused-vertical" });
        wrong.push({ value: dx, errorType: "forgot-rise" }, { value: neg(dx), errorType: "forgot-rise" }, { value: R(1), errorType: "arithmetic" });
      } else {
        wrong.push(
          { value: div(dx, dy), errorType: "inverted-ratio" },
          { value: neg(m), errorType: "mixed-order" },
          { value: neg(div(dx, dy)), errorType: "inverted-ratio" },
          { value: dy, errorType: "forgot-run" },
        );
        const sx = add(b.x, a.x), sy = add(b.y, a.y);
        if (sx.num !== 0) wrong.push({ value: div(sy, sx), errorType: "added-instead-of-subtracted" }, { value: div(dy, sx), errorType: "added-instead-of-subtracted" });
      }
      solution = [
        { message: { key: "slope.step.formula" }, math: "m=\\frac{y_2-y_1}{x_2-x_1}" },
        { message: { key: "slope.step.substitute" }, math: `m=\\frac{${ratLatex(b.y)}-${paren(a.y)}}{${ratLatex(b.x)}-${paren(a.x)}}=\\frac{${ratLatex(dy)}}{${ratLatex(dx)}}` },
        { message: { key: "slope.step.result" }, math: `m=${ratLatex(m)}` },
      ];
    }

    // Distractors. For a horizontal line, one of the three is the non-numeric "undefined".
    const fallbacks: RationalCandidate[] = [R(1), R(2), R(-1), R(-2), R(3), R(1, 2), R(-1, 2)].map((value) => ({ value, errorType: "arithmetic" }));
    const sentinel = R(1_000_003); // a keyword answer never equals any numeric candidate
    const numeric = pickRationalDistractors(rng, answer.kind === "rational" ? answer.value : sentinel, wrong, fallbacks, 3 - extraText.length);
    if (!numeric) return null;
    const all: Distractor[] = [...numeric, ...extraText];

    const hints: InstanceBody["hints"] = { general: { key: "hint.slope.general" } };
    for (const d of all) hints[d.errorType] = { key: `hint.${d.errorType}` };

    const pts = [a.x, a.y, b.x, b.y].map(toNumber);
    const range = Math.max(5, Math.ceil(Math.max(...pts.map(Math.abs))) + 1);
    const firstQuadrant = level === 0;
    const pa = { x: toNumber(a.x), y: toNumber(a.y) }, pb = { x: toNumber(b.x), y: toNumber(b.y) };
    const figure: FigureSpec = {
      kind: "cartesian",
      viewport: { xMin: firstQuadrant ? 0 : -range, xMax: range, yMin: firstQuadrant ? 0 : -range, yMax: range },
      gridStep: 1,
      alt: { key: "slope.figure.alt", params: { a: ptText("A", a), b: ptText("B", b) } },
      elements: [
        { type: "line", through: [pa, pb], role: "line" },
        { type: "point", at: pa, label: "A", role: "a" },
        { type: "point", at: pb, label: "B", role: "b" },
      ],
    };

    return {
      prompt: { key: `slope.prompt.${rng.int(1, PROMPT_VARIANTS)}`, params: { a: ptText("A", a), b: ptText("B", b) } },
      math: undefined,
      figure,
      params: { case: kind, a: [frac(a.x), frac(a.y)], b: [frac(b.x), frac(b.y)] },
      answer,
      distractors: all,
      hints,
      solution,
    };
  },
});

/** "undefined" as a slope value; `display` keeps the English word as a stable fallback. */
const UNDEFINED = { key: "slope.value.undefined" } as const;

const paren = (r: Rational) => (r.num < 0 ? `(${ratLatex(r)})` : ratLatex(r));
