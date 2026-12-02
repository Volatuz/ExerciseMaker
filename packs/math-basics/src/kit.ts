/**
 * Shared building blocks for the arithmetic, measurement and geometry generators: number formatting
 * (integers, fractions, mixed numbers, decimals, money), a distractor picker that formats every option the
 * same way as the answer, and `finish`, which assembles an InstanceBody from the pieces every generator has.
 */
import { rat, ratLatex, ratText, rational } from "@exammaker/core";
import type { Distractor, Equivalence, FigureSpec, InstanceBody, MessageRef, NumberForm, Rational, Rng, SolutionStep } from "@exammaker/core";

const { eq } = rational;

export const R = (n: number, d = 1): Rational => rat(n, d);

/**
 * How a number is written:
 *  - frac:  "−3/4" (integers as "5")
 *  - mixed: "2 1/3" (proper fractions and integers as in frac)
 *  - dec:   "0.75" (only terminating decimals; anything else is not representable)
 *  - money: "7.50" (always two decimals)
 */
export type Fmt = "frac" | "mixed" | "dec" | "money";

/** Decimal digits of a terminating rational, as an unsigned string with a point, or null. */
function decimalDigits(r: Rational, minPlaces = 0, maxPlaces = 10): string | null {
  let d = r.den, twos = 0, fives = 0;
  while (d % 2 === 0) {
    d /= 2;
    twos++;
  }
  while (d % 5 === 0) {
    d /= 5;
    fives++;
  }
  if (d !== 1) return null;
  const places = Math.max(twos, fives, minPlaces);
  if (places > maxPlaces) return null;
  const scaled = Math.abs(r.num) * (10 ** places / r.den);
  if (!Number.isSafeInteger(scaled)) return null;
  let s = String(scaled);
  if (places > 0) {
    s = s.padStart(places + 1, "0");
    s = `${s.slice(0, -places)}.${s.slice(-places)}`;
  }
  return s;
}

/** Plain-text decimal with a typographic minus ("−0.75"), or null if r does not terminate. */
export function decText(r: Rational, minPlaces = 0): string | null {
  const s = decimalDigits(r, minPlaces);
  return s === null ? null : `${r.num < 0 ? "−" : ""}${s}`;
}

/** LaTeX decimal ("-0.75"), or null. */
export function decLatex(r: Rational, minPlaces = 0): string | null {
  const s = decimalDigits(r, minPlaces);
  return s === null ? null : `${r.num < 0 ? "-" : ""}${s}`;
}

/** Number as plain text in a format, or null if the format cannot show it. */
export function show(r: Rational, fmt: Fmt, minPlaces = 0): string | null {
  switch (fmt) {
    case "frac":
      return ratText(r);
    case "mixed": {
      const whole = Math.trunc(r.num / r.den), rest = Math.abs(r.num % r.den);
      if (whole === 0 || rest === 0) return ratText(r);
      return `${r.num < 0 ? "−" : ""}${Math.abs(whole)} ${rest}/${r.den}`;
    }
    case "dec":
      return decText(r, minPlaces);
    case "money":
      // Non-negative whole cents only, always with two decimals.
      return r.num < 0 || 100 % r.den !== 0 ? null : decText(r, 2);
  }
}

/** Number as LaTeX in a format, or null. */
export function showLatex(r: Rational, fmt: Fmt, minPlaces = 0): string | null {
  switch (fmt) {
    case "frac":
      return ratLatex(r);
    case "mixed": {
      const whole = Math.trunc(r.num / r.den), rest = Math.abs(r.num % r.den);
      if (whole === 0 || rest === 0) return ratLatex(r);
      return `${r.num < 0 ? "-" : ""}${Math.abs(whole)}\\frac{${rest}}{${r.den}}`;
    }
    case "dec":
      return decLatex(r, minPlaces);
    case "money":
      return show(r, "money") === null ? null : decLatex(r, 2);
  }
}

