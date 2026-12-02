/**
 * measurement.metric-prefixes: what kilo-, hecto-, deca-, deci-, centi- and milli- multiply a unit by.
 */
import { defineExercise, rat, rational } from "@exammaker/core";
import type { InstanceBody, Rational, Rng } from "@exammaker/core";
import { type Cand, decAscii, decLatex, decText, finish, variant } from "./kit.js";

const { mul, eq } = rational;

export const PREFIXES = ["kilo", "hecto", "deca", "deci", "centi", "milli"] as const;
type Prefix = (typeof PREFIXES)[number];
const FACTOR: Record<Prefix, Rational> = { kilo: rat(1000), hecto: rat(100), deca: rat(10), deci: rat(1, 10), centi: rat(1, 100), milli: rat(1, 1000) };

const means = (p: Prefix, math = true) => ({ message: { key: `prefix.means.${p}` }, ...(math && { math: decLatex(FACTOR[p])! }) });

/** Four prefixes against five factors (one factor belongs to none of them). */
function matchPrefixes(rng: Rng): InstanceBody | null {
  const [decoy, ...left] = rng.shuffle([...PREFIXES]).slice(0, 5) as Prefix[];
  const right = rng.shuffle([...left, decoy!]).map((p) => FACTOR[p]);
  const pairs = left.map((p) => right.findIndex((f) => eq(f, FACTOR[p])));
  if (pairs.every((k, i) => k === i)) return null;
  return {
    prompt: variant(rng, "prefix.match.prompt", 3),
    params: { kind: "match", prefixes: left, factors: right.map(decAscii) },
    answer: {
      kind: "match",
      left: left.map((p) => ({ display: `${p}-`, displayMessage: { key: `prefix.name.${p}` } })),
      right: right.map((f) => ({ display: decText(f)!, math: decLatex(f)! })),
      pairs,
    },
    distractors: [],
    hints: { general: { key: "hint.metric-prefixes" } },
    solution: [...left.map((p) => means(p)), { message: { key: "prefix.step.decoy" }, math: decLatex(FACTOR[decoy!])! }],
  };
}

export const metricPrefixes = defineExercise({
  id: "measurement.metric-prefixes",
  topic: "measurement.units",
  tags: ["measurement", "metric", "prefixes", "units"],
  curriculum: ["US.CCSS.5.MD.A.1"],
  description:
    "The metric prefixes kilo-, hecto-, deca-, deci-, centi- and milli- as factors (1000 to 0.001). Pair four prefixes with their factors (one factor is left over), or give the factor of one prefix, alone or in a unit (kilometre, centigram, millilitre).",
  levels: 1,
  formats: ["match", "choice", "open", "true-false"],
  generate({ rng, format }) {
    if (format === "match") return matchPrefixes(rng);
    const p = rng.pick([...PREFIXES]);
    const f = FACTOR[p];
    const candidates: Cand[] = [
      { value: rational.div(rat(1), f), errorType: p === "deci" || p === "deca" ? "prefix-deci-deca" : "prefix-inverted" },
      { value: mul(f, rat(10)), errorType: "prefix-neighbour" },
      { value: mul(f, rat(1, 10)), errorType: "prefix-neighbour" },
    ];
    return finish(rng, {
      prompt: variant(rng, "prefix.prompt", 4, { p }),
      params: { kind: "factor", prefix: p },
      answer: f,
      fmt: "dec",
      candidates,
      fallbacks: [{ value: mul(f, rat(100)), errorType: "prefix-zeros" }, { value: mul(f, rat(1, 100)), errorType: "prefix-zeros" }],
      solution: [means(p)],
      hint: "hint.metric-prefixes",
    });
  },
});
