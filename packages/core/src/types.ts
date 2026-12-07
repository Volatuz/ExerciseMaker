/**
 * ExerciseInstance schema, versions 2 and 3. See docs/schema.md.
 * Everything here is plain JSON: no functions, no class instances.
 *
 * Version 3 only adds: an instance is v3 when it uses something v2 readers do not know (see schema.ts), and v2
 * otherwise. So every instance a v2 reader could read before still says 2 and is unchanged.
 */

/** 2, or 3 for an instance that uses a v3 feature (`schemaVersionOf`). */
export type SchemaVersion = 2 | 3;

/** Difficulty level, 0 = easiest. A generator has from 1 to 5 levels (`ExerciseDefinition.levels`). */
export type Level = 0 | 1 | 2 | 3 | 4;
/** How many difficulty levels a generator has. */
export type LevelCount = 1 | 2 | 3 | 4 | 5;
export const MAX_LEVELS = 5;
/** Every level a generator may have, easiest first. Use `levelsOf(def)` for the levels of one generator. */
export const ALL_LEVELS: readonly Level[] = [0, 1, 2, 3, 4];
/** Levels 0 .. count-1. */
export const levelRange = (count: number): Level[] => ALL_LEVELS.slice(0, Math.max(0, Math.min(count, MAX_LEVELS)));

/**
 * How the student answers.
 *  - choice:       pick the one correct option among the answer and its distractors
 *  - open:         type the answer (several fields when the answer has several parts)
 *  - true-false:   say whether a proposed answer (the answer or one distractor) is right
 *  - multi-select: tick every correct option (answer kind "select")
 *  - order:        put items in order (answer kind "order")
 *  - match:        pair each item on the left with one on the right (answer kind "match")
 * choice, open and true-false work for any instance whose answer is a single value with distractors, so most
 * generators support all three without extra code. The other formats need an answer built for them.
 */
export type ResponseFormat = "choice" | "open" | "true-false" | "multi-select" | "order" | "match";
export const RESPONSE_FORMATS: readonly ResponseFormat[] = ["choice", "open", "true-false", "multi-select", "order", "match"];
/** The formats an ordinary value answer with three distractors supports. */
export const STANDARD_FORMATS: readonly ResponseFormat[] = ["choice", "open", "true-false"];
/** The same three formats with the typed answer first: for exercises whose result students should work out and write. */
export const OPEN_FIRST: readonly ResponseFormat[] = ["open", "choice", "true-false"];

export type Scalar = string | number;

/** Localisable text: a message key plus parameters. Never pre-rendered prose. */
export interface MessageRef {
  key: string;
  params?: Record<string, Scalar>;
}

export interface Rational {
  num: number;
  den: number;
}

/**
 * How student input is compared with a numeric answer.
 *  - value:   any equal form is accepted (2/4, 0.5, 1/2)
 *  - reduced: integers or fractions in lowest terms only
 *  - decimal: |response - value| <= tolerance
 */
export type Equivalence = "value" | "reduced" | "decimal";

/**
 * The written form a typed answer must have, on top of being equal in value (open answers only; options are
 * always shown in the right form). "fraction": an integer or a/b; "mixed": an integer, a proper fraction or a
 * mixed number like 2 1/3; "decimal": an integer or a decimal number, no fraction bar.
 */
export type NumberForm = "fraction" | "mixed" | "decimal";

/** Something shown to the student: an option, an item to order, one side of a pair. */
export interface Item {
  display: string;
  math?: string;
  /** Localisable form of a word-valued item; see Distractor.displayMessage. */
  displayMessage?: MessageRef;
}

/** An option of a multi-select question. Wrong options name the mistake that makes them look right. */
export interface SelectOption extends Item {
  correct: boolean;
  errorType?: string;
}

/** A single value: what choice, open and true-false questions are about. */
export type ValueAnswer =
  | { kind: "rational"; value: Rational; display: string; math?: string; equivalence: Equivalence; tolerance?: number; form?: NumberForm }
  | {
      kind: "keyword";
      /** Accepted typed responses, in any supported language. */
      accepted: string[];
      /** Stable, language-neutral fallback text (English). Renderers show `displayMessage` when present. */
      display: string;
      displayMessage?: MessageRef;
    }
  | { kind: "expression"; canonical: string; display: string; math?: string; equivalence: "normalized-string" | "symbolic" };

export type Answer =
  | ValueAnswer
  /** Several values, each typed in its own field (open format). */
  | { kind: "multi"; parts: { label: MessageRef; answer: ValueAnswer }[] }
  /** Multi-select: every option, in display order; one or more are correct and at least one is not. */
  | { kind: "select"; options: SelectOption[] }
  /** Order: `items` in display order; `order` lists item indices in the correct order. */
  | { kind: "order"; items: Item[]; order: number[] }
  /** Match: `left[i]` goes with `right[pairs[i]]`. `right` is in display order and may hold extra items. */
  | { kind: "match"; left: Item[]; right: Item[]; pairs: number[] };

