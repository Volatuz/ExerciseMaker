import { assembleExam, levelsOf } from "@exammaker/core";
import type { ExerciseDefinition, ExerciseInstance, Level, MessageRef, ResponseFormat, TaxonomyArea } from "@exammaker/core";
import type { Catalog } from "@exammaker/i18n";
import { addRow, MAX_ITEM_COUNT, MAX_QUESTIONS, MAX_ROWS, MAX_TITLE_LENGTH, moveRow, normalizeTitle, removeRow, setCount, totalQuestions, updateRow, type ExamPlan } from "../exam-plan.js";
import { fitToGenerator, formatLabelKey, levelLabelKey, MAX_SEED_LENGTH, nextSeed, normalizeSeed } from "../practice.js";
import { examSheetHtml, renderExamHtml } from "../sheet.js";
import { areaLabelKey, firstGenerator, locate, subtopicLabelKey } from "../taxonomy.js";
import { el } from "./dom.js";

/** What the "add exercises" picker has selected. Kept by the app so it survives re-renders and language changes. */
export interface ExamPick {
  generator: string;
  level: Level;
  format: ResponseFormat;
  count: number;
}

export interface ExamViewContext {
  generators: readonly ExerciseDefinition[];
  /** Every exercise, to show where each row of the plan sits. */
  tree: readonly TaxonomyArea[];
  /** What the "add exercises" picker browses: the tree narrowed by the stage and grade filters. Default: `tree`. */
  pickTree?: readonly TaxonomyArea[];
  catalog: Catalog;
  locale: string;
  renderMath: (latex: string) => string;
  plan: ExamPlan;
  pick: ExamPick;
  /** Store a new plan (URL, state). Does not re-render: the view updates the parts that changed itself. */
  commit(plan: ExamPlan): void;
  /** Called with the generated exam each time the preview is rebuilt (tests, debugging). */
  onExam(items: ExerciseInstance[] | null): void;
  random: () => number;
  print: () => void;
  download: (filename: string, html: string) => void;
  /** Labels with fallbacks (shared with the practice view). */
  generatorName(id: string): string;
  label(key: string, fallback: string): string;
}

export const DEFAULT_PICK_COUNT = 3;

/** Title the exam shows: the typed one, else the localised default. */
export const examTitle = (plan: ExamPlan, catalog: Catalog, locale: string) => plan.title || catalog.t({ key: "exam.defaultTitle" }, locale);

