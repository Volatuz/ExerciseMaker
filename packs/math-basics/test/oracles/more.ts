/**
 * Oracles for divisibility, division with a remainder, mean/median/mode together, and metric prefixes.
 * Independent of generator code: exact BigInt or rational arithmetic, and their own tables.
 */
import type { Oracle } from "@exammaker/verify";
import { Q } from "./exact.js";

type Inst = Parameters<Oracle>[0];

const digitsOf = (n: bigint) => [...n.toString()].map(Number);
const gcd = (a: bigint, b: bigint): bigint => (b === 0n ? a : gcd(b, a % b));

/** Whether a wrong option really shows the mistake its error type names (it is never a multiple of d). */
function trapHolds(errorType: string, d: bigint, n: bigint): boolean {
  const ds = digitsOf(n), sum = BigInt(ds.reduce((a, b) => a + b, 0)), last = ds[ds.length - 1]!;
  switch (errorType) {
    case "div-wrong-digit":
      return [2n, 5n, 10n].includes(d);
    case "div-last-digit-3":
      return d === 3n && [3, 6, 9].includes(last);
    case "div-sum-3-not-9":
      return d === 9n && sum % 3n === 0n;
    case "div-even-not-4":
      return d === 4n && n % 2n === 0n;
    case "div-4-not-8":
      return d === 8n && n % 4n === 0n;
    case "div-11-sum":
      return d === 11n && sum % 11n === 0n;
    case "div-one-factor":
      return [6n, 12n, 15n, 18n].includes(d) && gcd(n, d) > 1n;
    case "div-remainder":
      return true;
    default:
      return false;
  }
}

/** params: { kind: "select" | "choice", d, numbers }: right exactly for the multiples of d; each mistake is real. */
export const divisibilityOracle: Oracle = (inst) => {
  const p = inst.params as { kind: string; d: number; numbers: number[] };
  const d = BigInt(p.d);
  const a = inst.answer;
  const shown: { display: string; correct: boolean; errorType?: string }[] =
    a.kind === "select" ? a.options : a.kind === "rational" ? [{ display: a.display, correct: true }, ...inst.distractors.map((x) => ({ ...x, correct: false }))] : [];
  if (!shown.length) return `unexpected answer kind ${a.kind}`;
  const numbers = a.kind === "select" ? p.numbers : [...p.numbers];
  if (shown.length !== numbers.length || shown.some((o, i) => o.display !== String(numbers[i]))) return "options differ from params";
  for (const o of shown) {
    const n = BigInt(o.display);
    if ((n % d === 0n) !== o.correct) return `${o.display} is marked ${o.correct ? "right" : "wrong"} for ${p.d}`;
    if (!o.correct && !trapHolds(o.errorType ?? "", d, n)) return `${o.display} does not show the mistake ${o.errorType}`;
  }
  return null;
};

const partValue = (inst: Inst, i: number): Q | null => {
  const a = inst.answer;
  if (a.kind !== "multi") return null;
  const part = a.parts[i]?.answer;
  return part?.kind === "rational" ? Q.of(`${part.value.num}/${part.value.den}`) : null;
};

/** params: { n, d }: quotient and remainder of the whole-number division, remainder not 0. */
export const divisionRemainderOracle: Oracle = (inst) => {
  const { n, d } = inst.params as { n: number; d: number };
  const q = BigInt(n) / BigInt(d), r = BigInt(n) % BigInt(d);
  if (r === 0n) return "remainder is 0";
  const a = inst.answer;
  if (a.kind !== "multi" || a.parts.length !== 2) return "expected two parts";
  if (!a.parts[0]!.label.key.endsWith(".q") || !a.parts[1]!.label.key.endsWith(".r")) return "parts are not quotient, remainder";
  if (!partValue(inst, 0)?.eq(new Q(q))) return `quotient should be ${q}`;
  if (!partValue(inst, 1)?.eq(new Q(r))) return `remainder should be ${r}`;
  return null;
};

