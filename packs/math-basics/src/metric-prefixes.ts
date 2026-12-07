/**
 * measurement.metric-prefixes: what kilo-, hecto-, deca-, deci-, centi- and milli- multiply a unit by.
 */
import { defineExercise, rat, rational } from "@exammaker/core";
import type { InstanceBody, Rational, Rng } from "@exammaker/core";
import { type Cand, atLevel, decAscii, decLatex, decText, finish, variant } from "@exammaker/kit-math/kit";

const { mul, eq } = rational;

export const PREFIXES = ["kilo", "hecto", "deca", "deci", "centi", "milli"] as const;
/** Every prefix the levels use, largest first. */
export const ALL_PREFIXES = ["giga", "mega", "kilo", "hecto", "deca", "deci", "centi", "milli", "micro", "nano"] as const;
type Prefix = (typeof ALL_PREFIXES)[number];
const FACTOR: Record<Prefix, Rational> = {
  giga: rat(1e9),
  mega: rat(1e6),
  kilo: rat(1000),
  hecto: rat(100),
  deca: rat(10),
  deci: rat(1, 10),
  centi: rat(1, 100),
  milli: rat(1, 1000),
  micro: rat(1, 1e6),
  nano: rat(1, 1e9),
};
/** The prefixes of each level: level 0 the everyday ones (kilo- to milli-), level 1 adds mega- and micro- (a million, a millionth), level 2 adds giga- and nano-. */
const LEVEL_PREFIXES: readonly (readonly Prefix[])[] = [PREFIXES, ["mega", ...PREFIXES, "micro"], ALL_PREFIXES];
/** The prefixes a level adds, asked about more often than the ones it inherits. */
const NEW_PREFIXES: readonly (readonly Prefix[])[] = [[], ["mega", "micro"], ["giga", "mega", "micro", "nano"]];

const prefixHint = (level: number) => (level === 0 ? "hint.metric-prefixes" : "hint.metric-prefixes.wide");
const means = (p: Prefix, math = true) => ({ message: { key: `prefix.means.${p}` }, ...(math && { math: decLatex(FACTOR[p])! }) });

/** Four prefixes against five factors (one factor belongs to none of them). From level 1 on, one prefix is new to the level. */
function matchPrefixes(rng: Rng, level: number): InstanceBody | null {
  const [decoy, ...left] = rng.shuffle([...atLevel(LEVEL_PREFIXES, level)]).slice(0, 5) as Prefix[];
  if (level > 0 && !left.some((p) => atLevel(NEW_PREFIXES, level).includes(p))) return null;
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
    hints: { general: { key: prefixHint(level) } },
    solution: [...left.map((p) => means(p)), { message: { key: "prefix.step.decoy" }, math: decLatex(FACTOR[decoy!])! }],
  };
}

export const metricPrefixes = defineExercise({
  id: "measurement.metric-prefixes",
  topic: "measurement.units",
  tags: ["measurement", "metric", "prefixes", "units"],
  curriculum: ["US.CCSS.5.MD.A.1"],
  description:
    "The metric prefixes as factors. Level 0: kilo- to milli- (1000 to 0.001); level 1: also mega- and micro- (1 000 000 and 0.000001); level 2: also giga- and nano- (10⁹ and 0.000000001). Pair four prefixes with their factors (one factor is left over), or give the factor of one prefix, alone or in a unit (kilometre, microgram, nanometre).",
  levels: 3,
  formats: ["match", "choice", "open", "true-false"],
  generate({ rng, level, format }) {
    if (format === "match") return matchPrefixes(rng, level);
    const p = level > 0 && rng.chance(0.6) ? rng.pick(atLevel(NEW_PREFIXES, level)) : rng.pick(atLevel(LEVEL_PREFIXES, level));
    const f = FACTOR[p];
    const candidates: Cand[] = [
      { value: rational.div(rat(1), f), errorType: p === "deci" || p === "deca" ? "prefix-deci-deca" : p === "mega" || p === "micro" ? "prefix-mega-micro" : "prefix-inverted" },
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
      hint: prefixHint(level),
    });
  },
});
