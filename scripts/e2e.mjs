// Browser check of the built web app (packages/render-web/dist), the same files GitHub Pages serves.
//
//   pnpm web:build && pnpm e2e
//
// It serves dist/ under /ExerciseMaker/ (the Pages sub-path), opens it in headless Chromium and:
//   - fails on any console error, uncaught exception, failed request, or request to another host
//     (the app must work offline: no CDN, no remote API);
//   - opens every exercise (or, with --scope, the changed ones) at every level in English and Spanish and checks that it renders
//     (prompt, at least two choices, KaTeX output where there is math, no unfilled {placeholders});
//   - answers each exercise by clicking choices until one is marked correct, then checks the solution;
//   - saves screenshots plus an HTML gallery and a Markdown summary into e2e-results/.
//
// Options: --dist <dir>  --out <dir>  --base </sub/path/>
//          --scope <file>  JSON from scripts/changed-generators.mjs: open only the exercises it lists under
//                          "check" (unless "all" is true); the report names the ones skipped as unchanged.
// Exit code 1 if any check fails.

import { createReadStream, existsSync, mkdirSync, readFileSync, rmSync, statSync, writeFileSync } from "node:fs";
import { createServer } from "node:http";
import { extname, join, normalize, resolve, sep } from "node:path";
import { chromium } from "playwright";

const arg = (name, fallback) => {
  const i = process.argv.indexOf(`--${name}`);
  return i > 0 && process.argv[i + 1] ? process.argv[i + 1] : fallback;
};
const dist = resolve(arg("dist", "packages/render-web/dist"));
const out = resolve(arg("out", "e2e-results"));
const base = `/${arg("base", "/ExerciseMaker/").replace(/^\/+|\/+$/g, "")}/`.replace(/^\/\/$/, "/");
const LOCALES = ["en", "es"];
const LEVELS = [0, 1, 2];
const DESKTOP = { width: 1280, height: 900 };
const MOBILE = { width: 390, height: 844 };
const scopeFile = arg("scope");
const scope = scopeFile ? JSON.parse(readFileSync(scopeFile, "utf8")) : { all: true, reason: "no --scope given", check: [], skipped: [] };

if (!existsSync(join(dist, "index.html"))) {
  console.error(`No build at ${dist}. Run "pnpm web:build" first.`);
  process.exit(2);
}
rmSync(out, { recursive: true, force: true });
mkdirSync(join(out, "screens"), { recursive: true });

// --- Static server that mimics GitHub Pages (files under a sub-path, 404 elsewhere). ---
const TYPES = { ".html": "text/html; charset=utf-8", ".js": "text/javascript", ".css": "text/css", ".svg": "image/svg+xml", ".png": "image/png", ".woff2": "font/woff2", ".woff": "font/woff", ".ttf": "font/ttf", ".json": "application/json", ".ico": "image/x-icon" };
const server = createServer((req, res) => {
  const path = decodeURIComponent(new URL(req.url ?? "/", "http://x").pathname);
  if (!path.startsWith(base)) return void res.writeHead(404).end();
  let file = normalize(join(dist, path.slice(base.length)));
  if (file !== dist && !file.startsWith(dist + sep)) return void res.writeHead(403).end();
  if (existsSync(file) && statSync(file).isDirectory()) file = join(file, "index.html");
  if (!existsSync(file)) return void res.writeHead(404).end();
  res.writeHead(200, { "content-type": TYPES[extname(file)] ?? "application/octet-stream" });
  createReadStream(file).pipe(res);
});
await new Promise((ok) => server.listen(0, "127.0.0.1", ok));
const origin = `http://127.0.0.1:${server.address().port}`;
const appUrl = `${origin}${base}`;

// --- Browser and problem collection. ---
const problems = [];
const fail = (where, what) => problems.push({ where, what });
const browser = await chromium.launch(process.env.PW_CHROMIUM_PATH ? { executablePath: process.env.PW_CHROMIUM_PATH } : {});

