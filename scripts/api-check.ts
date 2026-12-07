// Checks the built `exammaker` package (packages/api/dist), the files npm and GitHub Pages would serve.
//
//   pnpm api:build && pnpm api:check                  the bundle gives exactly what the source gives, in Node
//   pnpm api:check --pack                             also packs it, installs the tarball in an empty folder and
//                                                     uses it from JavaScript and TypeScript, as a user would
//   pnpm api:check --browser <dir>                    also serves <dir> (made by packages/api/scripts/site.mjs) like
//                                                     GitHub Pages and uses it in headless Chromium: the example page
//                                                     and a dynamic import, offline (other hosts fail the check)
//
// Exit code 1 on any difference or error.
import { type ExecFileSyncOptions, execFileSync } from "node:child_process";
import { createReadStream, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, statSync, writeFileSync } from "node:fs";
import { createServer } from "node:http";
import type { AddressInfo } from "node:net";
import { tmpdir } from "node:os";
import { extname, join, normalize, resolve, sep } from "node:path";
import { pathToFileURL } from "node:url";
import { isDeepStrictEqual } from "node:util";
import * as source from "../packages/api/src/index.js";

type Api = typeof source;

const root = resolve(import.meta.dirname, "..");
const pkgDir = join(root, "packages", "api");
const bundlePath = join(pkgDir, "dist", "exammaker.js");
const args = process.argv.slice(2);
const browserDir = args.includes("--browser") ? args[args.indexOf("--browser") + 1] : undefined;
let failures = 0;

/**
 * Run a tool from PATH. On Windows pnpm and npm are .cmd scripts, which only start through a shell. When this script
 * runs as a pnpm script, pnpm itself is started through node from npm_execpath, which works everywhere.
 */
const win = process.platform === "win32";
function tool(name: "pnpm" | "npm" | "tar", args: string[], opts: ExecFileSyncOptions = {}): string {
  const execPath = process.env.npm_execpath;
  if (name === "pnpm" && execPath && /pnpm\.c?js$/.test(execPath)) return String(execFileSync(process.execPath, [execPath, ...args], { encoding: "utf8", ...opts }));
  return String(execFileSync(name, args, { encoding: "utf8", shell: win && name !== "tar", ...opts }));
}

function check(ok: boolean, what: string) {
  if (ok) return;
  failures++;
  console.error(`FAIL ${what}`);
}

/** The calls every copy of the API must answer identically: every generator at its easiest and hardest level. */
function sampleCalls(api: Api) {
  const out: Record<string, unknown> = { version: api.VERSION, locales: api.locales(), limits: api.LIMITS, packs: api.packs() };
  for (const locale of api.locales()) {
    const gens = api.list({ locale });
    out[`list.${locale}`] = gens;
    out[`stages.${locale}`] = api.stages({ locale });
    out[`skills.${locale}`] = api.skills({ locale });
    out[`curricula.${locale}`] = api.curricula({ locale });
    out[`list.filtered.${locale}`] = api.list({ locale, curriculum: "CO.MEN", grade: "6", stage: "primary", skill: "math.number" });
    for (const g of gens) {
      for (const level of new Set([0, g.levels - 1])) out[`${g.id}.${level}.${locale}`] = api.generate({ generator: g.id, level, seed: "bundle", count: 2, locale });
    }
    const examResult = api.exam({ items: "fractions.add-subtract_1_3,geometry.slope-two-points_0_2_open,integers.compare_2_2", seed: 9, locale, title: "Check" });
    out[`exam.${locale}`] = examResult;
  }
  try {
    api.generate({ generator: "nope" });
  } catch (e) {
    out.error = `${(e as Error).name}: ${(e as Error).message}`;
  }
  return out;
}

if (!existsSync(bundlePath)) {
  console.error('No build at packages/api/dist. Run "pnpm api:build" first.');
  process.exit(2);
}

