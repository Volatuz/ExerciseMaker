# Web app: hosting, previews and browser checks

The web app (`packages/render-web`) is a static site: HTML, JS, CSS and the bundled KaTeX fonts. It runs entirely
in the browser, so it needs no server and makes no network calls (no CDN, no API). GitHub Pages hosts it.

| What | Where |
| --- | --- |
| Public site (latest `main`) | `https://<owner>.github.io/<repo>/` |
| Preview of a pull request | `https://<owner>.github.io/<repo>/pr-preview/pr-<N>/` |
| Browser-check report with screenshots | `checks/` under either of the above |

The workflow is `.github/workflows/web.yml`:

1. **build**: `pnpm web:build`, then `pnpm e2e` (below). If any check fails nothing is published; the report is still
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
