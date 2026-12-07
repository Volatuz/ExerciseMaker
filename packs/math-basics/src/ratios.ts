/**
 * Ratios and proportionality for grades 6-7: ratios and proportions, map and plan scales, proportional sharing,
 * simple interest, percentage change, and telling direct, inverse or no proportionality apart.
 */
import { defineExercise, OPEN_FIRST, STANDARD_FORMATS, ratLatex, ratText, rational } from "@exammaker/core";
import type { Distractor, FigureElement, InstanceBody, MessageRef, Rational, SolutionStep, ValueAnswer } from "@exammaker/core";
import { type Cand, R, atLevel, cand, compareRat, decAscii, decLatex, decText, decimal, finish, gcd, placesOf, variant } from "@exammaker/kit-math/kit";
import { plane } from "@exammaker/kit-math/plane";

const { add, sub, mul, div, eq } = rational;
const isWhole = (r: Rational) => r.den === 1;
/** A positive number as a message param: an integer stays a number (so ICU can group its digits), a decimal is text. */
const num = (r: Rational): number | string => (r.den === 1 ? r.num : decAscii(r));

/** Body with an expression answer ("2:3") and three distractors written the same way. */
function exprBody(base: Omit<InstanceBody, "answer" | "distractors" | "hints">, answer: string, wrong: { text: string; errorType: string }[], hint: string): InstanceBody | null {
  const distractors: Distractor[] = [];
  for (const w of wrong) {
    if (distractors.length === 3) break;
    if (w.text.replace(/\s/g, "") === answer.replace(/\s/g, "") || distractors.some((d) => d.display === w.text)) continue;
    distractors.push({ display: w.text, math: w.text.replace(/:/g, "\\,:\\,"), errorType: w.errorType });
  }
  if (distractors.length < 3) return null;
  const hints: InstanceBody["hints"] = { general: { key: hint } };
  for (const d of distractors) hints[d.errorType] = { key: `hint.${d.errorType}` };
  const a: ValueAnswer = { kind: "expression", canonical: answer, display: answer, math: answer.replace(/:/g, "\\,:\\,"), equivalence: "normalized-string" };
  return { ...base, answer: a, distractors, hints };
}

/**
 * Fallback wrong options near the answer, at the answer's own scale: 1 080 000 gives 1 090 000 or 1 070 000 (not
 * 1 079 999.9), and 2.25 gives 2.26 or 2.24.
 */
function nearScale(a: Rational): Cand[] {
  let unit = R(1, 10 ** placesOf(a));
  if (isWhole(a)) {
    let u = 1;
    while (a.num % (u * 10) === 0 && u * 20 <= Math.abs(a.num)) u *= 10;
    unit = R(u);
  }
  const step = (k: number) => add(a, mul(unit, R(k)));
  return [step(1), step(-1), step(2), step(-2), mul(a, R(2)), div(a, R(2)), step(5)].map((value) => cand(value, "arithmetic"));
}

const ratio = (...xs: number[]) => xs.join(":");
/** Dropping the decimal points without lining up the places (1.5 : 2.25 read as 15 : 225 = 1 : 15). */
const dropped = (a: Rational, b: Rational) => {
  const x = Number(decText(a)!.replace(".", "")), y = Number(decText(b)!.replace(".", "")), g = gcd(x, y);
  return ratio(x / g, y / g);
};

// ---------------------------------------------------------------------------------------------
// proportionality.ratios

