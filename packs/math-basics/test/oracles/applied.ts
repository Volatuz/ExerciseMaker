/**
 * Oracles for Castilian units, kinds of variables, sigma sums, percentages and decimals in words and problems.
 * Independent of the generators: their own tables of factors and variable kinds, the sum re-read from its LaTeX,
 * and the decimal reading rendered in English and Spanish and parsed back from the words.
 */
import { packLocales } from "@exammaker/core";
import { Catalog } from "@exammaker/i18n";
import type { Oracle } from "@exammaker/verify";
import { pack } from "../../src/index.js";
import { Q, evaluate, same } from "./exact.js";

type Inst = Parameters<Oracle>[0];
const q = (x: unknown) => Q.of(String(x));

// ---- Castilian units: 1 vara = 0.8359 m = 3 pies = 4 cuartas = 36 pulgadas; 1 legua = 5000 varas.

const METRES: Record<string, string> = { vara: "0.8359", cuarta: "0.209", pie: "0.2786", pulgada: "0.0232" };
const PARTS: Record<string, number> = { vara: 1, pie: 3, cuarta: 4, pulgada: 36 };

export const castillaOracle: Oracle = (inst) => {
  const p = inst.params as Record<string, string | number>;
  const vara = Q.of(METRES.vara!);
  if (p.factor !== undefined && !Q.of(String(p.factor)).eq(p.kind === "vara" || typeof p.kind !== "string" || !(p.kind in METRES) ? vara : Q.of(METRES[p.kind]!))) return `factor ${p.factor} is not the ${p.kind} factor`;
  switch (p.kind) {
    case "vara":
    case "cuarta":
    case "pie":
    case "pulgada":
      return same(inst, q(p.x).mul(Q.of(METRES[p.kind]!)));
    case "to-vara":
    case "from-vara":
      return same(inst, q(p.x).mul(new Q(BigInt(PARTS[String(p.to)]!), BigInt(PARTS[String(p.from)]!))));
    case "m-to-vara":
      return same(inst, q(p.x).div(vara));
    case "legua":
      return same(inst, q(p.x).mul(Q.of(5000)).mul(vara).div(Q.of(1000)));
    case "legua-vara":
      return same(inst, Q.of(Number(p.leguas) * 5000 + Number(p.varas)).mul(vara).div(Q.of(1000)));
    default:
      return `unknown kind ${p.kind}`;
  }
};

// ---- Kinds of variables

const KIND: Record<string, string> = {
  "eye-color": "nominal", "favorite-sport": "nominal", "pet-kind": "nominal", "favorite-fruit": "nominal", transport: "nominal", birthplace: "nominal",
  "blood-type": "nominal", "phone-brand": "nominal", "jersey-number": "nominal", "postal-code": "nominal",
  "shirt-size": "ordinal", satisfaction: "ordinal", medal: "ordinal", "school-grade": "ordinal", stratum: "ordinal", "race-position": "ordinal",
  "education-level": "ordinal", "pain-level": "ordinal",
  siblings: "discrete", "books-read": "discrete", goals: "discrete", "pets-count": "discrete", absences: "discrete", "students-in-class": "discrete",
  rooms: "discrete", "messages-sent": "discrete", "shoe-pairs": "discrete",
  weight: "continuous", height: "continuous", temperature: "continuous", "distance-home": "continuous", "race-time": "continuous",
  rainfall: "continuous", "water-drunk": "continuous", speed: "continuous",
};
const GROUP: Record<string, string[]> = {
  qualitative: ["nominal", "ordinal"], quantitative: ["discrete", "continuous"],
  nominal: ["nominal"], ordinal: ["ordinal"], discrete: ["discrete"], continuous: ["continuous"],
};

export const variableTypesOracle: Oracle = (inst) => {
  const a = inst.answer;
  if (a.kind === "match") {
    for (let i = 0; i < a.left.length; i++) {
      const k = KIND[a.left[i]!.display];
      if (!k || a.right[a.pairs[i]!]!.display !== k) return `${a.left[i]!.display} is ${k}, paired with ${a.right[a.pairs[i]!]!.display}`;
    }
    return null;
  }
  if (a.kind !== "select") return "expected match or select";
  const want = GROUP[(inst.params as { kind: string }).kind];
  if (!want) return "unknown kind";
  for (const o of a.options) {
    const k = KIND[o.display];
    if (!k) return `unknown variable ${o.display}`;
    if (want.includes(k) !== o.correct) return `${o.display} (${k}) is marked ${o.correct ? "right" : "wrong"}`;
  }
  return null;
};

