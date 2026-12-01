# Contributing to ExamMaker

Thank you! The most valuable contribution is **a new exercise generator**. Translations and bug reports come next.

## Add an exercise (TypeScript tier)

Work in a pack, for example `packs/math-basics`. Read `packs/math-basics/src/slope.ts` (figure + distractors) or
`combinations.ts` (several problem kinds) first; each is a few hundred lines.

1. **Create `src/<name>.ts`** and export `defineExercise({ id, topic, tags, curriculum, description, generate })`.
   - `id` is dotted and stable, e.g. `algebra.quadratic-roots`. Never rename it later.
   - `generate({ rng, level })` returns an exercise body, or `null` to redraw. Levels are `0`, `1`, `2`.
   - **Use `rng` for all randomness.** `Math.random` is forbidden and the test suite fails if you use it.
   - **Choose the answer first, then derive the problem** (as the linear-equation generator does), so answers
     are exact and never need rounding.
2. **Fill in the whole instance**: `prompt` (a message key plus params, never English prose), `math` (LaTeX),
   `params` (the raw numbers you drew, as plain JSON), `answer`, exactly three `distractors`, `hints`
   for each distractor's `errorType`, and `solution` steps. Distractors should model real student mistakes
   (sign slip, inverted ratio, forgot to divide). Use `pickRationalDistractors` to guarantee they are distinct
   and never equal the answer.
3. **Add messages** to `packs/<pack>/locales/en.json` (several phrasings per prompt keep exams varied). Only
   English is required: a new exercise can merge without other languages, and shows in English (with a short
   note) until someone translates it. If you speak another language, add the keys to its locale file too.
   Keep numbers language-neutral: write decimals with a point (`3.5`); renderers show `3,5` in Spanish. Separate
   lists that can contain decimals with `"; "`, not `", "`. An answer or option that is a word (for example
   "undefined") needs a `displayMessage` key; the test suite rejects untranslatable words.
4. **Register** the generator in the pack's `src/index.ts`.
5. **Write an independent oracle** in `packs/<pack>/test/oracles.ts`: code that recomputes the answer from
   `instance.params` with a *different method* (brute force, a parser, substitution). The generator must never
   vouch for itself. Add a case to `test/math-basics.test.ts` (or your pack's test file) with minimum-variety
   thresholds.
6. Run `pnpm test` (creates golden files under `test/golden/` on first run; review and commit them) and
   `pnpm typecheck`. Try it: `pnpm exammaker generate --topic <your-topic> --n 5 --level 2 --text`.

### Definition of done

- Fuzz over thousands of seeds per level passes: no crashes, no degenerate values (zero, NaN, trivial cases),
  distractors unique and never equal to the answer.
- Same seed gives the same exercise.
- Every prompt, hint and solution step is a message key present in `en`.
- Level 0 is approachable, level 2 is a real step up. Say how in `description`.

## Coming later: no-code YAML tier

A restricted YAML template format (`packages/template-dsl`) will let teachers add exercises without writing
TypeScript: declare variables with ranges and constraints, a LaTeX template, an answer expression and
distractor formulas. It will compile to the same `defineExercise` objects and pass through the same verify
harness. Until it lands, the TypeScript tier above is the way in; contributors who would use the YAML tier are
welcome to comment on [docs/plan.md](docs/plan.md).

## Translations

English (`en.json`) is the source text and must always be complete. Every other language is optional and can
be partial: any key a language lacks is shown in English, and the web app shows a short note on that exercise.

To start a language, create `<locale>.json` next to `en.json` in `packs/<pack>/locales/`,
`packages/render-web/locales/` and `packages/cli/locales/`, translate as many values as you like (keep
`{placeholders}` exactly), and register it (the pack's `src/index.ts`, `packages/render-web/src/locales.ts`,
`packages/cli/src/text.ts`). Add its name as `ui.locale.<locale>` in the web `en.json`. Use natural phrasing, not
word-for-word.

- `pnpm test` checks what you translated: only English keys, the same `{placeholders}`, valid ICU syntax.
- `pnpm i18n:coverage` shows each language's progress; `pnpm i18n:coverage --missing <locale>` lists what is
  left. CI adds the same table to each run's summary.

## Licensing and conduct

Code is MIT. Catalogs and templates are CC BY-SA 4.0 ([LICENSE-CONTENT.md](LICENSE-CONTENT.md)); by contributing
you agree to these licences. Please follow the [Code of Conduct](CODE_OF_CONDUCT.md).

## Do not port code from closed sources

Write generators from your own understanding of the mathematics. Do not paste code or text from proprietary
exercise software or textbooks.
