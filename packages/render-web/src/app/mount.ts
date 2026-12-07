import { generate, levelsOf, localizeLatexDecimals, messageRefs, stageOf } from "@exammaker/core";
import { frameworkLabelKey, gradeLabelKey, stageLabelKey } from "@exammaker/curriculum";
import type { ExerciseDefinition, ExerciseInstance, Item, MessageRef, TaxonomyArea } from "@exammaker/core";
import { renderSvg } from "@exammaker/figures";
import type { Catalog } from "@exammaker/i18n";
import { choicesFor, choiceText, itemChoice, trueFalseClaim, type Choice } from "../choices.js";
import {
  feedbackFor,
  fitToGenerator,
  formatLabelKey,
  levelLabelKey,
  matchFeedback,
  MAX_SEED_LENGTH,
  nextSeed,
  normalizeSeed,
  openFeedback,
  orderFeedback,
  selectFeedback,
  trueFalseFeedback,
  type Feedback,
  type PracticeState,
} from "../practice.js";
import { optionLetter } from "../sheet.js";
import { areaLabelKey, browseTree, firstGenerator, locate, subtopicLabelKey } from "../taxonomy.js";
import { downloadFile, el } from "./dom.js";
import { DEFAULT_PICK_COUNT, examView, type ExamPick } from "./exam-view.js";
import { emptyPlan, type ExamPlan } from "../exam-plan.js";
import { changeFilter, filterIds, firstLevelAt, gradeOptions, gradeValue, isFiltering, NO_FILTER, parseGradeValue, stageOptions, type ExerciseFilter } from "../filters.js";

export type View = "practice" | "exam";

export interface AppDeps {
  generators: readonly ExerciseDefinition[];
  /** Area > Subtopic grouping for the picker; generators it does not list appear under "Other". */
  taxonomy?: readonly TaxonomyArea[];
  /** Catalog holding both the pack messages and the UI messages (ui.*). */
  catalog: Catalog;
  locales: readonly string[];
  /** LaTeX to trusted HTML (KaTeX in the app; a stub in tests). */
  renderMath: (latex: string) => string;
  /** Called whenever the state changes, e.g. to update the URL hash. */
  onStateChange?: (s: PracticeState) => void;
  /** Called after any change (practice state, exam plan or view), e.g. to update the URL hash. */
  onChange?: (app: AppHandle) => void;
  random?: () => number;
  /** Open the print dialog for the exam preview. Default: window.print. */
  print?: () => void;
  /** Save a generated standalone exam page. Default: a browser download. */
  download?: (filename: string, html: string) => void;
}

export interface MountOptions {
  view?: View;
  plan?: ExamPlan;
}

export interface AppHandle {
  getState(): PracticeState;
  setState(s: PracticeState): void;
  /** The exercise currently shown, or null if generation failed. */
  current(): ExerciseInstance | null;
  getView(): View;
  getPlan(): ExamPlan;
  /** Show the exam builder with this plan (keeps the language). */
  showExam(plan: ExamPlan): void;
  /** Show practice mode with this state. */
  showPractice(s: PracticeState): void;
  /** The exam the preview shows, or null if generation failed. Empty when the plan is empty. */
  exam(): ExerciseInstance[] | null;
}

