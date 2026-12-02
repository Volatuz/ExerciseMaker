// @vitest-environment happy-dom
import { beforeEach, describe, expect, it } from "vitest";
import { defineExercise, generate } from "@exammaker/core";
import { Catalog } from "@exammaker/i18n";
import { choicesFor, type PracticeState } from "../src/index.js";
import { mount, type AppHandle } from "../src/app/mount.js";
import { pack } from "@exammaker/pack-math-basics";
import { buildCatalog, generators, locales, taxonomy, uiLocales } from "../src/app/setup.js";

const catalog = buildCatalog();
const start: PracticeState = { generator: "geometry.slope-two-points", level: 1, format: "choice", seed: "7", locale: "en" };

let root: HTMLElement;
let app: AppHandle;
let changes: PracticeState[];

function setup(initial = start, random = () => 0.42) {
  document.body.innerHTML = "";
  root = document.createElement("main");
  document.body.append(root);
  changes = [];
  app = mount(root, { generators, taxonomy, catalog, locales, renderMath: (l) => `<code class="tex">${l.replace(/</g, "&lt;")}</code>`, onStateChange: (s) => changes.push(s), random }, initial);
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
    expect($(".answer").textContent).toContain("display" in inst.answer ? inst.answer.display : "");
  });

  it("show-solution reveals the solution after a wrong attempt", () => {
    const k = choicesFor(app.current()!).findIndex((c) => !c.correct);
    choiceButtons()[k]!.click();
    $<HTMLButtonElement>("button.show-solution").click();
    expect($(".solution").hidden).toBe(false);
    expect($("button.show-solution").hidden).toBe(true);
  });

  it("switches everything to Spanish from the header language switcher", () => {
    expect(root.querySelector("form #lang, form select[name=locale]")).toBeNull();
    const en = $<HTMLButtonElement>("header .lang-switch button[data-locale=en]");
    expect(en.getAttribute("aria-pressed")).toBe("true");
    expect(en.textContent).toBe("EN");
    expect(en.getAttribute("aria-label")).toBe("English");
    $<HTMLButtonElement>("header .lang-switch button[data-locale=es]").click();
    expect($("header .lang-switch button[data-locale=es]").getAttribute("aria-pressed")).toBe("true");
    expect($("header .lang-switch button[data-locale=en]").getAttribute("aria-pressed")).toBe("false");
    expect(app.getState().locale).toBe("es");
    expect(changes.at(-1)).toEqual({ ...start, locale: "es" });
    expect($("h1").textContent).toBe("Práctica ExamMaker");
    expect($(".prompt").textContent).toBe(catalog.t(app.current()!.prompt, "es"));
    expect(document.documentElement.lang).toBe("es");
    const k = choicesFor(app.current()!).findIndex((c) => !c.correct);
    choiceButtons()[k]!.click();
    expect($(".hint").textContent!.startsWith("Pista: ")).toBe(true);
  });

  it("applies area and level changes and renders the matching exercise", () => {
    const area = $<HTMLSelectElement>("#area");
    area.value = "algebra";
    area.dispatchEvent(new Event("change"));
    const level = $<HTMLSelectElement>("#level");
    level.value = "2";
    level.dispatchEvent(new Event("change"));
    // Another exercise opens in its own default answer type.
    expect(app.getState()).toEqual({ ...start, generator: "algebra.one-step-equations", level: 2, format: "open" });
    expect(app.current()).toEqual(generate(generators.find((g) => g.id === "algebra.one-step-equations")!, { seed: "7", level: 2, format: "open" }));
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

  it("shows no language note when the exercise is fully translated", () => {
    expect(root.querySelector(".lang-notice")).toBeNull();
    $<HTMLButtonElement>("header .lang-switch button[data-locale=es]").click();
    expect(root.querySelector(".lang-notice")).toBeNull();
  });

  it("shows untranslated text in English, with a short note in the chosen language", () => {
    const inst = generate(generators.find((g) => g.id === start.generator)!, { seed: start.seed, level: start.level });
    // Spanish lacks this exercise's prompt: the prompt falls back to English, everything else stays Spanish.
    const { [inst.prompt.key]: _, ...packEs } = pack.locales.es!;
    const withGap = new Catalog("en").register("en", pack.locales.en!).register("es", packEs);
    for (const [l, m] of Object.entries(uiLocales)) withGap.register(l, m);
    document.body.innerHTML = "";
    root = document.createElement("main");
    document.body.append(root);
    mount(root, { generators, taxonomy, catalog: withGap, locales, renderMath: (l) => l }, { ...start, locale: "es" });
    expect($(".lang-notice").textContent).toBe("Este ejercicio aún no está disponible en español, así que se muestra en inglés.");
    expect($(".prompt").textContent).toBe(catalog.t(inst.prompt, "en"));
    expect($("h1").textContent).toBe("Práctica ExamMaker");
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
    setup({ generator: def.id, level: 2, format: "choice", seed, locale: "es" });
    const texts = choiceButtons().map((b) => b.textContent);
    expect(texts.some((t) => t!.includes("indefinida"))).toBe(true);
    expect(texts.some((t) => t!.includes("undefined"))).toBe(false);
    choiceButtons()[correctIndex()]!.click();
    expect($(".answer").textContent).toBe("Respuesta: indefinida");
  });
});

