/**
 * Oracles for the kinds of fractions and for sets. Independent of the generators: descriptions are read back from
 * their message parameters (the condition as text), sets by extension from params, and statements and operations
 * are parsed from what the student sees.
 */
import type { Oracle } from "@exammaker/verify";
import { Q, same } from "./exact.js";

type Inst = Parameters<Oracle>[0];
type Ref = { key: string; params?: Record<string, unknown> };

// ---- Kinds of fractions

const frac = (s: string): [number, number] => {
  const m = /^(\d+)\/(\d+)$/.exec(s);
  if (!m) throw new Error(`not a fraction: ${s}`);
  return [Number(m[1]), Number(m[2])];
};

/** params.kind is proper or improper; a fraction is of that kind exactly when it is marked right. */
export const properImproperOracle: Oracle = (inst) => {
  const want = (inst.params as { kind: string }).kind;
  const isKind = (s: string) => {
    const [n, d] = frac(s);
    if (n === d) throw new Error(`${s} is neither proper nor improper`);
    return (n < d ? "proper" : "improper") === want;
  };
  try {
    const a = inst.answer;
    if (a.kind === "select") {
      for (const o of a.options) if (isKind(o.display) !== o.correct) return `${o.display} is marked ${o.correct ? "right" : "wrong"}`;
      return null;
    }
    if (a.kind !== "expression" || !isKind(a.display)) return `answer ${a.kind === "expression" ? a.display : a.kind} is not ${want}`;
    for (const d of inst.distractors) if (isKind(d.display)) return `${d.display} is also ${want}`;
    return null;
  } catch (e) {
    return (e as Error).message;
  }
};

/** params.given: the fractions with its denominator are exactly the right ones. */
export const likeUnlikeOracle: Oracle = (inst) => {
  const den = frac((inst.params as { given: string }).given)[1];
  const like = (s: string) => frac(s)[1] === den;
  const a = inst.answer;
  if (a.kind === "select") {
    for (const o of a.options) if (like(o.display) !== o.correct) return `${o.display} is marked ${o.correct ? "right" : "wrong"}`;
    return null;
  }
  if (a.kind !== "expression" || !like(a.display)) return "the answer does not share the denominator";
  for (const d of inst.distractors) if (like(d.display)) return `${d.display} also has denominator ${den}`;
  return null;
};

// ---- Descriptions by comprehension, read back from their messages

interface Read {
  /** Is x in the set? */
  has: (x: number) => boolean;
  /** Largest candidate to try, or null when there is no upper limit (the set is infinite). */
  top: number | null;
}

function readCond(c: string): { test: (x: number) => boolean; top: number | null } {
  let m = /^(\d+) (<|≤) x (<|≤) (\d+)$/.exec(c);
  if (m) {
    const lo = Number(m[1]), hi = Number(m[4]), strict = m[2] === "<";
    if ((m[2] === "<") !== (m[3] === "<")) throw new Error(`mixed bounds in ${c}`);
    return { test: (x) => (strict ? lo < x && x < hi : lo <= x && x <= hi), top: hi };
  }
  m = /^x (>|≥) (\d+)$/.exec(c);
  if (m) {
    const lo = Number(m[2]);
    return { test: (x) => (m![1] === ">" ? x > lo : x >= lo), top: null };
  }
  m = /^x (<|≤) (\d+)$/.exec(c);
  if (m) {
    const hi = Number(m[2]);
    return { test: (x) => (m![1] === "<" ? x < hi : x <= hi), top: hi };
  }
  m = /^x \+ (\d+) = (\d+)$/.exec(c);
  if (m) {
    const a = Number(m[1]), b = Number(m[2]);
    return { test: (x) => x + a === b, top: b };
  }
  throw new Error(`cannot read condition ${c}`);
}

const primeTest = (x: number) => {
  if (x < 2) return false;
  for (let d = 2; d <= Math.sqrt(x); d++) if (x % d === 0) return false;
  return true;
};

function readDesc(ref: Ref): Read {
  const prop = /^set\.desc\.(\w+)$/.exec(ref.key)?.[1] ?? /^set\.c2e\.\w+\.(\w+)\.\d$/.exec(ref.key)?.[1];
  if (!prop) throw new Error(`not a description: ${ref.key}`);
  const p = (ref.params ?? {}) as { cond?: string; k?: string };
  const k = p.k === undefined ? Number.NaN : Number(p.k);
  if (prop === "divisor") return { has: (x) => x >= 1 && k % x === 0, top: k };
  if (prop === "digit") return { has: (x) => x <= 9 && p.k!.includes(String(x)), top: 9 };
  if (prop === "evenprime") return { has: (x) => x === 2, top: 2 };
  const cond = readCond(p.cond!);
  const props: Record<string, (x: number) => boolean> = {
    nat: () => true,
    even: (x) => x % 2 === 0,
    odd: (x) => x % 2 !== 0,
    multiple: (x) => x % k === 0,
    square: (x) => Number.isInteger(Math.sqrt(x)),
    prime: primeTest,
  };
  const f = props[prop];
  if (!f) throw new Error(`unknown property ${prop}`);
  // Natural numbers; 0 is never decided by a description (every lower bound excludes it, and 0 is not prime).
  return { has: (x) => x >= 1 && f(x) && cond.test(x), top: cond.top };
}

