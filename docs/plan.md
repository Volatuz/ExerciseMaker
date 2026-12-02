# Plan

Goal: an open, verifiable, localisable exercise and exam generator with a large community-contributed library.

## Decisions

- TypeScript core; English first, Spanish as the first community locale.
- v1 ships as a static web app plus a CLI; no hosted API.
- Code: MIT. Exercise content (catalogs, templates): CC BY-SA 4.0.
- Exercises are data (`ExerciseInstance` JSON), generators are pure functions of `(seed, level, format)`.
- Nothing ships without an independent answer check.

## Milestones

| | Scope | Status |
| --- | --- | --- |
| M0 | pnpm monorepo, `core`, `i18n`, `figures`, `verify`, CLI, 3 generators (combinations, linear equations, slope with figure), CI, docs | done |
| M1 | Grow the library to ~25 generators across algebra, geometry and statistics. `render-web` static app: pick topics, generate, answer, get hints and feedback. KaTeX bundled instead of CDN. Symbolic answer equivalence for expressions. Pack discovery instead of static imports. | next |
| M2 | Exam builder in the web app (choose exercises and how many, print / Save as PDF with answer key, standalone HTML, plan in the URL; CLI `exam --items`): done. Still to do: `render-pdf` (real PDF file, shuffled versions A/B). `export`: GIFT/Moodle XML, QTI, JSONL. More figure kinds (geometry shapes, bar/histogram, number line). | |
| M3 | `template-dsl`: restricted YAML tier for no-code authors, compiled to the same definitions and run through the same verify harness. Contribution site / template validator in the browser. | |
| M4 | Curriculum mapping (CCSS, others) and filters; adaptive practice mode; more locales; ~100 generators. | |

## Quality bar for every generator

1. Seeded and deterministic (golden tests).
2. Answer recomputed by an independent oracle on thousands of seeds per level.
3. Distractors model real mistakes, are unique and never equal the answer; each error type has a hint.
4. No degenerate draws (trivial values, zero, equal points, etc.).
5. Prompts are message keys with at least several phrasings; English has every key; other locales may be partial and fall back to English per key.
6. A worked solution is included.

## Open questions

- Fluent vs ICU MessageFormat: M0 uses ICU via `intl-messageformat`. Revisit if translators prefer Fluent.
- Figure spec scope: M0 has a Cartesian plane with lines, segments and points only.
- How to version `ExerciseInstance` once third parties store instances (currently `schemaVersion: 1`).
