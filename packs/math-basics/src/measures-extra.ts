/**
 * Measurement for grades 6-7: units of area (with hectares and ares), of volume and capacity, of mass (with the
 * libra and the arroba still used in Colombian markets), and time and angles in the sexagesimal system.
 */
import { defineExercise, OPEN_FIRST, rational } from "@exammaker/core";
import type { Distractor, InstanceBody, MessageRef, Rational, SolutionStep, ValueAnswer } from "@exammaker/core";
import { type Cand, R, cand, decAscii, decLatex, decText, decimal, finish, placesOf, variant } from "@exammaker/kit-math/kit";

const { add, mul, div, eq } = rational;
const dl = (r: Rational) => decLatex(r) as string;
const dt = (r: Rational) => decText(r) as string;
const p10 = (k: number): Rational => (k >= 0 ? R(10 ** k) : R(1, 10 ** -k));
/** A positive number written with at most `max` decimal places and below a million (so it stays readable). */
const tidy = (max: number) => (r: Rational) => r.num > 0 && decText(r) !== null && placesOf(r) <= max && r.num < 1_000_000_000 * r.den;
/** Fallback wrong options at the answer's own scale: a step of its last digit, or ×10 and ÷10. */
function nearScale(a: Rational): Cand[] {
  const unit = p10(-placesOf(a));
  const step = (k: number) => add(a, mul(unit, R(k)));
  return [mul(a, R(10)), div(a, R(10)), step(1), step(-1), step(2), mul(a, R(100)), div(a, R(100))].map((v) => cand(v, "arithmetic"));
}
/** The unit as LaTeX: "m²" → \text{m}^2. */
const unitTex = (u: string) => {
  const m = /^(.*?)([²³])$/.exec(u);
  return m ? `\\text{${m[1]}}^${m[2] === "²" ? 2 : 3}` : `\\text{${u}}`;
};
const q = (x: Rational, u: string) => `${dl(x)}\\,${unitTex(u)}`;

// ---------------------------------------------------------------------------------------------
// measurement.area-units

/** Square units as powers of ten of a square metre; the agrarian units are the hectometre, decametre and metre squared. */
const AREA: Record<string, number> = { "km²": 6, "hm²": 4, "dam²": 2, "m²": 0, "dm²": -2, "cm²": -4, "mm²": -6, ha: 4, a: 2, ca: 0 };
const SQUARE = ["km²", "hm²", "dam²", "m²", "dm²", "cm²", "mm²"];
const LENGTH: Record<string, number> = { km: 3, hm: 2, dam: 1, m: 0, dm: -1, cm: -2, mm: -3 };

