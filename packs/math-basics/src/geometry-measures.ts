/**
 * Geometry with numbers: the Pythagorean theorem, distance between two points (with a figure), areas of
 * triangles and quadrilaterals, and the area and circumference of a circle (with π ≈ 3.14).
 */
import { defineExercise, OPEN_FIRST, rational } from "@exammaker/core";
import type { FigureSpec, Rational, Rng, SolutionStep } from "@exammaker/core";
import { type Cand, type DecimalRange, R, atLevel, cand, decLatex, decText, decimalIn, finish, int, keepPlaces, placesOf, showLatex, variant } from "@exammaker/kit-math/kit";

const { add, sub, mul, div } = rational;

const TRIPLES: [number, number, number][] = [
  [3, 4, 5],
  [5, 12, 13],
  [8, 15, 17],
  [7, 24, 25],
  [20, 21, 29],
  [9, 40, 41],
];
const dl = (r: Rational) => decLatex(r) as string;
const terminating = (r: Rational) => decText(r) !== null;
const positive = { keep: (r: Rational) => r.num > 0 && terminating(r) };
const UNITS = ["cm", "m"];

/** x rounded to `places` decimals as an exact rational; null when x sits too close to a rounding boundary. */
function rounded(x: number, places: number): Rational | null {
  const scaled = x * 10 ** places;
  if (Math.abs(scaled - Math.floor(scaled) - 0.5) < 1e-6) return null;
  return R(Math.round(scaled), 10 ** places);
}
const PLACE: Record<number, string> = { 2: "hundredths", 3: "thousandths" };
const isSquare = (n: number) => Math.round(Math.sqrt(n)) ** 2 === n;
/** True when r is the square of a rational, so its square root is exact. */
const rationalSquare = (r: Rational) => isSquare(r.num) && isSquare(r.den);
const dt = (r: Rational) => decText(r) as string;

/** A Pythagorean triple scaled by k, with the hypotenuse at most `max`. */
function triple(rng: Rng, max: number, first = TRIPLES.length): [number, number, number] | null {
  const t = rng.pick(TRIPLES.slice(0, first));
  const k = rng.int(1, Math.max(1, Math.floor(max / t[2])));
  const [a, b, c] = t.map((v) => v * k) as [number, number, number];
  if (c > max) return null;
  return rng.chance(0.5) ? [a, b, c] : [b, a, c];
}

// ---------------------------------------------------------------------------------------------
// geometry.pythagorean

const WORD_CONTEXTS = { hyp: ["rectangle", "screen", "ramp"], leg: ["ladder", "kite", "pole"] } as const;

export const pythagorean = defineExercise({
  id: "geometry.pythagorean",
  topic: "geometry.right-triangles",
  tags: ["pythagorean-theorem", "right-triangle", "square-root"],
  curriculum: ["US.CCSS.8.G.B.7"],
  description:
    "The Pythagorean theorem with whole-number sides. Level 0: find the hypotenuse; level 1: find a leg; level 2: word problems (ladders, diagonals, ramps); level 3: sides that are not a Pythagorean triple, irrational answer rounded to hundredths; level 4: sides with tenths, rounded to thousandths.",
  levels: 5,
  formats: OPEN_FIRST,
  generate({ rng, level }) {
    if (level >= 3) return pythagoreanRounded(rng, level);
    const t = triple(rng, level === 0 ? 30 : 60, level === 0 ? 3 : TRIPLES.length);
    if (!t) return null;
    const [a, b, c] = t;
    const unit = rng.pick(UNITS);
    const findLeg = level === 1 || (level === 2 && rng.chance(0.5));
    const kind = level === 2 ? `word-${findLeg ? "leg" : "hyp"}` : findLeg ? "leg" : "hypotenuse";
    const value = findLeg ? b : c;
    const ctx = level === 2 ? rng.pick(findLeg ? WORD_CONTEXTS.leg : WORD_CONTEXTS.hyp) : null;
    // Word problems have one template per context; the three contexts per kind give the variety.
    const prompt = ctx ? { key: `pyth.prompt.${ctx}`, params: findLeg ? { a, c, unit } : { a, b, unit } } : variant(rng, `pyth.prompt.${kind}`, 3, findLeg ? { a, c, unit } : { a, b, unit });
    const wrong: Cand[] = findLeg
      ? [cand(c - a, "pyth-subtracted-sides"), cand(c * c - a * a, "pyth-no-root"), cand(c + a, "pyth-added-sides")]
      : [cand(a + b, "pyth-added-sides"), cand(a * a + b * b, "pyth-no-root"), cand((a * a + b * b) / 2, "pyth-halved")];
    const steps: SolutionStep[] = findLeg
      ? [
          { message: { key: "pyth.step.leg" }, math: `b^{2}=c^{2}-a^{2}=${c}^{2}-${a}^{2}=${c * c}-${a * a}=${b * b}` },
          { message: { key: "pyth.step.root" }, math: `b=\\sqrt{${b * b}}=${b}` },
        ]
      : [
          { message: { key: "pyth.step.hyp" }, math: `c^{2}=a^{2}+b^{2}=${a}^{2}+${b}^{2}=${a * a}+${b * b}=${c * c}` },
          { message: { key: "pyth.step.root" }, math: `c=\\sqrt{${c * c}}=${c}` },
        ];
    return finish(rng, {
      prompt,
      params: { kind, ...(findLeg ? { a, c } : { a, b }), ...(ctx && { context: ctx }) },
      answer: R(value),
      fmt: "frac",
      candidates: wrong,
      pick: { keep: (r) => r.num > 0 && r.den === 1 },
      solution: steps,
      hint: "hint.pyth",
    });
  },
});

