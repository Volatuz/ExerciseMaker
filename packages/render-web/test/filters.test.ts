// @vitest-environment happy-dom
import { beforeEach, describe, expect, it } from "vitest";
import { generatorsForGrade } from "@exammaker/curriculum";
import { stageOf } from "@exammaker/core";
import { changeFilter, filterIds, firstLevelAt, gradeOptions, NO_FILTER, parseGradeValue, stageOptions } from "../src/filters.js";
import { mount, type AppHandle } from "../src/app/mount.js";
import type { PracticeState } from "../src/practice.js";
import { buildCatalog, generators, locales, taxonomy } from "../src/app/setup.js";

const byId = new Map(generators.map((g) => [g.id, g]));

describe("filters", () => {
  it("keeps every generator without a filter, and narrows by stage and by grade", () => {
    expect(filterIds(generators, NO_FILTER)).toEqual(generators.map((g) => g.id));
    const upper = filterIds(generators, { stage: "upper-secondary", grade: null });
    expect(upper).toContain("combinatorics.combinations");
    expect(upper.every((id) => byId.get(id)!.levelInfo!.some((l) => l.stage === "upper-secondary"))).toBe(true);
    expect(filterIds(generators, { stage: null, grade: { framework: "CO.MEN", grade: "7" } }).sort()).toEqual(generatorsForGrade("CO.MEN", "7"));
    const both = filterIds(generators, { stage: "primary", grade: { framework: "CO.MEN", grade: "6" } });
    expect(both.length).toBeGreaterThan(0);
    expect(both.every((id) => generatorsForGrade("CO.MEN", "6").includes(id))).toBe(true);
  });

  it("offers only stages and grades that have exercises", () => {
    expect(stageOptions(generators)).toEqual(["primary", "lower-secondary", "upper-secondary"]);
    const grades = gradeOptions(generators);
    expect(grades.map((g) => g.framework)).toEqual(["CO.MEN", "US.CCSS"]);
    expect(grades[0]!.grades).toEqual(["6", "7"]);
    expect(gradeOptions(generators.filter((g) => g.id === "combinatorics.combinations"))).toEqual([{ framework: "US.CCSS", grades: ["HS"] }]);
  });

  it("clears the other part when a combination keeps nothing", () => {
    const hs = { stage: null, grade: { framework: "US.CCSS", grade: "3" } };
    expect(filterIds(generators, { ...hs, stage: "upper-secondary" })).toEqual([]);
    expect(changeFilter(generators, hs, { stage: "upper-secondary" })).toEqual({ stage: "upper-secondary", grade: null });
    expect(changeFilter(generators, { stage: "upper-secondary", grade: null }, { grade: hs.grade })).toEqual({ stage: null, grade: hs.grade });
    expect(changeFilter(generators, hs, { stage: "primary" })).toEqual({ stage: "primary", grade: hs.grade });
  });

  it("finds the first level at a stage and parses grade values", () => {
    expect(firstLevelAt(byId.get("fractions.add-subtract")!, "lower-secondary")).toBe(2);
    expect(firstLevelAt(byId.get("fractions.add-subtract")!, "upper-secondary")).toBeNull();
    expect(parseGradeValue("US.CCSS:HS")).toEqual({ framework: "US.CCSS", grade: "HS" });
    expect(parseGradeValue("")).toBeNull();
    expect(parseGradeValue("CO.MEN:")).toBeNull();
  });
});

describe("filters in the app", () => {
  const catalog = buildCatalog();
  const start: PracticeState = { generator: "fractions.add-subtract", level: 0, format: "open", seed: "3", locale: "en" };
  let root: HTMLElement;
  let app: AppHandle;
  const $ = <T extends Element = HTMLElement>(sel: string) => root.querySelector<T>(sel)!;
  const options = (sel: string) => [...root.querySelectorAll<HTMLOptionElement>(`${sel} option`)].map((o) => o.value);
  const pick = (sel: string, value: string) => {
    const s = $<HTMLSelectElement>(sel);
    s.focus();
    s.value = value;
    s.dispatchEvent(new Event("change"));
  };

  beforeEach(() => {
    document.body.innerHTML = "";
    root = document.createElement("main");
    document.body.append(root);
    app = mount(root, { generators, taxonomy, catalog, locales, renderMath: (l) => l }, start);
  });

  it("shows both filters, empty, with every exercise in the pickers", () => {
    expect($<HTMLSelectElement>("#stage-filter").value).toBe("");
    expect($<HTMLSelectElement>("#grade-filter").value).toBe("");
    expect(options("#stage-filter")).toEqual(["", "primary", "lower-secondary", "upper-secondary"]);
    expect($("#grade-filter optgroup").getAttribute("label")).toBe("Colombia (MEN standards)");
    expect($("#grade-filter optgroup option").textContent).toBe("Colombia (MEN standards) · Grade 6");
    expect(root.querySelector(".filter-count")).toBeNull();
    expect(options("#area").length).toBe(taxonomy.length);
  });

  it("a stage keeps the exercise when it has that stage, and moves to its first level there", () => {
    pick("#stage-filter", "lower-secondary");
    expect(app.getState().generator).toBe("fractions.add-subtract");
    expect(app.getState().level).toBe(2);
    expect(stageOf(byId.get("fractions.add-subtract")!, app.getState().level)).toBe("lower-secondary");
    expect($(".filter-count").textContent).toMatch(/exercises match the filters/);
    expect(document.activeElement?.id).toBe("stage-filter");
  });

  it("a grade narrows the pickers and moves to an exercise of that grade", () => {
    pick("#grade-filter", "US.CCSS:HS");
    const hs = generatorsForGrade("US.CCSS", "HS");
    expect(hs).toContain(app.getState().generator);
    const shown = [...root.querySelectorAll<HTMLOptionElement>("#gen option")].map((o) => o.value);
    expect(shown.every((id) => hs.includes(id))).toBe(true);
    expect(options("#area").length).toBeLessThan(taxonomy.length);
    pick("#grade-filter", "");
    expect(options("#area").length).toBe(taxonomy.length);
  });

  it("an exercise opened from a link that the filters hide clears them", () => {
    pick("#grade-filter", "US.CCSS:HS");
    app.showPractice({ ...start, generator: "numeration.roman-to-arabic" });
    expect(app.getState().generator).toBe("numeration.roman-to-arabic");
    expect($<HTMLSelectElement>("#grade-filter").value).toBe("");
  });

  it("filters the exam builder's picker but keeps rows of any exercise", () => {
    app.showExam({ title: "", seed: "1", key: true, rows: [{ generator: "numeration.roman-to-arabic", level: 0, count: 1, format: "choice" }] });
    pick("#grade-filter", "US.CCSS:HS");
    const shown = [...root.querySelectorAll<HTMLOptionElement>("#x-gen option")].map((o) => o.value);
    expect(shown.every((id) => generatorsForGrade("US.CCSS", "HS").includes(id))).toBe(true);
    expect(app.getPlan().rows.map((r) => r.generator)).toEqual(["numeration.roman-to-arabic"]);
  });

  it("speaks Spanish", () => {
    app.setState({ ...app.getState(), locale: "es" });
    expect($("label[for=stage-filter]").textContent).toBe("Etapa");
    expect([...root.querySelectorAll("#stage-filter option")].map((o) => o.textContent)).toEqual(["Todas las etapas", "Primaria", "Secundaria básica", "Secundaria superior (media)"]);
  });
});