export const ratios = defineExercise({
  id: "proportionality.ratios",
  topic: "proportionality.ratios",
  tags: ["ratio", "proportion", "fundamental-property"],
  curriculum: ["CO.MEN.6.PNS", "CO.MEN.7.PVA", "US.CCSS.6.RP.A.1", "US.CCSS.6.RP.A.3"],
  description:
    "Ratios and proportions. Level 0: simplify a ratio of whole numbers (36:48 = 3:4); level 1: the missing term of a proportion with whole numbers; level 2: the missing term in any place, with decimals, using the fundamental property (product of the extremes = product of the means); level 3: one quantity from the other in a given ratio (3 boys for every 5 girls, there are 24 boys), or both from their difference; level 4: simplify a ratio of decimals (1.5:2.25) or of fractions (2/3:5/6). Wrong options invert the ratio, stop simplifying too early, add instead of multiplying, or give the other quantity.",
  levels: 5,
  formats: OPEN_FIRST,
  generate({ rng, level }) {
    switch (level) {
      case 0: {
        const p = rng.int(1, 9), q = rng.int(2, 12), k = rng.int(2, 12);
        if (gcd(p, q) !== 1 || p === q) return null;
        const a = p * k, b = q * k;
        if (b > 150) return null;
        // Stopping too early: dividing by a smaller common factor than the greatest one.
        const f = [2, 3, 5, 7].find((d) => k % d === 0 && d < k);
        const partial = f ? ratio(a / f, b / f) : ratio(a, b);
        return exprBody(
          {
            prompt: variant(rng, "ratio.simplify", 3),
            math: `${a}\\,:\\,${b}`,
            params: { kind: "simplify", a, b },
            solution: [{ message: { key: "ratio.step.gcd", params: { g: k } }, math: `${a}\\div ${k}=${p},\\quad ${b}\\div ${k}=${q}` }, { message: { key: "ratio.step.simplified" }, math: `${a}\\,:\\,${b}=${p}\\,:\\,${q}` }],
          },
          ratio(p, q),
          rng.shuffle([
            { text: ratio(q, p), errorType: "ratio-inverted" },
            { text: partial, errorType: "ratio-not-simplified" },
            { text: ratio(p, b), errorType: "ratio-one-term" },
            { text: ratio(a, q), errorType: "ratio-one-term" },
          ]),
          "hint.ratio.simplify",
        );
      }
      case 1:
      case 2: {
        // a : b = c : d, one term hidden.
        let a: Rational, b: Rational, c: Rational, d: Rational;
        if (level === 1) {
          const p = rng.int(1, 9), q = rng.int(2, 12), k = rng.int(2, 12), j = rng.int(2, 9);
          if (gcd(p, q) !== 1 || k === j) return null;
          [a, b, c, d] = [R(p * j), R(q * j), R(p * k), R(q * k)];
        } else {
          a = decimal(rng, 1, 20, rng.int(0, 2));
          b = decimal(rng, 1, 20, rng.int(0, 1));
          const f = rng.pick([R(2), R(3), R(4), R(5), R(3, 2), R(5, 2), R(4, 5), R(6, 5), R(1, 4), R(3, 4)]);
          [c, d] = [mul(a, f), mul(b, f)];
          if ([a, b, c, d].some((x) => decText(x) === null || placesOf(x) > 3) || eq(a, b)) return null;
        }
        const terms = [a, b, c, d];
        const hide = level === 1 ? 3 : rng.int(0, 3);
        const answer = terms[hide]!;
        // Extremes a, d; means b, c. The hidden term is (product of the other pair) ÷ (its partner).
        const partner = [3, 2, 1, 0][hide]!;
        const others = [0, 1, 2, 3].filter((i) => i !== hide && i !== partner);
        const prod = mul(terms[others[0]!]!, terms[others[1]!]!);
        const show = terms.map((t, i) => (i === hide ? "x" : decLatex(t)!));
        const tt = (i: number) => show[i]!;
        const cands: Cand[] = [
          cand(div(mul(terms[partner]!, terms[others[0]!]!), terms[others[1]!]!), "ratio-wrong-pair"),
          cand(div(mul(terms[partner]!, terms[others[1]!]!), terms[others[0]!]!), "ratio-wrong-pair"),
          cand(prod, "ratio-not-divided"),
          // Additive thinking: the same difference across the proportion.
          cand(hide === 3 ? add(c, sub(b, a)) : hide === 2 ? add(d, sub(a, b)) : hide === 1 ? add(a, sub(d, c)) : add(b, sub(c, d)), "ratio-additive"),
        ];
        return finish(rng, {
          prompt: variant(rng, "ratio.missing", 3),
          math: `${show[0]}\\,:\\,${show[1]}=${show[2]}\\,:\\,${show[3]}`,
          params: { kind: level === 1 ? "missing" : "missing-decimal", terms: terms.map((t, i) => (i === hide ? null : decAscii(t))), hide },
          answer,
          fmt: "dec",
          candidates: cands,
          fallbacks: nearScale(answer),
          pick: { keep: (r) => r.num > 0 && decText(r) !== null && placesOf(r) <= 4 },
          solution: [
            { message: { key: "ratio.step.property" }, math: `${tt(0)}\\cdot ${tt(3)}=${tt(1)}\\cdot ${tt(2)}` },
            { message: { key: "ratio.step.solve" }, math: `x=\\frac{${decLatex(terms[others[0]!]!)}\\cdot ${decLatex(terms[others[1]!]!)}}{${decLatex(terms[partner]!)}}=${decLatex(answer)}` },
          ],
          hint: "hint.ratio.missing",
          minModelled: 2,
        });
      }
      case 3: {
        const p = rng.int(1, 9), q = rng.int(2, 11), k = rng.int(3, 15);
        if (gcd(p, q) !== 1 || p === q) return null;
        const ctx = rng.pick(["class", "recipe", "paint"] as const);
        if (rng.chance(0.55)) {
          const answer = q * k;
          return finish(rng, {
            prompt: variant(rng, `ratio.other.${ctx}`, 1, { p, q, given: p * k }),
            params: { kind: "other-part", context: ctx, p, q, given: p * k },
            answer: R(answer),
            fmt: "frac",
            candidates: [cand(R(p * k * p, q), "ratio-inverted"), cand(R(p * k + (q - p)), "ratio-additive"), cand(R(p * k + q * k), "ratio-total-not-part"), cand(R(p * k * q), "ratio-not-divided")],
            fallbacks: nearScale(R(answer)),
            pick: { keep: (r) => r.den === 1 && r.num > 0 },
            solution: [
              { message: { key: "ratio.step.groups", params: { p, given: p * k } }, math: `${p * k}\\div ${p}=${k}` },
              { message: { key: "ratio.step.times", params: { q } }, math: `${k}\\cdot ${q}=${answer}` },
            ],
            hint: "hint.ratio.part",
            minModelled: 2,
          });
        }
        const diff = Math.abs(q - p) * k;
        // Which group is asked for, and which one has more.
        const askFirst = rng.chance(0.5);
        const more = p > q ? "first" : "second";
        const answer = (askFirst ? p : q) * k;
        const other = (askFirst ? q : p) * k;
        return finish(rng, {
          prompt: variant(rng, `ratio.diff.${ctx}`, 1, { p, q, diff, ask: askFirst ? "first" : "second", more }),
          params: { kind: "from-difference", context: ctx, p, q, diff, ask: askFirst ? "first" : "second" },
          answer: R(answer),
          fmt: "frac",
          candidates: [cand(R(other), "ratio-other-quantity"), cand(R(diff * (askFirst ? p : q)), "ratio-difference-as-group"), cand(R(answer + other), "ratio-total-not-part"), cand(R(k), "ratio-stopped-early")],
          fallbacks: nearScale(R(answer)),
          pick: { keep: (r) => r.den === 1 && r.num > 0 },
          solution: [
            { message: { key: "ratio.step.diff-groups", params: { d: Math.abs(q - p), diff } }, math: `${diff}\\div ${Math.abs(q - p)}=${k}` },
            { message: { key: "ratio.step.times", params: { q: askFirst ? p : q } }, math: `${k}\\cdot ${askFirst ? p : q}=${answer}` },
          ],
          hint: "hint.ratio.difference",
          minModelled: 2,
        });
      }
      default: {
        const p = rng.int(1, 9), q = rng.int(2, 12);
        if (gcd(p, q) !== 1 || p === q) return null;
        if (rng.chance(0.5)) {
          // Decimals: p:q scaled by a decimal factor (1.5 : 2.25 = 2 : 3).
          const f = rng.pick([R(1, 4), R(3, 4), R(1, 2), R(5, 2), R(3, 10), R(7, 10), R(1, 5), R(6, 5), R(3, 20), R(5, 4)]);
          const a = mul(R(p), f), b = mul(R(q), f);
          if (decText(a) === null || decText(b) === null || (isWhole(a) && isWhole(b))) return null;
          const scale = 10 ** Math.max(placesOf(a), placesOf(b));
          const A = mul(a, R(scale)).num, B = mul(b, R(scale)).num;
          return exprBody(
            {
              prompt: variant(rng, "ratio.simplify-decimal", 3),
              math: `${decLatex(a)}\\,:\\,${decLatex(b)}`,
              params: { kind: "simplify-decimal", a: decAscii(a), b: decAscii(b) },
              solution: [
                { message: { key: "ratio.step.clear-decimals", params: { s: scale } }, math: `${decLatex(a)}\\,:\\,${decLatex(b)}=${A}\\,:\\,${B}` },
                { message: { key: "ratio.step.gcd", params: { g: gcd(A, B) } }, math: `${A}\\,:\\,${B}=${p}\\,:\\,${q}` },
              ],
            },
            ratio(p, q),
            rng.shuffle([
              { text: ratio(q, p), errorType: "ratio-inverted" },
              { text: ratio(A, B), errorType: "ratio-not-simplified" },
              { text: dropped(a, b), errorType: "ratio-dropped-point" },
              { text: ratio(p + 1, q + 1), errorType: "ratio-additive" },
            ]),
            "hint.ratio.simplify-decimal",
          );
        }
        // Fractions: a/b : c/d = ad : bc, then simplified.
        const b = rng.int(2, 9), d = rng.int(2, 9);
        const a = rng.int(1, 2 * b), c = rng.int(1, 2 * d);
        if (gcd(a, b) !== 1 || gcd(c, d) !== 1 || b === d) return null;
        const x = a * d, y = b * c, g = gcd(x, y);
        if (x / g === y / g || x / g > 30 || y / g > 30) return null;
        return exprBody(
          {
            prompt: variant(rng, "ratio.simplify-fraction", 3),
            math: `\\frac{${a}}{${b}}\\,:\\,\\frac{${c}}{${d}}`,
            params: { kind: "simplify-fraction", a: `${a}/${b}`, b: `${c}/${d}` },
            solution: [
              { message: { key: "ratio.step.common", params: { m: b * d } }, math: `\\frac{${a}}{${b}}\\,:\\,\\frac{${c}}{${d}}=${x}\\,:\\,${y}` },
              { message: { key: "ratio.step.gcd", params: { g } }, math: `${x}\\,:\\,${y}=${x / g}\\,:\\,${y / g}` },
            ],
          },
          ratio(x / g, y / g),
          rng.shuffle([
            { text: ratio(y / g, x / g), errorType: "ratio-inverted" },
            { text: ratio(a, c), errorType: "ratio-numerators" },
            { text: ratio(b, d), errorType: "ratio-denominators" },
            ...(g > 1 ? [{ text: ratio(x, y), errorType: "ratio-not-simplified" }] : []),
          ]),
          "hint.ratio.simplify-fraction",
        );
      }
    }
  },
});

