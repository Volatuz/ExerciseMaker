// @vitest-environment happy-dom
import { beforeEach, describe, expect, it } from "vitest";
import { assembleExam, MAX_ITEM_COUNT } from "@exammaker/core";
import { emptyPlan, MAX_QUESTIONS, serializePlan, type ExamPlan, type PracticeState } from "../src/index.js";
import { downloadName } from "../src/app/exam-view.js";
import { mount, type AppHandle } from "../src/app/mount.js";
import { buildCatalog, locales, taxonomy } from "../src/app/setup.js";
import { generators } from "./fixtures.js";

const catalog = buildCatalog();
const start: PracticeState = { generator: "geometry.slope-two-points", level: 1, format: "choice", seed: "7", locale: "en" };

let root: HTMLElement;
let app: AppHandle;
let prints: number;
let downloads: { filename: string; html: string }[];
let hashes: string[];

function setup(opts: { plan?: ExamPlan; view?: "practice" | "exam"; initial?: PracticeState } = { view: "exam" }) {
  document.body.innerHTML = "";
  root = document.createElement("main");
  document.body.append(root);
  prints = 0;
  downloads = [];
  hashes = [];
  app = mount(
    root,
    {
      generators,
      taxonomy,
      catalog,
      locales,
      renderMath: (l) => `<code class="tex">${l.replace(/</g, "&lt;")}</code>`,
      random: () => 0.42,
      print: () => prints++,
      download: (filename, html) => downloads.push({ filename, html }),
      onChange: (a) => hashes.push(a.getView() === "exam" ? serializePlan(a.getPlan(), a.getState().locale) : "practice"),
    },
    opts.initial ?? start,
    { ...(opts.view && { view: opts.view }), ...(opts.plan && { plan: opts.plan }) },
  );
}

const $ = <T extends Element = HTMLElement>(sel: string) => root.querySelector<T>(sel)!;
const set = (sel: string, value: string, event = "change") => {
  const e = $<HTMLInputElement | HTMLSelectElement>(sel);
  e.value = value;
  e.dispatchEvent(new Event(event));
};
const add = (generator: string, level: number, count: number, format?: string) => {
  const p = taxonomy.flatMap((a) => a.subtopics.map((s) => ({ area: a.id, sub: s.id, gens: s.generators }))).find((x) => x.gens.includes(generator))!;
  set("#x-area", p.area);
  set("#x-subtopic", p.sub);
  set("#x-gen", generator);
  set("#x-level", String(level));
  if (format) set("#x-format", format);
  set("#x-count", String(count));
  $<HTMLButtonElement>("#x-add").click();
};
const rowTitles = () => [...root.querySelectorAll(".exam-row .row-title")].map((e) => e.textContent);
const sheetQuestions = () => root.querySelectorAll(".exam-sheet .q").length;