async function newPage(viewport, label) {
  const page = await browser.newPage({ viewport, reducedMotion: "reduce", colorScheme: "light" });
  // Nothing may leave the machine: block other hosts (and report them below) so a stray CDN link cannot pass.
  await page.route((u) => !u.href.startsWith(origin) && u.protocol !== "data:" && u.protocol !== "blob:", (r) => r.abort("blockedbyclient"));
  page.on("console", (m) => m.type() === "error" && fail(label(), `console error: ${m.text()}`));
  page.on("pageerror", (e) => fail(label(), `uncaught exception: ${e.message}`));
  page.on("requestfailed", (r) => fail(label(), `request failed: ${r.url()} (${r.failure()?.errorText})`));
  page.on("response", (r) => r.status() >= 400 && fail(label(), `HTTP ${r.status()}: ${r.url()}`));
  page.on("request", (r) => {
    const u = r.url();
    if (!u.startsWith(origin) && !u.startsWith("data:") && !u.startsWith("blob:")) fail(label(), `external request: ${u}`);
  });
  return page;
}

let where = "startup";
const page = await newPage(DESKTOP, () => where);
await page.goto(`${appUrl}#lang=en`);
await page.waitForSelector("section.exercise");

// Every exercise reachable through the Area > Topic > Exercise pickers.
const generators = await page.evaluate(() => {
  const pick = (sel, value) => {
    const s = document.querySelector(sel);
    s.value = value;
    s.dispatchEvent(new Event("change", { bubbles: true }));
  };
  const opts = (sel) => [...document.querySelectorAll(`${sel} option`)].map((o) => o.value);
  const ids = [];
  for (const area of opts("#area")) {
    pick("#area", area);
    for (const sub of opts("#subtopic")) {
      pick("#subtopic", sub);
      for (const g of opts("#gen")) ids.push({ area, sub, id: g });
    }
  }
  return ids;
});
if (generators.length === 0) fail("startup", "the exercise picker is empty");
const inPicker = new Set(generators.map((g) => g.id));
for (const id of scope.all ? [] : scope.check) if (!inPicker.has(id)) fail("startup", `exercise ${id} is missing from the pickers`);
const toCheck = scope.all ? generators : generators.filter((g) => scope.check.includes(g.id));
const skipped = scope.all ? [] : generators.filter((g) => !scope.check.includes(g.id)).map((g) => g.id);

/** Inspect the exercise on screen; returns a short description or pushes problems. */
async function inspect(label) {
  const info = await page.evaluate(() => {
    const section = document.querySelector("section.exercise");
    const clone = section?.cloneNode(true);
    for (const k of clone?.querySelectorAll(".katex, svg") ?? []) k.remove();
    return {
      error: section?.querySelector(".error")?.textContent ?? null,
      prompt: section?.querySelector(".prompt")?.textContent?.trim() ?? "",
      choices: section?.querySelectorAll("button.choice").length ?? 0,
      mathSlots: section?.querySelectorAll(".math").length ?? 0,
      katex: section?.querySelectorAll(".math .katex").length ?? 0,
      katexErrors: section?.querySelectorAll(".katex-error").length ?? 0,
      text: clone?.textContent ?? "",
      lang: document.documentElement.lang,
      langNotice: section?.querySelector(".lang-notice") !== null,
    };
  });
  if (info.error) fail(label, `generation error: ${info.error}`);
  if (!info.prompt) fail(label, "empty prompt");
  if (info.choices < 2) fail(label, `only ${info.choices} answer choice(s)`);
  if (info.katex < info.mathSlots) fail(label, `${info.mathSlots - info.katex} math slot(s) without KaTeX output`);
  if (info.katexErrors) fail(label, `${info.katexErrors} KaTeX parse error(s)`);
  // English is the complete source text, so the "shown in English" note must never appear in English.
  if (info.langNotice && info.lang === "en") fail(label, "untranslated-language note shown in English");
  const placeholder = info.text.match(/\{[A-Za-z_]\w*\}/);
  if (placeholder) fail(label, `unfilled placeholder ${placeholder[0]}`);
  return info;
}

