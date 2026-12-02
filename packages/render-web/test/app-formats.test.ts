// @vitest-environment happy-dom
// The practice view for every answer type other than single choice, and the level and answer-type pickers.
import { describe, expect, it } from "vitest";
import { generate } from "@exammaker/core";
import type { ExerciseInstance, ResponseFormat } from "@exammaker/core";
import { trueFalseClaim, type PracticeState } from "../src/index.js";
import { mount, type AppHandle } from "../src/app/mount.js";
import { buildCatalog, locales, taxonomy } from "../src/app/setup.js";
import { generators } from "./fixtures.js";

const catalog = buildCatalog();
let root: HTMLElement;
let app: AppHandle;

function setup(generator: string, level: number, format: ResponseFormat, seed = "7", locale = "en") {
  document.body.innerHTML = "";
  root = document.createElement("main");
  document.body.append(root);
  const state: PracticeState = { generator, level: level as PracticeState["level"], format, seed, locale };
  app = mount(root, { generators, taxonomy, catalog, locales, renderMath: (l) => `<code class="tex">${l}</code>`, random: () => 0.42 }, state);
}

const $ = <T extends Element = HTMLElement>(sel: string) => root.querySelector<T>(sel)!;
const $$ = <T extends Element = HTMLElement>(sel: string) => [...root.querySelectorAll<T>(sel)];
const submit = (sel: string) => $<HTMLFormElement>(sel).requestSubmit();
const verdict = () => $(".verdict").textContent;
const kind = <K extends ExerciseInstance["answer"]["kind"]>(k: K) => {
  const a = app.current()!.answer;
  if (a.kind !== k) throw new Error(`expected ${k}, got ${a.kind}`);
  return a as Extract<ExerciseInstance["answer"], { kind: K }>;
};

describe("level and answer-type pickers", () => {
  it("lists the generator's own levels and formats, and disables a picker with one option", () => {
    setup("integers.divisibility", 4, "multi-select");
    expect($$<HTMLOptionElement>("#level option").map((o) => o.value)).toEqual(["0", "1", "2", "3", "4"]);
    expect($$<HTMLOptionElement>("#format option").map((o) => o.value)).toEqual(["multi-select", "choice", "true-false"]);
    expect($<HTMLSelectElement>("#format").disabled).toBe(false);
    setup("measurement.metric-prefixes", 0, "match");
    expect($<HTMLSelectElement>("#level").disabled).toBe(true);
    setup("statistics.mean-median-mode", 1, "open");
    expect($<HTMLSelectElement>("#format").disabled).toBe(true);
    expect($$<HTMLOptionElement>("#level option")).toHaveLength(2);
  });

  it("changing the answer type renders the same question in the new form", () => {
    setup("geometry.slope-two-points", 1, "choice");
    const before = app.current()!;
    const f = $<HTMLSelectElement>("#format");
    f.value = "open";
    f.dispatchEvent(new Event("change"));
    expect(app.getState().format).toBe("open");
    expect(app.current()!.prompt).toEqual(before.prompt);
    expect($("#answer-0")).not.toBeNull();
    expect($$("button.choice")).toHaveLength(0);
  });

  it("an unsupported format in the state falls back to the generator's default", () => {
    setup("statistics.mean-median-mode", 0, "choice");
    expect(app.getState().format).toBe("open");
    expect(app.current()!.answer.kind).toBe("multi");
  });
});