/** Levels 3 and 4 of the Pythagorean theorem: the missing side is irrational and is asked rounded. */
const PYTH_ROUNDED = [null, null, null, { lo: 2, hi: 40, scale: 1, places: 2 }, { lo: 2, hi: 30, scale: 10, places: 3 }] as const;

function pythagoreanRounded(rng: Rng, level: number) {
  const { lo, hi, scale, places } = atLevel(PYTH_ROUNDED, level)!;
  const side = () => R(rng.int(lo * scale, hi * scale), scale);
  const findLeg = rng.chance(0.5);
  const a = side(), other = side(); // other is the second leg, or the hypotenuse when a leg is missing
  const A = a.num / a.den, O = other.num / other.den;
  if (findLeg ? O <= A : A === O) return null;
  const sq = (r: Rational) => mul(r, r);
  const S = findLeg ? sub(sq(other), sq(a)) : add(sq(a), sq(other));
  if (rationalSquare(S)) return null; // a whole or exact answer belongs to levels 0 to 2
  const exact = Math.sqrt(S.num / S.den);
  const value = rounded(exact, places);
  if (!value) return null;
  const tol = 10 ** -places;
  const kind = findLeg ? "leg" : "hypotenuse";
  const unit = rng.pick(UNITS);
  const sides: Record<string, string> = findLeg ? { a: dt(a), c: dt(other) } : { a: dt(a), b: dt(other) };
  const L = (r: Rational) => showLatex(r, "dec", places) as string;
  const wrong: Cand[] = findLeg
    ? [cand(sub(other, a), "pyth-subtracted-sides"), cand(S, "pyth-no-root"), cand(add(other, a), "pyth-added-sides")]
    : [cand(add(a, other), "pyth-added-sides"), cand(S, "pyth-no-root"), cand(div(S, R(2)), "pyth-halved")];
  return finish(rng, {
    prompt: variant(rng, `pyth.prompt.${kind}.round`, 3, { ...sides, unit, place: PLACE[places]! }),
    params: { kind, ...sides, places },
    answer: value,
    fmt: "dec",
    equivalence: "decimal",
    tolerance: tol,
    candidates: wrong,
    // A distractor within the tolerance would be marked right: keep them all clearly apart from the answer.
    pick: { keep: (r) => r.num > 0 && terminating(r) && Math.abs(r.num / r.den - value.num / value.den) > 2 * tol, minPlaces: places },
    solution: [
      findLeg
        ? { message: { key: "pyth.step.leg" }, math: `b^{2}=c^{2}-a^{2}=${dl(other)}^{2}-${dl(a)}^{2}=${dl(sq(other))}-${dl(sq(a))}=${dl(S)}` }
        : { message: { key: "pyth.step.hyp" }, math: `c^{2}=a^{2}+b^{2}=${dl(a)}^{2}+${dl(other)}^{2}=${dl(sq(a))}+${dl(sq(other))}=${dl(S)}` },
      { message: { key: "geo.step.round", params: { place: PLACE[places]!, value: dt(value) } }, math: `${findLeg ? "b" : "c"}=\\sqrt{${dl(S)}}\\approx ${L(value)}` },
    ],
    hint: "hint.pyth",
  });
}

// ---------------------------------------------------------------------------------------------
// geometry.distance-two-points

