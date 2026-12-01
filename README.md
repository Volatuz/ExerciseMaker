# ExamMaker

Open-source generator of math exercises and exams. Every exercise is **seeded** (same seed and level give
the same exercise on any machine), **verified** (answers are recomputed independently, never trusted from the
generator), and **localisable** (prompts are message keys plus parameters, English first, other languages as
drop-in locale packs).

> Status: **M0**. 50 generators (integers, fractions, decimals, equations, rule of three, lengths, geometry, statistics, probability, combinatorics), a CLI, a declarative figure renderer and the verification harness.
> Not yet usable by students; see [docs/plan.md](docs/plan.md) for the roadmap.

## Quick start

Requirements: Node 20+ and [pnpm](https://pnpm.io) 9.

```sh
pnpm install
pnpm test

# list generators
pnpm exammaker list

# 3 exercises per generator, seed 42, level 1, as JSON
pnpm exammaker generate --topic all --n 3 --seed 42 --level 1

# human-readable, in Spanish
pnpm exammaker generate --topic combinatorics --n 3 --seed 42 --level 2 --text --locale es

# write the slope figures as SVG files
pnpm exammaker generate --topic slope --n 2 --seed 1 --level 1 --svg-dir out/figures

# one-page HTML exam with answer key (print to PDF from the browser)
pnpm sample          # writes samples/exam.html and samples/figures/*.svg

# an exact exam plan: generator:level:count, in order (same exam as the web exam builder)
pnpm exammaker exam --items algebra.linear-equations:1:3,geometry.slope-two-points:0:2 --seed 7 --key --locale es --title "Parcial 1" --out out/parcial.html

# web app: practice mode (answer, get hints) and exam builder (pick exercises and how many, print with answer key)
pnpm web             # dev server, prints the local URL
pnpm web:build       # static site in packages/render-web/dist
```

The practice app keeps its state in the URL (`#g=<generator>&l=<level>&s=<seed>&lang=<locale>`), so a link
reproduces the same exercise. UI strings live in `packages/render-web/locales/`.

**Build exam** (the second tab) makes a printable exam: choose Area › Topic › Exercise, a level and how many, and
add it; repeat for each kind of exercise, reorder or remove rows, set a title and a seed. The preview below is
exactly what prints: questions on the first pages, then (optionally) the answer key with a quick-grading grid and
worked solutions on a new page. **Print / Save as PDF** opens the browser's print dialog (choose "Save as PDF");
**Download HTML** saves a standalone page. The plan lives in the URL
(`#view=exam&seed=<s>&q=<generator>_<level>_<count>&...`), so a link regenerates the same exam. Limits: 50 per
row, 200 questions per exam.

Topics match a generator id, a topic path, a tag, or a word in the id (`combinatorics`, `algebra`, `slope`, `all`).
`--level` is `0` (easy), `1` or `2` (hard).

## What an exercise looks like

```jsonc
{
  "id": "geometry.slope-two-points/L1/42/0",
  "prompt": { "key": "slope.prompt.2", "params": { "a": "A(−3, 2)", "b": "B(1, −4)" } },
  "figure": { "kind": "cartesian", "viewport": { ... }, "elements": [ ... ] },
  "answer": { "kind": "rational", "value": { "num": -3, "den": 2 }, "equivalence": "value", "display": "−3/2" },
  "distractors": [ { "display": "−2/3", "errorType": "inverted-ratio" }, ... ],
  "hints": { "inverted-ratio": { "key": "hint.inverted-ratio" } },
  "solution": [ { "message": { "key": "slope.step.formula" }, "math": "m=\\frac{y_2-y_1}{x_2-x_1}" }, ... ]
}
```

See [docs/schema.md](docs/schema.md) and [docs/architecture.md](docs/architecture.md).

## Repository layout

| Path | Purpose |
| --- | --- |
| `packages/core` | Schema types, `defineExercise`, seeded RNG, rational arithmetic, answer matching |
| `packages/i18n` | ICU MessageFormat catalog, pluggable locales |
| `packages/figures` | Declarative figure spec to SVG |
| `packages/verify` | Test harness: invariants, independent-oracle fuzzing, variety, determinism |
| `packages/render-web` | Web app (practice and exam builder) and the printable exam sheet / standalone HTML renderer |
| `packages/cli` | The `exammaker` command |
| `packs/math-basics` | The first generator pack and its `en`/`es` catalogs |

## Contributing

Adding an exercise is the easiest way in: see [CONTRIBUTING.md](CONTRIBUTING.md).

## Licence

Code: [MIT](LICENSE). Exercise content (catalogs, templates): [CC BY-SA 4.0](LICENSE-CONTENT.md).
