import { defineExercise, pickRationalDistractors, rat, ratLatex, ratText, STANDARD_FORMATS } from "@exammaker/core";
import type { InstanceBody, Rational, RationalCandidate, SolutionStep } from "@exammaker/core";

type Kind = "bag" | "die" | "bag-not" | "cards" | "two-dice";

const KINDS_BY_LEVEL: Record<number, Kind[]> = {
  0: ["bag", "die"],
  1: ["bag-not", "cards", "die"],
  2: ["two-dice", "cards", "bag-not"],
};
const VARIANTS: Record<Kind, number> = { bag: 3, die: 3, "bag-not": 2, cards: 2, "two-dice": 2 };

const COLORS = ["red", "blue", "green"] as const;
type DieEvent = "even" | "odd" | "gt" | "atmost" | "mult3" | "prime";

const R = (n: number, d: number): Rational => rat(n, d);
const cand = (n: number, d: number, errorType: string): RationalCandidate[] => (d > 0 && n > 0 && n < d ? [{ value: R(n, d), errorType }] : []);
const count = (from: number, to: number, pred: (x: number) => boolean) => {
  let c = 0;
  for (let x = from; x <= to; x++) if (pred(x)) c++;
  return c;
};

export const probability = defineExercise({
  id: "probability.simple-events",
  topic: "statistics.probability",
  tags: ["probability", "equally-likely-outcomes", "dice", "complement"],
  curriculum: ["US.CCSS.7.SP.C.5", "US.CCSS.7.SP.C.7a", "US.CCSS.7.SP.C.8b"],
  description:
    "Probability of a simple event with equally likely outcomes, as a fraction. Level 0: a marble of one colour, or a die event; level 1: complements and numbered cards; level 2: the sum of two dice. Distractors model odds, complements, unequal outcomes treated as equal, and boundary mistakes.",
  levels: 3,
  formats: STANDARD_FORMATS,
  generate({ rng, level }) {
    const kind = rng.pick(KINDS_BY_LEVEL[level] as Kind[]);
    let fav: number, total: number;
    let wrong: RationalCandidate[];
    let promptParams: Record<string, string | number>;
    let params: Record<string, unknown>;
    let stepParams: Record<string, string | number> = {};

    switch (kind) {
      case "bag":
      case "bag-not": {
        const counts = COLORS.map(() => rng.int(2, level === 0 ? 8 : 12)); // at least 2 of each, so every noun is plural
        const ci = rng.int(0, 2);
        const color = COLORS[ci]!;
        const c = counts[ci]!;
        total = counts.reduce((a, b) => a + b, 0);
        fav = kind === "bag" ? c : total - c;
        const other = total - fav;
        wrong = [
          ...cand(fav, other, "odds-not-probability"),
          ...cand(other, total, "complement"),
          ...cand(1, total, "single-outcome"),
          ...cand(kind === "bag" ? 1 : 2, 3, "colours-not-equally-likely"),
        ];
        promptParams = { red: counts[0]!, blue: counts[1]!, green: counts[2]!, color };
        params = { kind, counts: { red: counts[0], blue: counts[1], green: counts[2] }, color };
        stepParams = { fav, total };
        break;
      }
      case "die": {
        const event = rng.pick<DieEvent>(["even", "odd", "gt", "atmost", "mult3", "prime"]);
        const k = rng.int(2, 4);
        const pred: Record<DieEvent, (x: number) => boolean> = {
          even: (x) => x % 2 === 0,
          odd: (x) => x % 2 === 1,
          gt: (x) => x > k,
          atmost: (x) => x <= k,
          mult3: (x) => x % 3 === 0,
          prime: (x) => x === 2 || x === 3 || x === 5,
        };
        total = 6;
        fav = count(1, 6, pred[event]);
        wrong = [...cand(6 - fav, 6, "complement"), ...cand(fav, 6 - fav, "odds-not-probability"), ...cand(1, 6, "single-outcome")];
        if (event === "gt") wrong.push(...cand(fav + 1, 6, "boundary-included"));
        if (event === "atmost") wrong.push(...cand(fav - 1, 6, "boundary-excluded"));
        if (event === "prime") wrong.push(...cand(4, 6, "counted-one-as-prime"));
        promptParams = { event, k };
        params = { kind, event, k };
        stepParams = { fav, total };
        break;
      }
      case "cards": {
        const n = level === 1 ? rng.int(10, 20) : rng.int(20, 40);
        const event = rng.pick(["mult", "gt"] as const);
        const m = rng.int(3, 6);
        const k = rng.int(Math.floor(n / 3), n - 3);
        total = n;
        fav = event === "mult" ? count(1, n, (x) => x % m === 0) : count(1, n, (x) => x > k);
        wrong = [...cand(n - fav, n, "complement"), ...cand(fav, n - fav, "odds-not-probability"), ...cand(1, n, "single-outcome")];
        if (event === "gt") wrong.push(...cand(fav + 1, n, "boundary-included"));
        else wrong.push(...cand(fav + 1, n, "boundary-included"), ...cand(fav - 1, n, "boundary-excluded"));
        promptParams = { n, event, m, k };
        params = { kind, n, event, m, k };
        stepParams = { fav, total };
        break;
      }
      case "two-dice": {
        const event = rng.pick(["eq", "gt"] as const);
        const s = event === "eq" ? rng.int(3, 11) : rng.int(6, 10);
        total = 36;
        fav = 0;
        let unordered = 0;
        for (let a = 1; a <= 6; a++)
          for (let b = 1; b <= 6; b++) {
            const hit = event === "eq" ? a + b === s : a + b > s;
            if (hit) fav++;
            if (hit && a <= b) unordered++;
          }
        const sumsHit = event === "eq" ? 1 : 12 - s;
        wrong = [
          ...cand(sumsHit, 11, "sums-equally-likely"),
          ...cand(unordered, 21, "unordered-pairs"),
          ...cand(fav, 12, "wrong-total"),
          ...cand(36 - fav, 36, "complement"),
        ];
        if (event === "gt") {
          let atLeast = 0;
          for (let a = 1; a <= 6; a++) for (let b = 1; b <= 6; b++) if (a + b >= s) atLeast++;
          wrong.push(...cand(atLeast, 36, "boundary-included"));
        }
        promptParams = { event, s };
        params = { kind, event, s };
        stepParams = { fav, total };
        break;
      }
    }

    if (fav <= 0 || fav >= total) return null; // never impossible or certain
    const answer = R(fav, total);
    const fallbacks: RationalCandidate[] = [...cand(fav + 1, total, "arithmetic"), ...cand(fav - 1, total, "arithmetic"), ...cand(fav, total + 1, "wrong-total"), ...cand(fav + 2, total, "arithmetic")];
    const distractors = pickRationalDistractors(rng, answer, wrong, fallbacks);
    if (!distractors) return null;

    const hints: InstanceBody["hints"] = { general: { key: `hint.prob.${kind}` } };
    for (const d of distractors) hints[d.errorType] = { key: `hint.${d.errorType}` };

    const solution: SolutionStep[] = [
      { message: { key: `prob.step.${kind}`, params: stepParams } },
      { message: { key: "prob.step.ratio" }, math: `P=\\frac{${fav}}{${total}}${fav === answer.num ? "" : `=${ratLatex(answer)}`}` },
    ];

    return {
      prompt: { key: `prob.prompt.${kind}.${rng.int(1, VARIANTS[kind])}`, params: promptParams },
      params,
      answer: { kind: "rational", value: answer, display: ratText(answer), math: ratLatex(answer), equivalence: "value" },
      distractors,
      hints,
      solution,
    };
  },
});
