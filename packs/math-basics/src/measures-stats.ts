/**
 * Grade 6 measurement and statistics: lengths in the old Castilian units (vara, cuarta, pie, pulgada, legua),
 * kinds of statistical variables, and sums written with the sigma symbol.
 */
import { defineExercise, OPEN_FIRST, rational } from "@exammaker/core";
import type { InstanceBody, Rational, SelectOption } from "@exammaker/core";
import { type Cand, R, atLevel, cand, decAscii, decLatex, decText, finish, variant } from "@exammaker/kit-math/kit";

const { add, mul, div } = rational;
const dl = (r: Rational) => decLatex(r) as string;
const dt = (r: Rational) => decText(r) as string;

// ---------------------------------------------------------------------------------------------
// measurement.castilla-length

/**
 * The Castilian vara of Burgos, 0.8359 m, and its parts: 1 vara = 3 pies = 4 cuartas (palmos) = 36 pulgadas;
 * 1 legua = 5000 varas. Every prompt states the equivalence it uses, since the vara varied from place to place.
 */
const VARA_M = R(8359, 10000);
/** Rounded metric values of the parts, as textbooks give them. */
const PART_M: Record<string, Rational> = { cuarta: R(209, 1000), pie: R(2786, 10000), pulgada: R(232, 10000) };
/** Parts per vara. */
const PER_VARA: Record<string, number> = { pie: 3, cuarta: 4, pulgada: 36 };
const keepDec = (max: number) => ({ keep: (r: Rational) => r.num > 0 && decText(r) !== null && (dt(r).split(".")[1]?.length ?? 0) <= max });

