/// <reference types="vite/client" />
import katex from "katex";
import "katex/dist/katex.min.css";
import "./styles.css";
import { emptyPlan, isExamHash, parsePlan, serializePlan } from "../exam-plan.js";
import { parseState, serializeState } from "../practice.js";
import { SHEET_CSS } from "../sheet.js";
import { mount, type AppHandle } from "./mount.js";
import { buildCatalog, defaultState, generators, locales, taxonomy } from "./setup.js";

// The exam sheet's styles come from the same string the standalone HTML export uses.
document.head.append(Object.assign(document.createElement("style"), { textContent: SHEET_CSS }));

const root = document.getElementById("app");
if (!root) throw new Error("#app missing from index.html");

const constraints = { generators: generators.map((g) => g.id), locales };
const fallback = defaultState(navigator.languages ?? [navigator.language]);
const initial = parseState(location.hash, fallback, constraints);
const planConstraints = { generators: constraints.generators };

/** The hash for what is on screen: the practice exercise, or the exam plan. */
const hashFor = (a: AppHandle) => (a.getView() === "exam" ? serializePlan(a.getPlan(), a.getState().locale) : serializeState(a.getState()));

const app = mount(
  root,
  {
    generators,
    taxonomy,
    catalog: buildCatalog(),
    locales,
    renderMath: (latex) => katex.renderToString(latex, { throwOnError: false, output: "htmlAndMathml" }),
    onChange: (a) => history.replaceState(null, "", hashFor(a)),
  },
  initial,
  isExamHash(location.hash) ? { view: "exam", plan: parsePlan(location.hash, emptyPlan(), planConstraints) } : {},
);
history.replaceState(null, "", hashFor(app));

// A pasted or edited link (hash change) loads that exercise or exam.
window.addEventListener("hashchange", () => {
  if (location.hash === hashFor(app)) return;
  const s = parseState(location.hash, app.getState(), constraints);
  if (isExamHash(location.hash)) {
    if (s.locale !== app.getState().locale) app.setState({ ...app.getState(), locale: s.locale });
    app.showExam(parsePlan(location.hash, app.getPlan(), planConstraints));
  } else app.showPractice(s);
});
