// Decide which unit tests a pull request runs (see .github/workflows/ci.yml).
//
//   node scripts/test-scope.mjs [--base <git ref>] [--out <file>] [--print-args]
//
// Every test runs when:
//   - there is no usable base commit (push to main, nightly run, manual run, base not in the clone);
//   - anything outside the packs changed, except documentation: the shared packages (packages/), scripts, the
//     workspace, lock and config files, or the CI workflow. Every pack depends on those.
// Otherwise the shared packages' tests run (packages/*/test: they are fast and use every pack), plus the tests of
// each pack with a changed file. A pack that did not change gives the same results as on the base, where its
// tests passed, so it is skipped. Documentation alone (docs/, *.md, licences, the web workflow) runs no pack.
//
// Writes { all, reason, base, packs, skipped, args } as JSON to --out (default: stdout). With --print-args it prints
// only the vitest filters, one per line (nothing when everything runs), for `vitest run $(...)`.

import { execFileSync } from "node:child_process";
import { existsSync, readdirSync, writeFileSync } from "node:fs";

const arg = (name) => {
  const i = process.argv.indexOf(`--${name}`);
  return i > 0 ? process.argv[i + 1] : undefined;
};

const git = (...args) => execFileSync("git", args, { encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] }).trim();
const tryGit = (...args) => {
  try {
    return git(...args);
  } catch {
    return null;
  }
};

/** Files that no test reads: documentation, licences and the web-app workflow (it has its own browser checks). */
export function isDocs(file) {
  if (file.startsWith("docs/") || file.endsWith(".md")) return true;
  return ["LICENSE", ".gitignore", ".gitattributes", ".github/workflows/web.yml"].includes(file);
}

/** The pack a file belongs to (`packs/<id>/...`), or null. */
export function packOf(file) {
  const m = /^packs\/([^/]+)\//.exec(file);
  return m ? m[1] : null;
}

const packs = existsSync("packs") ? readdirSync("packs", { withFileTypes: true }).filter((d) => d.isDirectory()).map((d) => d.name).sort() : [];

function decide() {
  const base = arg("base");
  const all = (reason, baseSha = null) => ({ all: true, reason, base: baseSha, packs, skipped: [], args: [] });
  if (!base || /^0+$/.test(base)) return all("no base commit to compare with");
  if (tryGit("cat-file", "-e", `${base}^{commit}`) === null) return all(`base ${base} is not in this clone`);
  const mb = tryGit("merge-base", base, "HEAD") ?? base;
  const short = mb.slice(0, 7);
  // Committed changes since the base, plus uncommitted and untracked files when run locally.
  const files = [...new Set([...git("diff", "--name-only", mb).split("\n"), ...git("ls-files", "--others", "--exclude-standard").split("\n")].filter(Boolean))];
  const shared = files.filter((f) => !isDocs(f) && packOf(f) === null);
  if (shared.length) return all(`shared files changed since ${short}: ${shared.slice(0, 5).join(", ")}${shared.length > 5 ? ", …" : ""}`, mb);
  const changed = [...new Set(files.map(packOf).filter((p) => p !== null))].sort();
  // A pack that no longer exists has no tests left to run.
  const run = changed.filter((p) => packs.includes(p));
  return {
    all: false,
    reason: run.length ? `only pack files changed since ${short}: ${run.join(", ")}` : `no pack or shared file changed since ${short}`,
    base: mb,
    packs: run,
    skipped: packs.filter((p) => !run.includes(p)),
    args: ["packages/", ...run.map((p) => `packs/${p}/`)],
  };
}

const scope = decide();
if (process.argv.includes("--print-args")) {
  if (scope.args.length) process.stdout.write(`${scope.args.join("\n")}\n`);
} else {
  const json = `${JSON.stringify(scope, null, 2)}\n`;
  const out = arg("out");
  if (out) writeFileSync(out, json);
  else process.stdout.write(json);
}
console.error(`Unit tests: ${scope.all ? "everything" : `shared packages${scope.packs.length ? ` and ${scope.packs.join(", ")}` : " only"}`} (${scope.reason}).`);