export const distanceTwoPoints = defineExercise({
  id: "geometry.distance-two-points",
  topic: "analytic-geometry.distance",
  tags: ["distance", "coordinate-plane", "pythagorean-theorem", "figure"],
  curriculum: ["US.CCSS.8.G.B.8"],
  description:
    "Distance between two points drawn on a coordinate plane. Levels 0 to 2 have whole-number distances. Level 0: first quadrant, including horizontal and vertical segments; level 1: any quadrant, also horizontal and vertical; level 2: larger triples; level 3: irrational distances rounded to hundredths; level 4: farther points, rounded to thousandths.",
  levels: 5,
  formats: OPEN_FIRST,
  generate({ rng, level }) {
    let dx: number, dy: number;
    const places = level >= 3 ? level - 1 : 0;
    if (level >= 3) {
      dx = rng.int(1, level === 3 ? 12 : 20);
      dy = rng.int(1, level === 3 ? 12 : 20);
      if (isSquare(dx * dx + dy * dy)) return null;
    } else if (level < 2 && rng.chance(level === 0 ? 0.3 : 0.2)) {
      const len = rng.int(2, level === 0 ? 8 : 15);
      [dx, dy] = rng.chance(0.5) ? [len, 0] : [0, len];
    } else {
      const t = level === 2 ? rng.pick([[5, 12], [8, 15], [6, 8], [9, 12], [7, 24], [12, 16]]) : rng.pick(level === 0 ? [[3, 4], [6, 8]] : [[3, 4], [6, 8], [5, 12], [9, 12]]);
      [dx, dy] = (rng.chance(0.5) ? t : [t[1], t[0]]) as [number, number];
    }
    dx *= rng.sign();
    dy *= rng.sign();
    const span = level === 4 ? 14 : level === 3 ? 9 : level === 2 ? 14 : level === 1 ? 9 : 10;
    const x1 = level === 0 ? rng.int(0, span) : rng.int(-span, span), y1 = level === 0 ? rng.int(0, span) : rng.int(-span, span);
    const x2 = x1 + dx, y2 = y1 + dy;
    const inRange = (v: number) => (level === 0 ? v >= 0 && v <= span : Math.abs(v) <= span);
    if (![x1, y1, x2, y2].every(inRange)) return null;
    if (level > 0 && ![x1, y1, x2, y2].some((v) => v < 0)) return null;
    const exact = Math.sqrt(dx * dx + dy * dy);
    const answer = places ? rounded(exact, places) : R(Math.round(exact));
    if (!answer) return null;
    const tol = places ? 10 ** -places : 0;
    const ptText = (n: string, x: number, y: number) => `${n}(${int(x)}, ${int(y)})`;
    const sx = x1 + x2, sy = y1 + y2;
    const sumDist = Math.sqrt(sx * sx + sy * sy);
    const range = Math.max(5, ...[x1, y1, x2, y2].map(Math.abs)) + 1;
    const figure: FigureSpec = {
      kind: "cartesian",
      viewport: { xMin: level === 0 ? 0 : -range, xMax: range, yMin: level === 0 ? 0 : -range, yMax: range },
      gridStep: level === 2 || level === 4 ? 2 : 1,
      alt: { key: "dist.figure.alt", params: { a: ptText("A", x1, y1), b: ptText("B", x2, y2) } },
      elements: [
        { type: "segment", from: { x: x1, y: y1 }, to: { x: x2, y: y2 }, role: "segment" },
        { type: "point", at: { x: x1, y: y1 }, label: "A", role: "a" },
        { type: "point", at: { x: x2, y: y2 }, label: "B", role: "b" },
      ],
    };
    const p = (v: number) => (v < 0 ? `(${v})` : String(v));
    const differences: SolutionStep = { message: { key: "dist.step.differences" }, math: `\\Delta x=${x2}-${p(x1)}=${dx},\\quad \\Delta y=${y2}-${p(y1)}=${dy}` };
    if (places) {
      const sumRounded = sumDist > 0 ? rounded(sumDist, places) : null;
      return finish(rng, {
        prompt: variant(rng, "dist.prompt.round", 3, { a: ptText("A", x1, y1), b: ptText("B", x2, y2), place: PLACE[places]! }),
        figure,
        params: { a: [x1, y1], b: [x2, y2], places },
        answer,
        fmt: "dec",
        equivalence: "decimal",
        tolerance: tol,
        candidates: [cand(Math.abs(dx) + Math.abs(dy), "pyth-added-sides"), cand(dx * dx + dy * dy, "pyth-no-root"), ...(sumRounded ? [cand(sumRounded, "dist-added-coordinates")] : [])],
        pick: { keep: (r) => r.num > 0 && terminating(r) && Math.abs(r.num / r.den - answer.num / answer.den) > 2 * tol, minPlaces: places },
        solution: [
          differences,
          { message: { key: "dist.step.formula" }, math: `d=\\sqrt{${p(dx)}^{2}+${p(dy)}^{2}}=\\sqrt{${dx * dx + dy * dy}}` },
          { message: { key: "geo.step.round", params: { place: PLACE[places]!, value: dt(answer) } }, math: `d\\approx ${showLatex(answer, "dec", places)}` },
        ],
        hint: "hint.dist",
      });
    }
    const d = answer.num;
    return finish(rng, {
      prompt: variant(rng, "dist.prompt", 3, { a: ptText("A", x1, y1), b: ptText("B", x2, y2) }),
      figure,
      params: { a: [x1, y1], b: [x2, y2] },
      answer: R(d),
      fmt: "frac",
      candidates: [
        cand(Math.abs(dx) + Math.abs(dy), "pyth-added-sides"),
        cand(dx * dx + dy * dy, "pyth-no-root"),
        ...(Number.isInteger(sumDist) && sumDist > 0 ? [cand(sumDist, "dist-added-coordinates")] : []),
      ],
      pick: { keep: (r) => r.num > 0 && r.den === 1 },
      solution: [differences, { message: { key: "dist.step.formula" }, math: `d=\\sqrt{${p(dx)}^{2}+${p(dy)}^{2}}=\\sqrt{${dx * dx + dy * dy}}=${d}` }],
      hint: "hint.dist",
    });
  },
});

