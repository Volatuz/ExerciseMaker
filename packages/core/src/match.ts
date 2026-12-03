import type { Answer, NumberForm, ValueAnswer } from "./types.js";
import { decimalSeparator } from "./locale.js";
import { eq, gcd, parseRational, toNumber } from "./rational.js";
import type { DecimalInput } from "./rational.js";

export interface MatchResult {
  correct: boolean;
  /**
   * Why a response was not accepted, when it is worth telling the student:
   *  - not-reduced: right value, but the answer must be in lowest terms
   *  - wrong-form:  right value, written in another form than asked (e.g. a fraction when a decimal is asked)
   *  - unparseable: not a number at all
   */
  note?: "not-reduced" | "wrong-form" | "unparseable";
}

const normText = (s: string) =>
  s
    .toLowerCase()
    .replace(/[−–—]/g, "-")
    .replace(/\s+/g, "")
    .normalize("NFKC");

export interface CheckOptions {
  /**
   * The reader's locale. A comma-decimal locale (es) accepts "3,5" and "3.5"; a point-decimal locale (en) accepts
   * only "3.5". Without a locale both are accepted.
   */
  locale?: string;
}

/** "x = 3" -> "3": a typed answer may repeat the unknown's name. */
const stripVariable = (s: string) => s.replace(/^\s*[A-Za-z]\s*=\s*/, "");

/** True if `text` (already known to parse to the right value) is written in `form`. */
function hasForm(text: string, form: NumberForm): boolean {
  const s = text.trim().replace(/[−–—]/g, "-").replace(/\s+/g, " ").replace(/\s*\/\s*/g, "/");
  if (/^-?\d+$/.test(s)) return true; // an integer is fine in every form
  switch (form) {
    case "decimal":
      return /^-?\d*[.,]\d+$/.test(s);
    case "fraction":
      return /^-?\d+\/\d+$/.test(s) || /^-?\\frac\{-?\d+\}\{\d+\}$/.test(s);
    case "mixed": {
      const m = /^-?(?:(\d+) )?(\d+)\/(\d+)$/.exec(s);
      return m !== null && Number(m[2]) < Number(m[3]);
    }
  }
}

/** Compare a student's text response with a value answer using the answer's equivalence rule and form. */
export function checkAnswer(answer: ValueAnswer | Extract<Answer, { kind: "multi" }>, response: string, opts: CheckOptions = {}): MatchResult {
  const decimal: DecimalInput = opts.locale === undefined || decimalSeparator(opts.locale) !== "." ? "either" : ".";
  switch (answer.kind) {
    case "rational": {
      const text = stripVariable(response);
      const r = parseRational(text, decimal);
      if (!r) return { correct: false, note: "unparseable" };
      if (answer.equivalence === "decimal") {
        const tol = answer.tolerance ?? 0.01;
        return { correct: Math.abs(toNumber(r) - toNumber(answer.value)) <= tol };
      }
      if (!eq(r, answer.value)) return { correct: false };
      if (answer.equivalence === "reduced") {
        const t = text.replace(/\s/g, "");
        const m = /^[-−]?(\d+)\/(\d+)$/.exec(t);
        if (m && gcd(Number(m[1]), Number(m[2])) !== 1) return { correct: false, note: "not-reduced" };
        if (/[.,]/.test(t)) return { correct: false, note: "not-reduced" };
      }
      if (answer.form && !hasForm(text, answer.form)) return { correct: false, note: "wrong-form" };
      return { correct: true };
    }
    case "keyword":
      return { correct: answer.accepted.some((k) => normText(k) === normText(response)) };
    case "expression":
      // Normalised string comparison only; symbolic equivalence is planned (docs/plan.md, M4).
      return { correct: normText(answer.canonical) === normText(response) };
    case "multi": {
      const lines = response.split(/[;\n]/).map((s) => s.trim());
      return { correct: checkParts(answer, lines, opts).every((r) => r.correct) };
    }
  }
}

/** Check each field of a multi-part answer; one result per part (a missing field counts as wrong). */
export function checkParts(answer: Extract<Answer, { kind: "multi" }>, responses: readonly string[], opts: CheckOptions = {}): MatchResult[] {
  return answer.parts.map((p, i) => {
    const r = (responses[i] ?? "").trim();
    return r === "" ? { correct: false } : checkAnswer(p.answer, r, opts);
  });
}

export interface SelectionResult {
  correct: boolean;
  /** Correct options that were not ticked. */
  missed: number[];
  /** Ticked options that are wrong. */
  wrong: number[];
}

/** Multi-select: right only if exactly the correct options are ticked. */
export function checkSelection(answer: Extract<Answer, { kind: "select" }>, ticked: readonly number[]): SelectionResult {
  const set = new Set(ticked);
  const missed = answer.options.flatMap((o, i) => (o.correct && !set.has(i) ? [i] : []));
  const wrong = answer.options.flatMap((o, i) => (!o.correct && set.has(i) ? [i] : []));
  return { correct: missed.length === 0 && wrong.length === 0, missed, wrong };
}

export interface SequenceResult {
  correct: boolean;
  /** Positions (in the response) that hold the wrong item. */
  wrong: number[];
}

/**
 * Order: `sequence` lists item indices in the order the student put them. Items that show the same text are
 * interchangeable, so equal values in either order are both right.
 */
export function checkOrder(answer: Extract<Answer, { kind: "order" }>, sequence: readonly number[]): SequenceResult {
  const shown = (i: number | undefined) => (i === undefined ? undefined : answer.items[i]?.display);
  const complete = sequence.length === answer.order.length && new Set(sequence).size === sequence.length;
  const wrong = answer.order.flatMap((want, pos) => (shown(sequence[pos]) === shown(want) ? [] : [pos]));
  return { correct: complete && wrong.length === 0, wrong };
}

/** Match: `chosen[i]` is the right-hand index picked for left item i (null if none). */
export function checkMatch(answer: Extract<Answer, { kind: "match" }>, chosen: readonly (number | null)[]): SequenceResult {
  const wrong = answer.pairs.flatMap((want, i) => (chosen[i] === want ? [] : [i]));
  return { correct: wrong.length === 0, wrong };
}