// 1. Bundle against source, in Node.
const expected = JSON.parse(JSON.stringify(sampleCalls(source))) as Record<string, unknown>;
const bundle = (await import(pathToFileURL(bundlePath).href)) as Api;
const fromBundle = JSON.parse(JSON.stringify(sampleCalls(bundle))) as Record<string, unknown>;
for (const key of Object.keys(expected)) check(isDeepStrictEqual(expected[key], fromBundle[key]), `bundle differs from source in ${key}`);
check(Object.keys(fromBundle).length === Object.keys(expected).length, "bundle answers a different set of calls");
check(String(expected.error).startsWith("RangeError: exammaker: unknown generator"), `errors are RangeErrors that name the problem (got ${expected.error})`);
const types = readFileSync(join(pkgDir, "dist", "exammaker.d.ts"), "utf8");
check(!/from\s+["']@exammaker\//.test(types), "exammaker.d.ts still imports a workspace package");
for (const name of ["list", "generate", "exam", "locales", "stages", "skills", "curricula", "packs", "use"]) check(types.includes(`export declare function ${name}(`), `exammaker.d.ts declares ${name}()`);
if (!failures) console.log(`bundle: ${Object.keys(expected).length} calls identical to the source in Node`);

// 2. The npm tarball, installed and used as a user would.
if (args.includes("--pack")) {
  const work = mkdtempSync(join(tmpdir(), "exammaker-pack-"));
  try {
    tool("pnpm", ["pack", "--pack-destination", work], { cwd: pkgDir, stdio: "pipe" });
    const tarball = join(work, `exammaker-${source.VERSION}.tgz`);
    check(existsSync(tarball), `pnpm pack wrote exammaker-${source.VERSION}.tgz`);
    const listed = tool("tar", ["-tzf", tarball]).trim().split(/\r?\n/).map((f) => f.replace(/^package\//, "")).sort();
    const want = ["LICENSE", "LICENSE-CONTENT.md", "README.md", "dist/exammaker.d.ts", "dist/exammaker.js", "dist/exammaker.js.map", "package.json"];
    check(isDeepStrictEqual(listed, want), `the tarball holds exactly ${want.join(", ")} (got ${listed.join(", ")})`);
    const manifest = JSON.parse(tool("tar", ["-xzOf", tarball, "package/package.json"])) as Record<string, unknown>;
    check(manifest.dependencies === undefined, "the published package has no runtime dependencies");
    check(!JSON.stringify(manifest).includes("workspace:"), "the published package.json has no workspace: versions");

    const app = join(work, "app");
    mkdirSync(app, { recursive: true });
    writeFileSync(join(app, "package.json"), JSON.stringify({ name: "app", private: true, type: "module" }));
    tool("npm", ["install", "--no-audit", "--no-fund", "--offline", tarball], { cwd: app, stdio: "pipe" });
    writeFileSync(
      join(app, "use.mjs"),
      `import { list, generate, exam, VERSION } from "exammaker";
const [e] = generate({ generator: "fractions.add-subtract", level: 2, locale: "es", seed: 7 });
const x = exam({ items: [{ generator: "integers.compare", count: 2 }], seed: 1 });
console.log(JSON.stringify({ VERSION, n: list().length, e, key: x.key }));
`,
    );
    const used = JSON.parse(execFileSync(process.execPath, ["use.mjs"], { cwd: app, encoding: "utf8" }));
    check(used.VERSION === source.VERSION && used.n === source.list().length, "the installed package loads in Node");
    check(isDeepStrictEqual(used.e, JSON.parse(JSON.stringify(source.generate({ generator: "fractions.add-subtract", level: 2, locale: "es", seed: 7 })[0]))), "the installed package generates what the source does");
    writeFileSync(
      join(app, "use.ts"),
      `import { exam, generate, list, type Exercise, type GeneratorInfo, type Solution } from "exammaker";
const gens: GeneratorInfo[] = list({ locale: "es", topic: "fractions" });
const ex: Exercise[] = generate({ generator: gens[0]!.id, level: 0, format: gens[0]!.defaultFormat, count: 3 });
const s: Solution = ex[0]!.answer.solution;
if (s.format === "choice") console.log(ex[0]!.options![s.option]!.text);
const html: string = exam({ items: "integers.compare_0_2", locale: "es", answerKey: false }).html;
// @ts-expect-error: an unknown format is a type error
generate({ generator: "x", format: "essay" });
console.log(html.length);
`,
    );
    writeFileSync(join(app, "tsconfig.json"), JSON.stringify({ compilerOptions: { strict: true, noEmit: true, module: "nodenext", moduleResolution: "nodenext", target: "es2022", noUncheckedIndexedAccess: true, types: [] }, files: ["use.ts"] }));
    try {
      execFileSync(process.execPath, [join(root, "node_modules", "typescript", "bin", "tsc"), "-p", "tsconfig.json"], { cwd: app, encoding: "utf8", stdio: "pipe" });
    } catch (e) {
      check(false, `TypeScript accepts the published types:\n${(e as { stdout?: string }).stdout ?? e}`);
    }
    console.log(`npm package: ${listed.length} files, ${(statSync(tarball).size / 1024).toFixed(0)} KB packed; installs and works from JavaScript and TypeScript`);
  } finally {
    rmSync(work, { recursive: true, force: true });
  }
}

// 3. The GitHub Pages copy, in a real browser.
if (browserDir) {
  const { chromium } = await import("playwright");
  const dir = resolve(browserDir);
  const base = "/ExerciseMaker/api/v1/";
  const typesOf: Record<string, string> = { ".html": "text/html; charset=utf-8", ".js": "text/javascript", ".map": "application/json", ".ts": "text/plain" };
  const server = createServer((req, res) => {
    const path = decodeURIComponent(new URL(req.url ?? "/", "http://x").pathname);
    if (!path.startsWith(base)) return void res.writeHead(404).end();
    let file = normalize(join(dir, path.slice(base.length)));
    if (file !== dir && !file.startsWith(dir + sep)) return void res.writeHead(403).end();
    if (existsSync(file) && statSync(file).isDirectory()) file = join(file, "index.html");
    if (!existsSync(file)) return void res.writeHead(404).end();
    res.writeHead(200, { "content-type": typesOf[extname(file)] ?? "application/octet-stream" });
    createReadStream(file).pipe(res);
  });
  await new Promise<void>((ok) => server.listen(0, "127.0.0.1", ok));
  const origin = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
  const browser = await chromium.launch();
  try {
    const page = await browser.newPage();
    const problems: string[] = [];
    page.on("console", (m) => m.type() === "error" && problems.push(`console: ${m.text()}`));
    page.on("pageerror", (e) => problems.push(`exception: ${e.message}`));
    page.on("requestfailed", (r) => problems.push(`failed request: ${r.url()}`));
    await page.route("**/*", (route) => {
      if (route.request().url().startsWith(origin)) return route.continue();
      problems.push(`other host: ${route.request().url()}`);
      return route.abort();
    });
    await page.goto(`${origin}${base}`);
    await page.waitForFunction(() => document.querySelector("#out b") !== null, undefined, { timeout: 30_000 });
    check((await page.textContent("#version"))?.includes(source.VERSION) ?? false, "the example page shows the version");
    for (const id of ["#generator", "#level", "#format", "#locale"]) check((await page.inputValue(id)) !== "", `the example page has a value selected in ${id}`);
    await page.selectOption("#locale", "es");
    await page.waitForFunction(() => document.querySelector("#generator option")?.textContent !== null && document.querySelector("#json")?.textContent?.includes('"locale": "es"'), undefined, { timeout: 30_000 });
    // The module, imported by URL, gives what Node gives.
    const inBrowser = await page.evaluate(async (url) => {
      const api = await import(url);
      return JSON.stringify({
        list: api.list({ locale: "es" }),
        one: api.generate({ generator: "geometry.slope-two-points", level: 1, seed: "web", count: 3, locale: "es" }),
        exam: api.exam({ items: "fractions.add-subtract_1_3,integers.compare_2_2", seed: 4, locale: "en" }),
      });
    }, `${origin}${base}exammaker.js`);
    const inNode = JSON.stringify({
      list: source.list({ locale: "es" }),
      one: source.generate({ generator: "geometry.slope-two-points", level: 1, seed: "web", count: 3, locale: "es" }),
      exam: source.exam({ items: "fractions.add-subtract_1_3,integers.compare_2_2", seed: 4, locale: "en" }),
    });
    check(inBrowser === inNode, "the module gives the same results in the browser as in Node");
    for (const p of problems) check(false, p);
    console.log(`browser: the example page and the module work offline in Chromium${problems.length ? ` (${problems.length} problems)` : ""}`);
  } finally {
    await browser.close();
    server.close();
  }
}

if (failures) {
  console.error(`${failures} check(s) failed`);
  process.exit(1);
}
console.log("api-check: all good");
