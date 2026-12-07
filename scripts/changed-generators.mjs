// Decide which exercises the browser checks (scripts/e2e.mjs) must open.
//
//   node scripts/changed-generators.mjs [--base <git ref>] [--out <file>]
//
// Every exercise is checked when:
//   - there is no usable base commit (first push, manual run, shallow clone);
//   - code the browser runs for every exercise changed: the app and the packages it uses (packages/, except
//     the CLI, the API package, the test tooling and test folders), scripts/ (except the API check), the workspace and lock files, or the web workflow
//     (a change to the app's texts that only adds or renames exercise names checks just those exercises);
//   - the picker tree or its labels changed, except when it only gained exercises: new ones added at the end of a
//     subtopic, or new subtopics or areas, with every existing entry keeping its place and its labels. Then only
//     the new exercises (and any whose fingerprint changed) are checked.
// Otherwise only the exercises whose fingerprint (packages/verify/src/fingerprint.ts) differs from the one
// committed at the base, or that are new, are checked. The others show exactly what they showed at the base,
// where they were already checked, so they are listed as skipped. Each pack's fingerprints
// (packs/<pack>/test/fingerprints.json) are compared on their own; a pack added since the base has every one of its
// exercises checked.
//
// Writes { all, reason, base, check: [ids], skipped: [ids] } as JSON to --out (default: stdout).

import { execFileSync } from "node:child_process";
import { existsSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";

const arg = (name) => {
  const i = process.argv.indexOf(`--${name}`);
  return i > 0 ? process.argv[i + 1] : undefined;
};
/** Packs with committed fingerprints (packs/<pack>/test/fingerprints.json); each is compared on its own. */
const PACKS = readdirSync("packs").map((p) => `packs/${p}`).filter((d) => existsSync(`${d}/test/fingerprints.json`)).sort();
const LAYOUT_KEY = "(pickers)";
const TREE_KEY = "(pickers-tree)";
const NAME_PREFIX = "ui.generatorName.";

const git = (...args) => execFileSync("git", args, { encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] }).trim();
const tryGit = (...args) => {
  try {
    return git(...args);
  } catch {
    return null;
  }
};