// ---- Sums: read back from the LaTeX shown

export const summationOracle: Oracle = (inst) => {
  const m = /^\\sum_\{i=(\d+)\}\^\{(\d+)\} (.+)$/.exec(inst.math ?? "");
  if (!m) return `cannot read ${inst.math}`;
  const a = Number(m[1]), b = Number(m[2]);
  // LaTeX → the oracle's ASCII grammar, with i as a placeholder.
  const ascii = m[3]!
    .replace(/\\left\(|\\right\)/g, (s) => (s.includes("left") ? "(" : ")"))
    .replace(/\\cdot/g, "*")
    .replace(/\^\{([^}]*)\}/g, "^($1)")
    .replace(/\s+/g, "")
    .replace(/(\d)i/g, "$1*i")
    .replace(/\)\(/g, ")*(")
    .replace(/\)i/g, ")*i");
  let s = new Q(0n);
  try {
    for (let i = a; i <= b; i++) s = s.add(evaluate(ascii.replace(/i/g, `(${i})`)));
  } catch (e) {
    return `cannot evaluate ${ascii}: ${(e as Error).message}`;
  }
  return same(inst, s);
};

// ---- Percentages

export const percentOracle: Oracle = (inst) => {
  const p = inst.params as Record<string, number | string>;
  const n = (k: string) => Q.of(Number(p[k]));
  const pc = (k: string) => n(k).div(Q.of(100));
  const one = Q.of(1);
  let x: Q;
  switch (p.kind) {
    case "of":
      x = n("total").mul(pc("p"));
      break;
    case "discount":
      x = n("price").mul(one.sub(pc("p")));
      break;
    case "discount-amount":
      x = n("price").mul(pc("p"));
      break;
    case "what-percent":
      x = n("part").div(n("total")).mul(Q.of(100));
      break;
    case "vat":
    case "surcharge":
      x = n("price").mul(one.add(pc("p")));
      break;
    case "whole":
      x = n("part").div(pc("p"));
      break;
    case "before-discount":
      x = n("final").div(one.sub(pc("p")));
      break;
    case "before-vat":
      x = n("final").div(one.add(pc("p")));
      break;
    case "two-discounts":
      x = n("price").mul(one.sub(pc("p"))).mul(one.sub(pc("q")));
      break;
    case "discount-vat":
      x = n("price").mul(one.sub(pc("p"))).mul(one.add(pc("q")));
      break;
    default:
      return `unknown kind ${p.kind}`;
  }
  if (p.kind === "vat" || p.kind === "before-vat" || p.kind === "discount-vat") {
    const vat = Number(p.kind === "discount-vat" ? p.q : p.p);
    if (vat !== 19) return `VAT of ${vat} %, not 19 %`;
  }
  return same(inst, x);
};

// ---- Decimals in words: render the prompt, find the reading between quotes, parse it

const catalog = new Catalog("en");
for (const [l, msgs] of Object.entries(packLocales(pack))) catalog.register(l, msgs);

const EN_NUM: Record<string, number> = {
  one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10, eleven: 11, twelve: 12, thirteen: 13, fourteen: 14,
  fifteen: 15, sixteen: 16, seventeen: 17, eighteen: 18, nineteen: 19, twenty: 20, thirty: 30, forty: 40, fifty: 50, sixty: 60, seventy: 70, eighty: 80, ninety: 90,
};
const ES_NUM: Record<string, number> = {
  un: 1, uno: 1, una: 1, dos: 2, tres: 3, cuatro: 4, cinco: 5, seis: 6, siete: 7, ocho: 8, nueve: 9, diez: 10, once: 11, doce: 12, trece: 13, catorce: 14,
  quince: 15, "dieciséis": 16, diecisiete: 17, dieciocho: 18, diecinueve: 19, veinte: 20, "veintiún": 21, veintiuna: 21, veintiuno: 21, "veintidós": 22, "veintitrés": 23,
  veinticuatro: 24, veinticinco: 25, "veintiséis": 26, veintisiete: 27, veintiocho: 28, veintinueve: 29, treinta: 30, cuarenta: 40, cincuenta: 50, sesenta: 60,
  setenta: 70, ochenta: 80, noventa: 90, cien: 100, ciento: 100, doscientos: 200, doscientas: 200, trescientos: 300, trescientas: 300, cuatrocientos: 400,
  cuatrocientas: 400, quinientos: 500, quinientas: 500, seiscientos: 600, seiscientas: 600, setecientos: 700, setecientas: 700, ochocientos: 800, ochocientas: 800,
  novecientos: 900, novecientas: 900,
};
const UNIT_PLACES: Record<string, number> = {
  tenth: 1, hundredth: 2, thousandth: 3, "ten-thousandth": 4, "hundred-thousandth": 5, millionth: 6,
  "décima": 1, "centésima": 2, "milésima": 3, "diezmilésima": 4, "cienmilésima": 5, "millonésima": 6,
};

