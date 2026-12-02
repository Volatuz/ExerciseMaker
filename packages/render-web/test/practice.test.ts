import { describe, expect, it } from "vitest";
import { generate, levelsOf, MAX_LEVELS, RESPONSE_FORMATS } from "@exammaker/core";
import type { ExerciseInstance } from "@exammaker/core";
import { translationProblems } from "@exammaker/i18n";
import {
  answerText,
  choicesFor,
  feedbackFor,
  fitToGenerator,
  formatLabelKey,
  levelLabelKey,
  matchFeedback,
  nextSeed,
  normalizeSeed,
  openFeedback,
  orderFeedback,
  parseState,
  selectFeedback,
  serializeState,
  trueFalseClaim,
  trueFalseFeedback,
  type PracticeState,
} from "../src/index.js";
import { buildCatalog, defaultState, locales, uiLocales } from "../src/app/setup.js";
import { generators } from "./fixtures.js";

const defaults: PracticeState = { generator: "combinatorics.combinations", level: 0, format: "open", seed: "1", locale: "en" };
const constraints = { generators, locales };
const catalog = buildCatalog();

/** A few instances of every generator, level and format. */
const sample = (seeds: number) =>
  generators.flatMap((def) => def.formats.flatMap((format) => levelsOf(def).flatMap((level) => Array.from({ length: seeds }, (_, i) => generate(def, { seed: `p${i}`, level, format })))));
const instances = sample(6);
const ofFormat = (f: string) => instances.filter((i) => i.format === f);

describe("choicesFor", () => {
  it("has the answer once plus every distractor, with errorType and math carried over", () => {
    for (const inst of ofFormat("choice")) {
          const cs = choicesFor(inst);
          expect(cs.filter((c) => c.correct)).toHaveLength(1);
          expect(cs).toHaveLength(inst.distractors.length + 1);
          for (const d of inst.distractors) expect(cs).toContainEqual({ text: d.display, ...(d.math !== undefined && { math: d.math }), ...(d.displayMessage && { displayMessage: d.displayMessage }), correct: false, errorType: d.errorType });
          expect(choicesFor(inst)).toEqual(cs);
        }
  });
});

describe("true-false", () => {
  it("proposes the answer or one of its distractors, true about half of the time", () => {
    const tf = ofFormat("true-false");
    let truths = 0;
    for (const inst of tf) {
      const claim = trueFalseClaim(inst);
      expect(choicesFor(inst)).toContainEqual(claim);
      expect(trueFalseClaim(inst)).toEqual(claim);
      if (claim.correct) truths++;
      expect(trueFalseFeedback(inst, claim.correct)).toEqual({ correct: true, hint: null });
      const wrong = trueFalseFeedback(inst, !claim.correct);
      expect(wrong.correct).toBe(false);
      // Saying "true" to a distractor shows the hint for its mistake.
      expect(wrong.hint).toEqual(claim.correct ? inst.hints.general : (inst.hints[claim.errorType!] ?? inst.hints.general));
    }
    expect(tf.length).toBeGreaterThan(100);
    expect(truths / tf.length).toBeGreaterThan(0.35);
    expect(truths / tf.length).toBeLessThan(0.65);
  });
});

describe("open answers", () => {
  /** What a student would type: the displayed answer, in the reader's language. */
  const typed = (inst: ExerciseInstance, locale: string): string[] =>
    inst.answer.kind === "multi" ? inst.answer.parts.map((p) => catalog.display(p.answer, locale)) : [catalog.display(inst.answer as never, locale)];

  it("accepts the displayed answer in every language, and rejects each distractor with its hint", () => {
    for (const inst of ofFormat("open"))
      for (const l of locales) {
        expect(openFeedback(inst, typed(inst, l), l), `${inst.id} ${l}`).toEqual({ correct: true, hint: null });
        for (const d of inst.distractors) {
          const f = openFeedback(inst, [catalog.display(d, l)], l);
          expect(f.correct, `${inst.id} ${l} ${d.display}`).toBe(false);
          expect(f.hint, `${inst.id} ${l} ${d.display}`).toEqual(inst.hints[d.errorType] ?? inst.hints.general);
        }
      }
  });

  it("explains a value in the wrong form or not a number, and marks the wrong field", () => {
    const inst = ofFormat("open").find((i) => i.answer.kind === "rational" && i.answer.form === "decimal")!;
    const a = inst.answer as Extract<typeof inst.answer, { kind: "rational" }>;
    expect(openFeedback(inst, [`${a.value.num}/${a.value.den}`], "en")).toMatchObject({ correct: false, notes: ["wrong-form"], wrong: [0] });
    expect(openFeedback(inst, ["abc"], "en")).toMatchObject({ correct: false, notes: ["unparseable"] });
    const multi = ofFormat("open").find((i) => i.answer.kind === "multi")!;
    const right = typed(multi, "en");
    expect(openFeedback(multi, [right[0]!, "abc", ...right.slice(2)], "en")).toMatchObject({ correct: false, wrong: [1] });
    expect(openFeedback(multi, [right[0]!], "en").wrong).toEqual(right.slice(1).map((_, k) => k + 1));
  });
});