/** Files the browser runs for every exercise, so a change to one of them re-checks everything. */
export function isShared(file) {
  if (/(^|\/)test\//.test(file)) return false;
  // The CLI, the API package and the test tooling are not part of the web app.
  if (file.startsWith("packages/")) return !/^packages\/(cli|verify|api)\//.test(file);
  if (file.startsWith("scripts/")) return file !== "scripts/api-check.ts";
  if (/^packs\/[^/]+\/(package|pack)\.json$/.test(file)) return true;
  return ["package.json", "pnpm-lock.yaml", "pnpm-workspace.yaml", "tsconfig.json", ".github/workflows/web.yml"].includes(file);
}

const printed = Object.fromEntries(PACKS.map((d) => [d, JSON.parse(execFileSync(resolve("node_modules/.bin/tsx"), ["scripts/print-fingerprints.ts", d], { encoding: "utf8" }))]));
const idsOf = (fp) => Object.keys(fp).filter((k) => !k.startsWith("("));
const ids = PACKS.flatMap((d) => idsOf(printed[d]));

/** `xs` with only the items also in `ys`, in their order. */
const within = (xs, ys) => xs.filter((x) => ys.includes(x));

/**
 * Null if the picker tree `now` only adds to `was` (each area, subtopic and exercise of `was` is still there, with the
 * same labels, in the same order, and the exercises of a subtopic only gained new ones at the end); else why not.
 */
export function onlyAdditions(was, now) {
  const areaIds = now.map((a) => a.area);
  if (JSON.stringify(within(areaIds, was.map((a) => a.area))) !== JSON.stringify(was.map((a) => a.area))) return "areas were removed or reordered";
  for (const oldArea of was) {
    const area = now.find((a) => a.area === oldArea.area);
    if (area.label !== oldArea.label) return `the label of area ${area.area} changed`;
    const subIds = area.subtopics.map((s) => s.id), oldSubIds = oldArea.subtopics.map((s) => s.id);
    if (JSON.stringify(within(subIds, oldSubIds)) !== JSON.stringify(oldSubIds)) return `subtopics of ${area.area} were removed or reordered`;
    for (const oldSub of oldArea.subtopics) {
      const sub = area.subtopics.find((s) => s.id === oldSub.id);
      if (sub.label !== oldSub.label) return `the label of ${area.area}/${sub.id} changed`;
      if (JSON.stringify(sub.generators.slice(0, oldSub.generators.length)) !== JSON.stringify(oldSub.generators)) return `exercises of ${area.area}/${sub.id} were removed or reordered`;
    }
  }
  return null;
}

function decide() {
  const base = arg("base");
  const all = (reason, baseSha = null) => ({ all: true, reason, base: baseSha, check: ids, skipped: [] });
  if (!base || /^0+$/.test(base)) return all("no base commit to compare with");
  if (tryGit("cat-file", "-e", `${base}^{commit}`) === null) return all(`base ${base} is not in this clone`);
  const mb = tryGit("merge-base", base, "HEAD") ?? base;
  const short = mb.slice(0, 7);
  // Committed changes since the base, plus uncommitted and untracked files when run locally.
  const files = [...new Set([...git("diff", "--name-only", mb).split("\n"), ...git("ls-files", "--others", "--exclude-standard").split("\n")].filter(Boolean))];
  // The app's own texts are shared, except an exercise's name, which only that exercise shows.
  const renamed = new Set();
  const textOnlyNames = (file) => {
    if (!/^packages\/render-web\/locales\/[^/]+\.json$/.test(file) || !existsSync(file)) return false;
    const was = JSON.parse(tryGit("show", `${mb}:${file}`) ?? "{}");
    const now = JSON.parse(readFileSync(file, "utf8"));
    const keys = [...new Set([...Object.keys(was), ...Object.keys(now)])].filter((k) => was[k] !== now[k]);
    if (!keys.every((k) => k.startsWith(NAME_PREFIX))) return false;
    for (const k of keys) renamed.add(k.slice(NAME_PREFIX.length));
    return true;
  };
  const shared = files.filter((f) => isShared(f) && !textOnlyNames(f));
  if (shared.length) return all(`shared code changed since ${short}: ${shared.slice(0, 5).join(", ")}${shared.length > 5 ? ", …" : ""}`, mb);
  const check = [];
  for (const dir of PACKS) {
    const current = printed[dir];
    const file = `${dir}/test/fingerprints.json`;
    const before = tryGit("show", `${mb}:${file}`);
    if (before === null) {
      // A pack added since the base only adds exercises (and areas after the existing ones): check all of them.
      if (tryGit("cat-file", "-e", `${mb}:${dir}`) === null) {
        check.push(...idsOf(current));
        continue;
      }
      return all(`${short} has no ${file}`, mb);
    }
    const old = JSON.parse(before);
    if (old[LAYOUT_KEY] !== current[LAYOUT_KEY]) {
      if (!old[TREE_KEY]) return all(`the exercise pickers of ${dir} changed since ${short}`, mb);
      const why = onlyAdditions(JSON.parse(old[TREE_KEY]), JSON.parse(current[TREE_KEY]));
      if (why) return all(`the exercise pickers of ${dir} changed since ${short}: ${why}`, mb);
    }
    check.push(...idsOf(current).filter((id) => old[id] !== current[id] || renamed.has(id)));
  }
  return { all: false, reason: `${check.length} exercise(s) changed or new since ${short}`, base: mb, check, skipped: ids.filter((id) => !check.includes(id)) };
}

const scope = decide();
const json = `${JSON.stringify(scope, null, 2)}\n`;
const out = arg("out");
if (out) writeFileSync(out, json);
else process.stdout.write(json);
console.error(`Browser checks: ${scope.all ? "every exercise" : `${scope.check.length} of ${ids.length} exercises`} (${scope.reason}).`);