/** Click choices in order until one is marked correct; check the worked solution appears. */
async function solve(label) {
  const n = await page.locator("button.choice").count();
  for (let k = 0; k < n; k++) {
    const b = page.locator(`button.choice[data-index="${k}"]`);
    if (await b.isDisabled()) continue;
    await b.click();
    if (await page.locator(".feedback.ok").count()) {
      const steps = await page.locator(".solution:not([hidden]) li").count();
      const answer = await page.locator(".solution:not([hidden]) .answer").count();
      if (!answer) fail(label, "correct answer chosen but no answer line in the solution");
      return { tries: k + 1, steps };
    }
    if (!(await page.locator(".feedback.ko").count())) fail(label, `choice ${k} gave no feedback`);
  }
  fail(label, "no choice was accepted as correct");
  return { tries: n, steps: 0 };
}

const rows = [];
const shots = [];
const slug = (s) => s.replace(/[^\w.-]+/g, "_");
for (const g of toCheck) {
  for (const locale of LOCALES) {
    for (const level of LEVELS) {
      where = `${g.id} · ${locale} · level ${level}`;
      await page.evaluate((h) => {
        location.hash = h;
      }, `g=${encodeURIComponent(g.id)}&l=${level}&s=e2e&lang=${locale}`);
      // hashchange is handled asynchronously: wait until the controls show the requested view.
      await page.waitForFunction(
        ([id, lvl, lang]) => document.querySelector("#gen")?.value === id && document.querySelector("#seed")?.value === "e2e" && document.querySelector("#level")?.value === lvl && document.documentElement.lang === lang,
        [g.id, String(level), locale],
      );
      const info = await inspect(where);
      const res = info.choices >= 2 ? await solve(where) : { tries: 0, steps: 0 };
      rows.push({ id: g.id, locale, level, prompt: info.prompt, ...res });
      if (level === 1) {
        const file = `screens/${slug(g.id)}.${locale}.png`;
        await page.locator("section.exercise").screenshot({ path: join(out, file) });
        shots.push({ file, caption: `${g.id} (${locale}, level 1, after answering)` });
      }
    }
  }
}

// Whole-page views as a visitor first sees them (fresh tab each), in each language, plus a phone-sized view.
const homeShots = [];
for (const [locale, viewport, kind] of [...LOCALES.map((l) => [l, DESKTOP, "desktop"]), ["es", MOBILE, "phone"]]) {
  const label = `home · ${locale} · ${kind}`;
  const p = await newPage(viewport, () => label);
  await p.goto(`${appUrl}#lang=${locale}`);
  await p.waitForSelector("section.exercise");
  const overflow = await p.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  if (overflow > 1) fail(label, `page scrolls sideways by ${overflow}px at ${viewport.width}px wide`);
  const file = `screens/home.${locale}.${kind}.png`;
  await p.screenshot({ path: join(out, file), fullPage: true });
  homeShots.push({ file, caption: `Home page, ${locale}, ${kind} ${viewport.width}px` });
  await p.close();
}
shots.unshift(...homeShots);

await browser.close();
server.close();

// --- Reports. ---
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
const ok = problems.length === 0;
const counted = `${toCheck.length} ${scope.all ? "" : "changed or new "}exercise${toCheck.length === 1 ? "" : "s"} × ${LOCALES.length} languages × ${LEVELS.length} levels (${rows.length} views)`;
const headline = ok ? `All browser checks passed: ${counted}.` : `${problems.length} browser check(s) failed (${counted}).`;
const scopeNote = scope.all
  ? `Every exercise was checked (${scope.reason}).`
  : `${skipped.length} unchanged exercise${skipped.length === 1 ? "" : "s"} not re-checked: same output as commit ${String(scope.base).slice(0, 7)}, where ${skipped.length === 1 ? "it was" : "they were"} checked (${scope.reason}).`;
