import { describe, expect, it } from "vitest";
import { generate, LEVELS } from "@exammaker/core";
import { translationProblems } from "@exammaker/i18n";
import { choicesFor, feedbackFor, nextSeed, normalizeSeed, parseState, serializeState, type PracticeState } from "../src/index.js";
import { buildCatalog, defaultState, generators, locales, uiLocales } from "../src/app/setup.js";

const defaults: PracticeState = { generator: "combinatorics.combinations", level: 0, seed: "1", locale: "en" };
const constraints = { generators: generators.map((g) => g.id), locales };

describe("choicesFor", () => {
  it("has the answer once plus every distractor, with errorType and math carried over", () => {
    for (const def of generators)
      for (const level of LEVELS)
        for (const seed of ["1", "2", "3", "x"]) {
          const inst = generate(def, { seed, level });
          const cs = choicesFor(inst);
          expect(cs.filter((c) => c.correct)).toHaveLength(1);
          expect(cs).toHaveLength(inst.distractors.length + 1);
          for (const d of inst.distractors) expect(cs).toContainEqual({ text: d.display, ...(d.math !== undefined && { math: d.math }), correct: false, errorType: d.errorType });
          expect(choicesFor(inst)).toEqual(cs);
        }
  });
});

describe("feedbackFor", () => {
  const catalog = buildCatalog();
  it("gives no hint for the correct option and a renderable hint, in every locale, for each distractor", () => {
    for (const def of generators)
      for (const level of LEVELS)
        for (let i = 0; i < 25; i++) {
          const inst = generate(def, { seed: String(i), level });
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
      const s: PracticeState = { generator: "geometry.slope-two-points", level: 2, seed, locale: "es" };
      expect(parseState(serializeState(s), defaults, constraints)).toEqual(s);
    }
  });

  it("falls back per field on unknown or invalid values", () => {
    expect(parseState("#g=nope&l=7&s=&lang=fr", defaults, constraints)).toEqual(defaults);
    expect(parseState("", defaults, constraints)).toEqual(defaults);
    expect(parseState("#l=2", defaults, constraints)).toEqual({ ...defaults, level: 2 });
    expect(parseState(`#s=${"x".repeat(65)}`, defaults, constraints).seed).toBe("1");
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

  it("names every generator, every level and every offered locale in English (the fallback)", () => {
    const en = uiLocales.en!;
    for (const id of generators.map((g) => g.id)) expect(en[`ui.generatorName.${id}`], id).toBeTruthy();
    for (const lv of LEVELS) expect(en[`ui.level.${lv}`]).toBeTruthy();
    for (const l of locales) expect(en[`ui.locale.${l}`], l).toBeTruthy();
  });
});