export const areaUnits = defineExercise({
  id: "measurement.area-units",
  topic: "measurement.area-volume",
  tags: ["measurement", "area", "unit-conversion", "hectare", "decimals"],
  curriculum: ["CO.MEN.6.PEM", "CO.MEN.7.PEM", "US.CCSS.5.MD.A.1"],
  description:
    "Units of area: each step between km², hm², dam², m², dm², cm² and mm² is a factor of 100, not 10. Level 0: one step (5 m² = 500 dm²); level 1: two or three steps, with decimals; level 2: agrarian units (hectares, ares, centiares) and m² or km²; level 3: add two areas in different units; level 4: the area of a rectangle whose sides are in different units, in m², hectares, dm² or cm². Wrong options use 10 per step as for lengths, move the point the wrong way, or skip a conversion.",
  levels: 5,
  formats: OPEN_FIRST,
  generate({ rng, level }) {
    const linear = (x: Rational, from: string, to: string) => mul(x, p10((AREA[from]! - AREA[to]!) / 2));
    const convert = (x: Rational, from: string, to: string) => mul(x, p10(AREA[from]! - AREA[to]!));
    if (level <= 2) {
      let from: string, to: string, x: Rational;
      if (level === 0) {
        const i = rng.int(0, SQUARE.length - 2);
        [from, to] = rng.shuffle([SQUARE[i]!, SQUARE[i + 1]!]) as [string, string];
        x = AREA[from]! > AREA[to]! ? R(rng.int(2, 99)) : R(rng.int(2, 99) * rng.pick([1, 10, 100]));
      } else if (level === 1) {
        from = rng.pick(SQUARE);
        to = rng.pick(SQUARE);
        const steps = Math.abs(AREA[from]! - AREA[to]!) / 2;
        if (steps < 2 || steps > 3) return null;
        x = decimal(rng, 1, 999, rng.int(0, 2));
      } else {
        const pair = rng.pick([["ha", "m²"], ["a", "m²"], ["ha", "a"], ["ha", "km²"], ["ca", "a"], ["m²", "ha"], ["km²", "ha"], ["a", "ha"], ["m²", "a"], ["ha", "ca"]] as const);
        [from, to] = pair;
        x = decimal(rng, 1, 400, rng.int(0, 2));
      }
      const value = convert(x, from, to);
      if (!tidy(6)(value) || eq(value, x)) return null;
      const up = AREA[from]! < AREA[to]!;
      const steps = Math.abs(AREA[from]! - AREA[to]!) / 2;
      return finish(rng, {
        prompt: variant(rng, level === 2 ? "area.agrarian" : "area.convert", 3, { x: dt(x), from, to }),
        params: { kind: level === 0 ? "adjacent" : level === 1 ? "multi-step" : "agrarian", x: decAscii(x), from, to },
        answer: value,
        fmt: "dec",
        candidates: [cand(linear(x, from, to), "area-linear"), cand(convert(x, to, from), "area-wrong-direction"), cand(mul(value, p10(up ? 2 : -2)), "area-step-off"), cand(mul(value, p10(up ? -2 : 2)), "area-step-off")],
        fallbacks: nearScale(value),
        pick: { keep: tidy(8) },
        solution: [
          { message: { key: up ? "area.step.larger" : "area.step.smaller", params: { steps, f: dt(p10(2 * steps)) } }, math: `${q(x, from)}=${q(value, to)}` },
        ],
        hint: level === 2 ? "hint.area.agrarian" : "hint.area.convert",
        minModelled: 2,
      });
    }
    if (level === 3) {
      const i = rng.int(0, SQUARE.length - 2), j = i + rng.int(1, 2);
      if (j >= SQUARE.length) return null;
      const [u1, u2] = [SQUARE[i]!, SQUARE[j]!];
      const to = rng.pick([u1, u2]);
      const x1 = decimal(rng, 1, 60, rng.int(0, 1)), x2 = R(rng.int(5, 950));
      const v1 = convert(x1, u1, to), v2 = convert(x2, u2, to);
      const value = add(v1, v2);
      if (!tidy(6)(value)) return null;
      const other = to === u1 ? u2 : u1;
      return finish(rng, {
        prompt: variant(rng, "area.sum", 3, { x1: dt(x1), u1, x2: dt(x2), u2, to }),
        params: { kind: "sum", x1: decAscii(x1), u1, x2: decAscii(x2), u2, to },
        answer: value,
        fmt: "dec",
        candidates: [
          cand(add(x1, x2), "area-no-convert"),
          cand(add(linear(x1, u1, to), linear(x2, u2, to)), "area-linear"),
          cand(to === u1 ? add(v1, convert(x2, to, other)) : add(convert(x1, to, other), v2), "area-wrong-direction"),
        ],
        fallbacks: nearScale(value),
        pick: { keep: tidy(8) },
        solution: [
          { message: { key: "area.step.same-unit", params: { to } }, math: `${q(x1, u1)}=${q(v1, to)},\\quad ${q(x2, u2)}=${q(v2, to)}` },
          { message: { key: "area.step.add" }, math: `${dl(v1)}+${dl(v2)}=${q(value, to)}` },
        ],
        hint: "hint.area.sum",
        minModelled: 2,
      });
    }
    // Level 4: a rectangle with its sides in different units.
    const [la, lb, to] = rng.pick([
      ["km", "m", "ha"],
      ["m", "cm", "m²"],
      ["m", "dm", "dm²"],
      ["dm", "cm", "cm²"],
      ["km", "m", "m²"],
      ["hm", "m", "ha"],
      ["m", "cm", "cm²"],
    ] as const);
    const a = decimal(rng, 1, 30, rng.int(0, 2)), b = R(rng.int(2, 99) * rng.pick([1, 5, 10]));
    // The area in m², then in the unit asked for.
    const m2 = mul(mul(a, p10(LENGTH[la]!)), mul(b, p10(LENGTH[lb]!)));
    const value = mul(m2, p10(-AREA[to]!));
    if (!tidy(6)(value)) return null;
    const aIn = mul(a, p10(LENGTH[la]! - LENGTH[lb]!));
    return finish(rng, {
      prompt: variant(rng, "area.rectangle", 3, { a: dt(a), la, b: dt(b), lb, to }),
      params: { kind: "rectangle", a: decAscii(a), la, b: decAscii(b), lb, to },
      answer: value,
      fmt: "dec",
      candidates: [
        cand(mul(mul(a, b), p10(2 * LENGTH[lb]! - AREA[to]!)), "area-mixed-units"),
        cand(mul(m2, p10(-AREA[to]! / 2)), "area-linear"),
        cand(mul(value, R(100)), "area-step-off"),
        cand(div(value, R(100)), "area-step-off"),
        cand(mul(R(2), add(aIn, b)), "area-perimeter"),
      ],
      fallbacks: nearScale(value),
      pick: { keep: tidy(8) },
      solution: [
        { message: { key: "area.step.same-length", params: { u: lb } }, math: `${q(a, la)}=${q(aIn, lb)}` },
        { message: { key: "area.step.multiply" }, math: `${dl(aIn)}\\cdot ${dl(b)}=${q(mul(aIn, b), `${lb}²`)}` },
        ...(to === `${lb}²` ? [] : [{ message: { key: "area.step.to-unit", params: { to } }, math: `${q(mul(aIn, b), `${lb}²`)}=${q(value, to)}` }]),
      ],
      hint: "hint.area.rectangle",
      minModelled: 2,
    });
  },
});

// ---------------------------------------------------------------------------------------------
// measurement.volume-capacity

/** Units of volume and capacity as powers of ten of a cubic metre: 1 L = 1 dm³, 1 mL = 1 cm³. */
const VOL: Record<string, number> = { "m³": 0, "dm³": -3, "cm³": -6, "mm³": -9, kL: 0, hL: -1, daL: -2, L: -3, dL: -4, cL: -5, mL: -6 };
const CUBIC = ["m³", "dm³", "cm³", "mm³"];
const CAPACITY = ["kL", "hL", "daL", "L", "dL", "cL", "mL"];

