/**
 * Kinds of fractions (grade 6): proper and improper fractions, and like (homogeneous) and unlike (heterogeneous)
 * fractions. Tick every fraction of a kind, or pick the one that is.
 */
import { defineExercise } from "@exammaker/core";
import type { Distractor, InstanceBody, Rng, SelectOption } from "@exammaker/core";
import { atLevel, gcd, variant } from "@exammaker/kit-math/kit";

type F = [number, number];
const ftex = (f: F) => `\\frac{${f[0]}}{${f[1]}}`;
const ftext = (f: F) => `${f[0]}/${f[1]}`;
const same = (f: F, g: F) => f[0] === g[0] && f[1] === g[1];
const hintsFor = (general: string, errorTypes: (string | undefined)[]): InstanceBody["hints"] => {
  const hints: InstanceBody["hints"] = { general: { key: general } };
  for (const e of errorTypes) if (e) hints[e] = { key: `hint.${e}` };
  return hints;
};

// ---------------------------------------------------------------------------------------------
// fractions.proper-improper

/** Denominator range per level and how close numerator and denominator are (0: anywhere). */
const PI_LEVELS: { den: [number, number]; near: number }[] = [
  { den: [2, 10], near: 0 },
  { den: [8, 40], near: 3 },
  { den: [90, 999], near: 2 },
];

/** A proper (n < d) or improper (n > d) fraction; never n = d, which some textbooks class apart. */
function kindFraction(rng: Rng, level: number, improper: boolean): F {
  const { den, near } = atLevel(PI_LEVELS, level);
  const d = rng.int(den[0], den[1]);
  const gap = near ? rng.int(1, near) : rng.int(1, Math.max(1, d - 1));
  return improper ? [d + gap, d] : [Math.max(1, d - gap), d];
}

export const fractionProperImproper = defineExercise({
  id: "fractions.proper-improper",
  topic: "arithmetic.fractions",
  tags: ["fractions", "proper-fractions", "improper-fractions"],
  curriculum: ["CO.MEN.6.PNS"],
  description:
    "Proper fractions (numerator less than the denominator) and improper fractions (numerator greater). Tick every proper, or every improper, fraction; or pick the one fraction of that kind. Level 0: denominators up to 10; level 1: numerator and denominator differ by 1 to 3 (17/16, 15/16); level 2: three-digit terms that differ by 1 or 2 (499/500, 501/500). Wrong options are the reciprocal of a right one, or of the other kind but very close.",
  levels: 3,
  formats: ["multi-select", "choice", "true-false"],
  generate({ rng, level, format }) {
    const kind = rng.chance(0.5) ? "improper" : "proper";
    const want = kind === "improper";
    const shown: F[] = [];
    const add = (f: F) => {
      if (f[0] < 1 || shown.some((g) => same(f, g) || f[0] * g[1] === g[0] * f[1])) return false;
      shown.push(f);
      return true;
    };

    if (format === "multi-select") {
      const right = rng.int(2, 3), total = level === 0 ? 5 : 6;
      for (let t = 0; t < 40 && shown.length < right; t++) add(kindFraction(rng, level, want));
      if (shown.length < right) return null;
      const wrongs: { f: F; errorType: string }[] = [];
      // The reciprocal of a right fraction: same numbers, the other kind.
      const r = shown[rng.int(0, right - 1)]!;
      if (add([r[1], r[0]])) wrongs.push({ f: [r[1], r[0]], errorType: "frac-kind-inverted" });
      for (let t = 0; t < 40 && shown.length < total; t++) {
        const f = kindFraction(rng, level, !want);
        if (add(f)) wrongs.push({ f, errorType: "frac-kind-close" });
      }
      if (shown.length < total) return null;
      const order = rng.shuffle(shown.map((f, i) => i));
      const options: SelectOption[] = order.map((i) => {
        const f = shown[i]!, ok = f[0] > f[1] === want;
        const w = wrongs.find((x) => same(x.f, f));
        return { display: ftext(f), math: ftex(f), correct: ok, ...(!ok && { errorType: w?.errorType ?? "frac-kind-close" }) };
      });
      return {
        prompt: variant(rng, `frac.kind.select.${kind}`, 3),
        params: { kind, fractions: order.map((i) => ftext(shown[i]!)) },
        answer: { kind: "select", options },
        distractors: [],
        hints: hintsFor("hint.frac.kind", options.map((o) => o.errorType)),
        solution: [
          { message: { key: "frac.kind.step.rule" } },
          { message: { key: `frac.kind.step.${kind}` }, math: options.filter((o) => o.correct).map((o) => o.math!).join(",\\quad ") },
        ],
      };
    }

    // choice / true-false: the one fraction of the asked kind among four.
    const answer = kindFraction(rng, level, want);
    add(answer);
    const distractors: Distractor[] = [];
    if (add([answer[1], answer[0]])) distractors.push({ display: ftext([answer[1], answer[0]]), math: ftex([answer[1], answer[0]]), errorType: "frac-kind-inverted" });
    for (let t = 0; t < 40 && distractors.length < 3; t++) {
      const f = kindFraction(rng, level, !want);
      if (add(f)) distractors.push({ display: ftext(f), math: ftex(f), errorType: "frac-kind-close" });
    }
    if (distractors.length < 3) return null;
    return {
      prompt: variant(rng, `frac.kind.choice.${kind}`, 3),
      params: { kind, fractions: shown.map(ftext) },
      // Unreduced on purpose: the question is about the fraction as written, so the answer is shown and matched as written.
      answer: { kind: "expression", canonical: ftext(answer), display: ftext(answer), math: ftex(answer), equivalence: "normalized-string" },
      distractors,
      hints: hintsFor("hint.frac.kind", distractors.map((d) => d.errorType)),
      solution: [{ message: { key: "frac.kind.step.rule" } }, { message: { key: `frac.kind.step.${kind}` }, math: ftex(answer) }],
    };
  },
});