// ---------------------------------------------------------------------------------------------
// geometry.triangle-area

export const triangleArea = defineExercise({
  id: "geometry.triangle-area",
  topic: "geometry.area",
  tags: ["area", "triangle"],
  curriculum: ["US.CCSS.6.G.A.1"],
  description:
    "Area of a triangle from its base and height. Level 0: whole-number areas; level 1: areas with .5 and right triangles from their legs; level 2: find the height or the base from the area; level 3: measures with tenths and hundredths; level 4: measures with hundredths, and finding a decimal height or base from the area.",
  levels: 5,
  formats: OPEN_FIRST,
  generate({ rng, level }) {
    if (level >= 3) return triangleDecimal(rng, level);
    const unit = rng.pick(UNITS);
    const b = rng.int(2, level === 0 ? 20 : 30), h = rng.int(2, level === 0 ? 20 : 30);
    if (level === 0 && (b * h) % 2 !== 0) return null;
    if (level === 1 && (b * h) % 2 === 0 && rng.chance(0.6)) return null; // mostly .5 areas
    const area = R(b * h, 2);
    if (level < 2) {
      const kind = level === 1 && rng.chance(0.4) ? "right" : "base-height";
      return finish(rng, {
        prompt: variant(rng, `tri.prompt.${kind}`, 3, { b, h, unit }),
        params: { kind, b, h },
        answer: area,
        fmt: "dec",
        candidates: [cand(b * h, "area-forgot-half"), cand(R(b * h, 4), "area-halved-twice"), cand(b + h, "area-perimeter-confusion"), cand(R(b + h, 2), "area-added")],
        pick: positive,
        solution: [{ message: { key: "tri.step.formula" }, math: `A=\\frac{b\\times h}{2}=\\frac{${b}\\times ${h}}{2}=${dl(area)}` }],
        hint: "hint.area.triangle",
      });
    }
    const findHeight = rng.chance(0.5);
    const known = findHeight ? b : h, value = findHeight ? h : b;
    return finish(rng, {
      prompt: variant(rng, `tri.prompt.find-${findHeight ? "height" : "base"}`, 3, { area: decText(area)!, known, unit }),
      params: { kind: findHeight ? "find-height" : "find-base", area: decText(area)!.replace("−", "-"), known },
      answer: R(value),
      fmt: "dec",
      candidates: [cand(div(area, R(known)), "area-forgot-double"), cand(mul(area, R(known)), "area-multiplied"), cand(sub(area, R(known)), "area-subtracted")],
      pick: positive,
      solution: [
        { message: { key: "tri.step.formula" }, math: `${dl(area)}=\\frac{${findHeight ? `${b}\\times h` : `b\\times ${h}`}}{2}` },
        { message: { key: "tri.step.solve" }, math: `${findHeight ? "h" : "b"}=\\frac{2\\times ${dl(area)}}{${known}}=${value}` },
      ],
      hint: "hint.area.triangle",
    });
  },
});