describe("exam builder", () => {
  beforeEach(() => setup());

  it("starts empty, with print and download disabled", () => {
    expect(app.getView()).toBe("exam");
    expect($("h1").textContent).toBe("ExamMaker exam builder");
    expect($(".exam-total").textContent).toBe(catalog.t({ key: "ui.exam.empty" }, "en"));
    expect($<HTMLButtonElement>("#x-print").disabled).toBe(true);
    expect($<HTMLButtonElement>("#x-download").disabled).toBe(true);
    expect($(".preview-empty")).not.toBeNull();
    // The picker starts on the exercise being practised.
    expect($<HTMLSelectElement>("#x-gen").value).toBe(start.generator);
    expect($<HTMLSelectElement>("#x-level").value).toBe("1");
  });

  it("adds exercises with level and count, and previews exactly the seeded exam", () => {
    add("algebra.linear-equations", 2, 3);
    add("statistics.range", 0, 2);
    expect(rowTitles()).toEqual(["Linear equations", "Range"]);
    expect($(".exam-row .row-path").textContent).toBe("Algebra › Linear equations");
    expect($(".exam-total").textContent).toBe("Total: 5 questions");
    expect($("#x-add-status").textContent).toBe("Added 2 exercises.");
    const plan = app.getPlan();
    expect(plan.rows).toEqual([
      { generator: "algebra.linear-equations", level: 2, count: 3, format: "choice" },
      { generator: "statistics.range", level: 0, count: 2, format: "choice" },
    ]);
    expect(app.exam()).toEqual(assembleExam(generators, plan.rows, "1"));
    expect(sheetQuestions()).toBe(5);
    expect(root.querySelector(".exam-sheet .key")).not.toBeNull();
    expect(hashes.at(-1)).toBe(serializePlan(plan, "en"));
    expect($<HTMLButtonElement>("#x-print").disabled).toBe(false);
  });

  it("adding the same exercise and level again raises its count instead of adding a row", () => {
    add("statistics.range", 0, 2);
    add("statistics.range", 0, 4);
    add("statistics.range", 1, 1);
    expect(app.getPlan().rows).toEqual([
      { generator: "statistics.range", level: 0, count: 6, format: "choice" },
      { generator: "statistics.range", level: 1, count: 1, format: "choice" },
    ]);
  });

  it("rejects an invalid count with a message and keeps the exam as it was", () => {
    add("statistics.range", 0, 0);
    expect(app.getPlan().rows).toEqual([]);
    expect($("#x-add-status").textContent).toBe(`Enter a whole number from 1 to ${MAX_ITEM_COUNT}.`);
    expect($("#x-add-status").classList.contains("is-problem")).toBe(true);
    expect($("#x-count").getAttribute("aria-invalid")).toBe("true");
  });

  it("caps the exam at MAX_QUESTIONS and says so", () => {
    for (const g of generators.slice(0, 4)) add(g.id, 0, MAX_ITEM_COUNT);
    expect(app.getPlan().rows.reduce((n, r) => n + r.count, 0)).toBe(MAX_QUESTIONS);
    add(generators[5]!.id, 0, 1);
    expect(app.getPlan().rows).toHaveLength(4);
    expect($("#x-add-status").textContent).toContain(`at most ${MAX_QUESTIONS} questions`);
  });

  it("edits a row's level and count, reorders and removes rows", () => {
    add("algebra.linear-equations", 0, 2);
    add("statistics.range", 0, 1);
    add("combinatorics.combinations", 1, 1);
    set("#row-1-count", "4");
    expect(app.getPlan().rows[1]!.count).toBe(4);
    expect(sheetQuestions()).toBe(7);
    set("#row-1-count", "");
    expect(app.getPlan().rows[1]!.count).toBe(4);
    expect($<HTMLInputElement>("#row-1-count").value).toBe("4");
    set("#row-1-count", "999");
    expect($<HTMLInputElement>("#row-1-count").value).toBe(String(MAX_ITEM_COUNT));
    set("#row-0-level", "2");
    expect(app.getPlan().rows[0]!.level).toBe(2);

    $<HTMLButtonElement>("#row-2-up").click();
    expect(rowTitles()).toEqual(["Linear equations", "Combinations", "Range"]);
    expect(document.activeElement?.id).toBe("row-1-up");
    expect($<HTMLButtonElement>("#row-0-up").disabled).toBe(true);
    expect($<HTMLButtonElement>("#row-2-down").disabled).toBe(true);
    $<HTMLButtonElement>("#row-0-remove").click();
    expect(rowTitles()).toEqual(["Combinations", "Range"]);
    expect(document.activeElement?.id).toBe("row-0-remove");
    expect(app.exam()!.map((x) => x.generator)).toEqual(["combinatorics.combinations", "statistics.range", ...Array(MAX_ITEM_COUNT - 1).fill("statistics.range")]);
  });

  it("merges two rows when one is set to the other's level", () => {
    add("statistics.range", 0, 2);
    add("algebra.linear-equations", 0, 1);
    add("statistics.range", 1, 3);
    set("#row-2-level", "0");
    expect(app.getPlan().rows).toEqual([
      { generator: "statistics.range", level: 0, count: 5, format: "choice" },
      { generator: "algebra.linear-equations", level: 0, count: 1, format: "choice" },
    ]);
    expect(rowTitles()).toEqual(["Range", "Linear equations"]);
  });

  it("title, seed and answer key change the preview; a bad seed is refused", () => {
    add("statistics.range", 0, 2);
    const first = app.exam();
    set("#x-title", "  Quiz   1 ");
    expect($<HTMLInputElement>("#x-title").value).toBe("Quiz 1");
    expect($(".exam-sheet h1").textContent).toBe("Quiz 1");
    expect(document.title).toBe("Quiz 1");
    set("#x-seed", "abc");
    expect(app.getPlan().seed).toBe("abc");
    expect(app.exam()).not.toEqual(first);
    expect($(".exam-sheet .sheet-meta").textContent).toContain("Seed: abc");
    set("#x-seed", "   ");
    expect($("#x-seed-error").hidden).toBe(false);
    expect(app.getPlan().seed).toBe("abc");
    $<HTMLButtonElement>("#x-new-seed").click();
    expect(app.getPlan().seed).not.toBe("abc");
    expect($("#x-seed-error").hidden).toBe(true);
    const key = $<HTMLInputElement>("#x-key");
    key.checked = false;
    key.dispatchEvent(new Event("change"));
    expect(root.querySelector(".exam-sheet .key")).toBeNull();
    expect(app.getPlan().key).toBe(false);
  });

  it("prints and downloads a standalone page of the same exam", () => {
    add("geometry.slope-two-points", 1, 2);
    set("#x-title", "Parcial 1: Pendiente");
    $<HTMLButtonElement>("#x-print").click();
    expect(prints).toBe(1);
    $<HTMLButtonElement>("#x-download").click();
    expect(downloads).toHaveLength(1);
    expect(downloads[0]!.filename).toBe("parcial-1-pendiente-1.html");
    expect(downloads[0]!.html).toContain("<!doctype html>");
    expect(downloads[0]!.html).toContain("<title>Parcial 1: Pendiente</title>");
    expect(downloads[0]!.html).toContain('<code class="tex">');
    expect(downloads[0]!.html.match(/<li class="q"/g)).toHaveLength(2);
  });

  it("switching language keeps the exam and translates it", () => {
    add("statistics.range", 0, 2);
    $<HTMLButtonElement>(".lang-switch button[data-locale=es]").click();
    expect(app.getView()).toBe("exam");
    expect(app.getPlan().rows).toHaveLength(1);
    expect($("h1").textContent).toBe("ExamMaker: crear examen");
    expect(rowTitles()).toEqual(["Rango"]);
    expect($(".exam-sheet h1").textContent).toBe("Examen");
    expect($(".exam-sheet").getAttribute("lang")).toBe("es");
    expect(hashes.at(-1)).toContain("lang=es");
  });

  it("restores a plan given at mount (a shared link)", () => {
    const plan: ExamPlan = { rows: [{ generator: "statistics.range", level: 2, count: 3, format: "choice" }], seed: "s", title: "T", key: false };
    setup({ view: "exam", plan });
    expect(app.getPlan()).toEqual(plan);
    expect(sheetQuestions()).toBe(3);
    expect($<HTMLInputElement>("#x-title").value).toBe("T");
    expect($<HTMLInputElement>("#x-key").checked).toBe(false);
  });

  it("is reproducible: the same plan renders identical markup", () => {
    const plan: ExamPlan = { ...emptyPlan(), rows: [{ generator: "geometry.slope-two-points", level: 2, count: 3, format: "choice" }] };
    setup({ view: "exam", plan });
    const first = root.innerHTML;
    setup({ view: "exam", plan });
    expect(root.innerHTML).toBe(first);
  });
});