// ---------------------------------------------------------------------------------------------
// proportionality.scale

const MAP_SCALES = [50_000, 100_000, 200_000, 250_000, 500_000, 1_000_000] as const;
const PLAN_SCALES = [50, 100, 200, 250, 500] as const;

export const scales = defineExercise({
  id: "proportionality.scale",
  topic: "proportionality.ratios",
  tags: ["scale", "maps", "plans", "proportionality", "unit-conversion"],
  curriculum: ["CO.MEN.7.PNS", "CO.MEN.7.PGE", "US.CCSS.7.G.A.1"],
  description:
    "Scales of maps and plans (1 : n). Level 0: from a plan to real size, in metres (1 : 50 to 1 : 500); level 1: from a real distance in kilometres to centimetres on a map (1 : 50 000 to 1 : 1 000 000); level 2: find the scale from a measurement on the map and the real distance; level 3: map lengths with decimals to real kilometres, answers to thousandths; level 4: the real area of a rectangle drawn on a plan (the scale is squared), or the same distance on a map of another scale. Wrong options skip the change of units, divide instead of multiplying, or scale an area like a length.",
  levels: 5,
  formats: OPEN_FIRST,
  generate({ rng, level }) {
    let kind: string, key: string, params: Record<string, string | number>, answer: Rational, cands: Cand[], steps: SolutionStep[];
    switch (level) {
      case 0: {
        // At 1 : 100 the metres would be the same number as the centimetres on the plan.
        const n = rng.pick(PLAN_SCALES.filter((x) => x !== 100)), cm = rng.int(2, 30);
        answer = R(cm * n, 100);
        kind = "plan-to-real";
        key = "scale.plan-to-real";
        params = { n, cm };
        cands = [cand(R(cm * n), "scale-no-unit-change"), cand(R(cm * n, 1000), "scale-wrong-unit"), cand(R(cm, n), "scale-divided")];
        steps = [
          { message: { key: "scale.step.times", params: { n } }, math: `${cm}\\cdot ${n}=${cm * n}\\text{ cm}` },
          { message: { key: "scale.step.cm-to-m" }, math: `${cm * n}\\text{ cm}=${decLatex(answer)}\\text{ m}` },
        ];
        break;
      }
      case 1: {
        // At 1 : 100 000 the centimetres would be the same number as the kilometres.
        const n = rng.pick(MAP_SCALES.filter((x) => x !== 100_000));
        const km = rng.int(2, 80) * (n >= 500_000 ? 5 : 1);
        answer = R(km * 100_000, n);
        if (decText(answer) === null || placesOf(answer) > 2 || compareRat(answer, R(1)) < 0) return null;
        kind = "real-to-map";
        key = "scale.real-to-map";
        params = { n, km };
        cands = [cand(R(km * 1000, n), "scale-wrong-unit"), cand(R(km * n, 100_000), "scale-multiplied"), cand(R(km * 100, n), "scale-wrong-unit")];
        steps = [
          { message: { key: "scale.step.km-to-cm" }, math: `${km}\\text{ km}=${km * 100_000}\\text{ cm}` },
          { message: { key: "scale.step.divide", params: { n } }, math: `${km * 100_000}\\div ${n}=${decLatex(answer)}\\text{ cm}` },
        ];
        break;
      }
      case 2: {
        const map = rng.chance(0.5);
        const n = map ? rng.pick(MAP_SCALES) : rng.pick(PLAN_SCALES);
        const cm = rng.int(2, 25);
        const realCm = cm * n;
        const inKm = map;
        const real = inKm ? R(realCm, 100_000) : R(realCm, 100);
        if (decText(real) === null || placesOf(real) > 2) return null;
        answer = R(n);
        kind = map ? "find-scale-map" : "find-scale-plan";
        key = map ? "scale.find.map" : "scale.find.plan";
        params = { cm, real: decAscii(real) };
        cands = [cand(div(real, R(cm)), "scale-no-unit-change"), cand(R(n / 10), "scale-wrong-unit"), cand(R(n * 10), "scale-wrong-unit"), cand(R(cm, 1), "scale-divided")];
        steps = [
          { message: { key: inKm ? "scale.step.km-to-cm" : "scale.step.m-to-cm" }, math: `${decLatex(real)}\\text{ ${inKm ? "km" : "m"}}=${realCm}\\text{ cm}` },
          { message: { key: "scale.step.find" }, math: `${realCm}\\div ${cm}=${n}\\quad\\Rightarrow\\quad 1:${n}` },
        ];
        break;
      }
      case 3: {
        const n = rng.pick([25_000, 50_000, 75_000, 125_000, 200_000, 250_000]);
        const cm = decimal(rng, 1, 25, rng.int(1, 2));
        answer = mul(cm, R(n, 100_000));
        if (decText(answer) === null || placesOf(answer) > 4) return null;
        kind = "map-to-real-km";
        key = "scale.map-to-real";
        params = { n, cm: decAscii(cm) };
        cands = [cand(mul(cm, R(n, 1000)), "scale-wrong-unit"), cand(mul(cm, R(n)), "scale-no-unit-change"), cand(mul(cm, R(n, 10_000)), "scale-wrong-unit"), cand(div(cm, R(n)), "scale-divided")];
        steps = [
          { message: { key: "scale.step.times", params: { n } }, math: `${decLatex(cm)}\\cdot ${n}=${decLatex(mul(cm, R(n)))}\\text{ cm}` },
          { message: { key: "scale.step.cm-to-km" }, math: `${decLatex(mul(cm, R(n)))}\\text{ cm}=${decLatex(answer)}\\text{ km}` },
        ];
        break;
      }
      default: {
        if (rng.chance(0.5)) {
          const n = rng.pick(PLAN_SCALES);
          const a = decimal(rng, 2, 20, rng.int(0, 1)), b = decimal(rng, 2, 15, rng.int(0, 1));
          const realA = mul(a, R(n, 100)), realB = mul(b, R(n, 100));
          answer = mul(realA, realB);
          if (decText(answer) === null || placesOf(answer) > 4) return null;
          kind = "real-area";
          key = "scale.area";
          params = { n, a: decAscii(a), b: decAscii(b) };
          cands = [cand(mul(mul(a, b), R(n, 100)), "scale-area-linear"), cand(mul(mul(a, b), R(n * n)), "scale-no-unit-change"), cand(mul(mul(a, b), R(n, 10_000)), "scale-area-linear"), cand(add(mul(realA, R(2)), mul(realB, R(2))), "scale-perimeter")];
          steps = [
            { message: { key: "scale.step.real-sides", params: { n } }, math: `${decLatex(a)}\\cdot ${n}=${decLatex(mul(a, R(n)))}\\text{ cm}=${decLatex(realA)}\\text{ m},\\quad ${decLatex(b)}\\cdot ${n}=${decLatex(mul(b, R(n)))}\\text{ cm}=${decLatex(realB)}\\text{ m}` },
            { message: { key: "scale.step.area" }, math: `${decLatex(realA)}\\cdot ${decLatex(realB)}=${decLatex(answer)}\\text{ m}^2` },
          ];
        } else {
          const n1 = rng.pick(MAP_SCALES), n2 = rng.pick(MAP_SCALES);
          if (n1 === n2) return null;
          const cm = decimal(rng, 1, 20, rng.int(0, 1));
          answer = mul(cm, R(n1, n2));
          if (decText(answer) === null || placesOf(answer) > 3) return null;
          kind = "rescale";
          key = "scale.rescale";
          params = { n1, n2, cm: decAscii(cm) };
          cands = [cand(mul(cm, R(n2, n1)), "scale-inverted"), cand(mul(cm, R(n1, 100_000)), "scale-real-not-map"), cand(cm, "scale-same")];
          steps = [
            { message: { key: "scale.step.times", params: { n: n1 } }, math: `${decLatex(cm)}\\cdot ${n1}=${decLatex(mul(cm, R(n1)))}\\text{ cm}` },
            { message: { key: "scale.step.divide", params: { n: n2 } }, math: `${decLatex(mul(cm, R(n1)))}\\div ${n2}=${decLatex(answer)}\\text{ cm}` },
          ];
        }
      }
    }
    return finish(rng, {
      prompt: variant(rng, key, 3, params),
      params: { kind, ...params },
      answer,
      fmt: "dec",
      candidates: cands,
      fallbacks: nearScale(answer),
      pick: { keep: (r) => r.num > 0 && decText(r) !== null && placesOf(r) <= 6 },
      solution: steps,
      hint: `hint.scale.${kind}`,
      minModelled: 2,
    });
  },
});