/** Levels 3 and 4 of the triangle area: decimal measures. `find` is the share of "find the height or base" questions. */
const TRI_DECIMAL: readonly ({ b: DecimalRange; h: DecimalRange; find: number; max: number } | null)[] = [
  null, null, null,
  { b: { lo: 2, hi: 40, places: [1, 2] }, h: { lo: 2, hi: 30, places: 1 }, find: 0, max: 4 },
  { b: { lo: 2, hi: 40, places: 2 }, h: { lo: 2, hi: 30, places: [1, 2] }, find: 0.5, max: 5 },
];

function triangleDecimal(rng: Rng, level: number) {
  const row = atLevel(TRI_DECIMAL, level)!;
  const unit = rng.pick(UNITS);
  const b = decimalIn(rng, row.b), h = decimalIn(rng, row.h);
  const area = div(mul(b, h), R(2));
  if (placesOf(area) > row.max) return null;
  const keep = { keep: (r: Rational) => r.num > 0 && keepPlaces(row.max + 1).keep!(r) };
  if (!rng.chance(row.find)) {
    const kind = rng.chance(0.3) ? "right" : "base-height";
    return finish(rng, {
      prompt: variant(rng, `tri.prompt.${kind}`, 3, { b: dt(b), h: dt(h), unit }),
      params: { kind, b: dt(b), h: dt(h) },
      answer: area,
      fmt: "dec",
      candidates: [cand(mul(b, h), "area-forgot-half"), cand(div(area, R(2)), "area-halved-twice"), cand(add(b, h), "area-perimeter-confusion"), cand(div(add(b, h), R(2)), "area-added")],
      pick: keep,
      solution: [{ message: { key: "tri.step.formula" }, math: `A=\\frac{b\\times h}{2}=\\frac{${dl(b)}\\times ${dl(h)}}{2}=${dl(area)}` }],
      hint: "hint.area.triangle",
    });
  }
  const findHeight = rng.chance(0.5);
  const known = findHeight ? b : h, value = findHeight ? h : b;
  return finish(rng, {
    prompt: variant(rng, `tri.prompt.find-${findHeight ? "height" : "base"}`, 3, { area: dt(area), known: dt(known), unit }),
    params: { kind: findHeight ? "find-height" : "find-base", area: dt(area), known: dt(known) },
    answer: value,
    fmt: "dec",
    candidates: [cand(div(area, known), "area-forgot-double"), cand(mul(area, known), "area-multiplied"), cand(sub(area, known), "area-subtracted")],
    pick: keep,
    solution: [
      { message: { key: "tri.step.formula" }, math: `${dl(area)}=\\frac{${findHeight ? `${dl(b)}\\times h` : `b\\times ${dl(h)}`}}{2}` },
      { message: { key: "tri.step.solve" }, math: `${findHeight ? "h" : "b"}=\\frac{2\\times ${dl(area)}}{${dl(known)}}=${dl(value)}` },
    ],
    hint: "hint.area.triangle",
  });
}

// ---------------------------------------------------------------------------------------------
// geometry.quadrilateral-area