describe("exam builder answer types", () => {
  beforeEach(() => setup());

  it("keeps the picked answer type where the exercise has it, and changes a row's type", () => {
    add("integers.divisibility", 3, 1);
    expect(app.getPlan().rows[0]!.format).toBe("choice");
    $<HTMLButtonElement>("#row-0-remove").click();
    add("integers.divisibility", 3, 2, "multi-select");
    expect(app.getPlan().rows).toEqual([{ generator: "integers.divisibility", level: 3, count: 2, format: "multi-select" }]);
    expect([...root.querySelectorAll("#row-0-level option")].map((o) => o.getAttribute("value"))).toEqual(["0", "1", "2", "3", "4"]);
    set("#row-0-format", "true-false");
    expect(app.getPlan().rows).toEqual([{ generator: "integers.divisibility", level: 3, count: 2, format: "true-false" }]);
    expect(app.exam()!.every((x) => x.format === "true-false")).toBe(true);
    expect(hashes.at(-1)).toContain("integers.divisibility_3_2_true-false");
  });

  it("an exercise with one level and one answer type disables both pickers", () => {
    add("statistics.mean-median-mode", 1, 1);
    expect($<HTMLSelectElement>("#row-0-format").disabled).toBe(true);
    expect($<HTMLSelectElement>("#x-format").disabled).toBe(true);
    add("measurement.metric-prefixes", 0, 1);
    expect($<HTMLSelectElement>("#row-1-level").disabled).toBe(true);
    // Open is kept (metric prefixes have it); a typed answer type can still be changed.
    expect(app.getPlan().rows.map((r) => r.format)).toEqual(["open", "open"]);
    set("#row-1-format", "match");
    expect(app.getPlan().rows.map((r) => r.format)).toEqual(["open", "match"]);
  });
});

describe("Practice | Build exam switch", () => {
  it("switches views and keeps each view's state", () => {
    setup({ view: "practice" });
    expect(app.getView()).toBe("practice");
    expect($(".view-switch button[data-view=practice]").getAttribute("aria-pressed")).toBe("true");
    $<HTMLButtonElement>(".view-switch button[data-view=exam]").click();
    expect(app.getView()).toBe("exam");
    expect(root.querySelector("button.choice")).toBeNull();
    add("statistics.range", 0, 1);
    $<HTMLButtonElement>(".view-switch button[data-view=practice]").click();
    expect(app.getView()).toBe("practice");
    expect(app.getState()).toEqual(start);
    expect(root.querySelector("button.choice")).not.toBeNull();
    expect(hashes.at(-1)).toBe("practice");
    $<HTMLButtonElement>(".view-switch button[data-view=exam]").click();
    expect(app.getPlan().rows).toEqual([{ generator: "statistics.range", level: 0, count: 1, format: "choice" }]);
  });
});

describe("downloadName", () => {
  it("makes an ASCII file name from the title and seed", () => {
    expect(downloadName("Examen de Álgebra – 1º", "a b")).toBe("examen-de-algebra-1o-a-b.html");
    expect(downloadName("¿¡!?", "")).toBe("exam-seed.html");
  });
});