/** params: { data }: mean, median (selection, not sort) and the unique mode. */
export const meanMedianModeOracle: Oracle = (inst) => {
  const data = (inst.params as { data: number[] }).data;
  const n = data.length;
  const places = [0, 0, 1, 2][inst.level] ?? 0;
  if (data.some((x) => (String(x).split(".")[1]?.length ?? 0) > places)) return `level ${inst.level} data has at most ${places} decimals`;
  if (places > 0 && data.every((x) => Number.isInteger(x * 10 ** (places - 1)))) return `level ${inst.level} data needs values with ${places} decimals`;
  const mean = data.reduce((s, x) => s.add(Q.of(x)), Q.of(0)).div(Q.of(n));
  const pool = [...data], ordered: number[] = [];
  while (pool.length) {
    let m = 0;
    for (let i = 1; i < pool.length; i++) if (pool[i]! < pool[m]!) m = i;
    ordered.push(pool.splice(m, 1)[0]!);
  }
  const median = n % 2 ? Q.of(ordered[(n - 1) / 2]!) : Q.of(ordered[n / 2 - 1]!).add(Q.of(ordered[n / 2]!)).div(Q.of(2));
  const counts = new Map<number, number>();
  for (const x of data) counts.set(x, (counts.get(x) ?? 0) + 1);
  const top = Math.max(...counts.values());
  const modes = [...counts].filter(([, c]) => c === top).map(([v]) => v);
  if (modes.length !== 1 || top < 2) return `mode is not unique: ${modes.join(",")}`;
  const a = inst.answer;
  if (a.kind !== "multi" || a.parts.map((p) => p.label.key).join() !== "mmm.part.mean,mmm.part.median,mmm.part.mode") return "expected mean, median and mode parts";
  if (!partValue(inst, 0)?.eq(mean)) return `mean should be ${mean}`;
  if (!partValue(inst, 1)?.eq(median)) return `median should be ${median}`;
  if (!partValue(inst, 2)?.eq(Q.of(modes[0]!))) return `mode should be ${modes[0]}`;
  return null;
};

const PREFIX_FACTOR: Record<string, string> = {
  giga: "1000000000",
  mega: "1000000",
  kilo: "1000",
  hecto: "100",
  deca: "10",
  deci: "1/10",
  centi: "1/100",
  milli: "1/1000",
  micro: "1/1000000",
  nano: "1/1000000000",
};

/** params: { kind: "factor", prefix } or { kind: "match", prefixes, factors }. */
export const metricPrefixOracle: Oracle = (inst) => {
  const p = inst.params as { kind: string; prefix?: string; prefixes?: string[]; factors?: string[] };
  const a = inst.answer;
  if (p.kind === "factor") {
    const want = PREFIX_FACTOR[p.prefix!];
    if (!want || a.kind !== "rational") return "bad factor question";
    return Q.of(`${a.value.num}/${a.value.den}`).eq(Q.of(want)) ? null : `${p.prefix} should be ${want}`;
  }
  if (a.kind !== "match") return `expected a match answer, got ${a.kind}`;
  const left = a.left.map((x) => x.displayMessage?.key.replace("prefix.name.", "") ?? "");
  if (left.join() !== p.prefixes!.join()) return "left items differ from params";
  const right = a.right.map((x) => Q.of(x.display));
  if (right.some((r, i) => !r.eq(Q.of(p.factors![i]!)))) return "right items differ from params";
  for (const [i, pre] of left.entries()) {
    const hits = right.flatMap((r, k) => (r.eq(Q.of(PREFIX_FACTOR[pre]!)) ? [k] : []));
    if (hits.length !== 1 || hits[0] !== a.pairs[i]) return `${pre} should pair with ${hits.join("/")}, answer says ${a.pairs[i]}`;
  }
  const used = new Set(left.map((pre) => PREFIX_FACTOR[pre]));
  if (right.filter((r) => ![...used].some((u) => Q.of(u!).eq(r))).length !== 1) return "expected exactly one factor left over";
  return null;
};