export const quadrilateralArea = defineExercise({
  id: "geometry.quadrilateral-area",
  topic: "geometry.area",
  tags: ["area", "quadrilateral", "square", "rectangle", "parallelogram", "rhombus", "trapezoid"],
  curriculum: ["US.CCSS.6.G.A.1"],
  description:
    "Area of quadrilaterals. Level 0: squares and rectangles; level 1: parallelograms (with a distracting slanted side) and rhombuses; level 2: trapezoids, and a missing side of a rectangle from its area; level 3: every shape with measures in tenths; level 4: measures in hundredths, and a decimal missing side.",
  levels: 5,
  formats: OPEN_FIRST,
  generate({ rng, level }) {
    if (level >= 3) return quadrilateralDecimal(rng, level);
    const unit = rng.pick(UNITS);
    const kind = rng.pick(level === 0 ? ["square", "rectangle"] : level === 1 ? ["parallelogram", "rhombus"] : ["trapezoid", "rectangle-side"]);
    let value: Rational, wrong: Cand[], params: Record<string, number>, math: string;
    switch (kind) {
      case "square": {
        const s = rng.int(2, 25);
        value = R(s * s);
        params = { s };
        wrong = [cand(4 * s, "area-perimeter-confusion"), cand(2 * s, "area-side-times-two"), cand(s * s * 2, "area-forgot-half")];
        math = `A=s^{2}=${s}^{2}=${s * s}`;
        break;
      }
      case "rectangle": {
        const b = rng.int(2, 30), h = rng.int(2, 20);
        if (b === h) return null;
        value = R(b * h);
        params = { b, h };
        wrong = [cand(2 * (b + h), "area-perimeter-confusion"), cand(b + h, "area-added"), cand(R(b * h, 2), "area-halved")];
        math = `A=b\\times h=${b}\\times ${h}=${b * h}`;
        break;
      }
      case "parallelogram": {
        const b = rng.int(4, 25), h = rng.int(2, 15), s = h + rng.int(1, 6);
        value = R(b * h);
        params = { b, h, s };
        wrong = [cand(b * s, "area-used-slanted-side"), cand(R(b * h, 2), "area-halved"), cand(2 * (b + s), "area-perimeter-confusion")];
        math = `A=b\\times h=${b}\\times ${h}=${b * h}`;
        break;
      }
      case "rhombus": {
        const D = rng.int(4, 30), d = rng.int(2, D - 1);
        value = R(D * d, 2);
        params = { D, d };
        wrong = [cand(D * d, "area-forgot-half"), cand(R(D + d, 2), "area-added"), cand(R(D * d, 4), "area-halved-twice")];
        math = `A=\\frac{D\\times d}{2}=\\frac{${D}\\times ${d}}{2}=${dl(value)}`;
        break;
      }
      case "trapezoid": {
        const B = rng.int(6, 30), b = rng.int(2, B - 2), h = rng.int(2, 20);
        value = R((B + b) * h, 2);
        params = { B, b, h };
        wrong = [cand((B + b) * h, "area-forgot-half"), cand(B * h, "area-one-base"), cand(R(B * b * h, 2), "area-multiplied-bases")];
        math = `A=\\frac{(B+b)\\times h}{2}=\\frac{(${B}+${b})\\times ${h}}{2}=${dl(value)}`;
        break;
      }
      default: {
        const b = rng.int(2, 30), h = rng.int(2, 20);
        if (b === h) return null;
        value = R(h);
        params = { area: b * h, b };
        wrong = [cand(b * h - b, "area-subtracted"), cand(R(b * h, 2 * b), "area-halved"), cand(b * h * b, "area-multiplied")];
        math = `h=\\frac{A}{b}=\\frac{${b * h}}{${b}}=${h}`;
      }
    }
    return finish(rng, {
      prompt: variant(rng, `quad.prompt.${kind}`, 3, { ...params, unit }),
      params: { kind, ...params },
      answer: value,
      fmt: "dec",
      candidates: wrong,
      pick: positive,
      solution: [{ message: { key: `quad.step.${kind}` }, math }],
      hint: "hint.area.quad",
    });
  },
});

// ---------------------------------------------------------------------------------------------
// geometry.circle-area and geometry.circumference (π ≈ 3.14)

const PI = R(314, 100);

export const circleArea = defineExercise({
  id: "geometry.circle-area",
  topic: "geometry.circle",
  tags: ["area", "circle", "pi"],
  curriculum: ["US.CCSS.7.G.B.4"],
  description:
    "Area of a circle with π ≈ 3.14. Level 0: from the radius; level 1: from the diameter; level 2: half circles, and the radius from the area.",
  levels: 3,
  formats: OPEN_FIRST,
  generate({ rng, level }) {
    const unit = rng.pick(UNITS);
    const kind = level === 0 ? "radius" : level === 1 ? "diameter" : rng.pick(["semicircle", "find-radius"]);
    const r = level === 1 ? R(rng.int(2, 40), 2) : R(rng.int(1, 25));
    const area = mul(PI, mul(r, r));
    let value: Rational, wrong: Cand[], steps: SolutionStep[], p: Record<string, string | number>;
    const rt = dl(r);
    if (kind === "radius" || kind === "diameter") {
      value = area;
      p = kind === "radius" ? { r: rt } : { d: dl(mul(r, R(2))) };
      const d = mul(r, R(2));
      wrong = [cand(mul(PI, mul(d, d)), "circle-used-diameter"), cand(mul(PI, d), "circle-circumference"), cand(mul(PI, r), "circle-forgot-square")];
      steps = [
        ...(kind === "diameter" ? [{ message: { key: "circle.step.radius" }, math: `r=\\frac{${dl(d)}}{2}=${rt}` }] : []),
        { message: { key: "circle.step.area" }, math: `A=\\pi r^{2}\\approx 3.14\\times ${rt}^{2}=${dl(value)}` },
      ];
    } else if (kind === "semicircle") {
      value = div(area, R(2));
      p = { r: rt };
      wrong = [cand(area, "circle-whole-not-half"), cand(div(mul(PI, r), R(2)), "circle-forgot-square"), cand(mul(PI, r), "circle-circumference")];
      steps = [
        { message: { key: "circle.step.area" }, math: `\\pi r^{2}\\approx 3.14\\times ${rt}^{2}=${dl(area)}` },
        { message: { key: "circle.step.half" }, math: `\\frac{${dl(area)}}{2}=${dl(value)}` },
      ];
    } else {
      value = r;
      p = { area: decText(area)! };
      const r2 = mul(r, r);
      wrong = [cand(r2, "circle-forgot-root"), cand(div(r, R(2)), "circle-halved"), cand(mul(r, R(2)), "circle-used-diameter")];
      steps = [
        { message: { key: "circle.step.divide-pi" }, math: `r^{2}=\\frac{${dl(area)}}{3.14}=${dl(r2)}` },
        { message: { key: "pyth.step.root" }, math: `r=\\sqrt{${dl(r2)}}=${rt}` },
      ];
    }
    return finish(rng, {
      prompt: variant(rng, `circle.area.prompt.${kind}`, 3, { ...p, unit }),
      params: { kind, ...(kind === "find-radius" ? { area: decText(area)! } : kind === "diameter" ? { d: dl(mul(r, R(2))) } : { r: rt }) },
      answer: value,
      fmt: "dec",
      candidates: wrong,
      pick: positive,
      solution: steps,
      hint: "hint.circle.area",
    });
  },
});