describe("multi-select, order and match", () => {
  it("multi-select: right with exactly the correct options; a wrong tick shows its mistake's hint", () => {
    const xs = ofFormat("multi-select");
    expect(xs.length).toBeGreaterThan(0);
    for (const inst of xs) {
      if (inst.answer.kind !== "select") throw new Error("not a select answer");
      const options = inst.answer.options;
      const right = options.flatMap((o, k) => (o.correct ? [k] : []));
      expect(selectFeedback(inst, right)).toEqual({ correct: true, hint: null });
      const k = options.findIndex((o) => !o.correct);
      const f = selectFeedback(inst, [...right, k]);
      expect(f).toMatchObject({ correct: false, wrong: [k], missed: [] });
      expect(f.hint).toEqual(inst.hints[options[k]!.errorType ?? ""] ?? inst.hints.general);
      expect(selectFeedback(inst, right.slice(1))).toMatchObject({ correct: false, missed: [right[0]] });
    }
  });

  it("order: right in the answer's order, wrong as shown (never already sorted)", () => {
    const xs = ofFormat("order");
    expect(xs.length).toBeGreaterThan(0);
    for (const inst of xs) {
      if (inst.answer.kind !== "order") throw new Error("not an order answer");
      expect(orderFeedback(inst, inst.answer.order)).toEqual({ correct: true, hint: null });
      expect(orderFeedback(inst, inst.answer.items.map((_, k) => k)).correct).toBe(false);
    }
  });

  it("match: right with the answer's pairs, wrong with none chosen", () => {
    const xs = ofFormat("match");
    expect(xs.length).toBeGreaterThan(0);
    for (const inst of xs) {
      if (inst.answer.kind !== "match") throw new Error("not a match answer");
      expect(matchFeedback(inst, inst.answer.pairs)).toEqual({ correct: true, hint: null });
      expect(matchFeedback(inst, inst.answer.pairs.map(() => null))).toMatchObject({ correct: false, wrong: inst.answer.pairs.map((_, i) => i) });
    }
  });

  it("every answer reads as text in every language", () => {
    for (const inst of instances) for (const l of locales) expect(answerText(inst.answer, catalog, l).trim(), inst.id).not.toBe("");
  });
});

describe("feedbackFor", () => {
  it("gives no hint for the correct option and a renderable hint, in every locale, for each distractor", () => {
    for (const inst of sample(25).filter((i) => i.format === "choice")) {
          for (const c of choicesFor(inst)) {
            const f = feedbackFor(inst, c);
            expect(f.correct).toBe(c.correct);
            if (c.correct) {
              expect(f.hint).toBeNull();
              continue;
            }
            expect(f.hint).not.toBeNull();
            expect(f.hint).toEqual(inst.hints[c.errorType!] ?? inst.hints.general);
            for (const l of locales) expect(catalog.t(f.hint!, l).length).toBeGreaterThan(0);
          }
        }
  });

  it("falls back to the general hint, then to null", () => {
    const inst = generate(generators[0]!, { seed: "1", level: 0 });
    const wrong = { text: "?", correct: false, errorType: "no-such-error" };
    expect(feedbackFor(inst, wrong).hint).toEqual(inst.hints.general);
    expect(feedbackFor({ ...inst, hints: {} }, wrong).hint).toBeNull();
  });
});