export const volumeCapacity = defineExercise({
  id: "measurement.volume-capacity",
  topic: "measurement.area-volume",
  tags: ["measurement", "volume", "capacity", "litre", "unit-conversion"],
  curriculum: ["CO.MEN.6.PEM", "CO.MEN.7.PEM", "US.CCSS.5.MD.C.3"],
  description:
    "Units of volume and capacity. Level 0: capacity units, kL to mL (a factor of 10 per step); level 1: m³, dm³, cm³, mm³ (a factor of 1000 per step); level 2: between volume and capacity (1 dm³ = 1 L, 1 cm³ = 1 mL, 1 m³ = 1000 L); level 3: litres in a box-shaped tank from its three measures; level 4: how long a tank takes to fill at so many litres per minute, or how many bottles it fills. Wrong options use 10 or 100 per step for cubic units, pair dm³ with mL, or skip the change from cm³ to litres.",
  levels: 5,
  formats: OPEN_FIRST,
  generate({ rng, level }) {
    const convert = (x: Rational, from: string, to: string) => mul(x, p10(VOL[from]! - VOL[to]!));
    if (level <= 2) {
      let from: string, to: string, x: Rational, wrong: Cand[];
      if (level === 0) {
        from = rng.pick(CAPACITY);
        to = rng.pick(CAPACITY);
        const steps = Math.abs(VOL[from]! - VOL[to]!);
        if (steps < 1 || steps > 3) return null;
        x = decimal(rng, 1, 500, rng.int(0, 1));
        const v = convert(x, from, to);
        wrong = [cand(convert(x, to, from), "vol-wrong-direction"), cand(mul(v, R(10)), "vol-step-off"), cand(div(v, R(10)), "vol-step-off"), cand(mul(x, p10(3 * Math.sign(VOL[from]! - VOL[to]!))), "vol-thousand")];
      } else if (level === 1) {
        const i = rng.int(0, CUBIC.length - 2), j = i + rng.int(1, 2);
        if (j >= CUBIC.length) return null;
        [from, to] = rng.shuffle([CUBIC[i]!, CUBIC[j]!]) as [string, string];
        x = decimal(rng, 1, 200, rng.int(0, 2));
        const k = (VOL[from]! - VOL[to]!) / 3;
        wrong = [cand(mul(x, p10(k)), "vol-linear"), cand(mul(x, p10(2 * k)), "vol-square"), cand(convert(x, to, from), "vol-wrong-direction")];
      } else {
        [from, to] = rng.pick([["cm³", "L"], ["L", "cm³"], ["m³", "L"], ["L", "m³"], ["dm³", "mL"], ["mL", "dm³"], ["cm³", "cL"], ["dL", "cm³"], ["m³", "hL"], ["dm³", "cL"], ["kL", "dm³"]] as const);
        x = decimal(rng, 1, 900, rng.int(0, 2));
        const v = convert(x, from, to);
        wrong = [cand(mul(v, R(1000)), "vol-wrong-pair"), cand(div(v, R(1000)), "vol-wrong-pair"), cand(convert(x, to, from), "vol-wrong-direction"), cand(mul(v, R(10)), "vol-step-off")];
      }
      const value = convert(x, from, to);
      if (!tidy(9)(value) || eq(value, x)) return null;
      const up = VOL[from]! < VOL[to]!;
      return finish(rng, {
        prompt: variant(rng, level === 2 ? "vol.relate" : "vol.convert", 3, { x: dt(x), from, to }),
        params: { kind: ["capacity", "volume", "volume-capacity"][level]!, x: decAscii(x), from, to },
        answer: value,
        fmt: "dec",
        candidates: wrong,
        fallbacks: nearScale(value),
        pick: { keep: tidy(10) },
        solution: [{ message: { key: level === 2 ? "vol.step.relate" : up ? "vol.step.larger" : "vol.step.smaller", params: { f: dt(p10(Math.abs(VOL[from]! - VOL[to]!))) } }, math: `${q(x, from)}=${q(value, to)}` }],
        hint: `hint.vol.${["capacity", "volume", "relate"][level]}`,
        minModelled: 2,
      });
    }
    if (level === 3) {
      const inCm = rng.chance(0.5);
      const [l, w, h] = inCm ? [R(rng.int(2, 15) * 10), R(rng.int(2, 12) * 5), R(rng.int(2, 12) * 5)] : [decimal(rng, 1, 6, 1), decimal(rng, 1, 4, rng.int(0, 1)), decimal(rng, 1, 3, 1)];
      const unit = inCm ? "cm" : "m";
      const vol = mul(mul(l, w), h);
      const litres = inCm ? div(vol, R(1000)) : mul(vol, R(1000));
      if (!tidy(3)(litres)) return null;
      return finish(rng, {
        prompt: variant(rng, "vol.tank", 3, { l: dt(l), w: dt(w), h: dt(h), u: unit }),
        params: { kind: "tank", l: decAscii(l), w: decAscii(w), h: decAscii(h), unit },
        answer: litres,
        fmt: "dec",
        candidates: [cand(vol, "vol-not-converted"), cand(inCm ? div(vol, R(100)) : mul(vol, R(100)), "vol-step-off"), cand(inCm ? mul(vol, R(1000)) : div(vol, R(1000)), "vol-wrong-direction"), cand(mul(l, w), "vol-base-only")],
        fallbacks: nearScale(litres),
        pick: { keep: tidy(6) },
        solution: [
          { message: { key: "vol.step.box" }, math: `${dl(l)}\\cdot ${dl(w)}\\cdot ${dl(h)}=${q(vol, `${unit}³`)}` },
          { message: { key: inCm ? "vol.step.cm3-to-l" : "vol.step.m3-to-l" }, math: `${q(vol, `${unit}³`)}=${q(litres, "L")}` },
        ],
        hint: "hint.vol.tank",
        minModelled: 2,
      });
    }
    // Level 4: filling a tank at a rate, or filling bottles from it.
    if (rng.chance(0.5)) {
      const l = decimal(rng, 1, 4, 1), w = decimal(rng, 1, 3, rng.int(0, 1)), h = decimal(rng, 1, 2, 1);
      const litres = mul(mul(mul(l, w), h), R(1000));
      const rate = rng.pick([10, 12, 15, 20, 25, 30, 40, 50, 60, 75, 80]);
      const minutes = div(litres, R(rate));
      if (minutes.den !== 1 || minutes.num < 10) return null;
      return finish(rng, {
        prompt: variant(rng, "vol.fill", 3, { l: dt(l), w: dt(w), h: dt(h), rate }),
        params: { kind: "fill-time", l: decAscii(l), w: decAscii(w), h: decAscii(h), rate },
        answer: minutes,
        fmt: "dec",
        candidates: [cand(div(mul(mul(l, w), h), R(rate)), "vol-not-converted"), cand(mul(litres, R(rate)), "vol-multiplied-rate"), cand(div(minutes, R(60)), "vol-hours"), cand(div(minutes, R(10)), "vol-step-off")],
        fallbacks: nearScale(minutes),
        pick: { keep: tidy(4) },
        solution: [
          { message: { key: "vol.step.box" }, math: `${dl(l)}\\cdot ${dl(w)}\\cdot ${dl(h)}=${q(mul(mul(l, w), h), "m³")}=${q(litres, "L")}` },
          { message: { key: "vol.step.rate", params: { rate } }, math: `${dl(litres)}\\div ${rate}=${minutes.num}\\,\\text{min}` },
        ],
        hint: "hint.vol.fill",
        minModelled: 2,
      });
    }
    const l = R(rng.int(2, 12) * 10), w = R(rng.int(2, 8) * 10), h = R(rng.int(2, 10) * 5);
    const bottle = rng.pick([250, 300, 400, 500, 600, 750, 1500, 2000]);
    const cm3 = mul(mul(l, w), h);
    const n = div(cm3, R(bottle));
    // Not a number already in the question (it happens when two sides make exactly one bottle).
    if (n.den !== 1 || [l, w, h].some((x) => eq(x, n))) return null;
    return finish(rng, {
      prompt: variant(rng, "vol.bottles", 3, { l: dt(l), w: dt(w), h: dt(h), b: bottle }),
      params: { kind: "bottles", l: decAscii(l), w: decAscii(w), h: decAscii(h), bottle },
      answer: n,
      fmt: "dec",
      candidates: [cand(div(div(cm3, R(1000)), R(bottle)), "vol-wrong-pair"), cand(div(cm3, R(bottle * 10)), "vol-step-off"), cand(mul(n, R(10)), "vol-step-off"), cand(div(R(bottle), div(cm3, R(1000))), "vol-divided-inverted")],
      fallbacks: nearScale(n),
      pick: { keep: tidy(4) },
      solution: [
        { message: { key: "vol.step.box" }, math: `${dl(l)}\\cdot ${dl(w)}\\cdot ${dl(h)}=${q(cm3, "cm³")}=${q(cm3, "mL")}` },
        { message: { key: "vol.step.bottles", params: { b: bottle } }, math: `${dl(cm3)}\\div ${bottle}=${n.num}` },
      ],
      hint: "hint.vol.bottles",
      minModelled: 2,
    });
  },
});