export const castillaLength = defineExercise({
  id: "measurement.castilla-length",
  topic: "measurement.length",
  tags: ["measurement", "length", "castilian-units", "unit-conversion", "decimals"],
  curriculum: ["CO.MEN.6.PEM"],
  description:
    "Old Castilian units of length (vara = 0.8359 m, 1 vara = 3 pies = 4 cuartas = 36 pulgadas, 1 legua = 5000 varas), with the equivalence stated in the problem. Level 0: between Castilian units (varas, pies, cuartas, pulgadas); level 1: varas to metres; level 2: cuartas, pies or pulgadas to metres; level 3: metres to varas (divide), or leguas to kilometres; level 4: leguas and varas together to kilometres, up to ten-millionths.",
  levels: 5,
  formats: OPEN_FIRST,
  generate({ rng, level }) {
    if (level === 1 || level === 2) {
      const unit = level === 1 ? "vara" : rng.pick(["cuarta", "pie", "pulgada"]);
      const f = unit === "vara" ? VARA_M : PART_M[unit]!;
      const x = level === 1 ? R(rng.int(2, 40)) : R(rng.int(2, 60));
      const value = mul(x, f);
      return finish(rng, {
        prompt: variant(rng, "castilla.prompt.to-m", 3, { x: dt(x), unit, f: dt(f) }),
        params: { kind: unit, x: decAscii(x), factor: decAscii(f) },
        answer: value,
        fmt: "dec",
        candidates: [cand(div(x, f), "castilla-divided"), cand(add(x, f), "castilla-added"), cand(mul(value, R(10)), "castilla-point-shift"), cand(div(value, R(10)), "castilla-point-shift"), ...(unit === "vara" ? [] : [cand(mul(x, VARA_M), "castilla-used-vara")])],
        pick: keepDec(6),
        solution: [{ message: { key: "castilla.step.multiply", params: { unit, f: dt(f) } }, math: `${dl(x)}\\times ${dl(f)}=${dl(value)}\\,\\text{m}` }],
        hint: "hint.castilla.multiply",
        minModelled: 2,
      });
    }
    if (level === 0) {
      const part = rng.pick(["pie", "cuarta", "pulgada"]);
      const k = PER_VARA[part]!;
      const toVaras = rng.chance(0.5);
      // varas → parts: a whole or half number of varas; parts → varas: a multiple of k/2, so the answer is whole or ½.
      const varas = R(rng.int(2, 30), rng.pick([1, 1, 2]));
      const parts = mul(varas, R(k));
      if (parts.den !== 1) return null;
      const [x, from, to, value] = toVaras ? [parts, part, "vara", varas] : [varas, "vara", part, parts];
      // Not a number the equivalence already shows (1 vara = 3 pies = 4 cuartas = 36 pulgadas).
      if (value.den === 1 && [1, 3, 4, 36].includes(value.num)) return null;
      return finish(rng, {
        prompt: variant(rng, "castilla.prompt.between", 3, { x: dt(x), from, to }),
        params: { kind: toVaras ? "to-vara" : "from-vara", x: decAscii(x), from, to },
        answer: value,
        fmt: "dec",
        candidates: [cand(toVaras ? mul(x, R(k)) : div(x, R(k)), "castilla-wrong-direction"), ...Object.entries(PER_VARA).filter(([p]) => p !== part).map(([, kk]) => cand(toVaras ? div(x, R(kk)) : mul(x, R(kk)), "castilla-wrong-part"))],
        pick: keepDec(3),
        solution: [{ message: { key: toVaras ? "castilla.step.parts-to-vara" : "castilla.step.vara-to-parts", params: { part, k } }, math: `${dl(x)}${toVaras ? "\\div " : "\\times "}${k}=${dl(value)}` }],
        hint: "hint.castilla.between",
        minModelled: 2,
      });
    }
    if (level === 3) {
      if (rng.chance(0.5)) {
        // metres to varas: pick the varas first, a decimal with one place.
        const varas = R(rng.int(21, 400), 10);
        if (varas.den === 1) return null;
        const m = mul(varas, VARA_M);
        return finish(rng, {
          prompt: variant(rng, "castilla.prompt.from-m", 3, { x: dt(m), f: dt(VARA_M) }),
          params: { kind: "m-to-vara", x: decAscii(m), factor: decAscii(VARA_M) },
          answer: varas,
          fmt: "dec",
          candidates: [cand(mul(m, VARA_M), "castilla-multiplied"), cand(mul(varas, R(10)), "castilla-point-shift"), cand(div(varas, R(10)), "castilla-point-shift")],
          pick: keepDec(8),
          solution: [{ message: { key: "castilla.step.divide", params: { f: dt(VARA_M) } }, math: `${dl(m)}\\div ${dl(VARA_M)}=${dl(varas)}` }],
          hint: "hint.castilla.divide",
          minModelled: 2,
        });
      }
      const leguas = R(rng.int(2, 25), rng.pick([1, 2]));
      if (leguas.num < 2 * leguas.den) return null;
      const km = div(mul(mul(leguas, R(5000)), VARA_M), R(1000));
      return finish(rng, {
        prompt: variant(rng, "castilla.prompt.legua", 3, { x: dt(leguas), f: dt(VARA_M) }),
        params: { kind: "legua", x: decAscii(leguas), factor: decAscii(VARA_M) },
        answer: km,
        fmt: "dec",
        candidates: [cand(mul(km, R(1000)), "castilla-left-in-m"), cand(mul(leguas, VARA_M), "castilla-forgot-5000"), cand(div(km, R(10)), "castilla-point-shift"), cand(mul(leguas, R(5)), "castilla-legua-5km")],
        pick: keepDec(8),
        solution: [
          { message: { key: "castilla.step.legua-varas" }, math: `${dl(leguas)}\\times 5000=${dl(mul(leguas, R(5000)))}\\ \\text{varas}` },
          { message: { key: "castilla.step.varas-m", params: { f: dt(VARA_M) } }, math: `${dl(mul(leguas, R(5000)))}\\times ${dl(VARA_M)}=${dl(mul(km, R(1000)))}\\,\\text{m}=${dl(km)}\\,\\text{km}` },
        ],
        hint: "hint.castilla.legua",
        minModelled: 2,
      });
    }
    // Level 4: leguas and varas together, in kilometres.
    const lg = rng.int(1, 12), vr = rng.int(13, 4999);
    if (vr % 10 === 0) return null;
    const varas = lg * 5000 + vr;
    const km = div(mul(R(varas), VARA_M), R(1000));
    return finish(rng, {
      prompt: variant(rng, "castilla.prompt.mixed", 3, { lg, vr: String(vr), f: dt(VARA_M) }),
      params: { kind: "legua-vara", leguas: lg, varas: vr, factor: decAscii(VARA_M) },
      answer: km,
      fmt: "dec",
      candidates: [
        cand(div(mul(R(lg * 5000), VARA_M), R(1000)), "castilla-dropped-varas"),
        cand(div(mul(R(lg + vr), VARA_M), R(1000)), "castilla-added-units"),
        cand(mul(R(varas), VARA_M), "castilla-left-in-m"),
        cand(div(mul(R(lg * 1000 + vr), VARA_M), R(1000)), "castilla-legua-1000"),
      ],
      pick: keepDec(8),
      solution: [
        { message: { key: "castilla.step.all-varas", params: { lg } }, math: `${lg}\\times 5000+${vr}=${varas}\\ \\text{varas}` },
        { message: { key: "castilla.step.varas-m", params: { f: dt(VARA_M) } }, math: `${varas}\\times ${dl(VARA_M)}=${dl(mul(km, R(1000)))}\\,\\text{m}=${dl(km)}\\,\\text{km}` },
      ],
      hint: "hint.castilla.legua",
      minModelled: 2,
    });
  },
});