describe("decimal comma", () => {
  // A stand-in generator with decimal answers (none of the M0 generators produce decimals).
  const decimals = defineExercise({
    id: "test.decimals",
    topic: "test",
    tags: [],
    curriculum: [],
    description: "decimal stand-in",
    levels: 1,
    formats: ["choice"],
    generate: () => ({
      prompt: { key: "ui.title" },
      math: "\bar{x}=3.5",
      params: {},
      answer: { kind: "rational", value: { num: 7, den: 2 }, display: "3.5", equivalence: "decimal", tolerance: 0.001 },
      distractors: [{ display: "2.25", errorType: "a" }, { display: "4.5", math: "4.5", errorType: "b" }, { display: "7", errorType: "c" }],
      hints: {},
      solution: [{ message: { key: "ui.title" }, math: "7\div 2=3.5" }],
    }),
  });

  it("shows 3,5 in es, 3.5 in en, and gives KaTeX a TeX-safe comma", () => {
    for (const [locale, sep] of [["es", ","], ["en", "."]] as const) {
      const seen: string[] = [];
      document.body.innerHTML = "";
      const host = document.createElement("main");
      document.body.append(host);
      mount(host, { generators: [decimals], catalog, locales, renderMath: (l) => {
        seen.push(l);
        return `<span>${l}</span>`;
      } }, { generator: "test.decimals", level: 0, format: "choice", seed: "1", locale });
      const texts = [...host.querySelectorAll("button.choice .text")].map((b) => b.textContent);
      expect(texts).toContain(`3${sep}5`);
      expect(texts).toContain(`2${sep}25`);
      expect(seen).toContain(locale === "es" ? "4{,}5" : "4.5");
      expect(seen).toContain(locale === "es" ? "\bar{x}=3{,}5" : "\bar{x}=3.5");
      const correct = [...host.querySelectorAll<HTMLButtonElement>("button.choice")].find((b) => b.textContent!.includes(`3${sep}5`))!;
      correct.click();
      expect(host.querySelector(".answer")!.textContent).toContain(`3${sep}5`);
    }
  });
});