export const circumference = defineExercise({
  id: "geometry.circumference",
  topic: "geometry.circle",
  tags: ["circumference", "perimeter", "circle", "pi"],
  curriculum: ["US.CCSS.7.G.B.4"],
  description:
    "Circumference of a circle with π ≈ 3.14. Level 0: from the radius; level 1: from the diameter; level 2: the perimeter of a half circle, and the diameter from the circumference.",
  levels: 3,
  formats: OPEN_FIRST,
  generate({ rng, level }) {
    const unit = rng.pick(UNITS);
    const kind = level === 0 ? "radius" : level === 1 ? "diameter" : rng.pick(["semicircle", "find-diameter"]);
    const r = level === 1 ? R(rng.int(3, 60), 2) : R(rng.int(1, 30));
    const d = mul(r, R(2));
    const C = mul(PI, d);
    let value: Rational, wrong: Cand[], steps: SolutionStep[], p: Record<string, string>;
    if (kind === "radius" || kind === "diameter") {
      value = C;
      p = kind === "radius" ? { r: dl(r) } : { d: dl(d) };
      wrong = [cand(mul(PI, mul(r, r)), "circle-area-instead"), cand(mul(PI, r), "circle-forgot-double"), cand(mul(PI, mul(d, R(2))), "circle-doubled-diameter")];
      steps = [{ message: { key: "circle.step.circumference" }, math: kind === "radius" ? `C=2\\pi r\\approx 2\\times 3.14\\times ${dl(r)}=${dl(C)}` : `C=\\pi d\\approx 3.14\\times ${dl(d)}=${dl(C)}` }];
    } else if (kind === "semicircle") {
      value = add(div(C, R(2)), d);
      p = { d: dl(d) };
      wrong = [cand(div(C, R(2)), "circle-forgot-diameter"), cand(C, "circle-whole-not-half"), cand(add(C, d), "circle-whole-not-half")];
      steps = [
        { message: { key: "circle.step.half-arc" }, math: `\\frac{3.14\\times ${dl(d)}}{2}=${dl(div(C, R(2)))}` },
        { message: { key: "circle.step.add-diameter" }, math: `${dl(div(C, R(2)))}+${dl(d)}=${dl(value)}` },
      ];
    } else {
      value = d;
      p = { C: decText(C)! };
      wrong = [cand(r, "circle-radius-not-diameter"), cand(mul(d, R(2)), "circle-doubled-diameter"), cand(mul(C, PI), "circle-multiplied-pi")];
      steps = [{ message: { key: "circle.step.divide-pi" }, math: `d=\\frac{C}{\\pi}\\approx\\frac{${dl(C)}}{3.14}=${dl(d)}` }];
    }
    return finish(rng, {
      prompt: variant(rng, `circle.c.prompt.${kind}`, 3, { ...p, unit }),
      params: { kind, ...(kind === "find-diameter" ? { C: decText(C)! } : kind === "radius" ? { r: dl(r) } : { d: dl(d) }) },
      answer: value,
      fmt: "dec",
      candidates: wrong,
      pick: positive,
      solution: steps,
      hint: "hint.circle.c",
    });
  },
});

export const geometryMeasures = [pythagorean, distanceTwoPoints, triangleArea, quadrilateralArea, circleArea, circumference];