/** Elements up to `limit` of them (all of a finite set). */
function elementsOf(r: Read, limit = 1000): number[] {
  const out: number[] = [];
  const top = r.top ?? Number.POSITIVE_INFINITY;
  for (let x = 0; x <= top && out.length < limit; x++) if (r.has(x)) out.push(x);
  return out;
}

const listing = (r: Read) => {
  if (r.top === null) return `{${elementsOf(r, 4).join(", ")}, …}`;
  const els = elementsOf(r);
  return els.length ? `{${els.join(", ")}}` : "∅";
};
/** Equal sets: same elements, and both finite or both infinite (infinite ones compared on their first 20). */
const sameSet = (a: Read, b: Read) => (a.top === null) === (b.top === null) && elementsOf(a, 20).join() === elementsOf(b, 20).join() && (a.top === null || elementsOf(a).join() === elementsOf(b).join());

export const extensionToComprehensionOracle: Oracle = (inst) => {
  try {
    const a = inst.answer;
    if (a.kind !== "keyword" || !a.displayMessage) return "expected a description";
    const p = inst.params as { elements: number[]; infinite: boolean };
    const r = readDesc(a.displayMessage as Ref);
    if ((r.top === null) !== p.infinite) return "finite and infinite mixed up";
    if (elementsOf(r, p.infinite ? 4 : 1000).join() !== p.elements.join()) return `${a.display} is not {${p.elements.join(", ")}}`;
    for (const d of inst.distractors) if (sameSet(readDesc(d.displayMessage as Ref), r)) return `${d.display} is the same set`;
    return null;
  } catch (e) {
    return (e as Error).message;
  }
};

export const comprehensionToExtensionOracle: Oracle = (inst) => {
  try {
    const r = readDesc(inst.prompt as Ref);
    const a = inst.answer;
    if (a.kind === "select") {
      for (const o of a.options) if (r.has(Number(o.display)) !== o.correct) return `${o.display} is marked ${o.correct ? "right" : "wrong"}`;
      return null;
    }
    if (a.kind !== "expression") return "expected a listing";
    const want = listing(r);
    if (a.display !== want) return `expected ${want}, got ${a.display}`;
    for (const d of inst.distractors) if (d.display === want) return `${d.display} is the answer`;
    return null;
  } catch (e) {
    return (e as Error).message;
  }
};

const classOf = (r: Read) => {
  if (r.top === null) return "infinite";
  const n = elementsOf(r, 2).length;
  return n === 0 ? "empty" : n === 1 ? "unit" : "finite";
};

export const cardinalityOracle: Oracle = (inst) => {
  try {
    const a = inst.answer;
    if (a.kind === "match") {
      for (let i = 0; i < a.left.length; i++) {
        const got = classOf(readDesc(a.left[i]!.displayMessage as Ref)), said = a.right[a.pairs[i]!]!.display;
        if (got !== said) return `${a.left[i]!.display} is ${got}, paired with ${said}`;
      }
      return new Set(a.right.map((x) => x.display)).size === 4 ? null : "the four kinds are not all offered";
    }
    if (a.kind !== "select") return "expected match or select";
    const kind = (inst.params as { kind: string }).kind;
    for (const o of a.options) if ((classOf(readDesc(o.displayMessage as Ref)) === kind) !== o.correct) return `${o.display} is marked ${o.correct ? "right" : "wrong"}`;
    return null;
  } catch (e) {
    return (e as Error).message;
  }
};

// ---- Sets by extension

type Sets = Record<string, number[]>;

/** "7 ∈ A", "7 ∉ A ∩ B", "{7} ⊂ A", "{7} ∈ A". */
export const membershipOracle: Oracle = (inst) => {
  const sets = (inst.params as { sets: Sets }).sets;
  const a = inst.answer;
  if (a.kind !== "select") return "expected a select answer";
  for (const o of a.options) {
    const m = /^(\{)?(\d+)\}? (∈|∉|⊂) ([AB])(?: ([∪∩−]) ([AB]))?$/.exec(o.display);
    if (!m) return `cannot read ${o.display}`;
    const x = Number(m[2]);
    const inS = (n: string) => sets[n]!.includes(x);
    let inside = inS(m[4]!);
    if (m[5]) inside = m[5] === "∪" ? inS(m[4]!) || inS(m[6]!) : m[5] === "∩" ? inS(m[4]!) && inS(m[6]!) : inS(m[4]!) && !inS(m[6]!);
    let truth: boolean;
    if (m[1]) truth = m[3] === "⊂" ? inside : false; // a set of numbers never has a set as an element
    else if (m[3] === "⊂") return `${o.display}: a number cannot be a subset`;
    else truth = m[3] === "∈" ? inside : !inside;
    if (truth !== o.correct) return `${o.display} is marked ${o.correct ? "right" : "wrong"}`;
  }
  return null;
};

