# Contributing to ExamMaker

Thank you! The most valuable contribution is **a new exercise generator**. Translations and bug reports come next.

## Add an exercise (TypeScript tier)

Work in a pack, for example `packs/math-basics`. Read `packs/math-basics/src/slope.ts` (figure + distractors) or
`combinations.ts` (several problem kinds) first; each is a few hundred lines.

1. **Create `src/<name>.ts`** and export `defineExercise({ id, topic, tags, curriculum, description, levels, formats, generate })`.
   - `id` is dotted and stable, e.g. `algebra.quadratic-roots`. Never rename it later.
   - `levels` is how many difficulty levels the exercise has, from 1 to 5; `generate` gets `level` from `0` to
     `levels - 1`. Use as many as the topic really has: one for a fact to learn, five for a skill that grows.
   - `formats` lists how students can answer, the default first: `STANDARD_FORMATS` (`choice`, `open`,
     `true-false`, all built from one answer and its distractors), and/or `multi-select`, `order` and `match`,
     which need answers of their own (see `docs/schema.md`). `generate({ rng, level, format })` gets the format
     being asked for; for a single value it can ignore it.
   - `generate` returns an exercise body, or `null` to redraw.
   - **Use `rng` for all randomness.** `Math.random` is forbidden and the test suite fails if you use it.
   - **Choose the answer first, then derive the problem** (as the linear-equation generator does), so answers
     are exact and never need rounding.
2. **Fill in the whole instance**: `prompt` (a message key plus params, never English prose), `math` (LaTeX),
   `params` (the raw numbers you drew, as plain JSON), `answer`, exactly three `distractors` (for a single-value
   answer; `multi`, `select`, `order` and `match` answers have none), `hints`
   for each distractor's `errorType`, and `solution` steps. Distractors should model real student mistakes
   (sign slip, inverted ratio, forgot to divide). Use `pickRationalDistractors` (or, in a math pack, `finish`
   and `pickDistractors` from `@exammaker/kit-math/kit`) to guarantee they are distinct and never equal the answer.
3. **Add messages** to `packs/<pack>/locales/en.json`, or to a topic file such as
   `packs/math-basics/locales/parts/<topic>.en.json` registered in `src/locales.ts` (several phrasings per prompt
   keep exams varied). A key may be defined in only one file per language. Only English is required: a new
   exercise can merge without other languages, and shows in English (with a short note) until someone translates
   it. If you speak another language, add the keys to its locale file too. Add the
   exercise's name for the web pickers as `ui.generatorName.<id>` in `packages/render-web/locales/*.json`.
   Keep numbers language-neutral: write decimals with a point (`3.5`); renderers show `3,5` in Spanish. Separate
   lists that can contain decimals with `"; "`, not `", "`. An answer or option that is a word (for example
   "undefined") needs a `displayMessage` key; the test suite rejects untranslatable words.