/** The answer kinds each format accepts. */
export const FORMAT_ANSWER_KINDS: Record<ResponseFormat, readonly Answer["kind"][]> = {
  choice: ["rational", "keyword", "expression"],
  open: ["rational", "keyword", "expression", "multi"],
  "true-false": ["rational", "keyword", "expression"],
  "multi-select": ["select"],
  order: ["order"],
  match: ["match"],
};

/** A plausible wrong answer, tagged with the mistake that produces it. */
export interface Distractor {
  display: string;
  math?: string;
  /**
   * Localisable form of a word-valued option (e.g. "undefined"). When present, renderers show this message and
   * `display` is only the stable English fallback used for comparison and tests.
   */
  displayMessage?: MessageRef;
  errorType: string;
}

export interface SolutionStep {
  message: MessageRef;
  math?: string;
}

// ---- Declarative figures (rendered by @exammaker/figures) ----

export interface Point {
  x: number;
  y: number;
}

/**
 * Labels (`label`, `text`) are language-neutral: letters naming points or figures ("A", "B′"). Anything worded
 * goes in the alt text or the prompt.
 */
export type FigureElement =
  | { type: "line"; through: [Point, Point]; role?: string; dashed?: boolean }
  | { type: "segment"; from: Point; to: Point; role?: string; dashed?: boolean }
  | { type: "point"; at: Point; label?: string; role?: string }
  /** A closed polygon, lightly filled; `fill` sets the fill opacity (default 0.12), e.g. for shaded parts and bars. */
  | { type: "polygon"; points: Point[]; role?: string; dashed?: boolean; fill?: number }
  /** An arrow from `from` to `to` (a translation vector). */
  | { type: "arrow"; from: Point; to: Point; role?: string }
  /**
   * An angle mark: the arc of radius `radius` (in figure units) around `center`, counterclockwise from direction
   * `from` to direction `to` (degrees, 0 = to the right). A 90° mark is drawn as a small square.
   */
  | { type: "arc"; center: Point; radius: number; from: number; to: number; role?: string }
  /** A protractor (half circle above `center`) with a degree scale both ways: 0 on the right inside, 0 on the left outside. */
  | { type: "protractor"; center: Point; radius: number }
  /**
   * A short text placed at a point: a letter, a number, or a translatable label. `text` is the language-neutral
   * fallback; with `message` the renderer shows that message in the reader's language instead (axis labels,
   * category names, numbers with a decimal comma). Default: 14px bold, centered.
   */
  | { type: "text"; at: Point; text: string; message?: MessageRef; role?: string; size?: number; anchor?: "start" | "middle" | "end"; bold?: boolean }
  /** Schema v3. A circle of radius `radius` (figure units) around `center`; `fill` is the fill opacity (default 0, empty). */
  | { type: "circle"; center: Point; radius: number; role?: string; dashed?: boolean; fill?: number }
  /** Schema v3. An open broken line through `points`, in order: a function graph, a path, a broken line. */
  | { type: "polyline"; points: Point[]; role?: string; dashed?: boolean };

export interface FigureSpec {
  /** cartesian: grid, axes and tick labels. plain: only the elements, at the same scale on both axes. */
  kind: "cartesian" | "plain";
  viewport: { xMin: number; xMax: number; yMin: number; yMax: number };
  /** Grid spacing (cartesian only; ignored by plain figures). */
  gridStep: number;
  /** Alt text for accessibility. */
  alt: MessageRef;
  elements: FigureElement[];
}

export interface ExerciseInstance {
  /** 2, or 3 when the instance uses a v3 feature (docs/schema.md). */
  schemaVersion: SchemaVersion;
  /** Deterministic: `${generator}/L${level}/${seed}/${index}`, plus `/${format}` when the format is not "choice". */
  id: string;
  generator: string;
  seed: string;
  index: number;
  /** 0 = easiest, up to `levels - 1`. */
  level: Level;
  /** How many levels the generator has (1 to 5), so `level` can be read as "level 2 of 4". */
  levels: LevelCount;
  /** How the student answers. */
  format: ResponseFormat;
  topic: string;
  tags: string[];
  curriculum: string[];

  prompt: MessageRef;
  /** LaTeX shown with the prompt, if any. */
  math?: string;
  figure?: FigureSpec;
  /** Structured parameters the generator drew. Lets independent checkers recompute the answer. */
  params: Record<string, unknown>;

  answer: Answer;
  /** Plausible wrong values (three for choice and true-false). Empty for multi-select, order and match. */
  distractors: Distractor[];
  /** Keyed by distractor errorType, plus an optional "general" hint. */
  hints: Record<string, MessageRef>;
  solution: SolutionStep[];
}

/**
 * Browsing hierarchy for a pack: Area > Subtopic > generator ids, in display order.
 * Labels are catalog keys `taxonomy.area.<area>` and `taxonomy.subtopic.<area>.<subtopic>`.
 * Kept separate from `ExerciseDefinition.topic`, which is part of every published instance.
 */
export interface TaxonomyArea {
  id: string;
  subtopics: { id: string; generators: string[] }[];
}

/** What a generator returns; the framework fills in identity and classification fields. */
export type InstanceBody = Pick<
  ExerciseInstance,
  "prompt" | "math" | "figure" | "params" | "answer" | "distractors" | "hints" | "solution"
>;
