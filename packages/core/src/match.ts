import type { Answer } from "./types.js";
import { decimalSeparator } from "./locale.js";
import { eq, gcd, parseRational, toNumber } from "./rational.js";
import type { DecimalInput } from "./rational.js";

export interface MatchResult {
  correct: boolean;
  /** Present when the response is numerically right but in the wrong form. */
  note?: "not-reduced" | "unparseable";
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

/** Compare a student's text response with an answer using the answer's equivalence rule. */
export function checkAnswer(answer: Answer, response: string, opts: CheckOptions = {}): MatchResult {
  const decimal: DecimalInput = opts.locale === undefined || decimalSeparator(opts.locale) !== "." ? "either" : ".";
  switch (answer.kind) {
    case "rational": {
      const r = parseRational(response, decimal);
      if (!r) return { correct: false, note: "unparseable" };
      if (answer.equivalence === "decimal") {
        const tol = answer.tolerance ?? 0.01;
        return { correct: Math.abs(toNumber(r) - toNumber(answer.value)) <= tol };
      }
      if (!eq(r, answer.value)) return { correct: false };
      if (answer.equivalence === "reduced") {
        const text = response.replace(/\s/g, "");
        const m = /^[-−]?(\d+)\/(\d+)$/.exec(text);
        if (m && gcd(Number(m[1]), Number(m[2])) !== 1) return { correct: false, note: "not-reduced" };
        if (/[.,]/.test(text)) return { correct: false, note: "not-reduced" };
      }
      return { correct: true };
    }
    case "keyword":
      return { correct: answer.accepted.some((k) => normText(k) === normText(response)) };
    case "expression":
      // M0: normalised string comparison only. Symbolic equivalence is planned for M1.
      return { correct: normText(answer.canonical) === normText(response) };
    case "multi": {
      const lines = response.split(/[;\n]/).map((s) => s.trim());
      if (lines.length !== answer.parts.length) return { correct: false };
      return { correct: answer.parts.every((p, i) => checkAnswer(p.answer, lines[i] ?? "", opts).correct) };
    }
  }
}
