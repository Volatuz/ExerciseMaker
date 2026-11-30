import { generate, LEVELS } from "@exammaker/core";
import type { ExerciseDefinition, ExerciseInstance, MessageRef } from "@exammaker/core";
import { renderSvg } from "@exammaker/figures";
import type { Catalog } from "@exammaker/i18n";
import { choicesFor, type Choice } from "../choices.js";
import { feedbackFor, MAX_SEED_LENGTH, nextSeed, normalizeSeed, type PracticeState } from "../practice.js";

export interface AppDeps {
  generators: readonly ExerciseDefinition[];
  /** Catalog holding both the pack messages and the UI messages (ui.*). */
  catalog: Catalog;
  locales: readonly string[];
  /** LaTeX to trusted HTML (KaTeX in the app; a stub in tests). */
  renderMath: (latex: string) => string;
  /** Called whenever the state changes, e.g. to update the URL hash. */
  onStateChange?: (s: PracticeState) => void;
  random?: () => number;
}

export interface AppHandle {
  getState(): PracticeState;
  setState(s: PracticeState): void;
  /** The exercise currently shown, or null if generation failed. */
  current(): ExerciseInstance | null;
}

type Attrs = Record<string, string>;

function el<K extends keyof HTMLElementTagNameMap>(tag: K, attrs: Attrs = {}, ...children: (Node | string)[]): HTMLElementTagNameMap[K] {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) e.setAttribute(k, v);
  e.append(...children);
  return e;
}

/** Mount the practice app into `root`. All text goes through textContent except KaTeX and figure SVG, which we generate. */
export function mount(root: HTMLElement, deps: AppDeps, initial: PracticeState): AppHandle {
  let state = { ...initial };
  let inst: ExerciseInstance | null = null;
  const { catalog } = deps;
  const t = (key: string, params?: MessageRef["params"]) => catalog.t(params ? { key, params } : { key }, state.locale);
  const generatorName = (def: ExerciseDefinition) => {
    const key = `ui.generatorName.${def.id}`;
    return catalog.has(key, state.locale) || catalog.has(key) ? t(key) : def.description;
  };
  const mathOrText = (text: string, latex?: string): Node => {
    if (latex === undefined) return document.createTextNode(text);
    const span = el("span", { class: "math" });
    span.innerHTML = deps.renderMath(latex);
    return span;
  };

  function setState(next: PracticeState) {
    state = { ...next };
    deps.onStateChange?.(state);
    render();
  }

  function render() {
    document.documentElement.lang = state.locale;
    root.replaceChildren(header(), controls(), exercise());
  }

  function header(): HTMLElement {
    return el("header", {}, el("h1", {}, t("ui.title")), el("p", { class: "tagline" }, t("ui.tagline")));
  }

  function controls(): HTMLElement {
    const genSel = el("select", { id: "gen", name: "generator" }, ...deps.generators.map((g) => el("option", { value: g.id }, generatorName(g))));
    genSel.value = state.generator;
    const levelSel = el("select", { id: "level", name: "level" }, ...LEVELS.map((l) => el("option", { value: String(l) }, t(`ui.level.${l}`))));
    levelSel.value = String(state.level);
    const langSel = el("select", { id: "lang", name: "locale" }, ...deps.locales.map((l) => el("option", { value: l, lang: l }, t(`ui.locale.${l}`))));
    langSel.value = state.locale;
    const seedIn = el("input", { id: "seed", name: "seed", type: "text", inputmode: "text", autocomplete: "off", spellcheck: "false", maxlength: String(MAX_SEED_LENGTH), "aria-describedby": "seed-error" });
    seedIn.value = state.seed;
    const seedErr = el("p", { id: "seed-error", class: "field-error", role: "alert" });
    seedErr.hidden = true;

    const form = el(
      "form",
      { class: "controls", "aria-label": t("ui.settings") },
      el("div", { class: "field field-wide" }, el("label", { for: "gen" }, t("ui.generator")), genSel),
      el("div", { class: "field" }, el("label", { for: "level" }, t("ui.level")), levelSel),
      el("div", { class: "field" }, el("label", { for: "seed" }, t("ui.seed")), seedIn),
      el("div", { class: "field" }, el("label", { for: "lang" }, t("ui.language")), langSel),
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
      return { generator: genSel.value, level: Number(levelSel.value) as PracticeState["level"], seed, locale: langSel.value };
    };
    form.addEventListener("submit", (e) => {
      e.preventDefault();
      const s = read();
      if (s) setState(s);
    });
    // Changing a select applies at once; the seed applies on submit so typing does not regenerate per keystroke.
    for (const sel of [genSel, levelSel, langSel]) sel.addEventListener("change", () => form.requestSubmit());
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
      const b = el("button", { type: "button", class: "choice", "data-index": String(k), "aria-pressed": "false" }, el("span", { class: "letter", "aria-hidden": "true" }, `${String.fromCharCode(97 + k)})`), el("span", { class: "text" }, mathOrText(c.text, c.math)));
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
      const answerText = it.answer.kind === "multi" ? it.answer.parts.map((p) => `${p.label}: ${p.answer.kind === "multi" ? "" : p.answer.display}`).join("; ") : it.answer.display;
      solution.replaceChildren(
        el("h2", {}, t("ui.solution")),
        el("ol", {}, ...it.solution.map((s) => el("li", {}, catalog.t(s.message, state.locale), ...(s.math !== undefined ? [" ", mathOrText(s.math, s.math)] : [])))),
        el("p", { class: "answer" }, t("ui.answer", { answer: answerText })),
      );
      solution.hidden = false;
    }

    section.append(list, feedback, showSolution, solution);
    return section;
  }

  render();
  return { getState: () => ({ ...state }), setState, current: () => inst };
}