/** Levels 3 and 4 of the quadrilateral area: decimal measures for every shape. */
const QUAD_DECIMAL: readonly ({ kinds: string[]; x: DecimalRange; max: number } | null)[] = [
  null, null, null,
  { kinds: ["square", "rectangle", "parallelogram", "rhombus", "trapezoid"], x: { lo: 1, hi: 30, places: 1 }, max: 3 },
  { kinds: ["rectangle", "parallelogram", "rhombus", "trapezoid", "rectangle-side"], x: { lo: 1, hi: 30, places: [1, 2] }, max: 5 },
];

function quadrilateralDecimal(rng: Rng, level: number) {
  const row = atLevel(QUAD_DECIMAL, level)!;
  const unit = rng.pick(UNITS);
  const kind = rng.pick(row.kinds);
  const x = () => decimalIn(rng, row.x);
  const half = (r: Rational) => div(r, R(2));
  const lt = (p: Rational, q: Rational) => p.num * q.den < q.num * p.den;
  let value: Rational, wrong: Cand[], params: Record<string, string>, math: string;
  switch (kind) {
    case "square": {
      const s = x();
      value = mul(s, s);
      params = { s: dt(s) };
      wrong = [cand(mul(R(4), s), "area-perimeter-confusion"), cand(mul(R(2), s), "area-side-times-two"), cand(mul(value, R(2)), "area-forgot-half")];
      math = `A=s^{2}=${dl(s)}^{2}=${dl(value)}`;
      break;
    }
    case "rectangle": {
      const b = x(), h = x();
      if (b.num === h.num && b.den === h.den) return null;
      value = mul(b, h);
      params = { b: dt(b), h: dt(h) };
      wrong = [cand(mul(R(2), add(b, h)), "area-perimeter-confusion"), cand(add(b, h), "area-added"), cand(half(value), "area-halved")];
      math = `A=b\\times h=${dl(b)}\\times ${dl(h)}=${dl(value)}`;
      break;
    }
    case "parallelogram": {
      const b = x(), h = x(), s = add(h, decimalIn(rng, { lo: 0.5, hi: 6, places: 1 }));
      value = mul(b, h);
      params = { b: dt(b), h: dt(h), s: dt(s) };
      wrong = [cand(mul(b, s), "area-used-slanted-side"), cand(half(value), "area-halved"), cand(mul(R(2), add(b, s)), "area-perimeter-confusion")];
      math = `A=b\\times h=${dl(b)}\\times ${dl(h)}=${dl(value)}`;
      break;
    }
    case "rhombus": {
      const D = x(), d = x();
      if (!lt(d, D)) return null;
      value = half(mul(D, d));
      params = { D: dt(D), d: dt(d) };
      wrong = [cand(mul(D, d), "area-forgot-half"), cand(half(add(D, d)), "area-added"), cand(half(value), "area-halved-twice")];
      math = `A=\\frac{D\\times d}{2}=\\frac{${dl(D)}\\times ${dl(d)}}{2}=${dl(value)}`;
      break;
    }
    case "trapezoid": {
      const B = x(), b = x(), h = x();
      if (!lt(b, B)) return null;
      value = half(mul(add(B, b), h));
      params = { B: dt(B), b: dt(b), h: dt(h) };
      wrong = [cand(mul(add(B, b), h), "area-forgot-half"), cand(mul(B, h), "area-one-base"), cand(half(mul(mul(B, b), h)), "area-multiplied-bases")];
      math = `A=\\frac{(B+b)\\times h}{2}=\\frac{(${dl(B)}+${dl(b)})\\times ${dl(h)}}{2}=${dl(value)}`;
      break;
    }
    default: {
      // rectangle-side: the area and one side are given; the other side is a decimal.
      const b = x(), h = x();
      if (b.num === h.num && b.den === h.den) return null;
      const area = mul(b, h);
      value = h;
      params = { area: dt(area), b: dt(b) };
      wrong = [cand(sub(area, b), "area-subtracted"), cand(half(div(area, b)), "area-halved"), cand(mul(area, b), "area-multiplied")];
      math = `h=\\frac{A}{b}=\\frac{${dl(area)}}{${dl(b)}}=${dl(h)}`;
    }
  }
  if (placesOf(value) > row.max) return null;
  return finish(rng, {
    prompt: variant(rng, `quad.prompt.${kind}`, 3, { ...params, unit }),
    params: { kind, ...params },
    answer: value,
    fmt: "dec",
    candidates: wrong,
    pick: { keep: (r) => r.num > 0 && keepPlaces(row.max + 1).keep!(r) },
    solution: [{ message: { key: `quad.step.${kind}` }, math }],
    hint: "hint.area.quad",
  });
}
