# ExerciseInstance schema (v1) — reference stub

Authoritative types: [`packages/core/src/types.ts`](../packages/core/src/types.ts). All fields are plain JSON.
This page is a stub; a generated JSON Schema is planned for M1.

| Field | Type | Notes |
| --- | --- | --- |
| `schemaVersion` | `1` | Bumped on breaking changes. |
| `id` | string | `${generator}/L${level}/${seed}/${index}`; deterministic. |
| `generator` | string | Stable dotted id of the generator. |
| `seed`, `index`, `level` | string, int, `0\|1\|2` | Reproduce the instance with `generate(def, {seed, level, index})`. |
| `difficulty` | `0\|1\|2` | Currently equals `level`. |
| `topic`, `tags`, `curriculum` | string, string[], string[] | Classification. Curriculum codes are free-form (e.g. `US.CCSS.8.EE.B.5`). |
| `prompt` | `{ key, params? }` | Message reference rendered by the locale catalog. Never English prose. |
| `math` | string? | LaTeX displayed with the prompt. |
| `figure` | `FigureSpec`? | Declarative figure, see below. |
| `params` | object | Raw parameters the generator drew. Independent checkers recompute the answer from these. |
| `answer` | `Answer` | See below. |
| `distractors` | `{display, math?, displayMessage?, errorType}[]` | Plausible wrong answers; each tagged with the mistake that produces it. |
| `hints` | `Record<errorType, MessageRef>` | One hint per error type present in `distractors`, plus optional `general`. |
| `solution` | `{message, math?}[]` | Worked steps. |

## Answer

```ts
type Answer =
  | { kind: "rational"; value: {num, den}; display; math?; equivalence: "value" | "reduced" | "decimal"; tolerance? }
  | { kind: "keyword";  accepted: string[]; display; displayMessage? }
  | { kind: "expression"; canonical; display; math?; equivalence: "normalized-string" | "symbolic" }  // symbolic: M1
  | { kind: "multi"; parts: { label; answer: Answer }[] }
```

Equivalence rules (`checkAnswer` in core): `value` accepts any equal form (`1/2`, `2/4`, `0.5`, `0,5`, `\frac{1}{2}`);
`reduced` accepts only integers and lowest-terms fractions; `decimal` accepts within `tolerance`.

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