// ---------------------------------------------------------------------------------------------
// measurement.mass

/** Metric units of mass as powers of ten of a gram (t is the metric tonne). */
const MASS: Record<string, number> = { t: 6, kg: 3, hg: 2, dag: 1, g: 0, dg: -1, cg: -2, mg: -3 };
const METRIC_MASS = ["kg", "hg", "dag", "g", "dg", "cg", "mg"];
/** 1 libra = 500 g and 1 arroba = 25 libras = 12.5 kg, as in Colombian markets; the prompts always state them. */
const LIBRA_G = 500;
const ARROBA_LB = 25;

export const massUnits = defineExercise({
  id: "measurement.mass",
  topic: "measurement.mass-time",
  tags: ["measurement", "mass", "unit-conversion", "libra", "arroba"],
  curriculum: ["CO.MEN.6.PEM", "US.CCSS.5.MD.A.1"],
  description:
    "Units of mass. Level 0: kg and g, g and mg, t and kg, whole numbers; level 1: any metric units up to three steps apart, with decimals; level 2: libras and kilograms or grams (1 libra = 500 g, stated in the problem); level 3: arrobas, libras and kilograms (1 arroba = 25 libras); level 4: the price of so many kilograms of a product sold by the libra, or arrobas and libras together in kilograms. Wrong options move the point the wrong way, take 1 libra as 1 kg or 1 arroba as 25 kg, or skip a step.",
  levels: 5,
  formats: OPEN_FIRST,
  generate({ rng, level }) {
    const metric = (x: Rational, from: string, to: string) => mul(x, p10(MASS[from]! - MASS[to]!));
    if (level <= 1) {
      let from: string, to: string, x: Rational;
      if (level === 0) {
        [from, to] = rng.pick([["kg", "g"], ["g", "mg"], ["t", "kg"], ["g", "kg"], ["mg", "g"], ["kg", "t"]] as const);
        x = MASS[from]! > MASS[to]! ? R(rng.int(2, 99)) : R(rng.int(2, 99) * rng.pick([1, 10, 100]) + rng.pick([0, 5]));
      } else {
        from = rng.pick(METRIC_MASS);
        to = rng.pick(METRIC_MASS);
        const steps = Math.abs(MASS[from]! - MASS[to]!);
        if (steps < 1 || steps > 3) return null;
        x = decimal(rng, 1, 900, rng.int(0, 2));
      }
      const value = metric(x, from, to);
      if (!tidy(6)(value) || eq(value, x)) return null;
      const k = MASS[from]! - MASS[to]!;
      return finish(rng, {
        prompt: variant(rng, "mass.convert", 3, { x: dt(x), from, to }),
        params: { kind: level === 0 ? "metric-common" : "metric", x: decAscii(x), from, to },
        answer: value,
        fmt: "dec",
        candidates: [cand(metric(x, to, from), "mass-wrong-direction"), cand(mul(value, R(10)), "mass-step-off"), cand(div(value, R(10)), "mass-step-off"), cand(mul(x, p10(k + Math.sign(k) * 2)), "mass-step-off")],
        fallbacks: nearScale(value),
        pick: { keep: tidy(8) },
        solution: [{ message: { key: k > 0 ? "mass.step.smaller" : "mass.step.larger", params: { f: dt(p10(Math.abs(k))) } }, math: `${q(x, from)}=${q(value, to)}` }],
        hint: "hint.mass.metric",
        minModelled: 2,
      });
    }
    if (level === 2) {
      const dir = rng.pick(["lb_kg", "lb_g", "kg_lb", "g_lb"] as const);
      const lb = R(rng.int(3, 80), rng.pick([1, 2]));
      if (lb.den === 2 && lb.num < 3) return null;
      const g = mul(lb, R(LIBRA_G));
      const kg = div(g, R(1000));
      let x: Rational, value: Rational, wrong: Cand[];
      if (dir === "lb_kg") [x, value, wrong] = [lb, kg, [cand(lb, "mass-libra-as-kg"), cand(mul(lb, R(2)), "mass-wrong-direction"), cand(div(lb, R(5)), "mass-step-off")]];
      else if (dir === "lb_g") [x, value, wrong] = [lb, g, [cand(mul(lb, R(1000)), "mass-libra-as-kg"), cand(div(lb, R(LIBRA_G)), "mass-wrong-direction"), cand(mul(lb, R(50)), "mass-step-off")]];
      else if (dir === "kg_lb") [x, value, wrong] = [kg, lb, [cand(kg, "mass-libra-as-kg"), cand(div(kg, R(2)), "mass-wrong-direction"), cand(mul(kg, R(20)), "mass-step-off")]];
      else [x, value, wrong] = [g, lb, [cand(mul(g, R(LIBRA_G)), "mass-wrong-direction"), cand(div(g, R(1000)), "mass-libra-as-kg"), cand(div(g, R(50)), "mass-step-off")]];
      return finish(rng, {
        prompt: variant(rng, "mass.libra", 3, { x: dt(x), dir }),
        params: { kind: "libra", x: decAscii(x), dir },
        answer: value,
        fmt: "dec",
        candidates: wrong,
        fallbacks: nearScale(value),
        pick: { keep: tidy(4) },
        solution: [{ message: { key: `mass.step.${dir.replace("_", "-")}` }, math: `${dl(x)}${dir === "lb_kg" || dir === "lb_g" ? `\\cdot ${dir === "lb_kg" ? "0.5" : LIBRA_G}` : `\\div ${dir === "kg_lb" ? "0.5" : LIBRA_G}`}=${dl(value)}` }],
        hint: "hint.mass.libra",
        minModelled: 2,
      });
    }
    if (level === 3) {
      const dir = rng.pick(["arroba_kg", "arroba_lb", "kg_arroba", "lb_arroba"] as const);
      const ar = R(rng.int(2, 40), rng.pick([1, 2, 4]));
      if (ar.den > 1 && ar.num < ar.den * 2) return null;
      const lb = mul(ar, R(ARROBA_LB)), kg = div(mul(lb, R(LIBRA_G)), R(1000));
      if (!tidy(3)(lb)) return null;
      let x: Rational, value: Rational, wrong: Cand[];
      if (dir === "arroba_kg") [x, value, wrong] = [ar, kg, [cand(lb, "mass-libra-as-kg"), cand(mul(ar, R(10)), "mass-arroba-as-10"), cand(div(ar, R(25, 2)), "mass-wrong-direction")]];
      else if (dir === "arroba_lb") [x, value, wrong] = [ar, lb, [cand(kg, "mass-libra-as-kg"), cand(div(ar, R(ARROBA_LB)), "mass-wrong-direction"), cand(mul(ar, R(20)), "mass-arroba-as-10")]];
      else if (dir === "kg_arroba") [x, value, wrong] = [kg, ar, [cand(div(kg, R(ARROBA_LB)), "mass-libra-as-kg"), cand(mul(kg, R(25, 2)), "mass-wrong-direction"), cand(div(kg, R(10)), "mass-arroba-as-10")]];
      else [x, value, wrong] = [lb, ar, [cand(mul(lb, R(ARROBA_LB)), "mass-wrong-direction"), cand(div(lb, R(25, 2)), "mass-libra-as-kg"), cand(div(lb, R(20)), "mass-arroba-as-10")]];
      if (!tidy(3)(x) || !tidy(3)(value)) return null;
      return finish(rng, {
        prompt: variant(rng, "mass.arroba", 3, { x: dt(x), dir }),
        params: { kind: "arroba", x: decAscii(x), dir },
        answer: value,
        fmt: "dec",
        candidates: wrong,
        fallbacks: nearScale(value),
        pick: { keep: tidy(4) },
        solution: [{ message: { key: `mass.step.${dir.replace("_", "-")}` }, math: `${dl(x)}${dir.startsWith("arroba") ? "\\cdot " : "\\div "}${dir.endsWith("kg") || dir.startsWith("kg") ? "12.5" : ARROBA_LB}=${dl(value)}` }],
        hint: "hint.mass.arroba",
        minModelled: 2,
      });
    }
    if (rng.chance(0.5)) {
      // Price: so many kilograms of a product sold at $p per libra.
      const price = rng.int(8, 120) * 100;
      const kg = R(rng.int(2, 30), rng.pick([1, 2, 4]));
      const lb = mul(kg, R(2));
      const cost = mul(lb, R(price));
      if (cost.den !== 1) return null;
      const product = rng.pick(["coffee", "rice", "cheese", "meat"]);
      return finish(rng, {
        prompt: variant(rng, "mass.price", 3, { kg: dt(kg), price, product }),
        params: { kind: "price", kg: decAscii(kg), price, product },
        answer: cost,
        fmt: "dec",
        candidates: [cand(mul(kg, R(price)), "mass-libra-as-kg"), cand(div(mul(kg, R(price)), R(2)), "mass-wrong-direction"), cand(mul(mul(kg, R(1000)), R(price)), "mass-step-off")],
        fallbacks: nearScale(cost),
        pick: { keep: tidy(2) },
        solution: [
          { message: { key: "mass.step.kg-lb" }, math: `${dl(kg)}\\div 0.5=${dl(lb)}` },
          { message: { key: "mass.step.price", params: { price } }, math: `${dl(lb)}\\cdot ${price}=${cost.num}` },
        ],
        hint: "hint.mass.price",
        minModelled: 2,
      });
    }
    const ar = rng.int(1, 12), lb = rng.int(1, 24);
    const kg = add(R(ar * 25, 2), R(lb, 2));
    return finish(rng, {
      prompt: variant(rng, "mass.mixed", 3, { ar, lb }),
      params: { kind: "mixed", ar, lb },
      answer: kg,
      fmt: "dec",
      candidates: [cand(R(ar * 25 + lb), "mass-libra-as-kg"), cand(R(ar * 10 + lb), "mass-arroba-as-10"), cand(add(R(ar * 25, 2), R(lb)), "mass-libra-as-kg"), cand(R(ar + lb), "mass-no-convert")],
      fallbacks: nearScale(kg),
      pick: { keep: tidy(3) },
      solution: [
        { message: { key: "mass.step.mixed-lb", params: { ar } }, math: `${ar}\\cdot 25+${lb}=${ar * 25 + lb}\\,\\text{lb}` },
        { message: { key: "mass.step.lb-kg" }, math: `${ar * 25 + lb}\\cdot 0.5=${dl(kg)}\\,\\text{kg}` },
      ],
      hint: "hint.mass.mixed",
      minModelled: 2,
    });
  },
});