export const inclusionOracle: Oracle = (inst) => {
  const sets = (inst.params as { sets: Sets }).sets;
  const lists = Object.values(sets).map((s) => [...s].sort((x, y) => x - y).join());
  if (new Set(lists).size !== lists.length) return "two sets are equal";
  const a = inst.answer;
  if (a.kind !== "select") return "expected a select answer";
  for (const o of a.options) {
    const m = /^(∅|[A-D]) (⊂|⊄) ([A-D])$/.exec(o.display);
    if (!m) return `cannot read ${o.display}`;
    const x = m[1] === "∅" ? [] : sets[m[1]!]!, y = sets[m[3]!]!;
    const sub = x.every((v) => y.includes(v));
    if ((m[2] === "⊂" ? sub : !sub) !== o.correct) return `${o.display} is marked ${o.correct ? "right" : "wrong"}`;
  }
  return null;
};

/** Evaluates "(A ∪ B) ∩ C", "(A ∩ B)′", "A′ ∪ B", "A Δ B" over params.sets. */
function evalSets(text: string, sets: Sets): Set<number> {
  const toks = text.match(/[A-CU]|[()∪∩−Δ′]/g) ?? [];
  let i = 0;
  const U = sets.U;
  const atom = (): Set<number> => {
    const t = toks[i++];
    let s: Set<number>;
    if (t === "(") {
      s = expr();
      if (toks[i++] !== ")") throw new Error(`unbalanced: ${text}`);
    } else if (t && /^[A-C]$/.test(t)) s = new Set(sets[t]!);
    else throw new Error(`unexpected ${t} in ${text}`);
    while (toks[i] === "′") {
      i++;
      if (!U) throw new Error("complement without U");
      const inner = s;
      s = new Set(U.filter((x) => !inner.has(x)));
    }
    return s;
  };
  const expr = (): Set<number> => {
    let s = atom();
    while (i < toks.length && toks[i] !== ")") {
      const op = toks[i++];
      const b = atom(), a = s;
      if (op === "∪") s = new Set([...a, ...b]);
      else if (op === "∩") s = new Set([...a].filter((x) => b.has(x)));
      else if (op === "−") s = new Set([...a].filter((x) => !b.has(x)));
      else if (op === "Δ") s = new Set([...[...a].filter((x) => !b.has(x)), ...[...b].filter((x) => !a.has(x))]);
      else throw new Error(`unknown operation ${op}`);
    }
    return s;
  };
  const out = expr();
  if (i !== toks.length) throw new Error(`trailing tokens in ${text}`);
  return out;
}

export const operationsOracle: Oracle = (inst) => {
  const p = inst.params as { op: string; sets: Sets };
  try {
    const r = evalSets(p.op, p.sets);
    const a = inst.answer;
    if (a.kind === "select") {
      for (const o of a.options) if (r.has(Number(o.display)) !== o.correct) return `${o.display} is marked ${o.correct ? "right" : "wrong"}`;
      return null;
    }
    const sorted = [...r].sort((x, y) => x - y);
    const want = sorted.length ? `{${sorted.join(", ")}}` : "∅";
    if (a.kind !== "expression" || a.display !== want) return `expected ${want}`;
    for (const d of inst.distractors) if (d.display === want) return `${d.display} is the answer`;
    return null;
  } catch (e) {
    return (e as Error).message;
  }
};

/** Inclusion–exclusion on the stated totals. */
export const vennOracle: Oracle = (inst) => {
  const p = inst.params as { kind: string; three: boolean; given: Record<string, number> };
  const g = p.given;
  let x: number;
  if (!p.three) {
    const union = g.n !== undefined ? g.t! - g.n : g.a! + g.b! - g.ab!;
    const both = g.ab ?? g.a! + g.b! - union;
    if (both < 1 || both > Math.min(g.a!, g.b!) || union > g.t!) return "inconsistent data";
    const answers: Record<string, number> = { onlyA: g.a! - both, onlyB: g.b! - both, neither: g.t! - union, union, exactlyOne: g.a! + g.b! - 2 * both, both };
    x = answers[p.kind]!;
  } else {
    const pairs = g.ab! + g.ac! + g.bc!;
    const union = g.a! + g.b! + g.c! - pairs + g.abc!;
    const regions = [g.a! - g.ab! - g.ac! + g.abc!, g.ab! - g.abc!, union, g.t! - union];
    if (regions.some((v) => v < 0)) return "inconsistent data";
    const answers: Record<string, number> = {
      onlyA: g.a! - g.ab! - g.ac! + g.abc!,
      neither: g.t! - union,
      exactlyOne: g.a! + g.b! + g.c! - 2 * pairs + 3 * g.abc!,
      exactlyTwo: pairs - 3 * g.abc!,
      atLeastTwo: pairs - 2 * g.abc!,
    };
    x = answers[p.kind]!;
  }
  if (x === undefined) return `unknown question ${p.kind}`;
  return same(inst as Inst, new Q(BigInt(x)));
};