/** Integer with a typographic minus: −7. */
export const int = (n: number) => (n < 0 ? `−${-n}` : String(n));
/** Integer in LaTeX, in parentheses when negative: (-7). */
export const intTex = (n: number) => (n < 0 ? `(${n})` : String(n));
/** Fraction in LaTeX, in parentheses when negative. */
export const fracTex = (r: Rational) => (r.num < 0 ? `\\left(${ratLatex(r)}\\right)` : ratLatex(r));
/** Fraction in ASCII for params ("-3/4"), read by the independent oracles. */
export const fracAscii = (r: Rational) => (r.den === 1 ? `${r.num}` : `${r.num}/${r.den}`);
/** Decimal in ASCII ("-0.75"); the caller guarantees it terminates. */
export const decAscii = (r: Rational) => decLatex(r) as string;
/** Decimal in LaTeX, in parentheses when negative. */
export const decTex = (r: Rational) => (r.num < 0 ? `(${decLatex(r)})` : (decLatex(r) as string));

export interface Cand {
  value: Rational;
  errorType: string;
  /** Text and LaTeX to show instead of the formatted value (e.g. the unreduced 6/8). */
  as?: { display: string; math: string };
}
export const cand = (value: Rational | number, errorType: string): Cand => ({ value: typeof value === "number" ? R(value) : value, errorType });

export interface PickOptions {
  /** Drop candidates that fail this test (e.g. negative lengths). */
  keep?: (r: Rational) => boolean;
  /**
   * Accept candidates equal in value to the answer but written differently (e.g. the unreduced 6/8 when the answer
   * must be in lowest terms). Only meaningful with "reduced" equivalence.
   */
  allowEquivalent?: boolean;
  /** Override the plain text of a candidate (e.g. an unreduced fraction). */
  text?: (c: Cand) => { display: string; math: string } | null;
  /** "dec" format: write every option with at least this many decimal places (3.5 as 3.500 when rounding to thousandths). */
  minPlaces?: number;
}

/** Three distractors, formatted like the answer, never equal to it, each tagged with the mistake that produces it. */
export function pickDistractors(rng: Rng, answer: Rational, fmt: Fmt, candidates: Cand[], fallbacks: Cand[], opts: PickOptions = {}, count = 3): Distractor[] | null {
  const answerText = show(answer, fmt, opts.minPlaces);
  const shown = new Set<string>([answerText ?? ""]);
  const values: Rational[] = opts.allowEquivalent ? [] : [answer];
  const out: Distractor[] = [];
  const consider = (c: Cand) => {
    if (out.length >= count) return;
    if (!Number.isFinite(c.value.num) || !Number.isFinite(c.value.den) || !Number.isSafeInteger(c.value.num)) return;
    if (opts.keep && !opts.keep(c.value)) return;
    if (values.some((v) => eq(v, c.value))) return;
    const custom = c.as ?? opts.text?.(c) ?? null;
    const display = custom ? custom.display : show(c.value, fmt, opts.minPlaces);
    const math = custom ? custom.math : showLatex(c.value, fmt, opts.minPlaces);
    if (display === null || math === null || shown.has(display)) return;
    if (!opts.allowEquivalent || !eq(c.value, answer)) values.push(c.value);
    shown.add(display);
    out.push({ display, math, errorType: c.errorType });
  };
  rng.shuffle(candidates).forEach(consider);
  rng.shuffle(fallbacks).forEach(consider);
  return out.length === count ? out : null;
}

/** Generic "slip" distractors near the answer, used to pad the list when too few modelled mistakes survive. */
export function nearby(answer: Rational, fmt: Fmt): Cand[] {
  const a = answer;
  const add = (n: number, d = 1) => rational.add(a, R(n, d));
  const out: Rational[] =
    fmt === "dec" || fmt === "money"
      ? [add(1, 10), add(-1, 10), add(1), add(-1), add(1, 100), add(-1, 100), rational.mul(a, R(10)), rational.mul(a, R(1, 10)), add(2)]
      : a.den === 1
        ? [add(1), add(-1), add(2), add(-2), add(10), add(-10), rational.mul(a, R(2)), add(3)]
        : [R(a.num + 1, a.den), R(a.num - 1, a.den), R(a.num, a.den + 1), R(a.num + a.den + 1, a.den), add(1), add(-1), rational.mul(a, R(2))];
  return out.map((value) => ({ value, errorType: "arithmetic" }));
}