// ---------------------------------------------------------------------------------------------
// fractions.like-unlike

/** Denominator range and the numerator range per level. */
const LU_LEVELS: { den: [number, number]; num: [number, number] }[] = [
  { den: [3, 9], num: [1, 12] },
  { den: [10, 30], num: [1, 40] },
  { den: [12, 60], num: [1, 90] },
];

export const fractionLikeUnlike = defineExercise({
  id: "fractions.like-unlike",
  topic: "arithmetic.fractions",
  tags: ["fractions", "like-fractions", "homogeneous-fractions"],
  curriculum: ["CO.MEN.6.PNS"],
  description:
    "Like (homogeneous) fractions have the same denominator. Tick every fraction homogeneous with a given one, or pick the one that is. Level 0: denominators up to 9; level 1: up to 30; level 2: up to 60, with equivalent fractions as traps. Wrong options share the numerator instead, or are equivalent to the given fraction but with another denominator.",
  levels: 3,
  formats: ["multi-select", "choice", "true-false"],
  generate({ rng, level, format }) {
    const L = atLevel(LU_LEVELS, level);
    const d = rng.int(L.den[0], L.den[1]);
    const given: F = [rng.int(L.num[0], Math.min(L.num[1], 3 * d)), d];
    if (given[0] === d) return null;
    const shown: F[] = [given];
    const add = (f: F) => {
      if (f[0] < 1 || f[1] < 2 || shown.some((g) => same(f, g))) return false;
      shown.push(f);
      return true;
    };
    const otherDen = () => {
      for (;;) {
        const e = rng.int(Math.max(2, L.den[0] - 2), L.den[1] + 6);
        if (e !== d) return e;
      }
    };
    const trap = (): { f: F; errorType: string } => {
      const roll = rng.int(0, 2);
      if (roll === 0) return { f: [given[0], otherDen()], errorType: "frac-like-same-numerator" };
      if (roll === 1 && level > 0) {
        const k = rng.int(2, 3);
        const g = gcd(given[0], d);
        // An equivalent fraction with another denominator: amplified, or simplified when possible.
        return { f: g > 1 && rng.chance(0.5) ? [given[0] / g, d / g] : [given[0] * k, d * k], errorType: "frac-like-equivalent" };
      }
      return { f: [rng.int(L.num[0], L.num[1]), otherDen()], errorType: "frac-like-other" };
    };

    if (format === "multi-select") {
      const right = rng.int(2, 3), total = level === 0 ? 5 : 6;
      for (let t = 0; t < 40 && shown.length < 1 + right; t++) add([rng.int(L.num[0], Math.min(L.num[1], 3 * d)), d]);
      const wrongs: { f: F; errorType: string }[] = [];
      for (let t = 0; t < 60 && shown.length < 1 + total; t++) {
        const w = trap();
        if (add(w.f)) wrongs.push(w);
      }
      if (shown.length < 1 + total || (level > 0 && !wrongs.some((w) => w.errorType !== "frac-like-other"))) return null;
      const opts = rng.shuffle(shown.slice(1));
      const options: SelectOption[] = opts.map((f) => {
        const ok = f[1] === d;
        return { display: ftext(f), math: ftex(f), correct: ok, ...(!ok && { errorType: wrongs.find((w) => same(w.f, f))!.errorType }) };
      });
      return {
        prompt: variant(rng, "frac.like.select", 3),
        math: ftex(given),
        params: { kind: "select", given: ftext(given), fractions: opts.map(ftext) },
        answer: { kind: "select", options },
        distractors: [],
        hints: hintsFor("hint.frac.like", options.map((o) => o.errorType)),
        solution: [
          { message: { key: "frac.like.step.rule", params: { d } } },
          { message: { key: "frac.like.step.right" }, math: options.filter((o) => o.correct).map((o) => o.math!).join(",\\quad ") },
        ],
      };
    }

    const answer: F = [rng.int(L.num[0], Math.min(L.num[1], 3 * d)), d];
    if (!add(answer)) return null;
    const distractors: Distractor[] = [];
    for (let t = 0; t < 60 && distractors.length < 3; t++) {
      const w = trap();
      if (add(w.f) && w.f[1] !== d) distractors.push({ display: ftext(w.f), math: ftex(w.f), errorType: w.errorType });
    }
    if (distractors.length < 3) return null;
    return {
      prompt: variant(rng, "frac.like.choice", 3),
      math: ftex(given),
      params: { kind: "choice", given: ftext(given), fractions: shown.slice(1).map(ftext) },
      answer: { kind: "expression", canonical: ftext(answer), display: ftext(answer), math: ftex(answer), equivalence: "normalized-string" },
      distractors,
      hints: hintsFor("hint.frac.like", distractors.map((x) => x.errorType)),
      solution: [{ message: { key: "frac.like.step.rule", params: { d } } }, { message: { key: "frac.like.step.one" }, math: ftex(answer) }],
    };
  },
});

export const fractionTypes = [fractionProperImproper, fractionLikeUnlike];