4. **Register** the generator in the pack's `src/index.ts`, place it in `src/taxonomy.ts`, and add a line to
   `src/classification.ts`: the skills it practises (ids from `packages/curriculum/skills/math.json`, main skill
   first; add a skill there, with its name in `packages/curriculum/locales/*.json`, if none fits) and the stage of
   each level (P primary, L lower secondary, U upper secondary: where that level's content is typically taught).
   If a curriculum framework lists the topic, add the generator under that grade and code in
   `packages/curriculum/frameworks/`, and give a new generator the same codes in `curriculum`. (To map an existing
   generator to another country, change only the framework file: `curriculum` is copied into every instance, so
   changing it changes published exercises.)
5. **Write an independent oracle** in `packs/<pack>/test/oracles/`: code that recomputes the answer from
   `instance.params` with a *different method* (brute force, a parser, substitution, exact rationals in
   `oracles/exact.ts`). The generator must never vouch for itself.
6. **Add one line to a case table** in `test/cases/<topic>.ts`: `{ def, oracle, minDistinct, kinds? }`, with one
   `minDistinct` number per level. The shared harness (`test/harness.ts`) runs everything else for it, at every
   level and in every format: fuzzing with invariants and the oracle, determinism,
   variety, the problem kinds each level must reach, and the golden file. A test fails if a generator has no case.
   Add `rigor` to pin how demanding each level is: `reach: [[k, share], …]` (at least that share of the questions
   handle k or more decimal places, and k never goes down from one level to the next), `maxPlaces` per level, and
   optionally `maxTrivial` (default 5% of answers that are 0, 1 or copied from the question). Then a change that
   makes a level easier by mistake fails the tests.
6b. **Keep each level's ranges in one table.** Declare a row of settings per level (sizes, decimal places, signs)
   and read it with `atLevel(table, level)` from `src/kit.ts`; `draw` and `decimalIn` pick counts and decimals from
   a row. Adding a level then means adding a row, and a missing row fails loudly instead of reusing the last one.
7. Run `pnpm test` (creates golden files under `test/golden/` and updates `test/fingerprints.json`; review and
   commit them) and `pnpm typecheck`. Look at the wording with
   `pnpm exec tsx packs/math-basics/test/peek.ts <id-prefix> 2 es`, or try it:
   `pnpm exammaker generate --topic <your-topic> --n 5 --level 2 --text`.

CI then opens in the browser only the exercises whose output changed (see `docs/deploy.md`); exercises that were
already checked and did not change are not checked again.

### Definition of done

- Fuzz over thousands of seeds per level passes: no crashes, no degenerate values (zero, NaN, trivial cases),
  distractors unique and never equal to the answer.
- Same seed gives the same exercise.
- Every prompt, hint and solution step is a message key present in `en`.
- The first level is approachable and each level is a real step up. Say how in `description`.
- Each level matches the stage it declares in `src/classification.ts`. In `math-basics` the hardest level matches
  what grades 6 to 9 actually work with: decimals reach ten-thousandths and millionths, not just thousandths. With
  five levels the app calls them Very easy, Easy, Medium, Hard and Very hard.

## Start a new pack

A new subject, or a band of stages `math-basics` does not cover (early childhood, university), goes in a pack of
its own, for example `packs/math-early`:

1. **`pack.json`**: `{ "id": "math-early", "subject": "math", "stages": ["early-childhood", "primary"],
   "keyPrefixes": ["early.", "hint.early-"] }`. Pick the prefixes once: every message key of the pack must start
   with one of them (the labels of its own areas and subtopics, `taxonomy.area.*` and `taxonomy.subtopic.*`, are
   the only exception), no other pack may use keys under them, and keys can never be renamed once published. So
   name error types `early-...`, which makes their hint keys `hint.early-...`.
2. **`package.json`** named `@exammaker/pack-<id>`, depending on `@exammaker/core` (and `@exammaker/kit-math` for
   the math helpers), and **`src/index.ts`** exporting `pack: Pack` with `manifest`, `generators`, `locales`,
   `taxonomy` and, if it uses the kit, `libraries: [kitMath]`.
3. **Ship it**: add it to `bundledPacks` in `packages/registry/src/index.ts` (and the dependency to that
   package.json). The registry refuses the pack if anything clashes, and `packages/registry/test` checks that every
   folder under `packs/` is shipped with a matching `pack.json`.
4. **Tests** as for any exercise, plus `packProblems(pack)` returning `[]` and a fingerprint test writing
   `test/fingerprints.json` (copy `packs/math-basics/test/pack.test.ts`). Pull requests that only change your pack
   run only its tests and the shared packages' (see `docs/deploy.md`).

## Coming later: no-code YAML tier

A restricted YAML template format (`packages/template-dsl`) will let teachers add exercises without writing
TypeScript: declare variables with ranges and constraints, a LaTeX template, an answer expression and
distractor formulas. It will compile to the same `defineExercise` objects and pass through the same verify
harness. Until it lands, the TypeScript tier above is the way in; contributors who would use the YAML tier are
welcome to comment on [docs/plan.md](docs/plan.md).

## Translations

English (`en.json`) is the source text and must always be complete. Every other language is optional and can
be partial: any key a language lacks is shown in English, and the web app shows a short note on that exercise.

To start a language, create `<locale>.json` next to each `en.json` (and `<part>.<locale>.json` next to each
`<part>.en.json` in `packs/math-basics/locales/parts/`) in `packs/<pack>/locales/`, `packages/render-web/locales/`,
`packages/curriculum/locales/` and `packages/cli/locales/`. Translate as many values as you like (keep
`{placeholders}` exactly), and register the files (the pack's `src/locales.ts`, `packages/render-web/src/locales.ts`, `packages/curriculum/src/index.ts`,
`packages/cli/src/text.ts`). Add its
name as `ui.locale.<locale>` in the web `en.json`. The API (`packages/api`) offers every language those files
register, with no change of its own. Use natural phrasing, not word-for-word.

- `pnpm test` checks what you translated: only English keys, the same `{placeholders}`, valid ICU syntax.
- `pnpm i18n:coverage` shows each language's progress; `pnpm i18n:coverage --missing <locale>` lists what is
  left. CI adds the same table to each run's summary.

## Change the API

`packages/api` is the public `exammaker` package (see the README). Its functions and fields are a promise to
other people's code: within a major version, add options and fields but do not rename or remove them, and keep
existing levels producing the same exercises. A new generator, level, answer type or language needs no API change;
it appears in `list()` by itself.

- `pnpm test` runs `packages/api/test`: every generator in every answer type and language goes through the API.
- `pnpm api:build && pnpm api:check --pack` builds the bundle, checks it gives exactly what the source gives, packs
  it and uses it from a clean install. CI also checks the website copy in a browser.
- A release changes `version` in `packages/api/package.json` and `VERSION` in `packages/api/src/index.ts` together
  (the build fails if they differ); see [docs/deploy.md](docs/deploy.md#publishing-the-npm-package).

## Licensing and conduct

Code is MIT. Catalogs and templates are CC BY-SA 4.0 ([LICENSE-CONTENT.md](LICENSE-CONTENT.md)); by contributing
you agree to these licences. Please follow the [Code of Conduct](CODE_OF_CONDUCT.md).

## Do not port code from closed sources

Write generators from your own understanding of the mathematics. Do not paste code or text from proprietary
exercise software or textbooks.