export interface FinishSpec {
  prompt: MessageRef;
  math?: string;
  figure?: FigureSpec;
  params: Record<string, unknown>;
  answer: Rational;
  fmt: Fmt;
  /** Default "value": any equal form is accepted. */
  equivalence?: Equivalence;
  /** Tolerance for "decimal" equivalence. */
  tolerance?: number;
  /** The written form a typed answer must have (e.g. "decimal" when the question asks to write a decimal). */
  form?: NumberForm;
  candidates: Cand[];
  /** Default: `nearby(answer, fmt)`. */
  fallbacks?: Cand[];
  pick?: PickOptions;
  solution: SolutionStep[];
  /** Catalog key of the general hint. */
  hint: string;
  /** Redraw unless at least this many distractors come from modelled mistakes rather than generic slips. */
  minModelled?: number;
}

/** Assemble an instance body; null (redraw) if the answer cannot be shown in its format or too few (modelled) distractors survive. */
export function finish(rng: Rng, s: FinishSpec): InstanceBody | null {
  // Rationals are plain JS numbers: past 2^53 they silently lose digits, so such a draw is rejected.
  if (!isExact(s.answer)) return null;
  const display = show(s.answer, s.fmt, s.pick?.minPlaces), math = showLatex(s.answer, s.fmt, s.pick?.minPlaces);
  if (display === null || math === null) return null;
  const distractors = pickDistractors(rng, s.answer, s.fmt, s.candidates, s.fallbacks ?? nearby(s.answer, s.fmt), s.pick);
  if (!distractors) return null;
  if (s.minModelled && distractors.filter((d) => d.errorType !== "arithmetic").length < s.minModelled) return null;
  const hints: InstanceBody["hints"] = { general: { key: s.hint } };
  for (const d of distractors) hints[d.errorType] = { key: `hint.${d.errorType}` };
  return {
    prompt: s.prompt,
    math: s.math,
    figure: s.figure,
    params: s.params,
    answer: {
      kind: "rational",
      value: s.answer,
      display,
      math,
      equivalence: s.equivalence ?? "value",
      ...(s.tolerance !== undefined && { tolerance: s.tolerance }),
      ...(s.form !== undefined && { form: s.form }),
    },
    distractors,
    hints,
    solution: s.solution,
  };
}

/** True if numerator and denominator are exact integers (below 2^53), so no digit was lost on the way. */
export const isExact = (r: Rational) => Number.isSafeInteger(r.num) && Number.isSafeInteger(r.den);

// ---------------------------------------------------------------------------------------------
// Levels: one row of settings per level, so a generator's ranges and precision can be read (and raised) in one place.

/**
 * The settings row for `level` from a per-level table. Throws when the table has no row for that level, so adding a
 * level without saying how hard it is fails loudly instead of quietly reusing the last row.
 */
export function atLevel<T>(table: readonly T[], level: number): T {
  const row = table[level];
  if (row === undefined) throw new RangeError(`no settings for level ${level} (the table has ${table.length} rows)`);
  return row;
}

/** A count fixed for the level (3) or drawn from a range ([2, 4]). A fixed count draws nothing from the rng. */
export type Span = number | readonly [number, number];
export const draw = (rng: Rng, s: Span): number => (typeof s === "number" ? s : rng.int(s[0], s[1]));

const P10 = (k: number) => 10 ** k;

/** Random decimal with exactly `places` decimal places (last digit non-zero) and absolute value in [lo, hi). */
export function decimal(rng: Rng, lo: number, hi: number, places: number): Rational {
  for (;;) {
    const n = rng.int(lo * P10(places), hi * P10(places) - 1);
    if (places === 0 || n % 10 !== 0) return R(n, P10(places));
  }
}

