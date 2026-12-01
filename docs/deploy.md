# Web app: hosting, previews and browser checks

The web app (`packages/render-web`) is a static site: HTML, JS, CSS and the bundled KaTeX fonts. It runs entirely
in the browser, so it needs no server and makes no network calls (no CDN, no API). GitHub Pages hosts it.

| What | Where |
| --- | --- |
| Public site (latest `main`) | `https://<owner>.github.io/<repo>/` |
| Preview of a pull request | `https://<owner>.github.io/<repo>/pr-preview/pr-<N>/` |
| Browser-check report with screenshots | `checks/` under either of the above |

The workflow is `.github/workflows/web.yml`:

1. **build**: `pnpm web:build`, then `pnpm e2e` (below) on the exercises that changed since the base commit. If any check fails nothing is published; the report is still
   attached to the run as the `browser-checks` artifact and summarised on the run page.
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
  and as rendered text in every language (`packages/verify/src/fingerprint.ts`). The pack commits them in
  `packs/math-basics/test/fingerprints.json`; `pnpm test` fails when that file is stale (`pnpm test -u` refreshes
  it), so a review also shows which exercises a change touched.
- Exercises whose fingerprint differs from the base, or that are new, are checked. The rest are listed in the
  report as not re-checked.
- **Everything** is checked when the base is unknown (first push, manual run), when code every exercise runs
  through changed (`packages/` except the CLI, `packages/verify` and tests; `scripts/`; package and lock files;
  this workflow), or when the pickers' tree or labels changed. Adding or renaming an exercise's name in
  `packages/render-web/locales` only checks that exercise.

Pull requests compare with their base commit, pushes to `main` with the previous tip of `main`, and a manual
run (Actions > Web app > Run workflow) checks every exercise. Locally, for example:

```sh
node scripts/changed-generators.mjs --base origin/main --out e2e-scope.json
corepack pnpm e2e --scope e2e-scope.json
```