// ---------------------------------------------------------------------------------------------
// proportionality.sharing

/** Per level: how many people, direct or inverse, the range of the shares' basis. */
const SHARE_LEVELS = [
  { kind: "direct-2", n: 2, inverse: false },
  { kind: "direct-3", n: 3, inverse: false },
  { kind: "direct-data", n: 3, inverse: false },
  { kind: "inverse-2", n: 2, inverse: true },
  { kind: "inverse-3", n: 3, inverse: true },
] as const;

export const proportionalSharing = defineExercise({
  id: "proportionality.sharing",
  topic: "proportionality.ratios",
  tags: ["proportional-sharing", "ratio", "direct-proportion", "inverse-proportion"],
  curriculum: ["CO.MEN.7.PNS", "CO.MEN.7.PVA", "US.CCSS.6.RP.A.3"],
  description:
    "Proportional sharing (reparto proporcional): the share of one person. Level 0: two parts in a simple ratio (2 : 3); level 1: three parts in a ratio; level 2: three parts in proportion to real data (hours worked, money invested, kilometres driven) that must be simplified first; level 3: inversely proportional to two numbers (the fewer absences, the larger the prize); level 4: inversely proportional to three numbers. Wrong options share equally, share directly when it should be inverse, give another person's share, or divide by the wrong total.",
  levels: 5,
  formats: OPEN_FIRST,
  generate({ rng, level }) {
    const L = atLevel(SHARE_LEVELS, level);
    // The basis of each share: ratio terms, data, or the inverses of the data.
    let data: number[];
    if (level <= 1) data = Array.from({ length: L.n }, () => rng.int(1, 9));
    else if (level === 2) {
      const unit = rng.pick([2, 3, 4, 5, 10, 20]);
      data = Array.from({ length: L.n }, () => rng.int(1, 12) * unit);
    } else data = Array.from({ length: L.n }, () => rng.int(2, 12));
    if (new Set(data).size !== data.length) return null;
    if (level <= 1 && data.reduce((g, x) => gcd(g, x), 0) !== 1) return null;
    const weights: Rational[] = data.map((x) => (L.inverse ? R(1, x) : R(x)));
    const sumW = weights.reduce(add);
    // The total is chosen so every share is a whole number.
    const lcmDen = weights.reduce((m, w) => (m * div(w, sumW).den) / gcd(m, div(w, sumW).den), 1);
    const unitT = rng.pick(level <= 1 ? [1, 2, 5, 10] : [100, 500, 1000, 5000]);
    const total = lcmDen * rng.int(2, 30) * unitT;
    if (total > 20_000_000 || total < 20) return null;
    const shares = weights.map((w) => mul(R(total), div(w, sumW)));
    if (!shares.every(isWhole)) return null;
    const who = rng.int(0, L.n - 1);
    const answer = shares[who]!;
    const ctx = L.inverse ? "absences" : level === 2 ? rng.pick(["hours", "invest", "km"]) : rng.pick(["money", "cards", "seeds"]);
    const directShares = data.map((x) => mul(R(total), R(x, data.reduce((s, y) => s + y, 0))));
    const cands: Cand[] = [
      cand(div(R(total), R(L.n)), "share-equal"),
      cand(directShares[who]!, L.inverse ? "share-direct-not-inverse" : "share-arithmetic"),
      ...shares.filter((_, i) => i !== who).map((s) => cand(s, "share-other-person")),
      cand(div(R(total), R(data[who]!)), "share-divided-by-data"),
    ];
    const ascii = data.join("; ");
    const sumData = data.reduce((s, y) => s + y, 0);
    const steps: SolutionStep[] = L.inverse
      ? [
          { message: { key: "share.step.inverse" }, math: weights.map((w) => ratLatex(w)).join(",\\ ") },
          { message: { key: "share.step.sum" }, math: `${weights.map((w) => ratLatex(w)).join("+")}=${ratLatex(sumW)}` },
          { message: { key: "share.step.part", params: { k: data[who]! } }, math: `${total}\\cdot\\left(${ratLatex(weights[who]!)}\\div ${ratLatex(sumW)}\\right)=${total}\\cdot ${ratLatex(div(weights[who]!, sumW))}=${answer.num}` },
        ]
      : [
          { message: { key: "share.step.sum" }, math: `${data.join("+")}=${sumData}` },
          { message: { key: "share.step.unit" }, math: `${total}\\div ${sumData}=${ratLatex(R(total, sumData))}` },
          { message: { key: "share.step.part", params: { k: data[who]! } }, math: `${ratLatex(R(total, sumData))}\\cdot ${data[who]}=${answer.num}` },
        ];
    return finish(rng, {
      prompt: variant(rng, `share.${ctx}`, 3, { total, n: L.n, list: ascii, ratio: data.join(":"), k: data[who]! }),
      params: { kind: L.kind, context: ctx, total, data, who },
      answer,
      fmt: "frac",
      candidates: cands,
      fallbacks: nearScale(answer),
      // Shares are whole amounts, so a wrong option that is not whole would give itself away.
      pick: { keep: (r) => r.num > 0 && isWhole(r) },
      solution: steps,
      hint: L.inverse ? "hint.share.inverse" : "hint.share.direct",
      minModelled: 2,
    });
  },
});