/** How a level draws a decimal: absolute value in [lo, hi), with a number of decimal places fixed or in a range. */
export interface DecimalRange {
  lo?: number;
  hi: number;
  places: Span;
}
export const decimalIn = (rng: Rng, r: DecimalRange): Rational => {
  const places = draw(rng, r.places);
  return decimal(rng, r.lo ?? 0, r.hi, places);
};

/** Number of decimal places of a terminating rational as written (0.250 → 2); 0 if it does not terminate. */
export const placesOf = (r: Rational) => (decText(r) ?? "").split(".")[1]?.length ?? 0;

/** Distractor filter: a terminating decimal with at most `max` decimal places. */
export const keepPlaces = (max: number): PickOptions => ({ keep: (r: Rational) => decText(r) !== null && placesOf(r) <= max });

/** A prompt key with a random variant number: `${base}.${1..variants}`. */
export const variant = (rng: Rng, base: string, variants: number, params?: MessageRef["params"]): MessageRef => ({
  key: `${base}.${rng.int(1, variants)}`,
  ...(params && { params }),
});

/** Distinct integers drawn from [lo, hi], or null if `n` distinct ones are impossible. */
export function distinctInts(rng: Rng, n: number, lo: number, hi: number, ok: (v: number) => boolean = () => true): number[] | null {
  const out: number[] = [];
  for (let tries = 0; out.length < n && tries < 200; tries++) {
    const v = rng.int(lo, hi);
    if (ok(v) && !out.includes(v)) out.push(v);
  }
  return out.length === n ? out : null;
}

export const gcd = (a: number, b: number): number => {
  a = Math.abs(a);
  b = Math.abs(b);
  while (b) [a, b] = [b, a % b];
  return a;
};
export const lcm = (a: number, b: number) => Math.abs(a * b) / gcd(a, b);

/** Sign of a − b for rationals with positive denominators. */
export const compareRat = (a: Rational, b: Rational) => Math.sign(a.num * b.den - b.num * a.den);

export interface OrderSpec {
  /** The numbers, in the order they are shown. */
  values: Rational[];
  fmt: Fmt;
  direction: "asc" | "desc";
  prompt: MessageRef;
  params: Record<string, unknown>;
  solution: SolutionStep[];
  /** Catalog key of the general hint. */
  hint: string;
}

/**
 * An "order" question: put the numbers from least to greatest (asc) or greatest to least (desc). Null (redraw) if
 * the numbers are already shown in that order, two of them look the same, or one cannot be shown in `fmt`.
 */
export function orderBody(s: OrderSpec): InstanceBody | null {
  const items: { display: string; math: string }[] = [];
  for (const v of s.values) {
    const display = show(v, s.fmt), math = showLatex(v, s.fmt);
    if (display === null || math === null || items.some((x) => x.display === display)) return null;
    items.push({ display, math });
  }
  const sign = s.direction === "asc" ? 1 : -1;
  const order = s.values.map((_, i) => i).sort((a, b) => sign * compareRat(s.values[a]!, s.values[b]!));
  if (order.every((k, i) => k === i)) return null;
  return { prompt: s.prompt, params: s.params, answer: { kind: "order", items, order }, distractors: [], hints: { general: { key: s.hint } }, solution: s.solution };
}

/** Solution steps for an order question: the list from least to greatest, then (if asked) read backwards. */
export function orderSteps(first: SolutionStep, asc: Rational[], direction: "asc" | "desc", fmt: Fmt): SolutionStep[] {
  const tex = (xs: Rational[], rel: string) => xs.map((x) => showLatex(x, fmt)).join(rel);
  return direction === "asc" ? [{ ...first, math: tex(asc, "<") }] : [{ ...first, math: tex(asc, "<") }, { message: { key: "cmp.step.reverse" }, math: tex([...asc].reverse(), ">") }];
}