// ---------------------------------------------------------------------------------------------
// statistics.variable-types

export type VarType = "nominal" | "ordinal" | "discrete" | "continuous";
/** Variables of a survey, by type; the second list of each type holds the ones that are easy to misjudge. */
export const VARIABLES: Record<VarType, [string[], string[]]> = {
  nominal: [
    ["eye-color", "favorite-sport", "pet-kind", "favorite-fruit", "transport", "birthplace"],
    ["blood-type", "phone-brand", "jersey-number", "postal-code"],
  ],
  ordinal: [
    ["shirt-size", "satisfaction", "medal", "school-grade"],
    ["stratum", "race-position", "education-level", "pain-level"],
  ],
  discrete: [
    ["siblings", "books-read", "goals", "pets-count", "absences"],
    ["students-in-class", "rooms", "messages-sent", "shoe-pairs"],
  ],
  continuous: [
    ["weight", "height", "temperature", "distance-home"],
    ["race-time", "rainfall", "water-drunk", "speed"],
  ],
};
const TYPES: VarType[] = ["nominal", "ordinal", "discrete", "continuous"];
const QUALITATIVE = new Set<VarType>(["nominal", "ordinal"]);
const varItem = (id: string) => ({ display: id, displayMessage: { key: `var.${id}` } });

export const variableTypes = defineExercise({
  id: "statistics.variable-types",
  topic: "statistics.data",
  tags: ["statistics", "variables", "qualitative", "quantitative", "discrete", "continuous"],
  curriculum: ["CO.MEN.6.PAD"],
  description:
    "Kinds of statistical variables: qualitative (nominal or ordinal) and quantitative (discrete or continuous). Tick every variable of a kind, or match four variables to the four kinds. Level 0: qualitative or quantitative, with everyday variables; level 1: discrete or continuous, nominal or ordinal; level 2: the four kinds, with variables that are easy to misjudge (a jersey number or a postal code is nominal, a socio-economic stratum or a finishing position is ordinal, a race time is continuous).",
  levels: 3,
  formats: ["multi-select", "match"],
  generate({ rng, level, format }) {
    const pool = (t: VarType) => (level < 2 ? VARIABLES[t][0] : [...VARIABLES[t][0], ...VARIABLES[t][1]]);
    if (format === "match") {
      // One variable of each kind; at level 2 at least two of the tricky ones.
      const picks = TYPES.map((t) => rng.pick(level < 2 ? VARIABLES[t][0] : rng.chance(0.6) ? VARIABLES[t][1] : VARIABLES[t][0]));
      if (level === 2 && picks.filter((id, i) => VARIABLES[TYPES[i]!][1].includes(id)).length < 2) return null;
      let order = rng.shuffle([0, 1, 2, 3]);
      if (order.every((c, i) => c === i)) order = [2, 0, 3, 1];
      return {
        prompt: variant(rng, "var.match", 3),
        params: { kind: "match", variables: order.map((c) => picks[c]!) },
        answer: { kind: "match", left: order.map((c) => varItem(picks[c]!)), right: TYPES.map((t) => ({ display: t, displayMessage: { key: `var.type.${t}` } })), pairs: order },
        distractors: [],
        hints: { general: { key: "hint.var" } },
        solution: [{ message: { key: "var.step.rule" } }, ...order.map((c) => ({ message: { key: `var.why.${picks[c]!}` } }))],
      };
    }
    // Multi-select: the asked group and the others.
    const ask = level === 0 ? rng.pick(["qualitative", "quantitative"] as const) : level === 1 ? rng.pick(["discrete", "continuous", "nominal", "ordinal"] as const) : rng.pick(TYPES);
    const inAsk = (t: VarType) => (ask === "qualitative" ? QUALITATIVE.has(t) : ask === "quantitative" ? !QUALITATIVE.has(t) : t === ask);
    // Level 1 asks within one family (discrete among quantitative, nominal among qualitative) plus one of the other family.
    const family = level === 1 ? (QUALITATIVE.has(ask as VarType) ? (["nominal", "ordinal"] as VarType[]) : (["discrete", "continuous"] as VarType[])) : TYPES;
    const total = level === 0 ? 6 : 7, right = rng.int(2, 3);
    const chosen: { id: string; t: VarType }[] = [];
    const take = (t: VarType) => {
      const id = rng.pick(pool(t));
      if (!chosen.some((c) => c.id === id)) chosen.push({ id, t });
    };
    for (let tries = 0; tries < 60 && chosen.filter((c) => inAsk(c.t)).length < right; tries++) take(rng.pick(TYPES.filter(inAsk)));
    const others = TYPES.filter((t) => !inAsk(t));
    const near = others.filter((t) => family.includes(t));
    for (let tries = 0; tries < 80 && chosen.length < total; tries++) take(rng.pick(level === 1 && chosen.length < total - 1 ? near : others));
    if (chosen.length < total) return null;
    const options: SelectOption[] = rng.shuffle(chosen).map((c) => ({ ...varItem(c.id), correct: inAsk(c.t), ...(!inAsk(c.t) && { errorType: `var-is-${c.t}` }) }));
    const hints: InstanceBody["hints"] = { general: { key: "hint.var" } };
    for (const o of options) if (o.errorType) hints[o.errorType] = { key: `hint.${o.errorType}` };
    return {
      prompt: variant(rng, `var.select.${ask}`, 3),
      params: { kind: ask, variables: options.map((o) => o.display) },
      answer: { kind: "select", options },
      distractors: [],
      hints,
      solution: [{ message: { key: "var.step.rule" } }, ...options.map((o) => ({ message: { key: `var.why.${o.display}` } }))],
    };
  },
});