// ---------------------------------------------------------------------------------------------
// proportionality.simple-interest

export const simpleInterest = defineExercise({
  id: "proportionality.simple-interest",
  topic: "proportionality.percent",
  tags: ["simple-interest", "percent", "money", "financial-math"],
  curriculum: ["CO.MEN.7.PNS", "US.CCSS.7.RP.A.3"],
  description:
    "Simple interest I = C · r · t / 100. Level 0: the interest for whole years at a yearly rate; level 1: the total amount to pay back (capital plus interest); level 2: a yearly rate for a number of months, or a monthly rate; level 3: the rate or the time, from the capital and the interest; level 4: the capital, from the interest or from the final amount, with monthly rates that can have decimals (1.5 %). Wrong options forget the time, forget to divide by 100, give the interest instead of the amount, use months as years, or compound the interest.",
  levels: 5,
  formats: OPEN_FIRST,
  generate({ rng, level }) {
    const C = rng.int(4, 120) * 50_000;
    let kind: string, params: Record<string, number | string>, answer: Rational, cands: Cand[], steps: SolutionStep[];
    const pct = (r: Rational) => div(r, R(100));
    switch (level) {
      case 0:
      case 1: {
        const r = rng.int(2, 15), t = rng.int(1, 5);
        const I = mul(mul(R(C), pct(R(r))), R(t));
        if (!isWhole(I)) return null;
        kind = level === 0 ? "interest" : "amount";
        answer = level === 0 ? I : add(R(C), I);
        params = { C, r, t };
        const compound = R(Math.round(C * ((1 + r / 100) ** t - (level === 0 ? 1 : 0))));
        cands = [cand(mul(R(C), pct(R(r))), "int-forgot-time"), cand(R(C * r * t), "int-forgot-100"), cand(level === 0 ? add(R(C), I) : I, level === 0 ? "int-amount-not-interest" : "int-interest-not-amount"), cand(compound, "int-compound")];
        steps = [{ message: { key: "int.step.formula" }, math: `I=\\frac{${C}\\cdot ${r}\\cdot ${t}}{100}=${I.num}` }, ...(level === 1 ? [{ message: { key: "int.step.amount" }, math: `${C}+${I.num}=${answer.num}` }] : [])];
        break;
      }
      case 2: {
        const monthly = rng.chance(0.4);
        const r = monthly ? rng.int(1, 3) : rng.int(6, 24), m = rng.int(2, 18);
        if (!monthly && m % 12 === 0) return null;
        const I = monthly ? mul(mul(R(C), pct(R(r))), R(m)) : div(mul(mul(R(C), pct(R(r))), R(m)), R(12));
        if (!isWhole(I)) return null;
        kind = monthly ? "monthly-rate" : "months";
        answer = I;
        params = { C, r, m };
        cands = monthly
          ? [cand(mul(R(C), pct(R(r))), "int-forgot-time"), cand(div(I, R(12)), "int-divided-by-12"), cand(add(R(C), I), "int-amount-not-interest")]
          : [cand(mul(mul(R(C), pct(R(r))), R(m)), "int-months-as-years"), cand(mul(R(C), pct(R(r))), "int-forgot-time"), cand(add(R(C), I), "int-amount-not-interest")];
        steps = monthly
          ? [{ message: { key: "int.step.monthly" }, math: `I=\\frac{${C}\\cdot ${r}\\cdot ${m}}{100}=${I.num}` }]
          : [{ message: { key: "int.step.months", params: { m } }, math: `I=\\frac{${C}\\cdot ${r}\\cdot ${m}}{100\\cdot 12}=${I.num}` }];
        break;
      }
      case 3: {
        const r = rng.int(2, 18), t = rng.int(2, 8);
        // With r = t the answer would be a number already in the question.
        if (r === t) return null;
        const I = mul(mul(R(C), pct(R(r))), R(t));
        if (!isWhole(I)) return null;
        if (rng.chance(0.5)) {
          kind = "find-rate";
          answer = R(r);
          params = { C, I: I.num, t };
          cands = [cand(div(mul(I, R(100)), R(C)), "int-forgot-time"), cand(div(I, mul(R(C), R(t))), "int-forgot-100"), cand(div(mul(I, R(100)), mul(R(C), R(t * 12))), "int-months-as-years")];
          steps = [{ message: { key: "int.step.find-rate" }, math: `r=\\frac{100\\cdot ${I.num}}{${C}\\cdot ${t}}=${r}` }];
        } else {
          kind = "find-time";
          answer = R(t);
          params = { C, I: I.num, r };
          cands = [cand(div(mul(I, R(100)), R(C)), "int-forgot-rate"), cand(div(I, mul(R(C), R(r))), "int-forgot-100"), cand(R(t * 12), "int-months-as-years")];
          steps = [{ message: { key: "int.step.find-time" }, math: `t=\\frac{100\\cdot ${I.num}}{${C}\\cdot ${r}}=${t}` }];
        }
        break;
      }
      default: {
        const monthly = rng.chance(0.5);
        const r = monthly ? rng.pick([R(1), R(3, 2), R(2), R(5, 2), R(3), R(4, 5), R(6, 5)]) : R(rng.int(3, 20));
        const t = monthly ? rng.int(3, 24) : rng.int(1, 6);
        const I = mul(mul(R(C), pct(r)), R(t));
        if (!isWhole(I)) return null;
        const fromAmount = rng.chance(0.5);
        kind = fromAmount ? "capital-from-amount" : "capital-from-interest";
        answer = R(C);
        const unit = monthly ? "month" : "year";
        params = fromAmount ? { M: add(R(C), I).num, r: decAscii(r), t, unit } : { I: I.num, r: decAscii(r), t, unit };
        const given = fromAmount ? add(R(C), I) : I;
        cands = fromAmount
          ? [cand(sub(given, mul(mul(given, pct(r)), R(t))), "int-interest-of-final"), cand(div(mul(given, R(100)), mul(r, R(t))), "int-amount-as-interest"), cand(given, "int-stopped-early"), cand(div(given, add(R(1), pct(r))), "int-forgot-time")]
          : [cand(div(mul(I, R(100)), r), "int-forgot-time"), cand(div(I, mul(r, R(t))), "int-forgot-100"), cand(add(I, mul(mul(I, pct(r)), R(t))), "int-wrong-direction")];
        steps = fromAmount
          ? [{ message: { key: "int.step.factor", params: { r: decAscii(r), t } }, math: `${decLatex(given)}\\div\\left(1+\\frac{${decLatex(r)}\\cdot ${t}}{100}\\right)=${decLatex(given)}\\div ${decLatex(add(R(1), mul(pct(r), R(t))))}=${C}` }]
          : [{ message: { key: "int.step.find-capital" }, math: `C=\\frac{100\\cdot ${I.num}}{${decLatex(r)}\\cdot ${t}}=${C}` }];
      }
    }
    return finish(rng, {
      prompt: variant(rng, `int.${kind}`, 3, params),
      params: { kind, ...params },
      answer,
      fmt: "dec",
      candidates: cands,
      fallbacks: nearScale(answer),
      pick: { keep: (r) => r.num > 0 && decText(r) !== null && placesOf(r) <= 2 },
      solution: steps,
      hint: `hint.int.${kind}`,
      minModelled: 2,
    });
  },
});