describe("Area > Topic > Exercise picker", () => {
  const sel = (id: string) => root.querySelector<HTMLSelectElement>(`#${id}`)!;
  const options = (id: string) => [...sel(id).options].map((o) => o.value);
  const change = (id: string, value: string) => {
    sel(id).value = value;
    sel(id).dispatchEvent(new Event("change"));
  };

  it("preselects the area and topic of the generator in the state (the URL hash)", () => {
    setup({ ...start, generator: "statistics.harmonic-mean" });
    expect(sel("area").value).toBe("statistics");
    expect(sel("subtopic").value).toBe("central-tendency");
    expect(sel("gen").value).toBe("statistics.harmonic-mean");
    expect(options("subtopic")).toEqual(["central-tendency", "dispersion", "data", "frequency", "graphs"]);
    expect(options("gen")).toEqual(["statistics.central-tendency", "statistics.mean-median-mode", "statistics.frequency-mean", "statistics.geometric-mean", "statistics.harmonic-mean", "statistics.quadratic-mean"]);
    expect(options("area")).toEqual(taxonomy.map((a) => a.id));
  });

  it("labels areas, topics and exercises in the current language", () => {
    setup({ ...start, generator: "statistics.harmonic-mean", locale: "es" });
    const text = (id: string) => sel(id).selectedOptions[0]!.textContent;
    expect(text("area")).toBe("Estadística");
    expect(text("subtopic")).toBe("Medidas de tendencia central");
    expect(text("gen")).toBe("Media armónica");
  });

  it("a new area or topic jumps to its first exercise", () => {
    change("area", "statistics");
    expect(app.getState().generator).toBe("statistics.central-tendency");
    change("subtopic", "dispersion");
    expect(app.getState().generator).toBe("statistics.range");
    expect(sel("subtopic").value).toBe("dispersion");
    change("area", "combinatorics");
    change("subtopic", "permutations");
    expect(app.getState().generator).toBe("combinatorics.permutations");
    expect(app.current()!.generator).toBe("combinatorics.permutations");
  });

  it("picking an exercise within a topic keeps the area and topic", () => {
    setup({ ...start, generator: "statistics.central-tendency" });
    change("gen", "statistics.quadratic-mean");
    expect(app.getState().generator).toBe("statistics.quadratic-mean");
    expect(sel("area").value).toBe("statistics");
    expect(sel("subtopic").value).toBe("central-tendency");
  });
});

describe("review fixes", () => {
  it("changing area with an invalid seed still moves all three pickers and keeps the old seed", () => {
    setup();
    const seed = root.querySelector<HTMLInputElement>("#seed")!;
    seed.value = "   ";
    const area = root.querySelector<HTMLSelectElement>("#area")!;
    area.value = "statistics";
    area.dispatchEvent(new Event("change"));
    expect(app.getState()).toEqual({ ...start, generator: "statistics.central-tendency", format: "open" });
    expect(root.querySelector<HTMLSelectElement>("#gen")!.value).toBe("statistics.central-tendency");
    expect(root.querySelector<HTMLSelectElement>("#subtopic")!.value).toBe("central-tendency");
  });

  it("keeps a typed but unsubmitted seed when switching language or area", () => {
    setup();
    root.querySelector<HTMLInputElement>("#seed")!.value = "typed";
    root.querySelector<HTMLButtonElement>(".lang-switch button[data-locale=es]")!.click();
    expect(app.getState()).toEqual({ ...start, seed: "typed", locale: "es" });
    root.querySelector<HTMLInputElement>("#seed")!.value = "again";
    const area = root.querySelector<HTMLSelectElement>("#area")!;
    area.value = "algebra";
    area.dispatchEvent(new Event("change"));
    expect(app.getState().seed).toBe("again");
  });

  it("returns focus to the control that triggered a re-render", () => {
    setup();
    const area = root.querySelector<HTMLSelectElement>("#area")!;
    area.focus();
    area.value = "probability";
    area.dispatchEvent(new Event("change"));
    expect(document.activeElement?.id).toBe("area");
    root.querySelector<HTMLButtonElement>(".lang-switch button[data-locale=es]")!.focus();
    root.querySelector<HTMLButtonElement>(".lang-switch button[data-locale=es]")!.click();
    expect(document.activeElement?.getAttribute("data-locale")).toBe("es");
  });
});