// ---------------------------------------------------------------------------------------------
// statistics.summation

/** The term of a sum: c3·i³ + c2·i² + c1·i + c0, times (−1)^i when alternating. */
interface Term {
  c3: number;
  c2: number;
  c1: number;
  c0: number;
  alt?: boolean;
}
const termAt = (t: Term, i: number) => (t.alt ? (-1) ** i : 1) * (t.c3 * i ** 3 + t.c2 * i * i + t.c1 * i + t.c0);
const sumOf = (t: Term, a: number, b: number) => {
  let s = 0;
  for (let i = a; i <= b; i++) s += termAt(t, i);
  return s;
};
function termTex(t: Term): string {
  const parts: string[] = [];
  const mono = (c: number, v: string) => {
    if (c === 0) return;
    const abs = Math.abs(c), coef = abs === 1 && v ? "" : String(abs);
    parts.push(`${parts.length ? (c < 0 ? " - " : " + ") : c < 0 ? "-" : ""}${coef}${v}`);
  };
  mono(t.c3, "i^{3}");
  mono(t.c2, "i^{2}");
  mono(t.c1, "i");
  mono(t.c0, "");
  const body = parts.join("") || "0";
  if (t.alt) return parts.length > 1 ? `(-1)^{i}\\left(${body}\\right)` : `(-1)^{i}\\cdot ${body}`;
  return parts.length > 1 ? `\\left(${body}\\right)` : body;
}

const SUM_LEVELS: { a: [number, number]; n: [number, number] }[] = [
  { a: [1, 1], n: [3, 6] },
  { a: [1, 4], n: [3, 6] },
  { a: [1, 3], n: [3, 6] },
  { a: [2, 5], n: [4, 7] },
  { a: [1, 6], n: [4, 8] },
];

