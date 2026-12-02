// @vitest-environment happy-dom
// Each exercise opens in the answer type that fits it best (its default); the chosen type is kept while
// the student stays on the same exercise.
import { describe, expect, it } from "vitest";
import type { ResponseFormat } from "@exammaker/core";
import type { PracticeState } from "../src/index.js";
import { mount, type AppHandle } from "../src/app/mount.js";
import { buildCatalog, generators, locales, taxonomy } from "../src/app/setup.js";

const catalog = buildCatalog();
let root: HTMLElement;
let app: AppHandle;

function setup(generator: string, format: ResponseFormat) {
  document.body.innerHTML = "";
  root = document.createElement("main");
  document.body.append(root);
  const state: PracticeState = { generator, level: 0, format, seed: "7", locale: "en" };
  app = mount(root, { generators, taxonomy, catalog, locales, renderMath: (l) => `<code class="tex">${l}</code>`, random: () => 0.42 }, state);
}
const change = (sel: string, value: string) => {
  const e = root.querySelector<HTMLSelectElement>(sel)!;
  e.value = value;
  e.dispatchEvent(new Event("change"));
};

describe("default answer types", () => {
  it("calculations default to a typed answer, comparisons to ordering, equivalent fractions to ticking", () => {
    const def = (id: string) => generators.find((g) => g.id === id)!.formats[0];
    expect(def("integers.add-subtract")).toBe("open");
    expect(def("fractions.divide")).toBe("open");
    expect(def("geometry.triangle-area")).toBe("open");
    expect(def("integers.compare")).toBe("order");
    expect(def("fractions.compare")).toBe("order");
    expect(def("fractions.equivalent")).toBe("multi-select");
    // Reading a graph keeps multiple choice: the options show the typical slope mistakes.
    expect(def("geometry.slope-two-points")).toBe("choice");
  });

  it("a level change keeps the chosen type; another exercise opens in its own default", () => {
    setup("integers.add-subtract", "choice");
    expect(app.getState().format).toBe("choice");
    change("#level", "2");
    expect(app.getState()).toMatchObject({ level: 2, format: "choice" });
    change("#subtopic", "order-absolute");
    expect(app.getState()).toMatchObject({ generator: "integers.compare", level: 2, format: "order" });
    expect(root.querySelector(".order-list")).not.toBeNull();
  });

  it("new answer types: matching powers and ticking fractions in lowest terms", () => {
    setup("integers.powers", "match");
    expect(root.querySelectorAll(".match-left select")).toHaveLength(4);
    expect(root.querySelectorAll(".match-right li")).toHaveLength(5);
    setup("fractions.simplify", "multi-select");
    const a = app.current()!.answer;
    expect(a.kind).toBe("select");
    expect(root.querySelectorAll("li.option input[type=checkbox]").length).toBeGreaterThanOrEqual(5);
  });
});
