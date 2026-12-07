# ExamMaker

Open-source generator of math exercises and exams for grades 6 to 9. Every exercise is **seeded** (same seed and
level give the same exercise on any machine), **verified** (answers are recomputed independently, never trusted
from the generator), and **localisable** (prompts are message keys plus parameters, English first, other languages
as drop-in locale packs).

> Status: **132 generators** in 14 areas (numeral systems, sets, integers, rational numbers, fractions, decimals,
> sequences, algebra, proportionality, measurement, geometry with figures, statistics, probability and
> combinatorics), each with 1 to 5 difficulty levels and up to six answer types, in English and Spanish.
> Use them in the [web app](https://volatuz.github.io/ExerciseMaker/), from your own code through the
> [API](#use-it-from-code-the-api), or from the command line. See [docs/plan.md](docs/plan.md) for the roadmap.

## Use it in the browser

**<https://volatuz.github.io/ExerciseMaker/>**: nothing to install, works offline once loaded.

- **Filters** (both views): narrow the pickers to a **stage** (primary, lower secondary, upper secondary...: where
  a level's content is typically taught, on one scale for every country) and to a **curriculum grade** (Colombia's
  MEN standards, grades 6 and 7; the US Common Core, grades 3 to 8 and high school). A stage also moves the exercise
  to its first level at that stage.
- **Practice**: choose Area › Topic › Exercise, a level and an answer type; answer, get a hint for the mistake you
  made, and see the worked solution. The state lives in the URL
  (`#g=<generator>&l=<level>&f=<format>&s=<seed>&lang=<locale>`), so a link reproduces the same exercise.
- **Build exam** (second tab): add rows of exercises (exercise, level, answer type, how many), reorder or remove
  them, set a title and a seed. The preview is exactly what prints: questions first, then (optionally) the answer
  key with a quick-grading grid and worked solutions on a new page. **Print / Save as PDF** opens the browser's
  print dialog; **Download HTML** saves a standalone page. The plan lives in the URL
  (`#view=exam&seed=<s>&q=<generator>_<level>_<count>_<format>&...`), so a link regenerates the same exam. Limits:
  50 per row, 40 rows, 200 questions per exam.

Answer types: multiple choice, typed answer (one or several fields), true or false, multi-select, ordering and
matching. Each exercise opens in the type that suits it best (typed answers for calculations, ordering for
comparisons) and offers the others it supports. With five levels they are called Very easy, Easy, Medium, Hard and
Very hard.

## Use it from code (the API)

The same generators, with every text already in the language you ask for, as one JavaScript module with no
dependencies. It runs in Node and in the browser, offline: no server and no network calls. There are two ways to
get it; both are the same file and behave identically (CI checks it).

### 1. npm package (Node, bundlers, TypeScript)

```sh
npm install exammaker
```

On npm: <https://www.npmjs.com/package/exammaker>.

```js
import { list, generate, exam } from "exammaker";
```

It is an ES module (use `import`, or `await import()` from CommonJS), needs Node 18 or later and includes its
TypeScript types. To freeze the exact exercises a seed gives, pin an exact version (`exammaker@1.0.0`).

### 2. ES module from the website (any web page, no install)

```html
<script type="module">
  import { list, generate, exam } from "https://volatuz.github.io/ExerciseMaker/api/v1/exammaker.js";

  const [e] = generate({ generator: "fractions.add-subtract", level: 2, locale: "es", seed: 7 });
  document.body.textContent = `${e.prompt} ${e.math} = ${e.answer.text}`;
</script>
```

`/api/v1/` always serves the latest 1.x version, built from `main`; its types are at
[`api/v1/exammaker.d.ts`](https://volatuz.github.io/ExerciseMaker/api/v1/exammaker.d.ts) and
[`api/v1/`](https://volatuz.github.io/ExerciseMaker/api/v1/) is a live example where you can try every exercise.
Each pull request also publishes its own copy under `pr-preview/pr-<N>/api/v1/`.

### `list(options?)`: what there is

```js
list({ locale: "es", topic: "fractions" });
// [{ id: "fractions.add-subtract", name: "Suma y resta de fracciones",
//    area: { id: "fractions", name: "Fracciones" }, subtopic: { id: "operations", name: "Operaciones con fracciones" },
//    levels: 5, levelNames: ["Muy fácil", "Fácil", "Medio", "Difícil", "Muy difícil"],
//    formats: ["open", "choice", "true-false"], formatNames: ["Respuesta abierta", "Opción múltiple", "Verdadero o falso"],
//    defaultFormat: "open", description: "Add and subtract fractions. Level 0: same denominator; ...",
//    topic: "arithmetic.fractions", tags: [...], curriculum: [...],
//    skills: [{ id: "math.number.fractions.operations", name: "Operaciones con fracciones" }],
//    stages: [{ id: "primary", name: "Primaria" }, { id: "primary", ... }, { id: "lower-secondary", ... }, ...],
//    grades: [{ framework: { id: "US.CCSS", name: "Estados Unidos (Common Core)" }, grade: { id: "5", name: "Grado 5" } }] }, ...]

list({ curriculum: "CO.MEN", grade: "6", stage: "primary", skill: "math.number" });
```

Every generator in the web app's order (Area › Subtopic › exercise). `description` is the author's English summary
of what each level asks. Filters combine; each one given must match:

| Option | Keeps generators… |
| --- | --- |
| `topic` | whose id, area, area.subtopic, topic path or tags equal it or start with it plus a dot (`"geometry"`, `"integers.number-theory"`, `"statistics"`) |
| `skill` | that practise this skill or one below it (`"math.number.fractions"`; see `skills()`) |
| `stage` | with at least one level at this stage (see `stages()`) |
| `curriculum` | listed by this framework or code: `"CO.MEN"`, `"CO.MEN.6"`, `"US.CCSS.7.RP"` (see `curricula()`) |
| `grade` | with `curriculum` set to a framework id: listed for this grade (`"6"`, `"HS"`) |

`skills`, `stages` and `grades` describe each generator: what it practises (the main skill first), the stage of
each level (one per level, easiest first), and every curriculum grade that lists it. Three functions describe the
values: `stages({ locale })` the six stages from early childhood to advanced university courses, `skills({ locale })`
the skill graph (each skill with its `parent` and `prereqs`), `curricula({ locale })` the frameworks and their grades.
These arrived in 1.1.

### Packs

Generators come in packs (one subject and band of stages each). `packs()` lists the packs in use, with their
`subject`, `stages` and number of generators. `use(pack)` adds a pack you built against the repository's packages
(`Pack` from `packages/core`); from then on `list`, `generate` and `exam` include it. It throws a `RangeError`,
changing nothing, when the pack clashes with those in use (same generator id or message key, or a key under another
pack's prefix). Both arrived in 1.1.

### `generate(options)`: exercises

| Option | Default | |
| --- | --- | --- |
| `generator` | (required) | An id from `list()` |
| `level` | `0` | `0` (easiest) to `levels - 1` |
| `format` | the generator's default | `choice`, `open`, `true-false`, `multi-select`, `order` or `match`, among those it supports |
| `seed` | `"1"` | Any string or number up to 64 characters |
| `count` | `1` | 1 to 50; all different when the generator has that much variety at that level |
| `locale` | `"en"` | `"en"` or `"es"` (see `locales()`) |

It returns an array of exercises, plain JSON ready to show:

```js
const [e] = generate({ generator: "fractions.add-subtract", level: 2, locale: "es", seed: 7 });
// {
//   id: "fractions.add-subtract/L2/7/0/open", generator: "fractions.add-subtract", level: 2, levels: 5,
//   format: "open", seed: "7", index: 0, locale: "es", fallback: false,
//   prompt: "Halla el valor de la expresión:",
//   math: "\\frac{1}{2}+\\frac{5}{8}+\\frac{5}{7}",
//   directive: "Escribe la respuesta.",
//   fields: ["Respuesta"],
//   answer: { text: "103/56", math: "\\frac{103}{56}", key: "103/56", solution: { format: "open", values: ["103/56"] } },
//   steps: [{ text: "Escribe todas las fracciones con el mínimo común denominador, 56.",
//             math: "\\frac{28}{56}+\\frac{35}{56}+\\frac{40}{56}" }, ...],
//   hints: { general: "Busca primero un denominador común...", "frac-wrong-op": "Revisa cada signo..." },
//   instance: { schemaVersion: 2, ... }   // the raw, language-neutral exercise (docs/schema.md); 3 only when it
//                                          // uses something new in v3, such as a circle in its figure
// }
```

What to show depends on `format`:

| `format` | Shown fields | `answer.solution` |
| --- | --- | --- |
| `choice` | `options`: the answer and its distractors, in a fixed shuffled order | `{ option }`: index of the right option |
| `open` | `fields`: one label per value to type | `{ values }`: the value of each field, as typed |
| `true-false` | `claim`: a proposed answer | `{ true }`: whether the claim is right |
| `multi-select` | `options`, each with `correct` | `{ options }`: indices of the right ones |
| `order` | `items` to put in order | `{ order }`: item indices in the right order |
| `match` | `left` and `right` | `{ pairs }`: for each left item, the index of its right item |

- Texts (`prompt`, option `text`, `steps`, `hints`) are plain text in the requested language, with that language's
  decimal separator (`3,5` in Spanish).
- `math` fields are LaTeX: render them with [KaTeX](https://katex.org) or MathJax, or show the `text` next to them.
- `figure`, when there is one, is `{ svg, alt }`: a standalone SVG element and its description for screen readers.
- `answer.key` is what an answer key prints (`"c"`, `"V"`/`"T"`, `"1b 2a"`), `answer.text` the full answer.
- `hints` maps each mistake a wrong option or typed value models to a hint (plus `general`). For `choice`, each
  wrong option's mistake is in `instance.distractors[k].errorType`.
- `fallback` is `true` when some text is not translated into `locale` yet and is shown in English. English is always
  complete; Spanish is complete today.

### `exam(options)`: a whole exam

```js
const x = exam({
  items: [
    { generator: "fractions.add-subtract", level: 1, count: 5 },
    { generator: "geometry.slope-two-points", count: 2, format: "choice" },
  ],
  seed: "parcial-1",
  locale: "es",
  title: "Parcial 1",
});
x.exercises;  // 7 exercises, as generate() returns them, in row order
x.key;        // ["−18/35", "1/30", "21/20", "7/24", "16/55", "b", "c"]
x.html;       // standalone printable page: questions, then the answer key and worked solutions
```

| Option | Default | |
| --- | --- | --- |
| `items` | (required) | Rows `{ generator, level?, count?, format? }` (defaults 0, 1, the generator's default), or the same as text: `"fractions.add-subtract_1_5,geometry.slope-two-points_0_2_choice"` (the `q=` values of a web exam-builder link) |
| `seed` | `"1"` | Same rows and seed give the same exam as the web exam builder |
| `locale` | `"en"` | |
| `title` | "Exam" in that language | |
| `answerKey` | `true` | Add the key and worked solutions after the questions |
| `renderMath` | (none) | LaTeX to HTML, e.g. `(tex) => katex.renderToString(tex, { throwOnError: false })`. Without it the page loads KaTeX from a CDN when opened |

Rows that repeat a generator, level and format continue the same sequence, so they add new questions rather than
copies. The result also has `title`, `seed`, `locale` and `rows` (with the defaults filled in). Limits: 40 rows,
50 per row, 200 questions.

### Errors, determinism and versions

- A bad option (unknown generator, a level or format the generator lacks, count out of range, unknown locale,
  skill, stage or grade) throws a `RangeError` whose message names the problem and the allowed values.
- Results depend only on the options: the same options give the same exercises in Node, in any browser and in the
  web app. `VERSION` says which version you have, `locales()` which languages, `LIMITS` the limits above.
- Within 1.x the functions and fields above stay; new versions add generators, levels, answer types, fields and
  languages. Existing levels are kept as they are, so a seed keeps giving the same exercise; if a fix ever has to
  change one, the release notes say so. Pin an exact npm version to rule that out.

## Use it from the command line

Requirements: Node 20+ and [pnpm](https://pnpm.io) 9 (`corepack enable` installs it).

```sh
pnpm install
pnpm test

# list generators (id, topic, levels, answer types, description)
pnpm exammaker list

# 3 exercises per generator, seed 42, level 1, as JSON
pnpm exammaker generate --topic all --n 3 --seed 42 --level 1

# human-readable, in Spanish
pnpm exammaker generate --topic combinatorics --n 3 --seed 42 --level 2 --text --locale es

# only one answer type
pnpm exammaker generate --topic fractions --n 2 --format true-false --text

# write the slope figures as SVG files
pnpm exammaker generate --topic slope --n 2 --seed 1 --level 1 --svg-dir out/figures

# one-page HTML exam with answer key (print to PDF from the browser)
pnpm sample          # writes samples/exam.html and samples/figures/*.svg

# an exact exam plan: generator:level:count[:format], in order (same exam as the web exam builder)
pnpm exammaker exam --items algebra.linear-equations:1:3,geometry.slope-two-points:0:2 --seed 7 --key --locale es --title "Parcial 1" --out out/parcial.html

# web app: practice mode and exam builder
pnpm web             # dev server, prints the local URL
pnpm web:build       # static site in packages/render-web/dist

# the API package
pnpm api:build       # packages/api/dist: exammaker.js, exammaker.d.ts
pnpm api:check --pack   # the bundle matches the source; the packed tarball installs and works
```

`--topic` matches a generator id, a topic path, a tag, or a word in the id (`combinatorics`, `algebra`, `slope`,
`all`). `--level` goes from `0` (easiest) to `4`; an exercise with fewer levels uses its hardest. `--format` keeps
only the exercises that offer that answer type.

## What an exercise looks like

Underneath, a generator returns a language-neutral instance: message keys and parameters, never prose. The CLI's
`generate` prints these; the API renders them and keeps them under `instance`.

```jsonc
{
  "schemaVersion": 2,
  "id": "geometry.slope-two-points/L1/42/0",
  "generator": "geometry.slope-two-points", "seed": "42", "index": 0, "level": 1, "levels": 3, "format": "choice",
  "topic": "analytic-geometry.linear-function", "tags": ["slope", "coordinate-plane", "figure"],
  "prompt": { "key": "slope.prompt.6", "params": { "a": "A(7, 6)", "b": "B(6, −7)" } },
  "figure": { "kind": "cartesian", "viewport": { ... }, "elements": [ ... ] },
  "params": { "case": "general", "a": ["7/1", "6/1"], "b": ["6/1", "-7/1"] },
  "answer": { "kind": "rational", "value": { "num": 13, "den": 1 }, "display": "13", "math": "13", "equivalence": "value" },
  "distractors": [ { "display": "1/13", "math": "\\frac{1}{13}", "errorType": "inverted-ratio" }, ... ],
  "hints": { "general": { "key": "hint.slope.general" }, "inverted-ratio": { "key": "hint.inverted-ratio" }, ... },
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
| `packages/curriculum` | The skill graph, curriculum framework files (grades and codes) and the names of skills, stages and grades |
| `packages/kit-math` | Helpers shared by the math packs (numbers, distractors, ordering, coordinate plane, charts, expressions) |
| `packages/registry` | The packs the apps ship, combined into one registry (generators, browsing tree, catalogs) |
| `packages/verify` | Test harness: invariants, independent-oracle fuzzing, variety, determinism |
| `packages/render-web` | Web app (practice and exam builder) and the printable exam sheet / standalone HTML renderer |
| `packages/cli` | The `exammaker` command |
| `packages/api` | The `exammaker` npm package and the `/api/v1/` module: `list`, `generate`, `exam` |
| `packs/math-basics` | The math pack for primary to upper secondary (132 generators): manifest, `en`/`es` catalogs, oracles, golden files |
| `scripts/` | Browser checks of the web app (`e2e.mjs`), the API check, translation coverage |
| `docs/` | [Plan](docs/plan.md), [architecture](docs/architecture.md), [schema](docs/schema.md), [hosting and checks](docs/deploy.md) |

## Contributing

Adding an exercise is the easiest way in: see [CONTRIBUTING.md](CONTRIBUTING.md).

## Licence

Code: [MIT](LICENSE). Exercise content (catalogs, templates): [CC BY-SA 4.0](LICENSE-CONTENT.md).