export const summation = defineExercise({
  id: "statistics.summation",
  topic: "statistics.data",
  tags: ["summation", "sigma-notation", "statistics"],
  curriculum: ["CO.MEN.6.PAD"],
  description:
    "Evaluate a sum written with sigma, ∑ from i = a to b: replace i by each whole number from a to b and add. Level 0: from 1, i plus a constant or a constant alone; level 1: a·i + b from another starting index; level 2: squares, i² + c; level 3: a·i² − b·i starting above 1; level 4: cubes, products i(i + 1), and alternating signs (−1)^i. Wrong options forget to add the constant once per term, count one term too few or too many, or square the sum instead of adding the squares.",
  levels: 5,
  formats: OPEN_FIRST,
  generate({ rng, level }) {
    const L = atLevel(SUM_LEVELS, level);
    const a = rng.int(L.a[0], L.a[1]), b = a + rng.int(L.n[0], L.n[1]) - 1;
    let t: Term;
    let kind: string;
    switch (level) {
      case 0:
        if (rng.chance(0.3)) [t, kind] = [{ c3: 0, c2: 0, c1: 0, c0: rng.int(2, 15) }, "constant"];
        else [t, kind] = [{ c3: 0, c2: 0, c1: 1, c0: rng.int(1, 9) }, "linear"];
        break;
      case 1:
        [t, kind] = [{ c3: 0, c2: 0, c1: rng.int(2, 6), c0: rng.int(-5, 9) || 1 }, "linear"];
        break;
      case 2:
        [t, kind] = [{ c3: 0, c2: 1, c1: 0, c0: rng.int(-3, 6) }, "square"];
        break;
      case 3:
        [t, kind] = [{ c3: 0, c2: rng.int(2, 4), c1: -rng.int(1, 9), c0: 0 }, "square"];
        break;
      default: {
        const roll = rng.int(0, 2);
        if (roll === 0) [t, kind] = [{ c3: 1, c2: 0, c1: 0, c0: rng.int(-5, 5) }, "cube"];
        else if (roll === 1) [t, kind] = [{ c3: 0, c2: 1, c1: 1, c0: 0 }, "product"];
        else [t, kind] = [{ c3: 0, c2: rng.chance(0.5) ? 1 : 0, c1: rng.int(1, 3), c0: 0, alt: true }, "alternating"];
      }
    }
    const value = sumOf(t, a, b);
    const n = b - a + 1;
    const terms = Array.from({ length: n }, (_, k) => termAt(t, a + k));
    const cands: Cand[] = [cand(sumOf(t, a, b - 1), "sum-one-term-short"), cand(sumOf(t, a, b + 1), "sum-one-term-more")];
    if (a > 1) cands.push(cand(sumOf(t, 1, b), "sum-started-at-one"));
    if (t.c0 && (t.c1 || t.c2 || t.c3)) cands.push(cand(value - t.c0 * (n - 1), "sum-constant-once"));
    if (kind === "constant") cands.push(cand(t.c0, "sum-constant-once"), cand(t.c0 + n, "sum-added-count"));
    if (t.c2 && !t.alt) {
      const lin = { ...t, c2: 0 };
      const s = sumOf({ c3: 0, c2: 0, c1: 1, c0: 0 }, a, b);
      cands.push(cand(t.c2 * s * s + sumOf(lin, a, b), "sum-squared-the-sum"));
    }
    if (t.alt) cands.push(cand(sumOf({ ...t, alt: false }, a, b), "sum-ignored-sign"));
    if (t.c3) cands.push(cand(sumOf({ ...t, c3: 0, c2: 1 }, a, b), "sum-squared-not-cubed"));
    const sigma = `\\sum_{i=${a}}^{${b}} ${termTex(t)}`;
    // No trivial answers: not 0 or ±1, nor a number written in the sum.
    if (Math.abs(value) <= 1 || (`${sigma} ${JSON.stringify(t)}`.match(/\d+/g) ?? []).map(Number).includes(Math.abs(value))) return null;
    return finish(rng, {
      prompt: variant(rng, "sum.prompt", 3),
      math: sigma,
      params: { kind, a, b, term: t },
      answer: R(value),
      fmt: "frac",
      candidates: cands,
      pick: { keep: (r) => r.den === 1 },
      solution: [
        { message: { key: "sum.step.expand", params: { a, b, n } } },
        { message: { key: "sum.step.terms" }, math: terms.map((x) => (x < 0 ? `(${x})` : String(x))).join(" + ") },
        { message: { key: "sum.step.add" }, math: `${sigma} = ${value}` },
      ],
      hint: "hint.sum",
      minModelled: 2,
    });
  },
});

export const measuresStats = [castillaLength, variableTypes, summation];
