import { generate, LEVELS, localizeLatexDecimals, messageRefs } from "@exammaker/core";
import type { ExerciseDefinition, ExerciseInstance, MessageRef, TaxonomyArea } from "@exammaker/core";
import { renderSvg } from "@exammaker/figures";
import type { Catalog } from "@exammaker/i18n";
import { answerText, choicesFor, choiceText, type Choice } from "../choices.js";
import { feedbackFor, MAX_SEED_LENGTH, nextSeed, normalizeSeed, type PracticeState } from "../practice.js";
import { areaLabelKey, browseTree, firstGenerator, locate, subtopicLabelKey } from "../taxonomy.js";
import { downloadFile, el } from "./dom.js";
import { DEFAULT_PICK_COUNT, examView, type ExamPick } from "./exam-view.js";
import { emptyPlan, type ExamPlan } from "../exam-plan.js";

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
  let state = { ...initial };
  let inst: ExerciseInstance | null = null;
  let view: View = opts.view ?? "practice";
  let plan: ExamPlan = opts.plan ?? emptyPlan();
  let examItems: ExerciseInstance[] | null = [];
  const pick: ExamPick = { generator: initial.generator, level: initial.level, count: DEFAULT_PICK_COUNT };
  const { catalog } = deps;
  const t = (key: string, params?: MessageRef["params"]) => catalog.t(params ? { key, params } : { key }, state.locale);
  const generatorName = (def: ExerciseDefinition) => {
    const key = `ui.generatorName.${def.id}`;
    return catalog.has(key, state.locale) || catalog.has(key) ? t(key) : def.description;
  };
  const tree = browseTree(deps.taxonomy ?? [], deps.generators.map((g) => g.id));
  const label = (key: string, fallback: string) => (catalog.has(key, state.locale) || catalog.has(key) ? t(key) : fallback);
  const mathOrText = (text: string, latex?: string): Node => {
    if (latex === undefined) return document.createTextNode(text);
    const span = el("span", { class: "math" });
    span.innerHTML = deps.renderMath(localizeLatexDecimals(latex, state.locale));
    return span;
  };

  function setState(next: PracticeState) {
    state = { ...next };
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
    if (view === "practice") {
      document.title = t("ui.title");
      root.replaceChildren(header(), viewSwitch(), controls(), exercise());
      return;
    }
    const exam = examView({
      generators: deps.generators,
      tree,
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
    root.replaceChildren(header(), viewSwitch(), ...exam);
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
            Object.assign(pick, { generator: state.generator, level: state.level });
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

  function controls(): HTMLElement {
    // Cascading pickers derived from the current generator: Area > Subtopic > Exercise.
    const here = locate(tree, state.generator) ?? { area: tree[0]?.id ?? "", subtopic: tree[0]?.subtopics[0]?.id ?? "" };
    const area = tree.find((a) => a.id === here.area);
    const sub = area?.subtopics.find((s) => s.id === here.subtopic);
    const areaSel = el("select", { id: "area", name: "area" }, ...tree.map((a) => el("option", { value: a.id }, label(areaLabelKey(a.id), a.id))));
    areaSel.value = here.area;
    const subSel = el("select", { id: "subtopic", name: "subtopic" }, ...(area?.subtopics ?? []).map((s) => el("option", { value: s.id }, label(subtopicLabelKey(here.area, s.id), s.id))));
    subSel.value = here.subtopic;
    const byId = new Map(deps.generators.map((g) => [g.id, g]));
    const genSel = el("select", { id: "gen", name: "generator" }, ...(sub?.generators ?? []).map((id) => el("option", { value: id }, byId.has(id) ? generatorName(byId.get(id)!) : id)));
    genSel.value = state.generator;
    const levelSel = el("select", { id: "level", name: "level" }, ...LEVELS.map((l) => el("option", { value: String(l) }, t(`ui.level.${l}`))));
    levelSel.value = String(state.level);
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
      el("div", { class: "field" }, el("label", { for: "seed" }, t("ui.seed")), seedIn),
      seedErr,
      el("div", { class: "actions" }, el("button", { type: "submit", class: "primary" }, t("ui.show")), el("button", { type: "button", class: "next" }, t("ui.next"))),
    );

    const read = (): PracticeState | null => {
      const seed = normalizeSeed(seedIn.value);
      if (seed === null) {
        seedErr.textContent = t("ui.seed.invalid", { max: MAX_SEED_LENGTH });
        seedErr.hidden = false;
        seedIn.setAttribute("aria-invalid", "true");
        seedIn.focus();
        return null;
      }
      return { generator: genSel.value, level: Number(levelSel.value) as PracticeState["level"], seed, locale: state.locale };
    };
    form.addEventListener("submit", (e) => {
      e.preventDefault();
      const s = read();
      if (s) setState(s);
    });
    // Changing a select applies at once; the seed applies on submit so typing does not regenerate per keystroke.
    for (const sel of [genSel, levelSel]) sel.addEventListener("change", () => form.requestSubmit());
    // A new area or subtopic jumps to its first exercise. It applies even if the seed field is invalid (keeping
    // the current seed), so the three pickers never disagree with what is shown.
    const jump = (id: string | null) => {
      if (id !== null) setState({ ...state, generator: id, level: Number(levelSel.value) as PracticeState["level"], seed: typedSeed() });
    };
    areaSel.addEventListener("change", () => jump(firstGenerator(tree, areaSel.value)));
    subSel.addEventListener("change", () => jump(firstGenerator(tree, areaSel.value, subSel.value)));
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
    const def = deps.generators.find((g) => g.id === state.generator);
    try {
      if (!def) throw new Error(`unknown generator ${state.generator}`);
      inst = generate(def, { seed: state.seed, level: state.level });
    } catch (e) {
      inst = null;
      section.append(el("p", { class: "error", role: "alert" }, t("ui.error", { message: (e as Error).message })));
      return section;
    }
    const it = inst;

    // Only English must be complete. If this exercise has text the chosen language lacks, that text shows in
    // English (the catalog falls back per key), and a short note says so.
    if (messageRefs(it).some((r) => !catalog.has(r.key, state.locale)))
      section.append(el("p", { class: "lang-notice", role: "note" }, t("ui.untranslated")));
    section.append(el("p", { class: "prompt" }, t(it.prompt.key, it.prompt.params)));
    if (it.math !== undefined) section.append(el("p", { class: "eq" }, mathOrText(it.math, it.math)));
    if (it.figure) {
      const fig = el("figure", { class: "figure" });
      fig.innerHTML = renderSvg(it.figure, { title: catalog.t(it.figure.alt, state.locale) });
      section.append(fig);
    }

    const feedback = el("div", { class: "feedback", "aria-live": "polite" });
    const solution = el("div", { class: "solution" });
    solution.hidden = true;
    const showSolution = el("button", { type: "button", class: "show-solution" }, t("ui.showSolution"));
    showSolution.hidden = true;
    showSolution.addEventListener("click", () => revealSolution());

    const list = el("div", { class: "choices", role: "group", "aria-label": t("ui.choices") });
    const choices = choicesFor(it);
    const buttons = choices.map((c, k) => {
      const b = el("button", { type: "button", class: "choice", "data-index": String(k), "aria-pressed": "false" }, el("span", { class: "letter", "aria-hidden": "true" }, `${String.fromCharCode(97 + k)})`), el("span", { class: "text" }, mathOrText(choiceText(c, catalog, state.locale), c.math)));
      b.addEventListener("click", () => choose(c, b));
      return b;
    });
    list.append(...buttons);

    function choose(c: Choice, b: HTMLButtonElement) {
      const f = feedbackFor(it, c);
      b.setAttribute("aria-pressed", "true");
      b.classList.add(f.correct ? "is-correct" : "is-wrong");
      feedback.className = `feedback ${f.correct ? "ok" : "ko"}`;
      feedback.replaceChildren(el("p", { class: "verdict" }, t(f.correct ? "ui.feedback.correct" : "ui.feedback.incorrect")));
      if (f.correct) {
        for (const other of buttons) other.disabled = true;
        revealSolution();
        return;
      }
      b.disabled = true;
      if (f.hint) feedback.append(el("p", { class: "hint" }, el("strong", {}, `${t("ui.hint")}: `), catalog.t(f.hint, state.locale)));
      feedback.append(el("p", { class: "retry" }, t("ui.tryAgain")));
      showSolution.hidden = false;
    }

    function revealSolution() {
      showSolution.hidden = true;
      if (!solution.hidden) return;
      const shown = answerText(it.answer, catalog, state.locale);
      solution.replaceChildren(
        el("h2", {}, t("ui.solution")),
        el("ol", {}, ...it.solution.map((s) => el("li", {}, catalog.t(s.message, state.locale), ...(s.math !== undefined ? [" ", mathOrText(s.math, s.math)] : [])))),
        el("p", { class: "answer" }, t("ui.answer", { answer: shown })),
      );
      solution.hidden = false;
    }

    section.append(list, feedback, showSolution, solution);
    return section;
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
