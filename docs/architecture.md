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
  arrows, angle arcs, a protractor, translatable text labels, and (schema v3) circles and broken lines. Pure and
  deterministic.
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
- **kit-math**: helpers shared by the math packs, one entry point each: `kit` (numbers and their notation,
  distractors, per-level settings tables, ordering answers), `plane` (coordinate-plane questions), `charts` (bar,
  circle, grid and pie figures, number lines) and `expr` (linear expressions). The few messages the helpers write
  into instances (`cmp.step.reverse`, `fig.num`) live in its own catalog, exported as the library `kitMath`.
- **registry**: the packs the apps ship (`bundledPacks`) combined by core's `createRegistry` into one `registry`:
  every generator, the merged browsing tree, and the messages of every pack and library. The web app, the CLI and
  the API read only from it, so shipping a pack is one line there. See "Packs" below.
- **packs/math-basics**: 132 generators, a manifest (`pack.json`), a taxonomy (Area › Subtopic › generator) for
  browsing, the skills and stage of each level of every generator (`src/classification.ts`), catalogs
  (`locales/<lang>.json` plus one file per group of generators in `locales/parts/`), tests, independent oracles,
  golden files and the fingerprints CI uses to re-check only changed exercises.

Planned: `render-pdf`, `export` (GIFT/Moodle, QTI, JSONL), `template-dsl` (YAML tier).

## Packs

Content is split into packs by subject and band of stages (`math-basics` today; `math-early`, `math-calculus` and
others later). A pack (core `Pack`) is its manifest, generators, own catalogs, browsing tree and the libraries
whose messages it uses. The manifest (`packs/<pack>/pack.json`, core `PackManifest`) gives:

- `id`, the folder name;
- `subject`, the root of the skill graph its generators belong to (`math`);
- `stages`, the band its levels cover, youngest first;
- `keyPrefixes`, the start of every message key it defines (for example `["early.", "hint.early-"]`), besides the
  labels of its own areas and subtopics. `math-basics` predates the rule and has `null`: its keys stay as they are.

`createRegistry(packs)` combines packs, and refuses (listing every problem) when:

- a pack is listed twice, or two packs have a generator with the same id;
- two packs or libraries define the same message key (one would silently hide the other);
- a pack or library defines a key under another pack's prefix, or two packs' prefixes nest;
- a pack breaks its own manifest (`packProblems`): a key outside its prefixes, a skill outside its subject, a level
  outside its stages, a taxonomy entry for a generator it lacks.

Prompt and hint keys are stored in every published instance, so they can never be renamed to fit a namespace
later; that is why each new pack picks its prefixes once, in its manifest. The registry merges browsing trees in
pack order: an area two packs share keeps its subtopics and gains the new ones after them. Each library's
messages are registered once, however many packs use it.

The API can also take a pack at run time: `use(pack)` builds a new registry with it (or throws, changing nothing).
All packs are still imported statically; loading a pack only when it is first needed is possible on top of the
registry once there are enough packs for the bundle size to matter.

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