describe("URL state", () => {
  it("round-trips through the hash, including awkward seeds", () => {
    for (const seed of ["1", "seed with spaces", "a&b=c#d", "ñandú"]) {
      const s: PracticeState = { generator: "geometry.slope-two-points", level: 2, format: "true-false", seed, locale: "es" };
      expect(parseState(serializeState(s), defaults, constraints)).toEqual(s);
    }
  });

  it("falls back per field on unknown or invalid values", () => {
    expect(parseState("#g=nope&l=x&f=essay&s=&lang=fr", defaults, constraints)).toEqual(defaults);
    expect(parseState("", defaults, constraints)).toEqual(defaults);
    expect(parseState("#l=2", defaults, constraints)).toEqual({ ...defaults, level: 2 });
    expect(parseState("#f=open", defaults, constraints)).toEqual({ ...defaults, format: "open" });
    expect(parseState(`#s=${"x".repeat(65)}`, defaults, constraints).seed).toBe("1");
  });

  it("fits the level and format to the exercise: its hardest level, its default format", () => {
    const five = generators.find((g) => g.levels === 5)!;
    const one = generators.find((g) => g.levels === 1)!;
    expect(parseState(`#g=${one.id}&l=4&f=${five.formats[0]}`, defaults, constraints)).toMatchObject({ generator: one.id, level: 0 });
    expect(parseState(`#g=${five.id}&l=4`, defaults, constraints)).toMatchObject({ generator: five.id, level: 4 });
    expect(parseState(`#g=${defaults.generator}&l=4`, defaults, constraints).level).toBe(2);
    expect(fitToGenerator(five, 9, "essay")).toEqual({ level: 4, format: five.formats[0] });
    expect(fitToGenerator(five, -1, null)).toEqual({ level: 0, format: five.formats[0] });
    // A link without a format (made before formats existed) opens the exercise's default format.
    expect(parseState(`#g=${five.id}&l=1&s=1&lang=en`, { ...defaults, format: "open" }, constraints).format).toBe(five.formats[0]);
  });

  it("normalises seeds and makes new ones deterministically from the injected random", () => {
    expect(normalizeSeed("  42 ")).toBe("42");
    expect(normalizeSeed("   ")).toBeNull();
    expect(nextSeed(() => 0.5)).toBe(nextSeed(() => 0.5));
    expect(nextSeed(() => 0.1)).not.toBe(nextSeed(() => 0.9));
  });

  it("defaults to the first supported browser language", () => {
    expect(defaultState(["fr-FR", "es-CO", "en"]).locale).toBe("es");
    expect(defaultState(["de"]).locale).toBe("en");
  });
});

describe("UI catalog", () => {
  it("offers en and es", () => {
    expect([...locales].sort()).toEqual(["en", "es"]);
  });

  it("translations only use English keys, with the same placeholders", () => {
    const en = uiLocales.en!;
    for (const [l, msgs] of Object.entries(uiLocales)) if (l !== "en") expect(translationProblems(en, msgs), l).toEqual([]);
  });

  it("names every generator, every level of every level count, every answer type and locale in English (the fallback)", () => {
    const en = uiLocales.en!;
    for (const id of generators.map((g) => g.id)) expect(en[`ui.generatorName.${id}`], id).toBeTruthy();
    for (let n = 1; n <= MAX_LEVELS; n++) for (let l = 0; l < n; l++) expect(en[levelLabelKey(n, l)], levelLabelKey(n, l)).toBeTruthy();
    for (const f of RESPONSE_FORMATS) {
      expect(en[formatLabelKey(f)], f).toBeTruthy();
      expect(en[`exam.directive.${f}`], f).toBeTruthy();
      if (f !== "choice") expect(en[`ui.directive.${f}`], f).toBeTruthy();
    }
    for (const l of locales) expect(en[`ui.locale.${l}`], l).toBeTruthy();
  });

  it("the pack uses level counts from 1 to 5 and every answer type", () => {
    expect([...new Set(generators.map((g) => g.levels))].sort()).toEqual([1, 2, 3, 4, 5]);
    expect([...new Set(generators.flatMap((g) => g.formats))].sort()).toEqual([...RESPONSE_FORMATS].sort());
  });
});
