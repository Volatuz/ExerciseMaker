// @vitest-environment happy-dom
import { beforeEach, describe, expect, it } from "vitest";
import { generate } from "@exammaker/core";
import { choicesFor, type PracticeState } from "../src/index.js";
import { mount, type AppHandle } from "../src/app/mount.js";
import { buildCatalog, generators, locales } from "../src/app/setup.js";

const catalog = buildCatalog();
const start: PracticeState = { generator: "geometry.slope-two-points", level: 1, seed: "7", locale: "en" };

let root: HTMLElement;
let app: AppHandle;
let changes: PracticeState[];

function setup(initial = start, random = () => 0.42) {
  document.body.innerHTML = "";
  root = document.createElement("main");
  document.body.append(root);
  changes = [];
  app = mount(root, { generators, catalog, locales, renderMath: (l) => `<code class="tex">${l.replace(/</g, "&lt;")}</code>`, onStateChange: (s) => changes.push(s), random }, initial);
}

const $ = <T extends Element = HTMLElement>(sel: string) => root.querySelector<T>(sel)!;
const $$ = (sel: string) => [...root.querySelectorAll<HTMLButtonElement>(sel)];
const choiceButtons = () => $$("button.choice");
const correctIndex = () => choicesFor(app.current()!).findIndex((c) => c.correct);

describe("practice app", () => {
  beforeEach(() => setup());

  it("renders the seeded exercise: prompt, figure and every option", () => {
    const inst = generate(generators.find((g) => g.id === start.generator)!, { seed: start.seed, level: start.level });
    expect(app.current()).toEqual(inst);
    expect($(".prompt").textContent).toBe(catalog.t(inst.prompt, "en"));
    expect($(".figure svg")).not.toBeNull();
    expect(choiceButtons()).toHaveLength(inst.distractors.length + 1);
    expect(document.documentElement.lang).toBe("en");
  });

  it("marks a wrong option and shows the hint for that mistake", () => {
    const inst = app.current()!;
    const k = choicesFor(inst).findIndex((c) => !c.correct);
    const chosen = choicesFor(inst)[k]!;
    choiceButtons()[k]!.click();
    expect(choiceButtons()[k]!.classList.contains("is-wrong")).toBe(true);
    expect(choiceButtons()[k]!.disabled).toBe(true);
    expect($(".verdict").textContent).toBe("Not quite.");
    const hintRef = inst.hints[chosen.errorType!] ?? inst.hints.general!;
    expect($(".hint").textContent).toBe(`Hint: ${catalog.t(hintRef, "en")}`);
    expect($(".solution").hidden).toBe(true);
    expect($("button.show-solution").hidden).toBe(false);
    // The student can still try the other options.
    expect(choiceButtons().filter((b) => !b.disabled)).toHaveLength(choiceButtons().length - 1);
  });

  it("confirms the correct option, locks the options and shows the worked solution", () => {
    const inst = app.current()!;
    choiceButtons()[correctIndex()]!.click();
    expect($(".verdict").textContent).toBe("Correct!");
    expect(root.querySelector(".hint")).toBeNull();
    expect(choiceButtons().every((b) => b.disabled)).toBe(true);
    expect($(".solution").hidden).toBe(false);
    expect(root.querySelectorAll(".solution li")).toHaveLength(inst.solution.length);
    expect($(".answer").textContent).toContain(inst.answer.kind === "multi" ? "" : inst.answer.display);
  });

  it("show-solution reveals the solution after a wrong attempt", () => {
    const k = choicesFor(app.current()!).findIndex((c) => !c.correct);
    choiceButtons()[k]!.click();
    $<HTMLButtonElement>("button.show-solution").click();
    expect($(".solution").hidden).toBe(false);
    expect($("button.show-solution").hidden).toBe(true);
  });

  it("switches everything to Spanish from the language picker", () => {
    const lang = $<HTMLSelectElement>("#lang");
    lang.value = "es";
    lang.dispatchEvent(new Event("change"));
    expect(app.getState().locale).toBe("es");
    expect(changes.at(-1)).toEqual({ ...start, locale: "es" });
    expect($("h1").textContent).toBe("Práctica ExamMaker");
    expect($(".prompt").textContent).toBe(catalog.t(app.current()!.prompt, "es"));
    expect(document.documentElement.lang).toBe("es");
    const k = choicesFor(app.current()!).findIndex((c) => !c.correct);
    choiceButtons()[k]!.click();
    expect($(".hint").textContent!.startsWith("Pista: ")).toBe(true);
  });

  it("applies generator and level changes and renders the matching exercise", () => {
    const gen = $<HTMLSelectElement>("#gen");
    gen.value = "algebra.linear-equations";
    gen.dispatchEvent(new Event("change"));
    const level = $<HTMLSelectElement>("#level");
    level.value = "2";
    level.dispatchEvent(new Event("change"));
    expect(app.getState()).toEqual({ ...start, generator: "algebra.linear-equations", level: 2 });
    expect(app.current()).toEqual(generate(generators.find((g) => g.id === "algebra.linear-equations")!, { seed: "7", level: 2 }));
    expect(root.querySelector(".eq code.tex")).not.toBeNull();
  });

  it("validates the seed and only applies it on submit", () => {
    const seed = $<HTMLInputElement>("#seed");
    seed.value = "   ";
    $<HTMLFormElement>("form").requestSubmit();
    expect($("#seed-error").hidden).toBe(false);
    expect(app.getState().seed).toBe("7");
    expect(changes).toHaveLength(0);

    seed.value = "hello";
    $<HTMLFormElement>("form").requestSubmit();
    expect(app.getState().seed).toBe("hello");
  });

  it("new exercise picks a different seed", () => {
    $<HTMLButtonElement>("button.next").click();
    expect(app.getState().seed).not.toBe("7");
    expect(app.getState().generator).toBe(start.generator);
  });

  it("is reproducible: the same state renders identical markup", () => {
    const first = root.innerHTML;
    setup();
    expect(root.innerHTML).toBe(first);
  });

  it("shows an error instead of crashing on an unknown generator", () => {
    setup({ ...start, generator: "nope.nope" });
    expect(app.current()).toBeNull();
    expect($(".error").textContent).toContain("nope.nope");
  });
});

describe("localised option text", () => {
  it("shows the vertical-line answer in Spanish", () => {
    const def = generators.find((g) => g.id === "geometry.slope-two-points")!;
    let seed = "";
    for (let i = 0; i < 500 && !seed; i++) if (generate(def, { seed: `v${i}`, level: 2 }).answer.kind === "keyword") seed = `v${i}`;
    expect(seed).not.toBe("");
    setup({ generator: def.id, level: 2, seed, locale: "es" });
    const texts = choiceButtons().map((b) => b.textContent);
    expect(texts.some((t) => t!.includes("indefinida"))).toBe(true);
    expect(texts.some((t) => t!.includes("undefined"))).toBe(false);
    choiceButtons()[correctIndex()]!.click();
    expect($(".answer").textContent).toBe("Respuesta: indefinida");
  });
});
