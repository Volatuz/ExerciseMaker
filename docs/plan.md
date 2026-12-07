# Plan

Goal: an open, verifiable, localisable exercise and exam generator with a large community-contributed library.

## Decisions

- TypeScript core; English first, Spanish as the first community locale. Only English must be complete; other
  languages may be partial and fall back to English per text, with a short note in the web app.
- Ships as a static web app (GitHub Pages), a JavaScript library (npm package `exammaker`, also served as an ES
  module under `/api/v1/` on the website) and a CLI. No hosted server API: everything runs on the user's device.
- Generation is local and deterministic. Nothing calls an AI service or any remote API.
- Code: MIT. Exercise content (catalogs, templates): CC BY-SA 4.0.
- Exercises are data (`ExerciseInstance` JSON, schema v2), generators are pure functions of
  `(seed, level, format)`.
- Nothing ships without an independent answer check.
- CI checks only what a change can affect: a pull request runs the unit tests of the shared packages and of the packs
  it changes, and opens in the browser only the exercises whose output changed. Pushes to `main` and a nightly run
  test everything.
- Each level of each generator declares its **stage**, on one curriculum-neutral scale based on UNESCO's ISCED
  levels: early childhood, primary, lower secondary, upper secondary, university (first years), university
  (advanced). A level's content matches the stage it declares. Grades are not stages: they live in curriculum
  framework files (`packages/curriculum/frameworks/`), because each country teaches a skill in its own grade.
  `math-basics` follows Colombian básica secundaria (grades 6 to 9) at its hardest levels. New levels are added on
  top; existing levels keep producing the same exercises.
- What an exercise practises is a list of **skills** from one skill graph shared by every pack (any depth, the
  subject at the root, with prerequisites). The Area › Topic tree of each pack stays as the browsing view.
- Content is split into packs by subject and stage band, not by grade (for example `math-early`, `math-primary`,
  `math-basics` for grades 6 and 7, `math-secondary`, `math-calculus`). Each pack has a manifest (`pack.json`:
  subject, stage band, message-key prefixes); the apps read every pack through `@exammaker/registry`, which refuses
  packs that clash; helpers shared by math packs live in `packages/kit-math` (decided 2026-12-07).

## Milestones

| | Scope | Status |
| --- | --- | --- |
| M0 | pnpm monorepo, `core`, `i18n`, `figures`, `verify`, CLI, 3 generators (combinations, linear equations, slope with figure), CI, docs | done |
| M1 | Library of generators across arithmetic, algebra, geometry and statistics (132 today, covering the grade 6 and 7 syllabus). `render-web` static app: pick topics in an Area › Topic › Exercise tree, generate, answer, hints and worked solutions. KaTeX bundled instead of CDN. Six answer types and 1 to 5 levels per exercise. Published on GitHub Pages with browser checks and PR previews. | done |
| M1.5 | Public API: `exammaker` package (`list`, `generate`, `exam`, every text rendered in the requested language), one bundled ES module with types, the same file under `/api/v1/` on the website, checked in Node, in Chromium and from a packed install. | done (npm 1.0.0, 2026-12-03) |
| M2 | Exam builder in the web app (rows of exercise, level, answer type and count; print / Save as PDF with answer key; standalone HTML; plan in the URL; CLI `exam --items`; API `exam`): done. Still to do: `render-pdf` (real PDF file, shuffled versions A/B). `export`: GIFT/Moodle XML, QTI, JSONL. | in progress |
| M3 | `template-dsl`: restricted YAML tier for no-code authors, compiled to the same definitions and run through the same verify harness. Contribution site / template validator in the browser. | |
| M4 | Curriculum mapping and filters: stages per level, the skill graph, CO.MEN and US.CCSS framework files, stage and grade filters in the web app and the API (1.1): done. Still to do: adaptive practice mode; more locales and curriculum files; grades 8 and 9 (Algebra I is next); loading packs on demand (the registry and `use(pack)` exist; packs are still imported statically); symbolic answer equivalence for expressions (today expressions compare as normalised text). | in progress |

## Quality bar for every generator

1. Seeded and deterministic (golden tests).
2. Answer recomputed by an independent oracle on thousands of seeds per level.
3. Distractors model real mistakes, are unique and never equal the answer; each error type has a hint.
4. No degenerate draws (trivial values, zero, equal points, etc.); a case table can pin how demanding each level is
   (`rigor`: decimal places reached, share of trivial answers).
5. Prompts are message keys with at least several phrasings; English has every key; other locales may be partial and fall back to English per key.
6. A worked solution is included.
7. Every exercise is opened and answered in a real browser, at every level and answer type, in every language,
   whenever its output changes.

## Open questions

- Fluent vs ICU MessageFormat: ICU via `intl-messageformat` so far. Revisit if translators prefer Fluent.
- How to version `ExerciseInstance` once third parties store instances. Decided 2026-12-07: additions such as
  new figure elements and answer kinds make an instance v3 only when it uses them; every other instance stays v2
  (docs/schema.md, "Versions"). A breaking change would be v4. The API version is separate and follows semver.