// ---------------------------------------------------------------------------------------------
// proportionality.percent-change

export const percentChange = defineExercise({
  id: "proportionality.percent-change",
  topic: "proportionality.percent",
  tags: ["percent", "percent-change", "increase", "decrease"],
  curriculum: ["CO.MEN.7.PNS", "US.CCSS.7.RP.A.3"],
  description:
    "Percentage change: by what percentage did a quantity go up or down? Level 0: an increase, whole percentage; level 1: a decrease, whole percentage; level 2: an increase or a decrease with a percentage in tenths (12.5 %); level 3: the overall change after two successive changes (up 20 % and then down 10 % is up 8 %), written with a sign; level 4: any change, rounded to the nearest tenth of a percent. Wrong options divide by the new value instead of the old one, give the difference instead of a percentage, add the two percentages, or forget to multiply by 100.",
  levels: 5,
  formats: OPEN_FIRST,
  generate({ rng, level }) {
    const ctx = rng.pick(["price", "population", "students"] as const);
    let kind: string, params: Record<string, number | string>, answer: Rational, cands: Cand[], steps: SolutionStep[], rounded = false;
    if (level <= 2) {
      const up = level === 0 ? true : level === 1 ? false : rng.chance(0.5);
      const p = level <= 1 ? R(rng.pick([5, 10, 15, 20, 25, 30, 40, 50, 60, 75, 80, 100, 150]) * 1, 1) : R(rng.int(1, 79) * 5 + rng.pick([1, 3]) * 5, 10);
      if (!up && compareRat(p, R(100)) >= 0) return null;
      if (level === 2 && isWhole(p)) return null;
      const base = rng.int(2, 60) * (level <= 1 ? 20 : 40);
      const change = mul(R(base), div(p, R(100)));
      if (!isWhole(change)) return null;
      const after = up ? add(R(base), change) : sub(R(base), change);
      kind = up ? "increase" : "decrease";
      answer = p;
      params = { before: base, after: after.num, dir: up ? "up" : "down" };
      cands = [cand(mul(div(change, after), R(100)), "pchg-new-base"), cand(change, "pchg-difference"), cand(div(change, R(base)), "pchg-no-100"), cand(mul(div(after, R(base)), R(100)), "pchg-ratio-not-change")];
      steps = [
        { message: { key: "pchg.step.change" }, math: `${up ? `${after.num}-${base}` : `${base}-${after.num}`}=${change.num}` },
        { message: { key: "pchg.step.divide" }, math: `\\frac{${change.num}}{${base}}\\cdot 100=${decLatex(p)}\\,\\%` },
      ];
    } else if (level === 3) {
      const p = rng.pick([10, 20, 25, 30, 40, 50]) * rng.sign(), q = rng.pick([5, 10, 20, 25, 30, 40]) * rng.sign();
      const factor = mul(R(100 + p, 100), R(100 + q, 100));
      answer = mul(sub(factor, R(1)), R(100));
      if (answer.num === 0) return null;
      kind = "successive";
      params = { p: Math.abs(p), q: Math.abs(q), dp: p > 0 ? "up" : "down", dq: q > 0 ? "up" : "down" };
      cands = [cand(R(p + q), "pchg-added-percents"), cand(mul(factor, R(100)), "pchg-ratio-not-change"), cand(R(-(p + q)), "pchg-sign"), cand(R((p * q) / 100), "pchg-product-only")];
      steps = [
        { message: { key: "pchg.step.factors" }, math: `${decLatex(R(100 + p, 100))}\\cdot ${decLatex(R(100 + q, 100))}=${decLatex(factor)}` },
        { message: { key: "pchg.step.net" }, math: `${decLatex(factor)}-1=${decLatex(sub(factor, R(1)))}\\ \\Rightarrow\\ ${decLatex(answer)}\\,\\%` },
      ];
    } else {
      const base = rng.int(12, 400);
      const after = rng.int(Math.ceil(base * 0.3), Math.floor(base * 2.5));
      if (after === base) return null;
      const exact = R((after - base) * 100, base);
      // Only changes that really need rounding to tenths.
      if (mul(exact, R(10)).den === 1) return null;
      const tenths = Math.round(Math.abs(exact.num * 10) / exact.den);
      // A value exactly halfway would need a rounding rule; skip it.
      if (Math.abs(Math.abs(exact.num * 10) / exact.den - tenths) === 0.5) return null;
      answer = R(tenths, 10);
      kind = after > base ? "rounded-increase" : "rounded-decrease";
      rounded = true;
      params = { before: base, after, dir: after > base ? "up" : "down" };
      const ch = Math.abs(after - base);
      const r1 = (x: Rational) => R(Math.round((x.num * 10) / x.den), 10);
      cands = [cand(r1(R(ch * 100, after)), "pchg-new-base"), cand(R(ch), "pchg-difference"), cand(R(Math.trunc((ch * 1000) / base), 10), "pchg-truncated"), cand(r1(R(after * 100, base)), "pchg-ratio-not-change")];
      steps = [
        { message: { key: "pchg.step.change" }, math: `${after > base ? `${after}-${base}` : `${base}-${after}`}=${ch}` },
        { message: { key: "pchg.step.divide" }, math: `\\frac{${ch}}{${base}}\\cdot 100=${(Math.abs(exact.num) / exact.den).toFixed(3)}\\ldots\\approx ${decLatex(answer)}\\,\\%` },
      ];
    }
    return finish(rng, {
      prompt: variant(rng, `pchg.${kind.startsWith("rounded") ? "rounded" : kind}.${ctx}`, 1, params),
      params: { kind, context: ctx, ...params },
      answer,
      fmt: "dec",
      ...(rounded && { form: "decimal" as const }),
      candidates: cands,
      fallbacks: nearScale(answer),
      pick: { keep: (r) => decText(r) !== null && placesOf(r) <= 3 && (level === 3 || r.num > 0) },
      solution: steps,
      hint: `hint.pchg.${level === 3 ? "successive" : "change"}`,
      minModelled: 2,
    });
  },
});

