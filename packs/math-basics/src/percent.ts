/**
 * Percentages in everyday situations (grade 6-7): a percentage of a quantity, discounts, VAT and surcharges,
 * the whole from a part or from a final price, and successive changes.
 */
import { defineExercise, OPEN_FIRST, rational } from "@exammaker/core";
import type { Rational } from "@exammaker/core";
import { type Cand, R, cand, finish, variant } from "@exammaker/kit-math/kit";

const { mul, div, sub, add } = rational;
const pct = (p: number) => R(p, 100);
const isWhole = (r: Rational) => r.den === 1;

const PCT_CONTEXTS = ["survey", "school", "town"] as const;

export const percentProblems = defineExercise({
  id: "proportionality.percent-problems",
  topic: "proportionality.percent",
  tags: ["percent", "discount", "vat", "word-problems", "proportionality"],
  curriculum: ["CO.MEN.6.PNS", "CO.MEN.7.PNS", "US.CCSS.6.RP.A.3.C", "US.CCSS.7.RP.A.3"],
  description:
    "Percentages in context, with whole-number answers. Level 0: 10 %, 20 %, 25 %, 50 % or 75 % of a group; level 1: the price after a discount, or the amount of the discount; level 2: a price with VAT (19 %) or a surcharge, or what percentage a part is of the whole; level 3: back to the whole: the original price before a discount or VAT, or the size of a group from a part; level 4: two successive changes (a discount and then VAT, or two discounts, which do not add up). Wrong options give the discount instead of the price, add the percentages, or take the percentage of the final price.",
  levels: 5,
  formats: OPEN_FIRST,
  generate({ rng, level }) {
    const ctx = rng.pick(PCT_CONTEXTS);
    const price = (lo: number, hi: number, step: number) => rng.int(lo / step, hi / step) * step;
    let kind: string, key: string, params: Record<string, string | number>, answer: Rational, cands: Cand[], steps: { key: string; params?: Record<string, string | number>; math: string }[];
    switch (level) {
      case 0: {
        const p = rng.pick([10, 20, 25, 50, 75]);
        const total = rng.int(2, 40) * (p === 25 || p === 75 ? 4 : p === 20 ? 5 : 10);
        answer = mul(R(total), pct(p));
        kind = "of";
        key = `pct.of.${ctx}`;
        params = { p, total };
        cands = [cand(sub(R(total), answer), "pct-complement"), cand(R(total * p), "pct-not-divided"), cand(div(R(total), R(p)), "pct-divided-by-p"), cand(R(total - p), "pct-subtracted")];
        steps = [{ key: "pct.step.of", params: { p }, math: `${total}\\times\\frac{${p}}{100}=${answer.num}` }];
        break;
      }
      case 1: {
        const p = rng.pick([5, 10, 15, 20, 25, 30, 35, 40]);
        const P = price(10_000, 400_000, p % 10 === 0 ? 1000 : 2000);
        const off = mul(R(P), pct(p));
        const final = sub(R(P), off);
        const askOff = rng.chance(0.3);
        answer = askOff ? off : final;
        kind = askOff ? "discount-amount" : "discount";
        key = `pct.${kind}.${rng.int(1, 3)}`;
        params = { p, price: P };
        cands = askOff
          ? [cand(final, "pct-final-not-discount"), cand(R(P * p), "pct-not-divided"), cand(R(P - p), "pct-subtracted")]
          : [cand(off, "pct-discount-not-final"), cand(add(R(P), off), "pct-added"), cand(R(P - p), "pct-subtracted")];
        steps = [{ key: "pct.step.of", params: { p }, math: `${P}\\times\\frac{${p}}{100}=${off.num}` }, ...(askOff ? [] : [{ key: "pct.step.subtract", math: `${P}-${off.num}=${final.num}` }])];
        break;
      }
      case 2: {
        if (rng.chance(0.35)) {
          // What percentage is a part of the whole.
          const total = rng.pick([20, 25, 40, 50, 80, 120, 150, 200, 250, 400, 500]);
          const p = rng.int(1, 19) * 5;
          const part = mul(R(total), pct(p));
          if (!isWhole(part) || p === 50) return null;
          answer = R(p);
          kind = "what-percent";
          key = `pct.what.${ctx}`;
          params = { part: part.num, total };
          cands = [cand(div(R(total), part), "pct-inverted"), cand(part, "pct-part-not-percent"), cand(R(100 - p), "pct-complement")];
          steps = [{ key: "pct.step.what", math: `\\frac{${part.num}}{${total}}\\times 100=${p}\\,\\%` }];
          break;
        }
        const vat = rng.chance(0.6);
        const p = vat ? 19 : rng.pick([5, 8, 12, 15]);
        const P = price(10_000, 900_000, 100);
        const extra = mul(R(P), pct(p));
        if (!isWhole(extra)) return null;
        answer = add(R(P), extra);
        kind = vat ? "vat" : "surcharge";
        key = `pct.${kind}.${rng.int(1, 3)}`;
        params = { p, price: P };
        cands = [cand(extra, "pct-increase-not-total"), cand(sub(R(P), extra), "pct-subtracted-increase"), cand(R(P + p), "pct-added-number")];
        steps = [
          { key: "pct.step.of", params: { p }, math: `${P}\\times\\frac{${p}}{100}=${extra.num}` },
          { key: "pct.step.add", math: `${P}+${extra.num}=${answer.num}` },
        ];
        break;
      }
      case 3: {
        const roll = rng.int(0, 2);
        if (roll === 0) {
          // The whole from a part: p % of the group are `part`.
          const p = rng.pick([4, 5, 8, 12, 15, 16, 24, 30, 35, 40, 45, 60, 65, 80]);
          const total = rng.int(2, 30) * (100 / gcdInt(p, 100));
          const part = mul(R(total), pct(p));
          answer = R(total);
          kind = "whole";
          key = `pct.whole.${ctx}`;
          params = { p, part: part.num };
          cands = [cand(mul(part, pct(p)), "pct-of-part"), cand(add(part, mul(part, pct(p))), "pct-added-to-part"), cand(div(mul(part, R(100)), R(100 - p)), "pct-complement-base")];
          steps = [{ key: "pct.step.whole", params: { p, part: part.num }, math: `${part.num}\\div\\frac{${p}}{100}=${total}` }];
          break;
        }
        const discount = roll === 1;
        const p = discount ? rng.pick([10, 15, 20, 25, 30, 40]) : 19;
        const original = price(20_000, 800_000, 1000);
        const final = mul(R(original), pct(discount ? 100 - p : 100 + p));
        if (!isWhole(final)) return null;
        answer = R(original);
        kind = discount ? "before-discount" : "before-vat";
        key = `pct.${kind}.${rng.int(1, 3)}`;
        params = { p, final: final.num };
        // The classic mistake: undo a p % change by applying p % to the final price.
        const naive = discount ? add(final, mul(final, pct(p))) : sub(final, mul(final, pct(p)));
        cands = [cand(naive, "pct-of-final"), cand(discount ? sub(final, mul(final, pct(p))) : add(final, mul(final, pct(p))), "pct-wrong-direction"), cand(mul(final, pct(p)), "pct-only-change")];
        steps = [{ key: discount ? "pct.step.before-discount" : "pct.step.before-vat", params: { p, q: discount ? 100 - p : 100 + p }, math: `${final.num}\\div ${discount ? `${(100 - p) / 100}` : `${(100 + p) / 100}`}=${original}` }];
        break;
      }
      default: {
        const twoDiscounts = rng.chance(0.5);
        const p = rng.pick([10, 20, 25, 30, 40]);
        const q = twoDiscounts ? rng.pick([5, 10, 15, 20]) : 19;
        const P = price(50_000, 2_000_000, 10_000);
        const afterFirst = mul(R(P), pct(100 - p));
        const answerV = mul(afterFirst, pct(twoDiscounts ? 100 - q : 100 + q));
        if (!isWhole(afterFirst) || !isWhole(answerV)) return null;
        answer = answerV;
        kind = twoDiscounts ? "two-discounts" : "discount-vat";
        key = `pct.${kind}.${rng.int(1, 3)}`;
        params = { p, q, price: P };
        cands = [
          cand(mul(R(P), pct(twoDiscounts ? 100 - p - q : 100 - p + q)), "pct-added-percents"),
          cand(afterFirst, "pct-stopped-early"),
          cand(twoDiscounts ? sub(afterFirst, mul(R(P), pct(q))) : add(afterFirst, mul(R(P), pct(q))), "pct-second-on-original"),
        ];
        steps = [
          { key: "pct.step.first", params: { p }, math: `${P}\\times ${(100 - p) / 100}=${afterFirst.num}` },
          { key: twoDiscounts ? "pct.step.second-discount" : "pct.step.then-vat", params: { q }, math: `${afterFirst.num}\\times ${(twoDiscounts ? 100 - q : 100 + q) / 100}=${answerV.num}` },
        ];
      }
    }
    // Never an answer the problem already states.
    if (Object.values(params).includes(answer.num) && answer.den === 1) return null;
    return finish(rng, {
      prompt: { key, params },
      params: { kind, context: ctx, ...params },
      answer,
      fmt: "frac",
      candidates: cands,
      pick: { keep: (r) => r.den === 1 && r.num > 0 },
      solution: steps.map((s) => ({ message: { key: s.key, ...(s.params && { params: s.params }) }, math: s.math })),
      hint: `hint.pct.${kind}`,
      minModelled: 2,
    });
  },
});

function gcdInt(a: number, b: number): number {
  return b === 0 ? a : gcdInt(b, a % b);
}

export const percent = [percentProblems];