const sha = process.env.GITHUB_SHA ? ` · commit ${process.env.GITHUB_SHA.slice(0, 7)}` : "";

writeFileSync(join(out, "results.json"), JSON.stringify({ ok, problems, rows, scope: { ...scope, skipped } }, null, 2));
writeFileSync(
  join(out, "summary.md"),
  `${[
    `### ${ok ? "✅" : "❌"} ${headline}`,
    "",
    scopeNote,
    ...(skipped.length ? ["", `<details><summary>Not re-checked (${skipped.length})</summary>`, "", skipped.join(", "), "", "</details>"] : []),
    "",
    ...problems.map((p) => `- **${p.where}**: ${p.what}`),
  ].join("\n")}\n`,
);
writeFileSync(
  join(out, "index.html"),
  `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>Browser checks</title><style>
:root{color-scheme:light dark;--fg:#1b1b1f;--bg:#fafafa;--muted:#5f6368;--line:#d9d9de;--ok:#1a7f37;--ko:#c62828}
@media (prefers-color-scheme:dark){:root{--fg:#e8e8ec;--bg:#17171a;--muted:#a0a0a8;--line:#3a3a40;--ok:#4ac26b;--ko:#ff7b72}}
body{font:15px/1.5 system-ui,sans-serif;color:var(--fg);background:var(--bg);margin:0 auto;max-width:1100px;padding:16px}
h1{font-size:1.4rem}.ok{color:var(--ok)}.ko{color:var(--ko)}small{color:var(--muted)}
table{border-collapse:collapse;width:100%;font-size:.85rem;display:block;overflow-x:auto}td,th{border-bottom:1px solid var(--line);padding:4px 8px;text-align:left;vertical-align:top}
.grid{display:grid;align-items:start;grid-template-columns:repeat(auto-fill,minmax(320px,1fr));gap:16px}figure{margin:0}
img{max-width:100%;border:1px solid var(--line);border-radius:6px;background:#fff}figcaption{font-size:.85rem;color:var(--muted)}
</style></head><body>
<h1 class="${ok ? "ok" : "ko"}">${esc(headline)}</h1>
<p><small>Generated ${new Date().toISOString()}${esc(sha)} · <a href="../">open the app</a></small></p>
<p>${esc(scopeNote)}</p>${skipped.length ? `<details><summary>Not re-checked (${skipped.length})</summary><p>${skipped.map(esc).join(", ")}</p></details>` : ""}
${ok ? "" : `<h2>Problems</h2><ul>${problems.map((p) => `<li><b>${esc(p.where)}</b>: ${esc(p.what)}</li>`).join("")}</ul>`}
<h2>Screenshots</h2><div class="grid">${shots.map((s) => `<figure><a href="${s.file}"><img src="${s.file}" alt="${esc(s.caption)}" loading="lazy"></a><figcaption>${esc(s.caption)}</figcaption></figure>`).join("")}</div>
<h2>Every view</h2><table><tr><th>Exercise</th><th>Lang</th><th>Level</th><th>Prompt</th><th>Clicks to correct</th><th>Solution steps</th></tr>
${rows.map((r) => `<tr><td>${esc(r.id)}</td><td>${r.locale}</td><td>${r.level}</td><td><a href="../#${esc(new URLSearchParams({ g: r.id, l: String(r.level), s: "e2e", lang: r.locale }).toString())}">${esc(r.prompt)}</a></td><td>${r.tries}</td><td>${r.steps}</td></tr>`).join("")}</table>
</body></html>`,
);

console.log(headline);
console.log(scopeNote);
for (const p of problems) console.log(`  - ${p.where}: ${p.what}`);
console.log(`Report: ${join(out, "index.html")}`);
process.exit(ok ? 0 : 1);
