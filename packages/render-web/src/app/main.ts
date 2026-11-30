/// <reference types="vite/client" />
import katex from "katex";
import "katex/dist/katex.min.css";
import "./styles.css";
import { parseState, serializeState } from "../practice.js";
import { mount } from "./mount.js";
import { buildCatalog, defaultState, generators, locales, taxonomy } from "./setup.js";

const root = document.getElementById("app");
if (!root) throw new Error("#app missing from index.html");

const constraints = { generators: generators.map((g) => g.id), locales };
const fallback = defaultState(navigator.languages ?? [navigator.language]);
const initial = parseState(location.hash, fallback, constraints);

const app = mount(
  root,
  {
    generators,
    taxonomy,
    catalog: buildCatalog(),
    locales,
    renderMath: (latex) => katex.renderToString(latex, { throwOnError: false, output: "htmlAndMathml" }),
    onStateChange: (s) => history.replaceState(null, "", serializeState(s)),
  },
  initial,
);
history.replaceState(null, "", serializeState(initial));

// A pasted or edited link (hash change) loads that exercise.
window.addEventListener("hashchange", () => {
  const s = parseState(location.hash, app.getState(), constraints);
  if (serializeState(s) !== serializeState(app.getState())) app.setState(s);
});
