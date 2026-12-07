# Web app: hosting, previews and browser checks

The web app (`packages/render-web`) is a static site: HTML, JS, CSS and the bundled KaTeX fonts. It runs entirely
in the browser, so it needs no server and makes no network calls (no CDN, no remote API). GitHub Pages hosts it,
together with the API module (`packages/api`, see the README) under `api/v1/`.

| What | Where |
| --- | --- |
| Public site (latest `main`) | `https://<owner>.github.io/<repo>/` |
| Preview of a pull request | `https://<owner>.github.io/<repo>/pr-preview/pr-<N>/` |
| Browser-check report with screenshots | `checks/` under either of the above |
| API module, its types and a live example | `api/v1/` under either of the above (`exammaker.js`, `exammaker.d.ts`, `index.html`) |

The workflow is `.github/workflows/web.yml`:

1. **build**: `pnpm web:build`, then `pnpm e2e` (below) on the exercises that changed since the base commit; then
   `pnpm api:build` and `pnpm api:site api-site`, and `pnpm api:check --browser api-site`, which loads the example
   page and imports the module in Chromium, offline, and compares its results with Node's. If any check fails
   nothing is published; the report is still attached to the run as the `browser-checks` artifact and summarised
   on the run page.
2. **deploy** (push to `main`): publishes the site to the root of the `gh-pages` branch, keeping `pr-preview/`.
3. **preview** (pull request from this repository): publishes it to `pr-preview/pr-<N>/` and keeps one comment on
   the PR with both links up to date. Closing the PR removes the preview. PRs from forks get the checks but no
   preview, because their workflows have no write token.

## One-time setup

After the workflow has pushed the `gh-pages` branch once (the first PR preview or the first push to `main`):
Settings > Pages > Build and deployment > Source: **Deploy from a branch**, branch **gh-pages**, folder **/ (root)**.
The repository must be public, or on a plan that allows Pages for private repositories.

## Browser checks (`pnpm e2e`)

`scripts/e2e.mjs` serves the build under `/ExerciseMaker/` like Pages does and drives headless Chromium through it:

- every exercise in the picker, at every level, in English and Spanish: it renders, has at least two choices, all
  math went through KaTeX without errors, and no `{placeholder}` is left unfilled;
- each one is answered by clicking choices until one is accepted, and the worked solution must then appear;
- any console error, uncaught exception, failed request, or request to another host fails the run (other hosts
  are blocked, so the app is proven to work offline);
- the home page must not scroll sideways on a 390 px phone.

It writes `e2e-results/index.html` (gallery and table of every view, each linking to that view in the app),
`summary.md` and `results.json`. Locally:

```sh
corepack pnpm web:build
corepack pnpm exec playwright install chromium   # first time only
corepack pnpm e2e
```

### Only the exercises that changed

An exercise that shows exactly what it showed at the base commit was already checked there, so CI does not open
it again. `scripts/changed-generators.mjs --base <ref>` decides, and `pnpm e2e --scope <file>` follows it:

- Each exercise has a **fingerprint**: a hash of the instances the browser opens (and a few more seeds), as JSON
  and as rendered text in every language (`packages/verify/src/fingerprint.ts`). Each pack commits its own
  in `packs/<pack>/test/fingerprints.json` (`scripts/print-fingerprints.ts packs/<pack>` prints the current
  values), and each pack is compared on its own; a pack new since the base has all its exercises checked.
  `pnpm test` fails when that file is stale (`pnpm test -u` refreshes
  it), so a review also shows which exercises a change touched.
- Exercises whose fingerprint differs from the base, or that are new, are checked. The rest are listed in the
  report as not re-checked.
- **Everything** is checked when the base is unknown (first push, manual run), when code every exercise runs
  through changed (`packages/` except the CLI, the API package, `packages/verify` and tests; `scripts/` except the
  API check; package and lock files; this workflow), or when the pickers' tree or labels changed. Adding or renaming an exercise's name in
  `packages/render-web/locales` only checks that exercise.

Pull requests compare with their base commit, pushes to `main` with the previous tip of `main`, and a manual
run (Actions > Web app > Run workflow) checks every exercise. Locally, for example:

```sh
node scripts/changed-generators.mjs --base origin/main --out e2e-scope.json
corepack pnpm e2e --scope e2e-scope.json
```

## Unit tests in CI: only the packs that changed

The CI workflow (`ci.yml`) runs the unit tests with the same idea. A pull request runs the tests of the shared
packages (`packages/*/test`, which are fast and go through every pack) and the tests of each pack it changes;
`scripts/test-scope.mjs --base <ref>` decides:

- **Everything** runs when anything outside `packs/` changed (the shared packages, scripts, package, lock and
  config files, the CI workflow), or when the base is unknown.
- A pack with no changed file is skipped: it gives the same results as at the base, where its tests passed.
- Documentation alone (`docs/`, Markdown files, licences, the web workflow) runs only the shared packages' tests.

Pushes to `main`, a nightly run (07:17 UTC, 02:17 in Bogotá) and a manual run (Actions > CI > Run workflow) run
every test, so anything a scoped pull request could miss shows up within a day. Locally:

```sh
node scripts/test-scope.mjs --base origin/main                                        # what would run, as JSON
corepack pnpm exec vitest run --passWithNoTests $(node scripts/test-scope.mjs --base origin/main --print-args)
```

## The API package (`exammaker`)

`packages/api` builds the public library: `pnpm api:build` writes `packages/api/dist/` (`exammaker.js`, one
minified ES module with every generator, catalog and renderer inlined; its source map; `exammaker.d.ts`, the types
with the workspace packages' types inlined). The CI workflow (`ci.yml`) runs `pnpm api:check --pack` on Node 20 and
22: the bundle must answer a sample of calls (every generator, both languages, an exam) exactly as the source does,
and the packed tarball must hold only the expected files, install into an empty folder, and work from JavaScript
and from strict TypeScript. The web workflow then serves the same `dist/` files under `api/v1/` (above).

`/api/v1/` follows `main`: it always holds the newest 1.x build. A future 2.x would be served under `/api/v2/`, and
`/api/v1/` frozen at the last 1.x, so pages that import v1 keep working.

### Publishing the npm package

`exammaker` 1.0.0 was published on 2026-12-03 from the npm account `volatuz`, which needs two-factor
authentication to publish. To release a new version:

1. Set the new version in `packages/api/package.json` and `VERSION` in `packages/api/src/index.ts` (the build
   refuses a mismatch). Patch for fixes, minor for new generators, levels, formats, fields or languages, major for
   anything that breaks callers (and then a new `/api/vN/`).
2. `pnpm install && pnpm test && pnpm api:build && pnpm api:check --pack`.
3. `cd packages/api && pnpm publish --access public --no-git-checks` (after `npm login --auth-type=web`; npm then
   opens a browser page to confirm the publish with the second factor, and that link expires within minutes). Use pnpm rather than npm so that the
   `workspace:` versions of its development dependencies are rewritten; `prepack` rebuilds `dist/` first.
4. Tag the commit `api-v<version>` and note in the release what changed, in particular any level whose exercises
   changed for the same seed.

CDNs that mirror npm also serve pinned versions, e.g.
`https://cdn.jsdelivr.net/npm/exammaker@1.0.0/dist/exammaker.js`.
