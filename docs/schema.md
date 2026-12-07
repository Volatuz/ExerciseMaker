# ExerciseInstance schema (v2 and v3): reference

Authoritative types: [`packages/core/src/types.ts`](../packages/core/src/types.ts). All fields are plain JSON.
This page is a summary; a generated JSON Schema is planned. The API (`exammaker` package) returns these instances
under `instance`, next to the rendered texts.

| Field | Type | Notes |
| --- | --- | --- |
| `schemaVersion` | `2` or `3` | `3` only when the instance uses a v3 feature, else `2`; see [Versions](#versions). v2 added `levels` and `format` and removed `difficulty`. |
| `id` | string | `${generator}/L${level}/${seed}/${index}`, plus `/${format}` when the format is not `choice`; deterministic. |
| `generator` | string | Stable dotted id of the generator. |
| `seed`, `index`, `level` | string, int, `0`–`4` | Reproduce the instance with `generate(def, {seed, level, index, format})`. |
| `levels` | `1`–`5` | How many levels the generator has; `level` is below it. |
| `format` | `ResponseFormat` | How the student answers; see below. |
| `topic`, `tags`, `curriculum` | string, string[], string[] | Classification. Curriculum codes are free-form (e.g. `US.CCSS.8.EE.B.5`). |
| `prompt` | `{ key, params? }` | Message reference rendered by the locale catalog. Never English prose. |
| `math` | string? | LaTeX displayed with the prompt. |
| `figure` | `FigureSpec`? | Declarative figure, see below. |
| `params` | object | Raw parameters the generator drew. Independent checkers recompute the answer from these. |
| `answer` | `Answer` | See below. |
| `distractors` | `{display, math?, displayMessage?, errorType}[]` | Plausible wrong answers of a single-value answer, each tagged with the mistake that produces it: exactly 3 for `choice` and `true-false`, any number for `open` (used to recognise typed mistakes), none for the other formats. |
| `hints` | `Record<errorType, MessageRef>` | One hint per error type present in `distractors`, plus optional `general`. |
| `solution` | `{message, math?}[]` | Worked steps. |

## Levels and formats

A generator declares how many levels it has (`levels`, 1 to 5) and the formats it supports (`formats`, the first
being its default). `choice`, `open` and `true-false` (`STANDARD_FORMATS`) ask the same question from the same
seed: the renderer builds the options from the answer and its distractors, and the true/false claim is the answer
or one distractor (true about half of the time). `OPEN_FIRST` is the same three with the typed answer first, the
default for calculations. The web app opens each exercise in its default format and keeps a format the student picks
while they stay on that exercise. The other formats have answers of their own:

| Format | Answer kinds | The student… |
| --- | --- | --- |
| `choice` | rational, keyword, expression | picks one of the answer and its 3 distractors |
| `true-false` | rational, keyword, expression | says whether the shown claim is the answer |
| `open` | rational, keyword, expression, multi | types the value (one field per part of a `multi` answer) |
| `multi-select` | select | ticks every correct option (3 to 8 options, at least one right and one wrong) |
| `order` | order | puts 3 to 8 items in order (never already shown in order) |
| `match` | match | pairs each left item with a right item (2 to 8 pairs; the right column may have extra items) |

## Answer

```ts
type ValueAnswer =
  | { kind: "rational"; value: {num, den}; display; math?; equivalence: "value" | "reduced" | "decimal"; tolerance?; form? }
  | { kind: "keyword";  accepted: string[]; display; displayMessage? }
  | { kind: "expression"; canonical; display; math?; equivalence: "normalized-string" | "symbolic" }  // symbolic: planned, compared as text today
type Item = { display; math?; displayMessage? }
type Answer =
  | ValueAnswer
  | { kind: "multi"; parts: { label: MessageRef; answer: ValueAnswer }[] }
  | { kind: "select"; options: (Item & { correct: boolean; errorType? })[] }
  | { kind: "order"; items: Item[]; order: number[] }        // order[pos] = index of the item at that position
  | { kind: "match"; left: Item[]; right: Item[]; pairs: number[] }  // pairs[i] = right index for left[i]
```

Equivalence rules (`checkAnswer` in core): `value` accepts any equal form (`1/2`, `2/4`, `0.5`, `0,5`, `\frac{1}{2}`);
`reduced` accepts only integers and lowest-terms fractions; `decimal` accepts within `tolerance`. A typed answer may
start with `x =`. `form` (`fraction`, `mixed` or `decimal`) also requires the typed value to be written that way,
for questions such as "write 3/4 as a decimal". `checkSelection`, `checkOrder` and `checkMatch` check the other
formats; items that look the same are interchangeable in `order`.

Word-valued answers and options (for example a slope that is "undefined") carry a `displayMessage`: renderers show
that message in the reader's language, while `display` stays the stable English text used for ordering, comparison
and tests. The verify harness rejects any answer or option whose `display` contains a word (three or more letters)
without a `displayMessage`. Numbers, fractions and single-letter variables (`x = 3`) need none.

## FigureSpec

`{ kind: "cartesian" | "plain", viewport, gridStep, alt: MessageRef, elements }`. A `cartesian` figure has a grid,
axes and tick labels; a `plain` one only its elements, at the same scale on both axes. An element is one of:

| Element | Fields |
| --- | --- |
| `line` | `through: [Point, Point]`, extended to the viewport; `dashed?` |
| `segment` | `from`, `to`; `dashed?` |
| `point` | `at`, `label?` |
| `polygon` | `points`, lightly filled (`fill?` opacity); `dashed?` |
| `arrow` | `from`, `to` (a translation vector) |
| `arc` | angle mark: `center`, `radius`, `from`, `to` in degrees (a 90° mark is a small square) |
| `protractor` | `center`, `radius`: a half circle with a degree scale both ways |
| `text` | `at`, `text` (language-neutral fallback), `message?` (translated label), `size?`, `anchor?`, `bold?` |
| `circle` (v3) | `center`, `radius` in figure units; `fill?` opacity (default empty); `dashed?`. On a cartesian plane whose axes have different scales it is drawn as the matching ellipse. |
| `polyline` (v3) | `points`, joined in order and not closed (a function graph, a broken line), clipped to the viewport; `dashed?` |

Every element takes an optional `role`, which selects its colour. Labels are language-neutral (point names,
numbers); anything worded goes in `message`, the alt text or the prompt. Rendering is
`renderSvg(spec, { title, id, t })` in `@exammaker/figures`, where `t` translates messages.

## Versions

Version 3 only adds to version 2: two figure elements (`circle`, `polyline`) today, and later the first new answer
kinds. An instance says `3` only when it uses one of them, and `2` otherwise, so:

- every instance that existed before v3 still says `2` and is byte-identical (the golden files prove it, and
  `math-basics` has a test that all its exercises stay v2);
- a program written for v2 keeps working: it can read every v2 instance and skip, or ask for an upgrade on, a v3 one.

`schemaVersionOf(instance)` and `v3Features(instance)` (core `schema.ts`) say which version an instance needs and
why; `generate` sets the field with them, and the verify harness rejects an instance whose version does not match
what it uses. A new v3 feature is listed in `V3_FIGURE_ELEMENTS` or `V3_ANSWER_KINDS` and supported by every
renderer (figures, web app, API) before a generator uses it. A breaking change would be version 4.

## Message catalogs

`packs/<pack>/locales/<locale>.json`, plus one file per group of generators in `locales/parts/<part>.<locale>.json`,
map keys to ICU MessageFormat strings; a key lives in exactly one file per language. Parameters are passed as
strings or numbers by the generator. Decimals are written with a point and shown with the reader's separator
(`3,5` in Spanish); lists that may hold decimals are separated by `"; "`. English must have every key; another
language may lack some, which then show in English.

## Classification of a generator (not in instances)

A definition may also declare `skills` (ids in the skill graph of `packages/curriculum`, the main one first) and
`levelInfo` (one `{ stage }` per level, easiest first). Neither is copied into instances, so adding or correcting
them never changes an exercise. Stages, from the earliest: `early-childhood`, `primary`, `lower-secondary`,
`upper-secondary`, `university-intro`, `university-advanced` (based on UNESCO's ISCED levels). A later level never
sits at an earlier stage. The API returns both in `list()` (`skills`, `stages`), together with the curriculum
grades that list the generator (`grades`).
