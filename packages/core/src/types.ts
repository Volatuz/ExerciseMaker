/**
 * ExerciseInstance schema, version 1. See docs/schema.md.
 * Everything here is plain JSON: no functions, no class instances.
 */

export type Level = 0 | 1 | 2;
export const LEVELS: readonly Level[] = [0, 1, 2];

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

export type Answer =
  | { kind: "rational"; value: Rational; display: string; math?: string; equivalence: Equivalence; tolerance?: number }
  | {
      kind: "keyword";
      /** Accepted typed responses, in any supported language. */
      accepted: string[];
      /** Stable, language-neutral fallback text (English). Renderers show `displayMessage` when present. */
      display: string;
      displayMessage?: MessageRef;
    }
  | { kind: "expression"; canonical: string; display: string; math?: string; equivalence: "normalized-string" | "symbolic" }
  | { kind: "multi"; parts: { label: string; answer: Answer }[] };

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

export type FigureElement =
  | { type: "line"; through: [Point, Point]; role?: string }
  | { type: "segment"; from: Point; to: Point; role?: string; dashed?: boolean }
  | { type: "point"; at: Point; label?: string; role?: string };

export interface FigureSpec {
  kind: "cartesian";
  viewport: { xMin: number; xMax: number; yMin: number; yMax: number };
  gridStep: number;
  /** Alt text for accessibility. */
  alt: MessageRef;
  elements: FigureElement[];
}

export interface ExerciseInstance {
  schemaVersion: 1;
  /** Deterministic: `${generator}/L${level}/${seed}/${index}`. */
  id: string;
  generator: string;
  seed: string;
  index: number;
  level: Level;
  /** 0 = easy, 1 = medium, 2 = hard. Currently equal to `level`. */
  difficulty: Level;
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
