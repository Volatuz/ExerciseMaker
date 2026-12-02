# ExerciseInstance schema (v2) — reference stub

Authoritative types: [`packages/core/src/types.ts`](../packages/core/src/types.ts). All fields are plain JSON.
This page is a stub; a generated JSON Schema is planned for M1.

| Field | Type | Notes |
| --- | --- | --- |
| `schemaVersion` | `2` | Bumped on breaking changes. v2 added `levels` and `format` and removed `difficulty`. |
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
  | { kind: "expression"; canonical; display; math?; equivalence: "normalized-string" | "symbolic" }  // symbolic: M1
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

`{ kind: "cartesian", viewport, gridStep, alt: MessageRef, elements }` where an element is a `line` (through two
points, extended to the viewport), a `segment`, or a labelled `point`. `roles` select colours. Rendering is
`renderSvg(spec, { title })` in `@exammaker/figures`.

## Message catalogs

`packs/<pack>/locales/<locale>.json` maps keys to ICU MessageFormat strings. Parameters are passed as strings or
numbers by the generator and formatted without locale-specific grouping.
