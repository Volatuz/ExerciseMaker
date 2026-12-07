# Architecture overview

```
 generator (pure fn of seed+level)         locale catalogs (ICU)
            │                                      │
            ▼                                      ▼
   ExerciseInstance JSON ──────────────► renderers: render-web (HTML/KaTeX), api (rendered JSON), render-pdf (M2)
            │      │                               ▲
            │      └── figure spec ──► figures ────┘ (SVG)
            ▼
   verify: invariants + independent oracle + determinism + variety + golden files
```

## Packages

- **core**: `ExerciseInstance` types, `defineExercise`/`generate`, `Rng` (xmur3 seed hash into mulberry32), exact
  rational arithmetic, `pickRationalDistractors`, `checkAnswer`, and `assembleExam`, which turns an exam plan
  (generator, level, format, count rows) and a seed into instances deterministically: rows sharing a generator,
  level and format continue one index sequence, and repeated exercises are skipped while new ones can be drawn.
- **i18n**: `Catalog` over `intl-messageformat`. A key a language lacks falls back to English (the web app and
  the API say so); a key missing from English throws. Decimals in parameters follow the language (`3,5` in es).
- **figures**: `renderSvg(FigureSpec)`: Cartesian or plain figures with lines, segments, labelled points, polygons,
  arrows, angle arcs, a protractor and translatable text labels. Pure and deterministic.
- **verify**: `fuzz`, `checkInvariants`, `variety`, `checkDeterminism`, and `packFingerprints` (which exercises changed, so CI re-checks only those in the browser). Used by every pack's tests.
- **render-web**: the web app (practice mode and exam builder) and the printable exam sheet with inline SVG and
  answer key. The app prints the sheet with KaTeX bundled; the standalone HTML loads KaTeX CSS (and, from the CLI,
  KaTeX itself) from a CDN.
- **cli**: `exammaker list | generate | exam` (`exam --items` takes the same plan as the web exam builder).
- **api**: the public `exammaker` package. `list`, `generate` and `exam` validate their options, run `core`, and
  render each instance with the same helpers as the web app (`render-web`'s choices, key entries and exam page) into
  plain JSON with every text in the requested language. Built with esbuild into one ES module with every dependency
  inlined (`dist/exammaker.js`) plus bundled types; npm ships it and GitHub Pages serves it under `/api/v1/`.
- **curriculum**: classification shared by every pack, as plain data. The skill graph (`skills/math.json`: ids
  such as `math.number.fractions.operations`, whose parent is the id without its last segment, plus prerequisite
  links), one file per curriculum framework (`frameworks/co-men.json`, `frameworks/us-ccss.json`: grade › code ›
  generator ids), and the names of skills, stages, frameworks and grades. Definitions point at it with `skills`;
  the stage of each level is `levelInfo` on the definition (core `Stage`, six ISCED-based stages). None of this is
  part of an `ExerciseInstance`, so it can grow without changing any exercise.
- **packs/math-basics**: 132 generators, a taxonomy (Area › Subtopic › generator) for browsing, the skills and stage
  of each level of every generator (`src/classification.ts`), catalogs
  (`locales/<lang>.json` plus one file per group of generators in `locales/parts/`), tests, independent oracles,
  golden files and the fingerprints CI uses to re-check only changed exercises.

Planned: `render-pdf`, `export` (GIFT/Moodle, QTI, JSONL), `template-dsl` (YAML tier).

## Determinism

An instance id is `${generator}/L${level}/${seed}/${index}`, plus `/${format}` when the format is not `choice`.
The RNG is seeded with the id without the format, so the choice, open and true-false versions of a seed ask the
same question. Changing the hash, the PRNG, the order in which a generator consumes randomness, or its parameter
ranges changes what a published seed produces. Golden files in `test/golden/` make such changes visible in review;
treat them as a versioning event. Web links, CLI output and API results all depend on this, so new difficulty is
added as new levels rather than by changing existing ones.

## Verification model

The generator builds problems answer-first, so its own answer is exact by construction. That is not trusted:
each pack has an oracle that parses or brute-forces the stored `params` by another route, and fuzzing runs
thousands of seeds per level. `packages/verify/test` contains meta-tests proving the harness rejects broken
generators.

## Runtime

Inside the monorepo, packages point `main` at their TypeScript `src/`: tests run it through Vitest, the CLI through
`tsx`, and the web app through Vite. Only two things are built: the web app (`pnpm web:build`, Vite) and the API
package (`pnpm api:build`, esbuild plus dts-bundle-generator). The workspace packages stay private; the API bundle
is the one published artifact and has no runtime dependencies.