describe("answer types", () => {
  it("true-false: the wrong button shows a hint, the right one the solution", () => {
    setup("integers.divisibility", 2, "true-false");
    const claim = trueFalseClaim(app.current()!);
    expect($(".claim").textContent).toContain(claim.text);
    $<HTMLButtonElement>(`button.choice[data-value="${!claim.correct}"]`).click();
    expect(verdict()).toBe("Not quite.");
    expect($(".hint")).not.toBeNull();
    $<HTMLButtonElement>(`button.choice[data-value="${claim.correct}"]`).click();
    expect(verdict()).toBe(catalog.t({ key: "ui.feedback.correct" }, "en"));
    expect($(".solution").hidden).toBe(false);
  });

  it("open with two blanks: marks only the wrong blank, then accepts both", () => {
    setup("integers.division-remainder", 2, "open", "7", "es");
    const a = kind("multi");
    expect($$("form.open-answer label").map((l) => l.textContent)).toEqual(a.parts.map((p) => catalog.t(p.label, "es")));
    const [q, r] = [$<HTMLInputElement>("#answer-0"), $<HTMLInputElement>("#answer-1")];
    q.value = a.parts[0]!.answer.display;
    r.value = "999";
    submit("form.open-answer");
    expect(verdict()).toBe(catalog.t({ key: "ui.feedback.incorrect" }, "es"));
    expect(r.getAttribute("aria-invalid")).toBe("true");
    expect(q.getAttribute("aria-invalid")).toBeNull();
    r.value = a.parts[1]!.answer.display;
    submit("form.open-answer");
    expect(verdict()).toBe(catalog.t({ key: "ui.feedback.correct" }, "es"));
    expect($$(".answer-value").map((x) => x.textContent)).toEqual(a.parts.map((p) => p.answer.display));
  });

  it("open: three blanks for mean, median and mode, with a decimal comma in Spanish", () => {
    let seed = "";
    for (let i = 0; i < 200 && !seed; i++) {
      const inst = generate(generators.find((g) => g.id === "statistics.mean-median-mode")!, { seed: `m${i}`, level: 1 });
      if (inst.answer.kind === "multi" && inst.answer.parts.some((p) => p.answer.display.includes("."))) seed = `m${i}`;
    }
    setup("statistics.mean-median-mode", 1, "open", seed, "es");
    const a = kind("multi");
    a.parts.forEach((p, k) => {
      $<HTMLInputElement>(`#answer-${k}`).value = p.answer.display.replace(".", ",");
    });
    submit("form.open-answer");
    expect(verdict()).toBe(catalog.t({ key: "ui.feedback.correct" }, "es"));
  });

  it("multi-select: a missed option is reported, the exact set is right", () => {
    setup("integers.divisibility", 4, "multi-select");
    const a = kind("select");
    const right = a.options.flatMap((o, k) => (o.correct ? [k] : []));
    $<HTMLInputElement>(`#option-${right[0]}`).checked = true;
    submit("form.select-answer");
    expect(verdict()).toBe("Not quite.");
    expect($(".feedback .note")).not.toBeNull();
    for (const k of right) $<HTMLInputElement>(`#option-${k}`).checked = true;
    submit("form.select-answer");
    expect(verdict()).toBe(catalog.t({ key: "ui.feedback.correct" }, "en"));
    expect($$<HTMLInputElement>("input[type=checkbox]").every((b) => b.disabled)).toBe(true);
  });

  it("order: arrows move items; the answer's order is right", () => {
    setup("integers.compare", 1, "order");
    const a = kind("order");
    submit("form.order-answer");
    expect(verdict()).toBe("Not quite.");
    // Selection sort with the arrows: bring each wanted item up to its place.
    for (let pos = 0; pos < a.order.length; pos++) {
      const want = a.order[pos]!;
      let at = $$(".order-item").findIndex((li) => li.dataset.index === String(want));
      while (at > pos) {
        $<HTMLButtonElement>(`#order-${want}-up`).click();
        at--;
      }
    }
    expect($$(".order-item").map((li) => Number(li.dataset.index))).toEqual(a.order);
    submit("form.order-answer");
    expect(verdict()).toBe(catalog.t({ key: "ui.feedback.correct" }, "en"));
  });

  it("match: Spanish prefix names, a wrong pair is marked, the answer's pairs are right", () => {
    setup("measurement.metric-prefixes", 0, "match", "7", "es");
    const a = kind("match");
    const lefts = $$(".match-left li").map((li) => li.dataset.text);
    expect(lefts).toEqual(a.left.map((x) => catalog.display(x, "es")));
    expect(lefts.join()).not.toContain("milli");
    const selects = $$<HTMLSelectElement>(".match-left select");
    selects.forEach((s, i) => {
      s.value = String(a.pairs[i]);
    });
    selects[0]!.value = String(a.pairs[1]);
    submit("form.match-answer");
    expect(verdict()).toBe(catalog.t({ key: "ui.feedback.incorrect" }, "es"));
    expect($$(".match-left li")[0]!.classList.contains("is-wrong")).toBe(true);
    selects[0]!.value = String(a.pairs[0]);
    submit("form.match-answer");
    expect(verdict()).toBe(catalog.t({ key: "ui.feedback.correct" }, "es"));
  });
});