/** Whole number in words, below a million. */
function cardinal(words: string[], lang: "en" | "es"): number {
  let total = 0, cur = 0;
  for (const w0 of words) {
    if (lang === "en") {
      for (const w of w0.split("-")) {
        if (w === "hundred") cur *= 100;
        else if (w === "thousand") {
          total += (cur || 1) * 1000;
          cur = 0;
        } else if (EN_NUM[w] !== undefined) cur += EN_NUM[w]!;
        else throw new Error(`unknown word ${w}`);
      }
    } else if (w0 === "y") continue;
    else if (w0 === "mil") {
      total += (cur || 1) * 1000;
      cur = 0;
    } else if (ES_NUM[w0] !== undefined) cur += ES_NUM[w0]!;
    else throw new Error(`unknown word ${w0}`);
  }
  return total + cur;
}

function parseReading(text: string, lang: "en" | "es"): Q {
  const words = text.trim().split(/\s+/);
  const unit = words.pop()!.replace(/s$/, "");
  const places = UNIT_PLACES[unit];
  if (places === undefined) throw new Error(`unknown unit ${unit}`);
  const sep = lang === "en" ? words.indexOf("and") : words.indexOf("con");
  let int = 0;
  let frac = words;
  if (sep >= 0) {
    const intWords = words.slice(0, sep);
    if (lang === "es") {
      const noun = intWords.pop();
      if (noun !== "entero" && noun !== "enteros") throw new Error(`expected entero(s), got ${noun}`);
      if ((noun === "entero") !== (cardinal(intWords, lang) === 1)) throw new Error("entero/enteros does not agree with the number");
    }
    int = cardinal(intWords, lang);
    frac = words.slice(sep + 1);
  }
  const num = cardinal(frac, lang);
  const singular = /(th|ma)$/.test(text.trim());
  if (singular !== (num === 1)) throw new Error("the unit's number does not agree with the numerator");
  return Q.of(int).add(new Q(BigInt(num), 10n ** BigInt(places)));
}

export const wordsToNumberOracle: Oracle = (inst) => {
  try {
    const en = /“(.+)”/.exec(catalog.t(inst.prompt, "en"))?.[1];
    const es = /«(.+)»/.exec(catalog.t(inst.prompt, "es"))?.[1];
    if (!en || !es) return "no reading in the prompt";
    const ve = parseReading(en, "en"), vs = parseReading(es, "es");
    if (!ve.eq(vs)) return `English reads ${ve}, Spanish reads ${vs}`;
    return same(inst as Inst, ve);
  } catch (e) {
    return (e as Error).message;
  }
};

// ---- Decimal word problems

export const decimalWordProblemsOracle: Oracle = (inst) => {
  const p = inst.params as Record<string, string | number>;
  const v = (k: string) => q(p[k]);
  switch (p.kind) {
    case "add":
      return same(inst, v("a").add(v("b")));
    case "subtract":
      return same(inst, v("a").sub(v("b")));
    case "multiply":
      return same(inst, v("a").mul(v("n")));
    case "three":
      return p.context === "shopping-kg" ? same(inst, v("a").mul(v("n")).sub(v("b"))) : same(inst, v("a").add(v("b")).add(v("c")));
    case "grouped":
      return same(inst, v("a").mul(p.op === "+" ? v("b").add(v("c")) : v("b").sub(v("c"))));
    default:
      return `unknown kind ${p.kind}`;
  }
};