// ---------------------------------------------------------------------------------------------
// measurement.time-sexagesimal

/** A duration or angle as three sexagesimal parts. */
type Sexa = [number, number, number];
const toSec = ([a, b, c]: Sexa) => a * 3600 + b * 60 + c;
const fromSec = (s: number): Sexa => [Math.floor(s / 3600), Math.floor((s % 3600) / 60), s % 60];
/** "2 h 5 min 30 s" or "35° 12′ 40″", the English fallback of an option; the message localises it. */
const sexaText = (p: Sexa, angle: boolean) => (angle ? `${p[0]}° ${p[1]}′ ${p[2]}″` : `${p[0]} h ${p[1]} min ${p[2]} s`);
const sexaTex = (p: Sexa, angle: boolean) => (angle ? `${p[0]}^\\circ\\,${p[1]}'\\,${p[2]}''` : `${p[0]}\\,\\text{h}\\,${p[1]}\\,\\text{min}\\,${p[2]}\\,\\text{s}`);
const sexaItem = (p: Sexa, angle: boolean) => ({
  display: sexaText(p, angle),
  displayMessage: { key: angle ? "time.opt.dms" : "time.opt.hms", params: { a: p[0], b: p[1], c: p[2] } } as MessageRef,
});

export const timeSexagesimal = defineExercise({
  id: "measurement.time-sexagesimal",
  topic: "measurement.mass-time",
  tags: ["measurement", "time", "sexagesimal", "angles", "unit-conversion"],
  curriculum: ["CO.MEN.6.PEM", "CO.MEN.7.PEM", "US.CCSS.4.MD.A.2"],
  description:
    "Time and angles in the sexagesimal system (60 seconds in a minute, 60 minutes in an hour or a degree). Typed answers give hours, minutes and seconds (or degrees, minutes and seconds) in separate fields. Level 0: hours and minutes into minutes, or minutes and seconds into seconds; level 1: a number of seconds as hours, minutes and seconds; level 2: add two durations, carrying seconds and minutes; level 3: the time between two clock times, or one duration minus another, borrowing; level 4: angles in degrees, minutes and seconds: add two, subtract, or multiply one by a whole number. Wrong options carry or borrow 100 instead of 60, forget to carry, or treat the parts as decimals.",
  levels: 5,
  formats: OPEN_FIRST,
  generate({ rng, level, format }) {
    if (level === 0) {
      const mins = rng.chance(0.5);
      const a = mins ? rng.int(1, 9) : rng.int(2, 59), b = rng.int(1, 59);
      const value = R(a * 60 + b);
      return finish(rng, {
        prompt: variant(rng, mins ? "time.to-minutes" : "time.to-seconds", 3, { a, b }),
        params: { kind: mins ? "to-minutes" : "to-seconds", a, b },
        answer: value,
        fmt: "dec",
        candidates: [cand(R(a * 100 + b), "time-base-100"), cand(R(a + b), "time-no-convert"), cand(R(a * 60), "time-dropped-part"), cand(R(a * 60 - b), "time-subtracted")],
        fallbacks: nearScale(value),
        pick: { keep: tidy(0) },
        solution: [{ message: { key: mins ? "time.step.h-to-min" : "time.step.min-to-s", params: { a } }, math: `${a}\\cdot 60+${b}=${a * 60 + b}` }],
        hint: "hint.time.convert",
        minModelled: 2,
      });
    }
    const angle = level === 4;
    let kind: string, params: Record<string, number | string>, result: Sexa, wrong: { p: Sexa; errorType: string }[], steps: SolutionStep[], math: string | undefined;
    const base100 = (p: Sexa): Sexa => {
      // Carrying at 100 instead of 60, from a raw sum of parts.
      let [a, b, c] = p;
      if (c >= 100) [b, c] = [b + Math.floor(c / 100), c % 100];
      if (b >= 100) [a, b] = [a + Math.floor(b / 100), b % 100];
      return [a, b, c];
    };
    if (level === 1) {
      const s = rng.int(3700, 35_999);
      result = fromSec(s);
      if (result[1] === 0 || result[2] === 0) return null;
      kind = "split";
      params = { kind, s };
      wrong = [
        { p: [Math.floor(s / 10000), Math.floor((s % 10000) / 100), s % 100], errorType: "time-base-100" },
        { p: [0, Math.floor(s / 60), s % 60], errorType: "time-no-hours" },
        { p: [result[0], Math.floor((s % 3600) / 100), (s % 3600) % 100], errorType: "time-base-100" },
        { p: [result[0], result[2], result[1]], errorType: "time-swapped" },
      ];
      steps = [
        { message: { key: "time.step.hours" }, math: `${s}\\div 3600=${result[0]}\\ \\text{r}\\ ${s % 3600}` },
        { message: { key: "time.step.minutes" }, math: `${s % 3600}\\div 60=${result[1]}\\ \\text{r}\\ ${result[2]}` },
      ];
    } else if (level === 2 || (level === 4 && rng.chance(1 / 3))) {
      const t1: Sexa = [rng.int(angle ? 10 : 1, angle ? 170 : 9), rng.int(10, 59), rng.int(10, 59)];
      const t2: Sexa = [rng.int(angle ? 10 : 1, angle ? 170 : 9), rng.int(10, 59), rng.int(10, 59)];
      const raw: Sexa = [t1[0] + t2[0], t1[1] + t2[1], t1[2] + t2[2]];
      if (raw[2] < 60 || raw[1] + 1 < 60) return null;
      result = fromSec(toSec(t1) + toSec(t2));
      if (angle && result[0] >= 360) return null;
      kind = angle ? "angle-add" : "add";
      params = { kind, a: t1.join(":"), b: t2.join(":") };
      math = `${sexaTex(t1, angle)}+${sexaTex(t2, angle)}`;
      wrong = [
        { p: raw, errorType: "time-no-carry" },
        { p: base100(raw), errorType: "time-base-100" },
        { p: [raw[0], raw[1] + 1, raw[2] - 60], errorType: "time-carry-once" },
        { p: [result[0] + 1, result[1], result[2]], errorType: "time-extra-carry" },
      ];
      steps = [
        { message: { key: "time.step.add-parts" }, math: `${sexaTex(raw, angle)}` },
        { message: { key: angle ? "time.step.carry-angle" : "time.step.carry" }, math: `${sexaTex(raw, angle)}=${sexaTex(result, angle)}` },
      ];
    } else if (level === 3 || (level === 4 && rng.chance(0.5))) {
      // Clock times (or angles): the later minus the earlier, with borrowing.
      const big: Sexa = [rng.int(angle ? 40 : 8, angle ? 179 : 20), rng.int(0, 40), rng.int(0, 40)];
      const small: Sexa = [rng.int(angle ? 5 : 1, big[0] - 2), rng.int(big[1] + 5, 59), rng.int(big[2] + 5, 59)];
      if (small[1] > 59 || small[2] > 59) return null;
      result = fromSec(toSec(big) - toSec(small));
      const clock = !angle && rng.chance(0.5);
      kind = angle ? "angle-subtract" : clock ? "clock" : "subtract";
      params = { kind, a: big.join(":"), b: small.join(":") };
      const pad = (n: number) => String(n).padStart(2, "0");
      if (clock) params = { kind, start: `${small[0]}:${pad(small[1])}:${pad(small[2])}`, end: `${big[0]}:${pad(big[1])}:${pad(big[2])}` };
      else math = `${sexaTex(big, angle)}-${sexaTex(small, angle)}`;
      const noBorrow: Sexa = [big[0] - small[0], Math.abs(big[1] - small[1]), Math.abs(big[2] - small[2])];
      wrong = [
        { p: noBorrow, errorType: "time-no-borrow" },
        { p: [big[0] - small[0] - 1, big[1] + 99 - small[1], big[2] + 100 - small[2]].map((x) => x) as Sexa, errorType: "time-base-100" },
        { p: [big[0] - small[0], big[1] - 1 + 60 - small[1], big[2] + 60 - small[2]] as Sexa, errorType: "time-borrow-once" },
        { p: [result[0] + 1, result[1], result[2]], errorType: "time-borrow-once" },
      ];
      steps = [
        { message: { key: angle ? "time.step.borrow-angle" : "time.step.borrow" }, math: `${sexaTex(big, angle)}=${sexaTex([big[0] - 1, big[1] + 59, big[2] + 60], angle)}` },
        { message: { key: "time.step.subtract-parts" }, math: `${sexaTex([big[0] - 1, big[1] + 59, big[2] + 60], angle)}-${sexaTex(small, angle)}=${sexaTex(result, angle)}` },
      ];
    } else {
      // Level 4: an angle times a whole number.
      const a: Sexa = [rng.int(5, 60), rng.int(10, 59), rng.int(10, 59)];
      const n = rng.int(2, 6);
      const raw: Sexa = [a[0] * n, a[1] * n, a[2] * n];
      result = fromSec(toSec(a) * n);
      if (result[0] >= 360 || raw[2] < 60) return null;
      kind = "angle-multiply";
      params = { kind, a: a.join(":"), n };
      math = `${n}\\cdot\\left(${sexaTex(a, true)}\\right)`;
      wrong = [
        { p: raw, errorType: "time-no-carry" },
        { p: base100(raw), errorType: "time-base-100" },
        { p: [a[0] * n, a[1], a[2]], errorType: "time-multiplied-one-part" },
        { p: [raw[0], raw[1] + Math.floor(raw[2] / 60), raw[2] % 60], errorType: "time-carry-once" },
      ];
      steps = [
        { message: { key: "time.step.multiply-parts", params: { n } }, math: sexaTex(raw, true) },
        { message: { key: "time.step.carry-angle" }, math: `${sexaTex(raw, true)}=${sexaTex(result, true)}` },
      ];
    }
    const hint = `hint.time.${kind.replace("angle-", "angle.")}`;
    const promptKey = `time.${kind}`;
    if (format === "open") {
      const part = (n: number): ValueAnswer => ({ kind: "rational", value: R(n), display: String(n), math: String(n), equivalence: "value" });
      const labels = angle ? ["time.part.deg", "time.part.arcmin", "time.part.arcsec"] : ["time.part.h", "time.part.min", "time.part.s"];
      return {
        prompt: variant(rng, promptKey, 3, params),
        ...(math && { math }),
        params,
        answer: { kind: "multi", parts: result.map((n, i) => ({ label: { key: labels[i]! }, answer: part(n) })) },
        distractors: [],
        hints: { general: { key: hint } },
        solution: steps,
      };
    }
    // Carrying at 100 only differs from not carrying when a part reached 100.
    wrong = wrong.filter((w, i) => w.errorType !== "time-base-100" || !wrong.some((o, j) => j !== i && o.errorType !== "time-base-100" && o.p.join() === w.p.join()));
    const right = sexaItem(result, angle);
    const distractors: Distractor[] = [];
    for (const w of rng.shuffle(wrong)) {
      if (distractors.length === 3) break;
      if (w.p.some((x) => x < 0 || !Number.isInteger(x))) continue;
      const item = sexaItem(w.p, angle);
      if (item.display === right.display || distractors.some((d) => d.display === item.display)) continue;
      distractors.push({ ...item, math: sexaTex(w.p, angle), errorType: w.errorType });
    }
    if (distractors.length < 3) return null;
    const hints: InstanceBody["hints"] = { general: { key: hint } };
    for (const d of distractors) hints[d.errorType] = { key: `hint.${d.errorType}` };
    return {
      prompt: variant(rng, promptKey, 3, params),
      ...(math && { math }),
      params,
      answer: { kind: "keyword", accepted: [right.display], display: right.display, displayMessage: right.displayMessage },
      distractors,
      hints,
      solution: steps,
    };
  },
});

export const measuresExtra = [areaUnits, volumeCapacity, massUnits, timeSexagesimal];