/** Mount the app (practice mode and exam builder) into `root`. All text goes through textContent except KaTeX and figure SVG, which we generate. */
export function mount(root: HTMLElement, deps: AppDeps, initial: PracticeState, opts: MountOptions = {}): AppHandle {
  /** A state whose level and answer type the generator supports (its hardest level, its default answer type). */
  const fit = (s: PracticeState): PracticeState => {
    const def = deps.generators.find((g) => g.id === s.generator);
    return def ? { ...s, ...fitToGenerator(def, s.level, s.format) } : { ...s };
  };
  let state = fit(initial);
  let inst: ExerciseInstance | null = null;
  let view: View = opts.view ?? "practice";
  let plan: ExamPlan = opts.plan ?? emptyPlan();
  let examItems: ExerciseInstance[] | null = [];
  const pick: ExamPick = { generator: state.generator, level: state.level, format: state.format, count: DEFAULT_PICK_COUNT };
  const { catalog } = deps;
  const t = (key: string, params?: MessageRef["params"]) => catalog.t(params ? { key, params } : { key }, state.locale);
  const generatorName = (def: ExerciseDefinition) => {
    const key = `ui.generatorName.${def.id}`;
    return catalog.has(key, state.locale) || catalog.has(key) ? t(key) : def.description;
  };
  const tree = browseTree(deps.taxonomy ?? [], deps.generators.map((g) => g.id));
  // Stage and grade filters narrow what the pickers browse (pickTree); they are not part of the link.
  let filter: ExerciseFilter = NO_FILTER;
  let pickTree = tree;
  const stagesOffered = stageOptions(deps.generators);
  const gradesOffered = gradeOptions(deps.generators);
  const applyFilter = () => {
    pickTree = isFiltering(filter) ? browseTree(deps.taxonomy ?? [], filterIds(deps.generators, filter)) : tree;
  };
  const label = (key: string, fallback: string) => (catalog.has(key, state.locale) || catalog.has(key) ? t(key) : fallback);
  const mathOrText = (text: string, latex?: string): Node => {
    if (latex === undefined) return document.createTextNode(text);
    const span = el("span", { class: "math" });
    span.innerHTML = deps.renderMath(localizeLatexDecimals(latex, state.locale));
    return span;
  };

  function setState(next: PracticeState) {
    state = fit(next);
    deps.onStateChange?.(state);
    rerender();
  }

  function rerender() {
    deps.onChange?.(handle);
    // Re-rendering replaces every control; give focus back to the one the user was on (keyboard users).
    const focused = document.activeElement instanceof HTMLElement && root.contains(document.activeElement) ? focusKey(document.activeElement) : null;
    render();
    if (focused) root.querySelector<HTMLElement>(focused)?.focus();
  }

  /** A selector that finds "the same" control after a re-render. */
  function focusKey(e: HTMLElement): string | null {
    if (e.id) return `#${e.id}`;
    const locale = e.getAttribute("data-locale");
    if (locale) return `.lang-switch button[data-locale="${locale}"]`;
    const v = e.getAttribute("data-view");
    return v ? `.view-switch button[data-view="${v}"]` : null;
  }

  /** The seed typed in the form if it is valid, else the current one, so other controls do not drop it. */
  const typedSeed = () => normalizeSeed(root.querySelector<HTMLInputElement>("#seed")?.value ?? "") ?? state.seed;

  function render() {
    document.documentElement.lang = state.locale;
    root.dataset.view = view;
    // An exercise opened from a link may be one the filters hide: show everything again rather than hide it.
    if (view === "practice" && isFiltering(filter) && !locate(pickTree, state.generator)) {
      filter = NO_FILTER;
      applyFilter();
    }
    if (view === "practice") {
      document.title = t("ui.title");
      root.replaceChildren(header(), viewSwitch(), filters(), controls(), exercise());
      return;
    }
    const exam = examView({
      generators: deps.generators,
      tree,
      pickTree,
      catalog,
      locale: state.locale,
      renderMath: deps.renderMath,
      plan,
      pick,
      commit: (p) => {
        plan = p;
        deps.onChange?.(handle);
      },
      onExam: (items) => {
        examItems = items;
      },
      random: deps.random ?? Math.random,
      print: deps.print ?? (() => window.print()),
      download: deps.download ?? downloadFile,
      generatorName: (id) => {
        const def = deps.generators.find((g) => g.id === id);
        return def ? generatorName(def) : id;
      },
      label,
    });
    root.replaceChildren(header(), viewSwitch(), filters(), ...exam);
  }

  /**
   * Stage and curriculum-grade filters, above the pickers of both views. A change moves the pickers to the first
   * exercise left (practice: at its first level of the chosen stage) when the current one is filtered out.
   */
  function filters(): HTMLElement {
    const stageSel = el(
      "select",
      { id: "stage-filter", name: "stage" },
      el("option", { value: "" }, t("ui.filter.stage.all")),
      ...stagesOffered.map((s) => el("option", { value: s }, label(stageLabelKey(s), s))),
    );
    stageSel.value = filter.stage ?? "";
    const gradeSel = el(
      "select",
      { id: "grade-filter", name: "grade" },
      el("option", { value: "" }, t("ui.filter.grade.all")),
      // Each option names its framework too, so the closed select is unambiguous ("Colombia (...) · Grade 6").
      ...gradesOffered.map((f) => {
        const fw = label(frameworkLabelKey(f.framework), f.framework);
        return el("optgroup", { label: fw }, ...f.grades.map((g) => el("option", { value: gradeValue({ framework: f.framework, grade: g }) }, `${fw} · ${label(gradeLabelKey(f.framework, g), g)}`)));
      }),
    );
    gradeSel.value = filter.grade ? gradeValue(filter.grade) : "";
    /** The first exercise the filters leave, at its first level of the chosen stage. */
    const firstLeft = (): { generator: string; level: number } | null => {
      const id = firstGenerator(pickTree, pickTree[0]?.id ?? "");
      const def = id ? defOf(id) : undefined;
      return def ? { generator: def.id, level: (filter.stage ? firstLevelAt(def, filter.stage) : null) ?? 0 } : null;
    };
    const change = (part: Partial<ExerciseFilter>) => {
      filter = changeFilter(deps.generators, filter, part);
      applyFilter();
      if (view === "practice") {
        const def = defOf(state.generator);
        if (!locate(pickTree, state.generator)) {
          const first = firstLeft();
          const next = first ? defOf(first.generator) : undefined;
          if (first && next) return setState({ ...state, generator: next.id, ...fitToGenerator(next, first.level, null), seed: typedSeed() });
        } else if (def && filter.stage && stageOf(def, state.level) !== filter.stage) {
          // The same exercise, moved to its first level at the chosen stage.
          return setState({ ...state, level: firstLevelAt(def, filter.stage) ?? state.level, seed: typedSeed() });
        }
      } else if (!locate(pickTree, pick.generator)) {
        const first = firstLeft();
        const def = first ? defOf(first.generator) : undefined;
        if (first && def) Object.assign(pick, { generator: def.id, ...fitToGenerator(def, first.level, null) });
      }
      rerender();
    };
    // rerender() gives focus back to the select that changed (it has an id).
    stageSel.addEventListener("change", () => change({ stage: (stageSel.value || null) as ExerciseFilter["stage"] }));
    gradeSel.addEventListener("change", () => change({ grade: parseGradeValue(gradeSel.value) }));
    const box = el(
      "div",
      { class: "filters", role: "group", "aria-label": t("ui.filters") },
      el("div", { class: "field" }, el("label", { for: "stage-filter" }, t("ui.filter.stage")), stageSel),
      el("div", { class: "field" }, el("label", { for: "grade-filter" }, t("ui.filter.grade")), gradeSel),
    );
    if (isFiltering(filter)) box.append(el("p", { class: "filter-count", role: "status" }, t("ui.filter.count", { n: filterIds(deps.generators, filter).length })));
    return box;
  }

  function viewSwitch(): HTMLElement {
    return el(
      "nav",
      { class: "view-switch", "aria-label": t("ui.views") },
      ...(["practice", "exam"] as const).map((v) => {
        const b = el("button", { type: "button", "data-view": v, "aria-pressed": String(v === view) }, t(`ui.view.${v}`));
        b.addEventListener("click", () => {
          if (v === view) return;
          if (v === "exam") {
            // Start the picker on the exercise just practised.
            Object.assign(pick, { generator: state.generator, level: state.level, format: state.format });
            state = { ...state, seed: typedSeed() };
          }
          view = v;
          rerender();
        });
        return b;
      }),
    );
  }

  function header(): HTMLElement {
    // Website-style language switcher, top right: short codes, full names for assistive tech.
    const langs = el(
      "nav",
      { class: "lang-switch", "aria-label": t("ui.language") },
      ...deps.locales.map((l) => {
        const b = el("button", { type: "button", lang: l, "data-locale": l, "aria-label": t(`ui.locale.${l}`), "aria-pressed": String(l === state.locale) }, l.toUpperCase());
        b.addEventListener("click", () => {
          if (l !== state.locale) setState({ ...state, seed: typedSeed(), locale: l });
        });
        return b;
      }),
    );
    const exam = view === "exam";
    return el("header", { class: "top" }, el("div", { class: "brand" }, el("h1", {}, t(exam ? "ui.exam.appTitle" : "ui.title")), el("p", { class: "tagline" }, t(exam ? "ui.exam.tagline" : "ui.tagline"))), langs);
  }

  /** The definition of a generator id, or undefined. */
  const defOf = (id: string) => deps.generators.find((g) => g.id === id);

  function controls(): HTMLElement {
    // Cascading pickers derived from the current generator: Area > Subtopic > Exercise.
    const here = locate(pickTree, state.generator) ?? { area: pickTree[0]?.id ?? "", subtopic: pickTree[0]?.subtopics[0]?.id ?? "" };
    const area = pickTree.find((a) => a.id === here.area);
    const sub = area?.subtopics.find((s) => s.id === here.subtopic);
    const areaSel = el("select", { id: "area", name: "area" }, ...pickTree.map((a) => el("option", { value: a.id }, label(areaLabelKey(a.id), a.id))));
    areaSel.value = here.area;
    const subSel = el("select", { id: "subtopic", name: "subtopic" }, ...(area?.subtopics ?? []).map((s) => el("option", { value: s.id }, label(subtopicLabelKey(here.area, s.id), s.id))));
    subSel.value = here.subtopic;
    const byId = new Map(deps.generators.map((g) => [g.id, g]));
    const genSel = el("select", { id: "gen", name: "generator" }, ...(sub?.generators ?? []).map((id) => el("option", { value: id }, byId.has(id) ? generatorName(byId.get(id)!) : id)));
    genSel.value = state.generator;
    // Levels and answer types are those of the exercise shown: from 1 to 5 levels, and the formats it supports.
    const def = defOf(state.generator);
    const levelSel = el("select", { id: "level", name: "level" }, ...(def ? levelsOf(def) : []).map((l) => el("option", { value: String(l) }, t(levelLabelKey(def!.levels, l)))));
    levelSel.value = String(state.level);
    levelSel.disabled = (def?.levels ?? 1) < 2;
    const formatSel = el("select", { id: "format", name: "format" }, ...(def?.formats ?? []).map((f) => el("option", { value: f }, t(formatLabelKey(f)))));
    formatSel.value = state.format;
    formatSel.disabled = (def?.formats.length ?? 1) < 2;
    const seedIn = el("input", { id: "seed", name: "seed", type: "text", inputmode: "text", autocomplete: "off", spellcheck: "false", maxlength: String(MAX_SEED_LENGTH), "aria-describedby": "seed-error" });
    seedIn.value = state.seed;
    const seedErr = el("p", { id: "seed-error", class: "field-error", role: "alert" });
    seedErr.hidden = true;

    const form = el(
      "form",
      { class: "controls", "aria-label": t("ui.settings") },
      el(
        "div",
        { class: "picker" },
        el("div", { class: "field" }, el("label", { for: "area" }, t("ui.area")), areaSel),
        el("div", { class: "field" }, el("label", { for: "subtopic" }, t("ui.subtopic")), subSel),
        el("div", { class: "field" }, el("label", { for: "gen" }, t("ui.generator")), genSel),
      ),
      el("div", { class: "field" }, el("label", { for: "level" }, t("ui.level")), levelSel),
      el("div", { class: "field" }, el("label", { for: "format" }, t("ui.format")), formatSel),
      el("div", { class: "field" }, el("label", { for: "seed" }, t("ui.seed")), seedIn),
      seedErr,
      el("div", { class: "actions" }, el("button", { type: "submit", class: "primary" }, t("ui.show")), el("button", { type: "button", class: "next" }, t("ui.next"))),
    );

    /**
     * A state for `generator` that keeps the chosen level where that exercise has it. Another exercise starts in its
     * default answer type, the one that fits it best; the same exercise keeps the chosen one.
     */
    const fitted = (generator: string, seed: string): PracticeState => {
      const info = defOf(generator);
      const format = generator === state.generator ? formatSel.value : null;
      const fit = info ? fitToGenerator(info, Number(levelSel.value), format) : { level: state.level, format: state.format };
      return { generator, ...fit, seed, locale: state.locale };
    };
    const read = (): PracticeState | null => {
      const seed = normalizeSeed(seedIn.value);
      if (seed === null) {
        seedErr.textContent = t("ui.seed.invalid", { max: MAX_SEED_LENGTH });
        seedErr.hidden = false;
        seedIn.setAttribute("aria-invalid", "true");
        seedIn.focus();
        return null;
      }
      return fitted(genSel.value, seed);
    };
    form.addEventListener("submit", (e) => {
      e.preventDefault();
      const s = read();
      if (s) setState(s);
    });
    // Changing a select applies at once; the seed applies on submit so typing does not regenerate per keystroke.
    for (const sel of [genSel, levelSel, formatSel]) sel.addEventListener("change", () => form.requestSubmit());
    // A new area or subtopic jumps to its first exercise. It applies even if the seed field is invalid (keeping
    // the current seed), so the three pickers never disagree with what is shown.
    const jump = (id: string | null) => {
      if (id !== null) setState(fitted(id, typedSeed()));
    };
    areaSel.addEventListener("change", () => jump(firstGenerator(pickTree, areaSel.value)));
    subSel.addEventListener("change", () => jump(firstGenerator(pickTree, areaSel.value, subSel.value)));
    form.querySelector("button.next")!.addEventListener("click", () => {
      const s = read();
      if (!s) return;
      let seed = nextSeed(deps.random);
      for (let i = 0; seed === s.seed && i < 10; i++) seed = nextSeed(deps.random);
      setState({ ...s, seed });
    });
    return form;
  }

  function exercise(): HTMLElement {
    const section = el("section", { class: "exercise" });
    const def = defOf(state.generator);
    try {
      if (!def) throw new Error(`unknown generator ${state.generator}`);
      inst = generate(def, { seed: state.seed, level: state.level, format: state.format });
    } catch (e) {
      inst = null;
      section.append(el("p", { class: "error", role: "alert" }, t("ui.error", { message: (e as Error).message })));
      return section;
    }
    const it = inst;
    section.dataset.format = it.format;

    // Only English must be complete. If this exercise has text the chosen language lacks, that text shows in
    // English (the catalog falls back per key), and a short note says so.
    if (messageRefs(it).some((r) => !catalog.has(r.key, state.locale)))
      section.append(el("p", { class: "lang-notice", role: "note" }, t("ui.untranslated")));
    section.append(el("p", { class: "prompt" }, t(it.prompt.key, it.prompt.params)));
    if (it.math !== undefined) section.append(el("p", { class: "eq" }, mathOrText(it.math, it.math)));
    if (it.figure) {
      const fig = el("figure", { class: "figure" });
      fig.innerHTML = renderSvg(it.figure, { title: catalog.t(it.figure.alt, state.locale), t: (m) => catalog.t(m, state.locale) });
      section.append(fig);
    }
    if (it.format !== "choice") section.append(el("p", { class: "directive" }, t(`ui.directive.${it.format}`)));

    const feedback = el("div", { class: "feedback", "aria-live": "polite" });
    const solution = el("div", { class: "solution" });
    solution.hidden = true;
    const showSolution = el("button", { type: "button", class: "show-solution" }, t("ui.showSolution"));
    showSolution.hidden = true;
    showSolution.addEventListener("click", () => revealSolution());

    const plain = (c: Choice) => choiceText(c, catalog, state.locale);
    const shown = (c: Choice) => mathOrText(plain(c), c.math);

    /** Show the verdict, any notes and hint; on a right answer lock the controls and reveal the solution. */
    function report(f: Feedback, retryKey: string, lock: () => void, extra: Node[] = []) {
      feedback.className = `feedback ${f.correct ? "ok" : "ko"}`;
      feedback.replaceChildren(el("p", { class: "verdict" }, t(f.correct ? "ui.feedback.correct" : "ui.feedback.incorrect")));
      if (f.correct) {
        lock();
        revealSolution();
        return;
      }
      feedback.append(...extra);
      if (f.hint) feedback.append(el("p", { class: "hint" }, el("strong", {}, `${t("ui.hint")}: `), catalog.t(f.hint, state.locale)));
      feedback.append(el("p", { class: "retry" }, t(retryKey)));
      showSolution.hidden = false;
    }

    const checkButton = () => el("button", { type: "submit", class: "primary check" }, t("ui.check"));

    switch (it.format) {
      case "choice": {
        const list = el("div", { class: "choices", role: "group", "aria-label": t("ui.choices") });
        const buttons = choicesFor(it).map((c, k) => {
          const b = el("button", { type: "button", class: "choice", "data-index": String(k), "aria-pressed": "false" }, el("span", { class: "letter", "aria-hidden": "true" }, `${optionLetter(k)})`), el("span", { class: "text" }, shown(c)));
          b.addEventListener("click", () => {
            const f = feedbackFor(it, c);
            b.setAttribute("aria-pressed", "true");
            b.classList.add(f.correct ? "is-correct" : "is-wrong");
            if (!f.correct) b.disabled = true;
            report(f, "ui.tryAgain", () => {
              for (const other of buttons) other.disabled = true;
            });
          });
          return b;
        });
        list.append(...buttons);
        section.append(list);
        break;
      }

      case "true-false": {
        const claim = trueFalseClaim(it);
        section.append(el("p", { class: "claim" }, el("span", { class: "claim-label" }, `${t("ui.claim")}: `), el("strong", {}, shown(claim))));
        const list = el("div", { class: "choices tf", role: "group", "aria-label": t("ui.directive.true-false") });
        const buttons = [true, false].map((value) => {
          const b = el("button", { type: "button", class: "choice", "data-value": String(value), "aria-pressed": "false" }, el("span", { class: "text" }, t(value ? "ui.true" : "ui.false")));
          b.addEventListener("click", () => {
            const f = trueFalseFeedback(it, value);
            b.setAttribute("aria-pressed", "true");
            b.classList.add(f.correct ? "is-correct" : "is-wrong");
            if (!f.correct) b.disabled = true;
            report(f, "ui.retry.tf", () => {
              for (const other of buttons) other.disabled = true;
            });
          });
          return b;
        });
        list.append(...buttons);
        section.append(list);
        break;
      }

      case "open": {
        const a = it.answer;
        const parts = a.kind === "multi" ? a.parts.map((p) => ({ label: catalog.t(p.label, state.locale), numeric: p.answer.kind === "rational" })) : [{ label: t("ui.yourAnswer"), numeric: a.kind === "rational" }];
        const inputs = parts.map((_, k) => el("input", { id: `answer-${k}`, name: `answer-${k}`, type: "text", class: "answer-input", autocomplete: "off", autocapitalize: "off", spellcheck: "false", "aria-describedby": "open-help" }));
        const button = checkButton();
        const form = el(
          "form",
          { class: "open-answer", novalidate: "" },
          ...parts.map((p, k) => el("div", { class: "field" }, el("label", { for: `answer-${k}` }, p.label), inputs[k]!)),
          el("p", { id: "open-help", class: "help" }, parts.some((p) => p.numeric) ? t("ui.open.help") : ""),
          el("div", { class: "actions" }, button),
        );
        form.addEventListener("submit", (e) => {
          e.preventDefault();
          const f = openFeedback(it, inputs.map((i) => i.value), state.locale);
          inputs.forEach((input, k) => {
            const bad = f.wrong?.includes(k) ?? false;
            input.classList.toggle("is-wrong", bad);
            if (bad) input.setAttribute("aria-invalid", "true");
            else input.removeAttribute("aria-invalid");
          });
          const notes = (f.notes ?? []).flatMap((n, k) => (n ? [el("p", { class: "note" }, parts.length > 1 ? `${parts[k]!.label}: ${t(`ui.note.${n}`)}` : t(`ui.note.${n}`))] : []));
          report(f, "ui.retry.open", () => {
            for (const input of inputs) {
              input.readOnly = true;
              input.classList.add("is-correct");
            }
            button.disabled = true;
          }, notes);
          if (!f.correct) inputs[f.wrong?.[0] ?? 0]?.focus();
        });
        section.append(form);
        break;
      }

      case "multi-select": {
        const a = it.answer;
        if (a.kind !== "select") break;
        const boxes = a.options.map((_, k) => el("input", { type: "checkbox", id: `option-${k}`, name: "option", value: String(k) }));
        const rows = a.options.map((o, k) => {
          const c = itemChoice(o);
          return el("li", { class: "option", "data-text": plain(c) }, boxes[k]!, el("label", { for: `option-${k}` }, el("span", { class: "letter", "aria-hidden": "true" }, `${optionLetter(k)})`), el("span", { class: "text" }, shown(c))));
        });
        const button = checkButton();
        const form = el("form", { class: "select-answer", novalidate: "" }, el("fieldset", {}, el("legend", { class: "visually-hidden" }, t("ui.directive.multi-select")), el("ul", { class: "options" }, ...rows)), el("div", { class: "actions" }, button));
        form.addEventListener("submit", (e) => {
          e.preventDefault();
          const ticked = boxes.flatMap((b, k) => (b.checked ? [k] : []));
          const f = selectFeedback(it, ticked);
          rows.forEach((r, k) => r.classList.toggle("is-wrong", f.wrong?.includes(k) ?? false));
          const extra = f.missed?.length ? [el("p", { class: "note" }, t("ui.retry.missed", { n: f.missed.length }))] : [];
          report(f, "ui.retry.marked", () => {
            for (const b of boxes) b.disabled = true;
            rows.forEach((r, k) => r.classList.toggle("is-correct", a.options[k]!.correct));
            button.disabled = true;
          }, extra);
        });
        section.append(form);
        break;
      }

      case "order": {
        const a = it.answer;
        if (a.kind !== "order") break;
        let seq = a.items.map((_, k) => k);
        let locked = false;
        const list = el("ol", { class: "order-list", "aria-label": t("ui.order.list") });
        const button = checkButton();
        const draw = (focus?: string) => {
          list.replaceChildren(
            ...seq.map((k, pos) => {
              const c = itemChoice(a.items[k]!);
              const name = plain(c);
              const up = el("button", { type: "button", class: "icon", id: `order-${k}-up`, "aria-label": t("ui.order.up", { item: name }), title: t("ui.order.up", { item: name }) }, "↑");
              const down = el("button", { type: "button", class: "icon", id: `order-${k}-down`, "aria-label": t("ui.order.down", { item: name }), title: t("ui.order.down", { item: name }) }, "↓");
              up.disabled = locked || pos === 0;
              down.disabled = locked || pos === seq.length - 1;
              const move = (by: -1 | 1) => {
                const next = [...seq];
                [next[pos], next[pos + by]] = [next[pos + by]!, next[pos]!];
                seq = next;
                for (const x of list.querySelectorAll(".is-wrong")) x.classList.remove("is-wrong");
                // Keep focus on the moved item; at the top or bottom, on its other arrow.
                const to = pos + by;
                draw(`order-${k}-${(by < 0 && to === 0) || (by > 0 && to < seq.length - 1) ? "down" : "up"}`);
              };
              up.addEventListener("click", () => move(-1));
              down.addEventListener("click", () => move(1));
              return el("li", { class: "order-item", "data-text": name, "data-index": String(k) }, el("span", { class: "text" }, shown(c)), el("span", { class: "row-buttons" }, up, down));
            }),
          );
          if (focus) list.querySelector<HTMLElement>(`#${focus}`)?.focus();
        };
        draw();
        const form = el("form", { class: "order-answer", novalidate: "" }, list, el("div", { class: "actions" }, button));
        form.addEventListener("submit", (e) => {
          e.preventDefault();
          const f = orderFeedback(it, seq);
          const items = [...list.children];
          items.forEach((li, pos) => li.classList.toggle("is-wrong", f.wrong?.includes(pos) ?? false));
          report(f, "ui.retry.marked", () => {
            locked = true;
            draw();
            for (const li of list.children) li.classList.add("is-correct");
            button.disabled = true;
          });
        });
        section.append(form);
        break;
      }

      case "match": {
        const a = it.answer;
        if (a.kind !== "match") break;
        const selects = a.left.map((x, i) => {
          const s = el("select", { id: `match-${i}`, name: `match-${i}`, "aria-label": t("ui.match.for", { item: plain(itemChoice(x)) }) }, el("option", { value: "" }, t("ui.match.none")), ...a.right.map((_, k) => el("option", { value: String(k) }, optionLetter(k))));
          s.addEventListener("change", () => s.closest("li")?.classList.remove("is-wrong"));
          return s;
        });
        const left = el("ol", { class: "match-left" }, ...a.left.map((x, i) => el("li", { "data-text": plain(itemChoice(x)) }, el("span", { class: "text" }, shown(itemChoice(x))), selects[i]!)));
        const right = el("ol", { class: "match-right", type: "a" }, ...a.right.map((x, k) => el("li", { "data-text": plain(itemChoice(x)), "data-letter": optionLetter(k) }, shown(itemChoice(x)))));
        const button = checkButton();
        const form = el("form", { class: "match-answer", novalidate: "" }, el("div", { class: "match-columns" }, left, right), el("div", { class: "actions" }, button));
        form.addEventListener("submit", (e) => {
          e.preventDefault();
          const f = matchFeedback(it, selects.map((s) => (s.value === "" ? null : Number(s.value))));
          [...left.children].forEach((li, i) => li.classList.toggle("is-wrong", f.wrong?.includes(i) ?? false));
          report(f, "ui.retry.marked", () => {
            for (const s of selects) s.disabled = true;
            for (const li of left.children) li.classList.add("is-correct");
            button.disabled = true;
          });
        });
        section.append(form);
        break;
      }
    }

    function revealSolution() {
      showSolution.hidden = true;
      if (!solution.hidden) return;
      solution.replaceChildren(
        el("h2", {}, t("ui.solution")),
        el("ol", {}, ...it.solution.map((s) => el("li", {}, catalog.t(s.message, state.locale), ...(s.math !== undefined ? [" ", mathOrText(s.math, s.math)] : [])))),
        answerLine(it),
      );
      solution.hidden = false;
    }

    section.append(feedback, showSolution, solution);
    return section;
  }

  /**
   * "Answer: …" under the worked solution. Each value sits in its own `.answer-value` (the browser checks read
   * them); several values are listed one per line.
   */
  function answerLine(it: ExerciseInstance): HTMLElement {
    const a = it.answer;
    const value = (x: Item) => el("span", { class: "answer-value" }, catalog.display(x, state.locale));
    const list = (rows: (Node | string)[][]) => el("ul", { class: "answer-parts" }, ...rows.map((r) => el("li", {}, ...r)));
    const [before, after] = t("ui.answer", { answer: "\u0000" }).split("\u0000") as [string, string];
    switch (a.kind) {
      case "multi":
        return el("div", { class: "answer" }, before.trim(), list(a.parts.map((p) => [`${catalog.t(p.label, state.locale)}: `, value(p.answer)])));
      case "select":
        return el("div", { class: "answer" }, before.trim(), list(a.options.filter((o) => o.correct).map((o) => [value(o)])));
      case "order":
        return el("div", { class: "answer" }, before.trim(), el("ol", { class: "answer-parts" }, ...a.order.map((k) => el("li", {}, value(a.items[k]!)))));
      case "match":
        return el("div", { class: "answer" }, before.trim(), list(a.left.map((l, i) => [el("span", { class: "answer-left" }, catalog.display(l, state.locale)), " → ", value(a.right[a.pairs[i]!]!)])));
      default:
        return el("p", { class: "answer" }, before, value(a), after);
    }
  }

  const handle: AppHandle = {
    getState: () => ({ ...state }),
    setState,
    current: () => inst,
    getView: () => view,
    getPlan: () => ({ ...plan, rows: plan.rows.map((r) => ({ ...r })) }),
    showExam(p) {
      plan = { ...p, rows: p.rows.map((r) => ({ ...r })) };
      view = "exam";
      rerender();
    },
    showPractice(s) {
      view = "practice";
      setState(s);
    },
    exam: () => examItems,
  };
  render();
  return handle;
}