// ---------------------------------------------------------------------------------------------
// proportionality.variation-type

type Variation = "direct" | "inverse" | "neither";
const varText = (v: Variation, k: Rational | null) => (v === "neither" ? "neither" : `${v}, k = ${ratText(k!)}`);
const varItem = (v: Variation, k: Rational | null) => ({
  display: varText(v, k),
  displayMessage: { key: `vtype.opt.${v}`, params: v === "neither" ? {} : { k: k!.den === 1 ? String(k!.num) : decText(k!) ?? ratText(k!) } } as MessageRef,
});

export const variationType = defineExercise({
  id: "proportionality.variation-type",
  topic: "proportionality.ratios",
  tags: ["direct-proportion", "inverse-proportion", "constant-of-proportionality", "tables", "graphs"],
  curriculum: ["CO.MEN.7.PVA", "US.CCSS.7.RP.A.2.A", "US.CCSS.7.RP.A.2.B"],
  description:
    "Is the relation between x and y directly proportional (y ÷ x constant), inversely proportional (x · y constant), or neither? Pick the kind together with its constant. Level 0: direct, from a table with a whole constant; level 1: inverse, from a table; level 2: any of the three, where the 'neither' tables are traps: both grow but not in proportion (y = 2x + 3), or one grows as the other shrinks with a constant sum; level 3: the same with constants that are decimals or fractions (2.5, 3/4); level 4: read from points on a graph: a line through the origin, a line that misses it, or points on a curve with x · y constant. Wrong options invert the constant (x ÷ y), take the wrong kind, or call a trap proportional.",
  levels: 5,
  formats: STANDARD_FORMATS.filter((f) => f !== "open"),
  generate({ rng, level }) {
    const kinds: Variation[] = level === 0 ? ["direct"] : level === 1 ? ["inverse"] : ["direct", "inverse", "neither"];
    const v = rng.pick(kinds);
    const n = level === 4 ? 4 : rng.int(4, 5);
    // x values: increasing, distinct.
    let xs: number[] = [];
    for (let t = 0; t < 40 && xs.length < n; t++) {
      const x = rng.int(1, level === 4 ? 8 : 12);
      if (!xs.includes(x)) xs.push(x);
    }
    if (xs.length < n) return null;
    xs = xs.sort((a, b) => a - b);
    let k: Rational | null = null;
    let ys: Rational[];
    let trap: string | null = null;
    const fracK = level >= 3;
    if (v === "direct") {
      k = fracK ? rng.pick([R(5, 2), R(3, 2), R(3, 4), R(2, 5), R(7, 2), R(5, 4), R(1, 2), R(6, 5)]) : R(rng.int(2, 12));
      ys = xs.map((x) => mul(R(x), k!));
    } else if (v === "inverse") {
      const prod = rng.pick(level === 4 ? [12, 24, 36, 48] : [12, 24, 36, 48, 60, 72, 120]);
      xs = [];
      const divisors = Array.from({ length: prod }, (_, i) => i + 1).filter((d) => prod % d === 0 && d <= (level === 4 ? 8 : 24) && prod / d <= 72);
      if (divisors.length < n) return null;
      xs = rng.shuffle(divisors).slice(0, n).sort((a, b) => a - b);
      k = fracK && level === 3 ? div(R(prod), rng.pick([R(2), R(4), R(5)])) : R(prod);
      ys = xs.map((x) => div(k!, R(x)));
    } else {
      if (rng.chance(0.5) || level === 4) {
        const m = rng.int(2, 6), b = rng.int(1, 9);
        ys = xs.map((x) => R(m * x + b));
        trap = "linear";
      } else {
        const s = rng.int(Math.max(...xs) + 2, Math.max(...xs) + 20);
        ys = xs.map((x) => R(s - x));
        trap = "constant-sum";
      }
    }
    if (ys.some((y) => y.num <= 0)) return null;
    if (ys.some((y) => decText(y) === null || placesOf(y) > 2)) return null;

    // Options: the answer, the inverted constant, the other kind, "neither".
    const firstRatio = div(ys[0]!, R(xs[0]!)), firstProduct = mul(ys[0]!, R(xs[0]!));
    const right = varItem(v, k);
    const wrong: { item: { display: string; displayMessage: MessageRef }; errorType: string }[] = [];
    if (v === "direct") wrong.push({ item: varItem("direct", div(R(1), k!)), errorType: "vtype-inverted-constant" }, { item: varItem("inverse", firstProduct), errorType: "vtype-wrong-kind" }, { item: varItem("neither", null), errorType: "vtype-missed-constant" });
    else if (v === "inverse") wrong.push({ item: varItem("direct", firstRatio), errorType: "vtype-wrong-kind" }, { item: varItem("inverse", div(R(1), k!)), errorType: "vtype-inverted-constant" }, { item: varItem("neither", null), errorType: "vtype-missed-constant" }, { item: varItem("direct", div(R(xs[0]!), ys[0]!)), errorType: "vtype-wrong-kind" });
    else wrong.push({ item: trap === "linear" ? varItem("direct", firstRatio) : varItem("inverse", firstProduct), errorType: trap === "linear" ? "vtype-trap-direct" : "vtype-trap-inverse" }, { item: varItem("direct", div(ys[ys.length - 1]!, R(xs[xs.length - 1]!))), errorType: "vtype-trap-direct" }, { item: varItem("inverse", firstProduct), errorType: "vtype-trap-inverse" }, { item: varItem("direct", firstRatio), errorType: "vtype-trap-direct" }, { item: varItem("inverse", mul(ys[ys.length - 1]!, R(xs[xs.length - 1]!))), errorType: "vtype-trap-inverse" });
    const distractors: Distractor[] = [];
    for (const w of wrong) {
      if (distractors.length === 3) break;
      if (w.item.display === right.display || distractors.some((d) => d.display === w.item.display)) continue;
      distractors.push({ ...w.item, errorType: w.errorType });
    }
    if (distractors.length < 3) return null;
    const hints: InstanceBody["hints"] = { general: { key: "hint.vtype" } };
    for (const d of distractors) hints[d.errorType] = { key: `hint.${d.errorType}` };

    const yTex = (y: Rational) => (decText(y) !== null ? decLatex(y)! : ratLatex(y));
    const table = `\\begin{array}{c|${"c".repeat(n)}}x&${xs.join("&")}\\\\\\hline y&${ys.map(yTex).join("&")}\\end{array}`;
    const ratiosTex = xs.map((x, i) => `\\frac{${yTex(ys[i]!)}}{${x}}=${yTex(div(ys[i]!, R(x)))}`).join(",\\ ");
    const productsTex = xs.map((x, i) => `${x}\\cdot ${yTex(ys[i]!)}=${yTex(mul(ys[i]!, R(x)))}`).join(",\\ ");
    const steps: SolutionStep[] =
      v === "direct"
        ? [{ message: { key: "vtype.step.ratios-same" }, math: ratiosTex }]
        : v === "inverse"
          ? [{ message: { key: "vtype.step.ratios-differ" }, math: ratiosTex }, { message: { key: "vtype.step.products-same" }, math: productsTex }]
          : [{ message: { key: "vtype.step.ratios-differ" }, math: ratiosTex }, { message: { key: "vtype.step.products-differ" }, math: productsTex }];
    let figure: InstanceBody["figure"];
    if (level === 4) {
      const top = Math.max(...ys.map((y) => y.num / y.den));
      if (top > 20 || ys.some((y) => !isWhole(y))) return null;
      const els: FigureElement[] = xs.map((x, i) => ({ type: "point", at: { x, y: ys[i]!.num }, role: "a" }));
      // A line is drawn from the vertical axis, so whether it starts at the origin can be seen.
      if (v !== "inverse") {
        const slope = (ys[1]!.num - ys[0]!.num) / (xs[1]! - xs[0]!);
        els.push({ type: "segment", from: { x: 0, y: ys[0]!.num - slope * xs[0]! }, to: { x: xs[n - 1]!, y: ys[n - 1]!.num }, role: "a", dashed: true });
      }
      figure = { ...plane(20, els, { key: "vtype.alt" }, { firstQuadrant: true, step: 1 }), viewport: { xMin: 0, xMax: 10, yMin: 0, yMax: Math.max(10, Math.ceil(top / 2) * 2 + 2) } };
    }
    return {
      prompt: variant(rng, level === 4 ? "vtype.graph" : "vtype.table", 3),
      ...(level < 4 && { math: table }),
      ...(figure && { figure }),
      params: { kind: v === "neither" ? `neither-${trap}` : v, xs, ys: ys.map((y) => (decText(y) !== null ? decAscii(y) : `${y.num}/${y.den}`)) },
      answer: { kind: "keyword", accepted: [right.display], display: right.display, displayMessage: right.displayMessage },
      distractors,
      hints,
      solution: [...steps, { message: { key: `vtype.step.${v}`, params: v === "neither" ? {} : { k: right.displayMessage.params!.k! } } }],
    };
  },
});

export const ratiosPack = [ratios, scales, proportionalSharing, simpleInterest, percentChange, variationType];