/** File name for the downloaded page: ASCII slug of the title plus the seed. */
export function downloadName(title: string, seed: string): string {
  const slug = (s: string) =>
    s
      .normalize("NFKD")
      .replace(/\p{M}/gu, "")
      .replace(/[^A-Za-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "")
      .toLowerCase();
  return `${slug(title) || "exam"}-${slug(seed) || "seed"}.html`;
}

/**
 * The exam builder: add exercises (Area > Topic > Exercise, level, answer type, how many), reorder or remove them, set title,
 * seed and answer key, then print or download. Below, a live preview of exactly what will print.
 *
 * Field edits update only the parts that depend on them (list, totals, preview), never the field being edited,
 * so a pending change followed by a click on another control is never lost to a re-render.
 */
export function examView(ctx: ExamViewContext): HTMLElement[] {
  const { catalog, locale, pick } = ctx;
  let plan: ExamPlan = { ...ctx.plan, rows: ctx.plan.rows.map((r) => ({ ...r })) };
  const t = (key: string, params?: MessageRef["params"]) => catalog.t(params ? { key, params } : { key }, locale);
  const defs = new Map(ctx.generators.map((g) => [g.id, g]));
  const update = (next: ExamPlan) => {
    plan = next;
    ctx.commit(plan);
  };

  // ---- Add exercises ----------------------------------------------------------------------------------------
  const addPanel = el("section", { class: "panel exam-add", "aria-labelledby": "x-add-h" });
  const addStatus = el("p", { id: "x-add-status", class: "status", role: "status" });

  function buildAddPanel() {
    const tree = ctx.pickTree ?? ctx.tree;
    if (!defs.has(pick.generator) || !locate(tree, pick.generator)) pick.generator = firstGenerator(tree, tree[0]?.id ?? "") ?? ctx.generators[0]?.id ?? "";
    // Keep the picked level where this exercise has it, and an answer type it supports (levels and formats differ per exercise).
    const def = defs.get(pick.generator);
    if (def) Object.assign(pick, fitToGenerator(def, pick.level, pick.format));
    const here = locate(tree, pick.generator) ?? { area: tree[0]?.id ?? "", subtopic: tree[0]?.subtopics[0]?.id ?? "" };
    const area = tree.find((a) => a.id === here.area);
    const sub = area?.subtopics.find((s) => s.id === here.subtopic);
    const areaSel = el("select", { id: "x-area", name: "area" }, ...tree.map((a) => el("option", { value: a.id }, ctx.label(areaLabelKey(a.id), a.id))));
    areaSel.value = here.area;
    const subSel = el("select", { id: "x-subtopic", name: "subtopic" }, ...(area?.subtopics ?? []).map((s) => el("option", { value: s.id }, ctx.label(subtopicLabelKey(here.area, s.id), s.id))));
    subSel.value = here.subtopic;
    const genSel = el("select", { id: "x-gen", name: "generator" }, ...(sub?.generators ?? []).map((id) => el("option", { value: id }, ctx.generatorName(id))));
    genSel.value = pick.generator;
    const levelSel = el("select", { id: "x-level", name: "level" }, ...(def ? levelsOf(def) : []).map((l) => el("option", { value: String(l) }, t(levelLabelKey(def!.levels, l)))));
    levelSel.value = String(pick.level);
    levelSel.disabled = (def?.levels ?? 1) < 2;
    const formatSel = el("select", { id: "x-format", name: "format" }, ...(def?.formats ?? []).map((f) => el("option", { value: f }, t(formatLabelKey(f)))));
    formatSel.value = pick.format;
    formatSel.disabled = (def?.formats.length ?? 1) < 2;
    const countIn = el("input", { id: "x-count", name: "count", type: "number", min: "1", max: String(MAX_ITEM_COUNT), step: "1", inputmode: "numeric", "aria-describedby": "x-add-status" });
    countIn.value = String(pick.count);
    const addBtn = el("button", { type: "submit", id: "x-add", class: "primary" }, t("ui.exam.add"));

    const form = el(
      "form",
      // novalidate: our own localised message instead of the browser's bubble for a bad count.
      { class: "exam-add-form", novalidate: "" },
      el(
        "div",
        { class: "picker" },
        el("div", { class: "field" }, el("label", { for: "x-area" }, t("ui.area")), areaSel),
        el("div", { class: "field" }, el("label", { for: "x-subtopic" }, t("ui.subtopic")), subSel),
        el("div", { class: "field" }, el("label", { for: "x-gen" }, t("ui.generator")), genSel),
      ),
      el("div", { class: "field" }, el("label", { for: "x-level" }, t("ui.level")), levelSel),
      el("div", { class: "field" }, el("label", { for: "x-format" }, t("ui.exam.format")), formatSel),
      el("div", { class: "field" }, el("label", { for: "x-count" }, t("ui.exam.count")), countIn),
      el("div", { class: "field field-end" }, addBtn),
    );

    const rebuild = (focusId: string) => {
      buildAddPanel();
      addPanel.querySelector<HTMLElement>(`#${focusId}`)?.focus();
    };
    /** Another exercise starts in its own default answer type (the one that fits it best); the level is kept where it exists. */
    const choose = (generator: string) => {
      if (generator !== pick.generator) pick.format = defs.get(generator)?.formats[0] ?? pick.format;
      pick.generator = generator;
    };
    areaSel.addEventListener("change", () => {
      choose(firstGenerator(tree, areaSel.value) ?? pick.generator);
      rebuild("x-area");
    });
    subSel.addEventListener("change", () => {
      choose(firstGenerator(tree, areaSel.value, subSel.value) ?? pick.generator);
      rebuild("x-subtopic");
    });
    genSel.addEventListener("change", () => {
      choose(genSel.value);
      // Its own levels and answer types.
      rebuild("x-gen");
    });
    levelSel.addEventListener("change", () => {
      pick.level = Number(levelSel.value) as Level;
    });
    formatSel.addEventListener("change", () => {
      pick.format = formatSel.value as ResponseFormat;
    });
    countIn.addEventListener("change", () => {
      const n = Number(countIn.value);
      if (Number.isInteger(n) && n >= 1 && n <= MAX_ITEM_COUNT) pick.count = n;
    });
    form.addEventListener("submit", (e) => {
      e.preventDefault();
      const n = Number(countIn.value);
      if (!Number.isInteger(n) || n < 1 || n > MAX_ITEM_COUNT) {
        setStatus(t("ui.exam.countInvalid", { max: MAX_ITEM_COUNT }), true);
        countIn.setAttribute("aria-invalid", "true");
        countIn.focus();
        return;
      }
      countIn.removeAttribute("aria-invalid");
      pick.count = n;
      const res = addRow(plan.rows, { generator: pick.generator, level: pick.level, format: pick.format, count: n });
      if (res.added === 0) {
        setStatus(t("ui.exam.full", { max: MAX_QUESTIONS, rows: MAX_ROWS }), true);
        return;
      }
      update({ ...plan, rows: res.rows });
      renderList();
      renderPreview();
      setStatus(res.added < n ? `${t("ui.exam.added", { n: res.added })} ${t("ui.exam.full", { max: MAX_QUESTIONS, rows: MAX_ROWS })}` : t("ui.exam.added", { n: res.added }), res.added < n);
    });

    addPanel.replaceChildren(el("h2", { id: "x-add-h" }, t("ui.exam.addHeading")), form, addStatus);
  }

  function setStatus(text: string, problem: boolean) {
    addStatus.textContent = text;
    addStatus.classList.toggle("is-problem", problem);
  }

  // ---- Exam contents ------------------------------------------------------------------------------------------
  const listPanel = el("section", { class: "panel exam-list", "aria-labelledby": "x-list-h" });
  const rowsEl = el("ol", { class: "exam-rows" });
  const totalEl = el("p", { class: "exam-total", "aria-live": "polite" });
  listPanel.append(el("h2", { id: "x-list-h" }, t("ui.exam.listHeading")), rowsEl, totalEl);

  function pathOf(id: string): string {
    const p = locate(ctx.tree, id);
    return p ? `${ctx.label(areaLabelKey(p.area), p.area)} › ${ctx.label(subtopicLabelKey(p.area, p.subtopic), p.subtopic)}` : "";
  }

  function renderList(focusId?: string) {
    if (plan.rows.length === 0) {
      rowsEl.replaceChildren();
      rowsEl.hidden = true;
      totalEl.textContent = t("ui.exam.empty");
      updateActions();
      if (focusId) document.getElementById("x-add")?.focus();
      return;
    }
    rowsEl.hidden = false;
    rowsEl.replaceChildren(
      ...plan.rows.map((r, i) => {
        const name = ctx.generatorName(r.generator);
        const def = defs.get(r.generator);
        const levelSel = el("select", { id: `row-${i}-level`, "aria-label": t("ui.exam.rowLevel", { name }) }, ...(def ? levelsOf(def) : [r.level]).map((l) => el("option", { value: String(l) }, t(levelLabelKey(def?.levels ?? 3, l)))));
        levelSel.value = String(r.level);
        levelSel.disabled = (def?.levels ?? 1) < 2;
        const formatSel = el("select", { id: `row-${i}-format`, "aria-label": t("ui.exam.rowFormat", { name }) }, ...(def?.formats ?? [r.format]).map((f) => el("option", { value: f }, t(formatLabelKey(f)))));
        formatSel.value = r.format;
        formatSel.disabled = (def?.formats.length ?? 1) < 2;
        const countIn = el("input", { id: `row-${i}-count`, type: "number", min: "1", max: String(MAX_ITEM_COUNT), step: "1", inputmode: "numeric", "aria-label": t("ui.exam.rowCount", { name }) });
        countIn.value = String(r.count);
        const up = el("button", { type: "button", id: `row-${i}-up`, class: "icon", "aria-label": t("ui.exam.moveUp", { name }), title: t("ui.exam.moveUp", { name }) }, "↑");
        const down = el("button", { type: "button", id: `row-${i}-down`, class: "icon", "aria-label": t("ui.exam.moveDown", { name }), title: t("ui.exam.moveDown", { name }) }, "↓");
        const remove = el("button", { type: "button", id: `row-${i}-remove`, class: "icon remove", "aria-label": t("ui.exam.remove", { name }), title: t("ui.exam.remove", { name }) }, "×");
        up.disabled = i === 0;
        down.disabled = i === plan.rows.length - 1;

        const change = (c: { level?: Level; format?: ResponseFormat }, control: "level" | "format") => {
          const res = updateRow(plan.rows, i, c);
          const merged = res.rows.length !== plan.rows.length;
          update({ ...plan, rows: res.rows });
          // A merge removes a row, so indices shift: rebuild the list. Otherwise only the preview changes.
          if (merged) renderList(`row-${res.index}-${control}`);
          else renderTotals();
          renderPreview();
        };
        levelSel.addEventListener("change", () => change({ level: Number(levelSel.value) as Level }, "level"));
        formatSel.addEventListener("change", () => change({ format: formatSel.value as ResponseFormat }, "format"));
        countIn.addEventListener("change", () => {
          const n = Number(countIn.value);
          if (countIn.value.trim() === "" || !Number.isFinite(n)) {
            countIn.value = String(plan.rows[i]!.count);
            return;
          }
          const rows = setCount(plan.rows, i, n);
          countIn.value = String(rows[i]!.count);
          if (rows[i]!.count === plan.rows[i]!.count) return;
          update({ ...plan, rows });
          renderTotals();
          renderPreview();
        });
        const move = (by: -1 | 1, id: string) => {
          update({ ...plan, rows: moveRow(plan.rows, i, by) });
          renderList(id);
          renderPreview();
        };
        up.addEventListener("click", () => move(-1, i - 1 === 0 ? `row-${i - 1}-down` : `row-${i - 1}-up`));
        down.addEventListener("click", () => move(1, i + 1 === plan.rows.length - 1 ? `row-${i + 1}-up` : `row-${i + 1}-down`));
        remove.addEventListener("click", () => {
          update({ ...plan, rows: removeRow(plan.rows, i) });
          renderList(plan.rows.length ? `row-${Math.min(i, plan.rows.length - 1)}-remove` : "x-add");
          renderPreview();
        });

        return el(
          "li",
          { class: "exam-row" },
          el("div", { class: "row-name" }, el("span", { class: "row-title" }, name), el("span", { class: "row-path" }, pathOf(r.generator))),
          el("div", { class: "row-controls" }, levelSel, formatSel, countIn, el("span", { class: "row-buttons" }, up, down, remove)),
        );
      }),
    );
    renderTotals();
    if (focusId) document.getElementById(focusId)?.focus();
  }

  function renderTotals() {
    const n = totalQuestions(plan.rows);
    totalEl.textContent = n >= MAX_QUESTIONS ? `${t("ui.exam.total", { n })} ${t("ui.exam.full", { max: MAX_QUESTIONS, rows: MAX_ROWS })}` : t("ui.exam.total", { n });
    updateActions();
  }

  // ---- Settings and actions -----------------------------------------------------------------------------------
  const titleIn = el("input", { id: "x-title", name: "title", type: "text", autocomplete: "off", maxlength: String(MAX_TITLE_LENGTH), placeholder: t("exam.defaultTitle") });
  titleIn.value = plan.title;
  const seedIn = el("input", { id: "x-seed", name: "seed", type: "text", autocomplete: "off", spellcheck: "false", maxlength: String(MAX_SEED_LENGTH), "aria-describedby": "x-seed-help x-seed-error" });
  seedIn.value = plan.seed;
  const seedErr = el("p", { id: "x-seed-error", class: "field-error", role: "alert" });
  seedErr.hidden = true;
  const newSeed = el("button", { type: "button", id: "x-new-seed" }, t("ui.exam.newSeed"));
  const keyIn = el("input", { id: "x-key", name: "key", type: "checkbox" });
  keyIn.checked = plan.key;
  const printBtn = el("button", { type: "button", id: "x-print", class: "primary" }, t("ui.exam.print"));
  const downloadBtn = el("button", { type: "button", id: "x-download" }, t("ui.exam.download"));

  titleIn.addEventListener("change", () => {
    const title = normalizeTitle(titleIn.value);
    titleIn.value = title;
    if (title === plan.title) return;
    update({ ...plan, title });
    renderPreview();
  });
  const applySeed = (seed: string) => {
    seedIn.value = seed;
    seedErr.hidden = true;
    seedIn.removeAttribute("aria-invalid");
    if (seed === plan.seed) return;
    update({ ...plan, seed });
    renderPreview();
  };
  seedIn.addEventListener("change", () => {
    const seed = normalizeSeed(seedIn.value);
    if (seed === null) {
      seedErr.textContent = t("ui.seed.invalid", { max: MAX_SEED_LENGTH });
      seedErr.hidden = false;
      seedIn.setAttribute("aria-invalid", "true");
      return;
    }
    applySeed(seed);
  });
  newSeed.addEventListener("click", () => {
    let seed = nextSeed(ctx.random);
    for (let i = 0; seed === plan.seed && i < 10; i++) seed = nextSeed(ctx.random);
    applySeed(seed);
  });
  keyIn.addEventListener("change", () => {
    update({ ...plan, key: keyIn.checked });
    renderPreview();
  });
  printBtn.addEventListener("click", () => {
    if (plan.rows.length) ctx.print();
  });
  downloadBtn.addEventListener("click", () => {
    if (!plan.rows.length) return;
    const items = generateExam();
    if (!items) return;
    const title = examTitle(plan, catalog, locale);
    ctx.download(downloadName(title, plan.seed), renderExamHtml(items, { title, locale, catalog, answerKey: plan.key, seed: plan.seed, renderMath: ctx.renderMath }));
  });

  function updateActions() {
    const empty = plan.rows.length === 0;
    printBtn.disabled = empty;
    downloadBtn.disabled = empty;
  }

  const settingsPanel = el(
    "section",
    { class: "panel exam-settings", "aria-labelledby": "x-settings-h" },
    el("h2", { id: "x-settings-h" }, t("ui.exam.settingsHeading")),
    el(
      "div",
      { class: "settings-grid" },
      el("div", { class: "field" }, el("label", { for: "x-title" }, t("ui.exam.title")), titleIn),
      el("div", { class: "field" }, el("label", { for: "x-seed" }, t("ui.seed")), el("div", { class: "inline" }, seedIn, newSeed)),
    ),
    seedErr,
    el("p", { id: "x-seed-help", class: "help" }, t("ui.exam.seedHelp")),
    el("div", { class: "check" }, keyIn, el("label", { for: "x-key" }, t("ui.exam.key"))),
    el("div", { class: "actions" }, printBtn, downloadBtn),
    el("p", { class: "help" }, t("ui.exam.printHelp")),
  );

  // ---- Preview ------------------------------------------------------------------------------------------------
  const previewBody = el("div", { class: "preview-body" });
  const previewPanel = el("section", { class: "exam-preview", "aria-labelledby": "x-preview-h" }, el("h2", { id: "x-preview-h", class: "preview-heading" }, t("ui.exam.previewHeading")), previewBody);

  function generateExam(): ExerciseInstance[] | null {
    try {
      return assembleExam(ctx.generators, plan.rows, plan.seed);
    } catch (e) {
      previewBody.replaceChildren(el("p", { class: "error", role: "alert" }, t("ui.error", { message: (e as Error).message })));
      return null;
    }
  }

  function renderPreview() {
    if (typeof document !== "undefined") document.title = examTitle(plan, catalog, locale);
    if (plan.rows.length === 0) {
      ctx.onExam([]);
      previewBody.replaceChildren(el("p", { class: "preview-empty" }, t("ui.exam.previewEmpty")));
      return;
    }
    const items = generateExam();
    ctx.onExam(items);
    if (!items) return;
    // The sheet escapes all text; only our SVG and the math renderer's output are HTML.
    previewBody.innerHTML = examSheetHtml(items, { title: examTitle(plan, catalog, locale), locale, catalog, answerKey: plan.key, seed: plan.seed, renderMath: ctx.renderMath });
  }

  buildAddPanel();
  renderList();
  renderPreview();
  return [addPanel, listPanel, settingsPanel, previewPanel];
}
