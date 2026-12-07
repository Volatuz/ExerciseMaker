/**
 * Angles for grades 6-7: pairs of angles (complementary, supplementary, around a point, vertical), angles between
 * parallel lines cut by a transversal, the interior angles of triangles and polygons, and classifying triangles.
 * Every angle figure is drawn to scale: each marked angle really has the measure written on it, and the angle x
 * really has the measure of the answer (the oracles measure the figure to check it).
 */
import { defineExercise, OPEN_FIRST, rational } from "@exammaker/core";
import type { FigureElement, FigureSpec, InstanceBody, Point, Rational, Rng, SelectOption, SolutionStep } from "@exammaker/core";
import { type Cand, R, cand, decAscii, decLatex, decText, finish, placesOf, variant } from "@exammaker/kit-math/kit";
import { fit, letter, nearScale, pt } from "./geometry-extra.js";

const { add, sub, mul, div, eq } = rational;
const dl = (r: Rational) => decLatex(r) as string;
const dt = (r: Rational) => decText(r) as string;
const num = (r: Rational) => r.num / r.den;
const dg = (r: Rational) => `${dl(r)}^\\circ`;
const rad = (d: number) => (d * Math.PI) / 180;
const norm = (d: number) => ((d % 360) + 360) % 360;
const r3 = (d: number) => Math.round(norm(d) * 1000) / 1000;

type V = { x: number; y: number };
const O: V = { x: 0, y: 0 };
const go = (o: V, deg: number, len: number): V => ({ x: o.x + len * Math.cos(rad(deg)), y: o.y + len * Math.sin(rad(deg)) });
const dirOf = (from: V, to: V) => norm((Math.atan2(to.y - from.y, to.x - from.x) * 180) / Math.PI);
const P = (v: V): Point => pt(v.x, v.y);
const seg = (a: V, b: V, role = "shape"): FigureElement => ({ type: "segment", from: P(a), to: P(b), role });

/** A measure of 0 < x < 360 with at most one decimal place (half degrees). */
/** |a − b|; 0 (dropped by the option filters) when they are equal. */
const absDiff = (a: Rational, b: Rational) => (num(a) >= num(b) ? sub(a, b) : sub(b, a));
const angleOk = (r: Rational) => r.num > 0 && num(r) < 360 && decText(r) !== null && placesOf(r) <= 1;
const T90 = R(90), T180 = R(180), T360 = R(360);
const whole = (rng: Rng, lo: number, hi: number) => R(rng.int(lo, hi));
/** lo.5 to (hi − 1).5: always a half degree. */
const halfDeg = (rng: Rng, lo: number, hi: number) => R(2 * rng.int(lo, hi - 1) + 1, 2);

/** An angle measure written on the figure ("35°", "37,5°"), with the reader's decimal separator. */
function degText(x: Rational, at: V, anchor: "start" | "middle" | "end"): FigureElement {
  return { type: "text", at: P(at), text: `${dt(x)}°`, message: { key: "fig.deg", params: { x: num(x) } }, role: "label", size: 12, bold: false, anchor };
}

type Label = Rational | "x" | null;
/** The mark of the angle at o that turns counterclockwise from direction `from` through `sweep` degrees, with its label. */
function mark(o: V, from: number, sweep: number, label: Label, r = 0.9): FigureElement[] {
  if (label === null) return [];
  const els: FigureElement[] = [{ type: "arc", center: P(o), radius: r, from: r3(from), to: r3(from + sweep), role: label === "x" ? "a" : "b" }];
  // On the bisector, the text growing away from the vertex so that it does not cover the rays.
  const mid = from + sweep / 2;
  const c = Math.cos(rad(mid));
  const anchor = c > 0.35 ? "start" : c < -0.35 ? "end" : "middle";
  const at = go(o, mid, sweep < 45 ? r + 1.25 : anchor === "middle" ? r + 0.65 : r + 0.35);
  els.push(label === "x" ? letter("x", P(at), anchor) : degText(label, at, anchor));
  return els;
}
/** The little square of a right angle that is split by another ray (so it has no arc of its own). */
function rightCorner(o: V, from: number, s = 0.42): FigureElement[] {
  const a = go(o, from, s), b = go(o, from + 90, s), c = go(a, from + 90, s);
  return [seg(a, c, "label"), seg(c, b, "label")];
}

// ---------------------------------------------------------------------------------------------
// geometry.angle-pairs

interface Sector {
  sweep: Rational;
  label: Label;
}
/** Rays from O turning counterclockwise from `rot`, one sector after another; around a point when they add up to 360°. */
function fan(rot: number, sectors: Sector[], corner = false, len = 5): FigureSpec {
  const dirs = [rot];
  const els: FigureElement[] = [];
  let d = rot;
  for (const s of sectors) {
    els.push(...mark(O, d, num(s.sweep), s.label));
    d += num(s.sweep);
    dirs.push(d);
  }
  const total = sectors.reduce((acc, s) => acc + num(s.sweep), 0);
  const rays = Math.abs(total - 360) < 1e-9 ? dirs.slice(0, -1) : dirs;
  const ends = rays.map((r) => go(O, r, len));
  return fit([...ends.map((e) => seg(O, e, "ray")), ...(corner ? rightCorner(O, rot) : []), ...els, { type: "point", at: P(O), role: "ray" }], "apair.alt", [O, ...ends].map(P));
}

const APAIR_KINDS: string[][] = [
  ["complement", "supplement"],
  ["around", "straight-two"],
  ["three-lines", "around"],
  ["complement", "supplement", "three-lines", "supp-of-comp", "comp-of-supp"],
  ["ratio", "difference", "around"],
];

export const anglePairs = defineExercise({
  id: "geometry.angle-pairs",
  topic: "geometry.angles",
  tags: ["angles", "complementary", "supplementary", "vertical-angles"],
  curriculum: ["CO.MEN.7.PEV", "US.CCSS.7.G.B.5"],
  description:
    "Find an unknown angle x from complementary, supplementary and vertical angles, or angles around a point; the figures are drawn to scale. Level 0: the complement or the supplement of an angle; level 1: angles around a point (3 or 4 rays), or two angles and x on a straight line; level 2: three lines through a point, where vertical angles are needed, or angles around a point; level 3: the same with half degrees (37.5°), and the supplement of the complement (or the complement of the supplement) of an angle; level 4: two complementary or supplementary angles in a given ratio, or with a given difference, and angles around a point with half degrees. Wrong options use 180° instead of 90° (or the other way round), a full turn instead of a straight angle, leave out one of the given angles, or split the ratio wrongly.",
  levels: 5,
  formats: OPEN_FIRST,
  generate({ rng, level }) {
    const kind = rng.pick(APAIR_KINDS[level]!);
    const halves = level >= 3;
    const ang = (lo: number, hi: number) => (halves ? halfDeg(rng, lo, hi) : whole(rng, lo, hi));
    const rot = rng.int(0, 23) * 15;
    let x: Rational;
    let given: Rational[];
    let figure: FigureSpec | undefined;
    let prompt = variant(rng, "apair.find", 3);
    let params: Record<string, unknown> = { kind };
    let wrong: Cand[];
    let steps: SolutionStep[];
    switch (kind) {
      case "complement":
      case "supplement": {
        const T = kind === "complement" ? T90 : T180;
        const a = kind === "complement" ? ang(15, 76) : ang(20, 161);
        x = sub(T, a);
        given = [a];
        const xFirst = rng.chance(0.5);
        const sectors: Sector[] = xFirst ? [{ sweep: x, label: "x" }, { sweep: a, label: a }] : [{ sweep: a, label: a }, { sweep: x, label: "x" }];
        figure = fan(rot, sectors, kind === "complement");
        params = { kind, a: decAscii(a), rot };
        wrong =
          kind === "complement"
            ? [cand(sub(T180, a), "apair-used-supplement"), cand(sub(T360, a), "apair-full-turn"), cand(add(T90, a), "apair-added"), cand(a, "apair-copied")]
            : [cand(sub(T90, a), "apair-used-complement"), cand(sub(T360, a), "apair-full-turn"), cand(add(T180, a), "apair-added"), cand(a, "apair-copied")];
        steps = [{ message: { key: `apair.step.${kind}` }, math: `x=${kind === "complement" ? 90 : 180}^\\circ-${dg(a)}=${dg(x)}` }];
        break;
      }
      case "straight-two": {
        const a = ang(25, 110), b = ang(25, 110);
        x = sub(sub(T180, a), b);
        if (num(x) < 25) return null;
        given = [a, b];
        const order = rng.shuffle<Sector>([{ sweep: a, label: a }, { sweep: b, label: b }, { sweep: x, label: "x" }]);
        figure = fan(rot, order);
        params = { kind, a: decAscii(a), b: decAscii(b), rot, order: order.map((s) => (s.label === "x" ? "x" : decAscii(s.sweep))).join(" ") };
        wrong = [cand(sub(T360, add(a, b)), "apair-full-turn"), cand(add(a, b), "apair-copied-sum"), cand(sub(T180, a), "apair-forgot-one"), cand(sub(T180, b), "apair-forgot-one"), cand(sub(T90, add(a, b)), "apair-used-complement")];
        steps = [{ message: { key: "apair.step.straight" }, math: `x=180^\\circ-${dg(a)}-${dg(b)}=${dg(x)}` }];
        break;
      }
      case "around": {
        const k = rng.pick([3, 4]);
        const gs: Rational[] = [];
        for (let i = 0; i < k - 1; i++) gs.push(k === 3 ? ang(40, 150) : ang(30, 120));
        x = sub(T360, gs.reduce((acc, g) => add(acc, g), R(0)));
        if (num(x) < 30) return null;
        given = gs;
        const sectors = rng.shuffle<Sector>([...gs.map((g) => ({ sweep: g, label: g })), { sweep: x, label: "x" }]);
        figure = fan(rot, sectors);
        params = { kind, given: gs.map(decAscii).join(" "), rot, order: sectors.map((s) => (s.label === "x" ? "x" : decAscii(s.sweep))).join(" ") };
        const S = sub(T360, x);
        wrong = [cand(sub(T180, S), "apair-straight-not-full"), cand(S, "apair-copied-sum"), ...gs.map((g) => cand(add(x, g), "apair-forgot-one")), cand(sub(R(270), S), "apair-arithmetic-turn")];
        steps = [
          { message: { key: "apair.step.around-sum" }, math: `${gs.map(dg).join("+")}=${dg(S)}` },
          { message: { key: "apair.step.around" }, math: `x=360^\\circ-${dg(S)}=${dg(x)}` },
        ];
        break;
      }
      case "three-lines": {
        const a = ang(25, 110), b = ang(25, 110);
        x = sub(sub(T180, a), b);
        if (num(x) < 25) return null;
        given = [a, b];
        // Six angles around the point: a, b, c, a, b, c (vertical angles are equal). x is one of the c's.
        const pa = rng.pick([0, 3]), pb = rng.pick([1, 4]), px = rng.pick([2, 5]);
        // Three neighbouring angles already make a straight angle: then no vertical angle is needed.
        const set = [pa, pb, px];
        if ([0, 1, 2, 3, 4, 5].some((s) => set.every((p) => (p - s + 6) % 6 < 3))) return null;
        const sweeps = [a, b, x, a, b, x];
        const sectors: Sector[] = sweeps.map((s, i) => ({ sweep: s, label: i === pa ? a : i === pb ? b : i === px ? "x" : null }));
        figure = fan(rot, sectors);
        params = { kind, a: decAscii(a), b: decAscii(b), rot, at: `${pa}${pb}${px}` };
        wrong = [cand(sub(T360, add(a, b)), "apair-full-turn"), cand(add(a, b), "apair-copied-sum"), cand(sub(T180, a), "apair-forgot-one"), cand(sub(T180, b), "apair-forgot-one")];
        steps = [
          { message: { key: "apair.step.vertical" } },
          { message: { key: "apair.step.straight" }, math: `x=180^\\circ-${dg(a)}-${dg(b)}=${dg(x)}` },
        ];
        break;
      }
      case "supp-of-comp": {
        const a = ang(10, 81);
        x = add(T90, a);
        given = [a];
        prompt = variant(rng, "apair.supp-of-comp", 3, { a: dt(a) });
        params = { kind, a: decAscii(a) };
        wrong = [cand(sub(T90, a), "apair-only-complement"), cand(sub(T180, a), "apair-only-supplement"), cand(sub(R(270), a), "apair-added-turns"), cand(add(T180, a), "apair-added")];
        steps = [
          { message: { key: "apair.step.complement-of", params: { a: dt(a) } }, math: `90^\\circ-${dg(a)}=${dg(sub(T90, a))}` },
          { message: { key: "apair.step.supplement-of", params: { a: dt(sub(T90, a)) } }, math: `180^\\circ-${dg(sub(T90, a))}=${dg(x)}` },
        ];
        break;
      }
      case "comp-of-supp": {
        const a = ang(95, 176);
        x = sub(a, T90);
        given = [a];
        prompt = variant(rng, "apair.comp-of-supp", 3, { a: dt(a) });
        params = { kind, a: decAscii(a) };
        wrong = [cand(sub(T180, a), "apair-only-supplement"), cand(sub(R(270), a), "apair-added-turns"), cand(add(a, T90), "apair-added"), cand(sub(T360, a), "apair-full-turn")];
        steps = [
          { message: { key: "apair.step.supplement-of", params: { a: dt(a) } }, math: `180^\\circ-${dg(a)}=${dg(sub(T180, a))}` },
          { message: { key: "apair.step.complement-of", params: { a: dt(sub(T180, a)) } }, math: `90^\\circ-${dg(sub(T180, a))}=${dg(x)}` },
        ];
        break;
      }
      case "ratio": {
        const type = rng.pick(["complementary", "supplementary"] as const);
        const T = type === "complementary" ? T90 : T180;
        const p = rng.int(1, 8), q = rng.int(p + 1, 11);
        if (gcd(p, q) !== 1) return null;
        const which = rng.pick(["larger", "smaller"] as const);
        const part = div(T, R(p + q));
        x = mul(part, R(which === "larger" ? q : p));
        if (!angleOk(x) || !angleOk(part)) return null;
        const other = sub(T, x);
        given = [R(p), R(q)];
        prompt = variant(rng, "apair.ratio", 3, { type, which, p, q });
        params = { kind, type, which, p, q };
        const otherT = type === "complementary" ? T180 : T90;
        wrong = [cand(other, "apair-ratio-other"), cand(part, "apair-ratio-one-part"), cand(mul(div(otherT, R(p + q)), R(which === "larger" ? q : p)), "apair-ratio-wrong-total"), cand(div(T, R(which === "larger" ? q : p)), "apair-ratio-divided-by-term")];
        steps = [
          { message: { key: "apair.step.ratio-parts", params: { n: p + q } }, math: `${dl(T)}^\\circ\\div ${p + q}=${dg(part)}` },
          { message: { key: "apair.step.ratio-times", params: { k: which === "larger" ? q : p } }, math: `${which === "larger" ? q : p}\\cdot ${dg(part)}=${dg(x)}` },
        ];
        break;
      }
      case "difference": {
        const type = rng.pick(["complementary", "supplementary"] as const);
        const T = type === "complementary" ? T90 : T180;
        const d = whole(rng, 6, num(T) - 20);
        const which = rng.pick(["larger", "smaller"] as const);
        const larger = div(add(T, d), R(2));
        x = which === "larger" ? larger : sub(T, larger);
        if (!angleOk(x)) return null;
        given = [d];
        prompt = variant(rng, "apair.diff", 3, { type, which, d: dt(d) });
        params = { kind, type, which, d: decAscii(d) };
        wrong = [cand(sub(T, x), "apair-diff-other"), cand(sub(T, d), "apair-diff-not-halved"), cand(add(div(T, R(2)), d), "apair-diff-whole-difference"), cand(div(T, R(2)), "apair-diff-ignored")];
        steps = [
          { message: { key: "apair.step.diff-larger" }, math: `\\frac{${dl(T)}^\\circ+${dg(d)}}{2}=${dg(larger)}` },
          ...(which === "smaller" ? [{ message: { key: "apair.step.diff-smaller" }, math: `${dl(T)}^\\circ-${dg(larger)}=${dg(x)}` }] : []),
        ];
        break;
      }
      default:
        return null;
    }
    if (!angleOk(x) || given.some((g) => eq(g, x))) return null;
    return finish(rng, {
      prompt,
      figure,
      params,
      answer: x,
      fmt: "dec",
      candidates: wrong,
      fallbacks: nearScale(x),
      pick: { keep: angleOk },
      solution: steps,
      hint: `hint.apair.${kind}`,
      minModelled: 2,
    });
  },
});

function gcd(a: number, b: number): number {
  return b === 0 ? a : gcd(b, a % b);
}

// ---------------------------------------------------------------------------------------------
// geometry.parallel-transversal

const H = 6;
/** Two horizontal parallel lines r (top) and s (bottom) spanning the drawing, labelled at their right ends. */
function parallels(xs: number[]): FigureElement[] {
  const lo = Math.min(...xs) - 1.6, hi = Math.max(...xs) + 1.6;
  return [
    seg({ x: lo, y: H }, { x: hi, y: H }, "line"),
    seg({ x: lo, y: 0 }, { x: hi, y: 0 }, "line"),
    { type: "text", at: pt(hi + 0.45, H), text: "r", role: "line", size: 13, anchor: "start" },
    { type: "text", at: pt(hi + 0.45, 0), text: "s", role: "line", size: 13, anchor: "start" },
  ];
}

const PAR_KINDS: string[][] = [["supplementary"], ["bend"], ["triangle", "bend"], ["bend-obtuse", "bend-reverse", "triangle"], ["bend", "bend-obtuse", "triangle"]];

export const parallelTransversal = defineExercise({
  id: "geometry.parallel-transversal",
  topic: "geometry.angles",
  tags: ["angles", "parallel-lines", "transversal", "alternate-angles", "corresponding-angles"],
  curriculum: ["CO.MEN.7.PEV", "US.CCSS.8.G.A.5"],
  description:
    "Angles between two parallel lines r and s, drawn to scale; the answer is never just a copy of a given angle. Level 0: a transversal, one angle given at one crossing and x at the other, in a position where they add up to 180° (co-interior, or next to a corresponding or alternate angle); level 1: a bent path between the parallels (a zigzag), where x = a + b by alternate angles; level 2: a triangle with a vertex on r and its base on s, with the angles between r and the sides given, or the zigzag; level 3: the zigzag with the obtuse angles given (x = 360° − a − b), the zigzag with x given and one side angle unknown, or the triangle; level 4: the same with half degrees. Wrong options take the angles as equal instead of supplementary, subtract instead of add, use a full turn, or forget one angle.",
  levels: 5,
  formats: OPEN_FIRST,
  generate({ rng, level }) {
    const kind = rng.pick(PAR_KINDS[level]!);
    const ang = (lo: number, hi: number) => (level === 4 ? halfDeg(rng, lo, hi) : whole(rng, lo, hi));
    let x: Rational;
    let given: Rational[];
    const els: FigureElement[] = [];
    const pts: V[] = [];
    let params: Record<string, unknown>;
    let wrong: Cand[];
    let steps: SolutionStep[];
    if (kind === "supplementary") {
      // The transversal crosses s at B and r at T, at an angle phi with the parallels.
      const phi = rng.pick([rng.int(35, 78), rng.int(102, 145)]);
      const B: V = { x: rng.int(-10, 10) / 10, y: 0 };
      const T = go(B, phi, H / Math.sin(rad(phi)));
      // Sectors at a crossing, counterclockwise from the right: [0, phi], [phi, 180], [180, 180 + phi], [180 + phi, 360].
      const starts = [0, phi, 180, 180 + phi];
      const sweep = (s: number) => (s % 2 === 0 ? phi : 180 - phi);
      const atTop = rng.chance(0.5);
      const sg = rng.int(0, 3);
      const sx = rng.pick([0, 1, 2, 3].filter((s) => s % 2 !== sg % 2));
      const a = R(sweep(sg));
      x = R(sweep(sx));
      given = [a];
      const [G, X] = atTop ? [T, B] : [B, T];
      els.push(...parallels([B.x, T.x]), seg(go(B, phi + 180, 1.8), go(T, phi, 1.8), "ray"), ...mark(G, starts[sg]!, sweep(sg), a), ...mark(X, starts[sx]!, sweep(sx), "x"));
      pts.push(B, T, go(B, phi + 180, 1.8), go(T, phi, 1.8));
      params = { kind, a: decAscii(a), given: `${atTop ? "r" : "s"}${sg}`, x: `${atTop ? "s" : "r"}${sx}` };
      wrong = [cand(a, "par-thought-equal"), cand(sub(T360, a), "par-full-turn"), cand(num(a) < 90 ? sub(T90, a) : sub(a, T90), "par-complement"), cand(add(T90, a), "par-added-right")];
      steps = [{ message: { key: "par.step.pair" } }, { message: { key: "par.step.supplementary" }, math: `x=180^\\circ-${dg(a)}=${dg(x)}` }];
    } else if (kind === "bend" || kind === "bend-obtuse" || kind === "bend-reverse") {
      // A point P between the lines, joined to A on r and to B on s. With a and b the angles at A and B measured
      // from the rightward rays, the angle at P is a + b (alternate angles through a parallel by P).
      const a = ang(25, 61), b = ang(25, 61);
      const height = rng.int(38, 62);
      const py = (H * height) / 100;
      const Pp: V = { x: 0, y: py };
      const A = go(Pp, 180 - num(a), (H - py) / Math.sin(rad(num(a))));
      const B = go(Pp, 180 + num(b), py / Math.sin(rad(num(b))));
      const total = add(a, b);
      els.push(...parallels([A.x, B.x, 0]), seg(A, Pp, "ray"), seg(Pp, B, "ray"), { type: "point", at: P(Pp), role: "ray", label: "P" });
      pts.push(A, B, Pp);
      if (kind === "bend") {
        x = total;
        given = [a, b];
        els.push(...mark(A, 360 - num(a), num(a), a), ...mark(B, 0, num(b), b), ...mark(Pp, 180 - num(a), num(total), "x"));
        params = { kind, a: decAscii(a), b: decAscii(b), height };
        wrong = [cand(sub(T180, total), "par-triangle"), cand(sub(T360, total), "par-reflex"), cand(absDiff(a, b), "par-subtracted"), cand(mul(R(2), a), "par-doubled")];
        steps = [{ message: { key: "par.step.bend-parallel" } }, { message: { key: "par.step.bend-add" }, math: `x=${dg(a)}+${dg(b)}=${dg(x)}` }];
      } else if (kind === "bend-obtuse") {
        const a2 = sub(T180, a), b2 = sub(T180, b);
        x = total;
        given = [a2, b2];
        els.push(...mark(A, 180, num(a2), a2), ...mark(B, num(b), num(b2), b2), ...mark(Pp, 180 - num(a), num(total), "x"));
        params = { kind, a: decAscii(a2), b: decAscii(b2), height };
        wrong = [cand(add(a2, b2), "par-added-given"), cand(sub(T180, total), "par-supplement"), cand(sub(T360, total), "par-reflex"), cand(absDiff(a2, b2), "par-subtracted")];
        steps = [
          { message: { key: "par.step.cointerior" }, math: `180^\\circ-${dg(a2)}=${dg(a)},\\quad 180^\\circ-${dg(b2)}=${dg(b)}` },
          { message: { key: "par.step.bend-add" }, math: `x=${dg(a)}+${dg(b)}=${dg(x)}` },
        ];
      } else {
        x = b;
        given = [a, total];
        els.push(...mark(A, 360 - num(a), num(a), a), ...mark(B, 0, num(b), "x"), ...mark(Pp, 180 - num(a), num(total), total));
        params = { kind, a: decAscii(a), p: decAscii(total), height };
        wrong = [cand(add(total, a), "par-added"), cand(sub(T180, b), "par-supplement"), cand(sub(T180, total), "par-triangle"), cand(div(total, R(2)), "par-halved")];
        steps = [{ message: { key: "par.step.bend-parallel" } }, { message: { key: "par.step.bend-subtract" }, math: `x=${dg(total)}-${dg(a)}=${dg(x)}` }];
      }
    } else {
      // Triangle with apex Q on r and base BC on s; at Q the angles between r and the sides are a (left) and b (right).
      const a = ang(30, 76), b = ang(30, 76);
      x = sub(T180, add(a, b));
      if (num(x) < 25) return null;
      const Q: V = { x: 0, y: H };
      const Bv: V = { x: -H / Math.tan(rad(num(a))), y: 0 }, C: V = { x: H / Math.tan(rad(num(b))), y: 0 };
      given = [a, b];
      els.push(...parallels([Bv.x, C.x]), seg(Q, Bv, "ray"), seg(Q, C, "ray"), ...mark(Q, 180, num(a), a), ...mark(Q, 360 - num(b), num(b), b), ...mark(Q, 180 + num(a), num(x), "x"));
      pts.push(Q, Bv, C);
      params = { kind, a: decAscii(a), b: decAscii(b) };
      wrong = [cand(add(a, b), "par-added"), cand(sub(T360, add(a, b)), "par-reflex"), cand(sub(T180, a), "par-forgot-one"), cand(sub(T180, b), "par-forgot-one")];
      steps = [{ message: { key: "par.step.straight-at-vertex" }, math: `x=180^\\circ-${dg(a)}-${dg(b)}=${dg(x)}` }];
    }
    if (!angleOk(x) || given.some((g) => eq(g, x))) return null;
    const figure = fit(els, "par.alt", pts.map(P));
    return finish(rng, {
      prompt: variant(rng, "par.find", 3),
      figure,
      params,
      answer: x,
      fmt: "dec",
      candidates: wrong,
      fallbacks: nearScale(x),
      pick: { keep: angleOk },
      solution: steps,
      hint: `hint.par.${kind}`,
      minModelled: 2,
    });
  },
});

// ---------------------------------------------------------------------------------------------
// geometry.interior-angles

/**
 * A convex polygon with the given interior angles (degrees, adding up to (n − 2)·180), counterclockwise from the
 * origin along the x axis, rotated by `rot`. The first n − 2 sides have the given lengths; the last two are
 * solved so that it closes. Null if they come out too short or too long.
 */
function polygonWithAngles(angles: number[], lens: number[], rot: number): V[] | null {
  const n = angles.length;
  const heads: number[] = [rot];
  for (let i = 1; i < n; i++) heads.push(heads[i - 1]! + 180 - angles[i]!);
  let px = 0, py = 0;
  for (let i = 0; i < n - 2; i++) {
    px += lens[i]! * Math.cos(rad(heads[i]!));
    py += lens[i]! * Math.sin(rad(heads[i]!));
  }
  // u·d(n−2) + w·d(n−1) = −(px, py)
  const [c1, s1, c2, s2] = [Math.cos(rad(heads[n - 2]!)), Math.sin(rad(heads[n - 2]!)), Math.cos(rad(heads[n - 1]!)), Math.sin(rad(heads[n - 1]!))];
  const det = c1 * s2 - s1 * c2;
  if (Math.abs(det) < 1e-9) return null;
  const u = (-px * s2 + py * c2) / det, w = (-c1 * py + s1 * px) / det;
  const avg = lens.slice(0, n - 2).reduce((a, b) => a + b, 0) / (n - 2);
  if (u < 0.55 * avg || w < 0.55 * avg || u > 1.8 * avg || w > 1.8 * avg) return null;
  // No short sides, so that the label of each angle stays clear of the neighbouring corners.
  const all = [...lens.slice(0, n - 2), u, w];
  if (Math.min(...all) < 0.62 * Math.max(...all)) return null;
  const k = 1;
  const pts: V[] = [{ x: 0, y: 0 }];
  for (let i = 0; i < n - 1; i++) pts.push(go(pts[i]!, heads[i]!, all[i]! * k));
  return pts;
}

/** The mark of the interior angle at vertex i of a counterclockwise polygon. */
function cornerMark(ps: V[], i: number, label: Label, r = 0.85): FigureElement[] {
  const n = ps.length;
  const from = dirOf(ps[i]!, ps[(i + 1) % n]!), to = dirOf(ps[i]!, ps[(i + n - 1) % n]!);
  return mark(ps[i]!, from, norm(to - from), label, r);
}
/** Two small ticks across the middle of side i (i to i + 1): the sides with ticks are equal. */
function tick(ps: V[], i: number): FigureElement {
  const a = ps[i]!, b = ps[(i + 1) % ps.length]!;
  const m = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
  const d = dirOf(a, b) + 90;
  return seg(go(m, d, 0.28), go(m, d + 180, 0.28), "label");
}
const polygonEl = (ps: V[]): FigureElement => ({ type: "polygon", points: ps.map(P), role: "shape", fill: 0.1 });
/** A triangle with angles A at the first vertex and B at the second, its base of length 6 turned by rot. */
function triangleWith(A: number, B: number, rot: number, base = 6): V[] {
  const C = 180 - A - B;
  const sides = [base, (base * Math.sin(rad(A))) / Math.sin(rad(C)), (base * Math.sin(rad(B))) / Math.sin(rad(C))];
  // Thin triangles are drawn bigger, so that the label of a small angle stays clear of the other corners.
  const k = Math.max(1, 5.5 / Math.min(...sides));
  const p0 = O, p1 = go(O, rot, base * k);
  return [p0, p1, go(p0, rot + A, sides[2]! * k)];
}

/** n with 360/n a whole number or a tenth, so the angles of the regular n-gon are exact to one decimal place. */
const REGULAR_N = [5, 6, 8, 9, 10, 12, 15, 16, 18, 20, 24, 25, 30, 36, 40, 45, 48, 50];

const INT_KINDS: string[][] = [["triangle"], ["iso-base", "iso-apex"], ["sum", "exterior"], ["quadrilateral", "pentagon"], ["regular-angle", "regular-sides"]];

export const interiorAngles = defineExercise({
  id: "geometry.interior-angles",
  topic: "geometry.angles",
  tags: ["angles", "triangle", "polygon", "interior-angles", "regular-polygon"],
  curriculum: ["CO.MEN.7.PEV", "US.CCSS.8.G.A.5"],
  description:
    "Interior angles of triangles and polygons, with figures drawn to scale. Level 0: the third angle of a triangle; level 1: isosceles triangles (the base angles from the vertex angle, or the other way round), with the equal sides marked; level 2: the sum of the interior angles of an n-gon (5 to 20 sides), or an exterior angle of a triangle from the two opposite interior angles; level 3: the missing angle of a quadrilateral or a pentagon; level 4: each angle of a regular polygon, or its number of sides from that angle (some with half degrees, like 157.5°). Wrong options use 360° instead of 180°, forget to halve, multiply 180° by n instead of n − 2, or give the interior angle instead of the exterior one.",
  levels: 5,
  formats: OPEN_FIRST,
  generate({ rng, level }) {
    const kind = rng.pick(INT_KINDS[level]!);
    const rot = rng.int(0, 23) * 15;
    let x: Rational;
    let given: Rational[];
    let figure: FigureSpec | undefined;
    let prompt = variant(rng, "iang.find", 3);
    let params: Record<string, unknown>;
    let wrong: Cand[];
    let steps: SolutionStep[];
    let keep = angleOk;
    switch (kind) {
      case "triangle": {
        const a = whole(rng, 25, 120), b = whole(rng, 25, 120);
        x = sub(T180, add(a, b));
        if (num(x) < 20) return null;
        given = [a, b];
        // Which corner is x: the angles go around the triangle in a random order.
        const k = rng.int(0, 2);
        const angs = [a, b, x];
        const ordered = [angs[k]!, angs[(k + 1) % 3]!, angs[(k + 2) % 3]!];
        const ps = triangleWith(num(ordered[0]!), num(ordered[1]!), rot);
        figure = fit([polygonEl(ps), ...ordered.flatMap((g, i) => cornerMark(ps, i, g === x ? "x" : g))], "iang.alt-triangle", ps.map(P));
        params = { kind, a: decAscii(a), b: decAscii(b), rot, at: (5 - k) % 3 };
        wrong = [cand(sub(T360, add(a, b)), "iang-full-turn"), cand(add(a, b), "iang-added"), cand(sub(T180, a), "iang-forgot-one"), cand(sub(T180, b), "iang-forgot-one")];
        steps = [{ message: { key: "iang.step.triangle" }, math: `x=180^\\circ-${dg(a)}-${dg(b)}=${dg(x)}` }];
        break;
      }
      case "iso-base":
      case "iso-apex": {
        // Vertex angle t at the top; base angles b = (180 − t) / 2.
        const t = kind === "iso-base" ? R(2 * rng.int(10, 75)) : sub(T180, mul(R(2), whole(rng, 20, 80)));
        const b = div(sub(T180, t), R(2));
        if (num(t) < 20 || num(b) < 15 || eq(t, b)) return null;
        x = kind === "iso-base" ? b : t;
        given = [kind === "iso-base" ? t : b];
        const ps = triangleWith(num(b), num(b), rot);
        const labels: Label[] = kind === "iso-base" ? [rng.chance(0.5) ? "x" : null, null, t] : [b, null, "x"];
        if (kind === "iso-base" && labels[0] === null) labels[1] = "x";
        figure = fit([polygonEl(ps), tick(ps, 1), tick(ps, 2), ...labels.flatMap((l, i) => cornerMark(ps, i, l))], "iang.alt-isosceles", ps.map(P));
        params = { kind, [kind === "iso-base" ? "apex" : "base"]: decAscii(given[0]!), rot };
        wrong =
          kind === "iso-base"
            ? [cand(sub(T180, t), "iang-not-halved"), cand(div(t, R(2)), "iang-halved-apex"), cand(t, "iang-all-equal"), cand(sub(T90, t), "iang-used-90")]
            : [cand(sub(T180, b), "iang-one-base"), cand(div(sub(T180, b), R(2)), "iang-wrong-angle"), cand(mul(R(2), b), "iang-doubled"), cand(sub(T90, b), "iang-used-90")];
        steps =
          kind === "iso-base"
            ? [{ message: { key: "iang.step.iso-equal" } }, { message: { key: "iang.step.iso-base" }, math: `x=\\frac{180^\\circ-${dg(t)}}{2}=${dg(x)}` }]
            : [{ message: { key: "iang.step.iso-equal" } }, { message: { key: "iang.step.iso-apex" }, math: `x=180^\\circ-2\\cdot ${dg(b)}=${dg(x)}` }];
        break;
      }
      case "sum": {
        const n = rng.int(5, 20);
        x = R(180 * (n - 2));
        given = [R(n)];
        prompt = variant(rng, "iang.sum", 3, { n });
        params = { kind, n };
        wrong = [cand(R(180 * n), "iang-sum-n"), cand(R(180 * (n - 1)), "iang-sum-n-1"), cand(R(360 * (n - 2)), "iang-sum-doubled"), cand(R(90 * (n - 2)), "iang-sum-halved"), cand(T360, "iang-sum-constant")];
        steps = [{ message: { key: "iang.step.sum", params: { n, t: n - 2 } }, math: `(${n}-2)\\cdot 180^\\circ=${n - 2}\\cdot 180^\\circ=${dg(x)}` }];
        keep = (r) => r.num > 0 && r.den === 1;
        break;
      }
      case "exterior": {
        const a = whole(rng, 25, 85), c = whole(rng, 25, 85);
        const Bn = sub(T180, add(a, c));
        if (num(Bn) < 20) return null;
        x = add(a, c);
        given = [a, c];
        // Triangle P0 (angle a), P1 (interior Bn), P2 (angle c); the base is extended beyond P1.
        const ps = triangleWith(num(a), num(Bn), rot);
        const ext = go(ps[1]!, rot, 2.6);
        figure = fit(
          [polygonEl(ps), seg(ps[1]!, ext, "shape"), ...cornerMark(ps, 0, a), ...cornerMark(ps, 2, c), ...mark(ps[1]!, rot, 180 - num(Bn), "x")],
          "iang.alt-exterior",
          [...ps, ext].map(P),
        );
        params = { kind, a: decAscii(a), c: decAscii(c), rot };
        wrong = [cand(Bn, "iang-interior-not-exterior"), cand(sub(T180, a), "iang-forgot-one"), cand(sub(T360, x), "iang-full-turn"), cand(absDiff(a, c), "iang-subtracted")];
        steps = [
          { message: { key: "iang.step.exterior-interior" }, math: `180^\\circ-${dg(a)}-${dg(c)}=${dg(Bn)}` },
          { message: { key: "iang.step.exterior" }, math: `x=180^\\circ-${dg(Bn)}=${dg(x)}=${dg(a)}+${dg(c)}` },
        ];
        break;
      }
      case "quadrilateral":
      case "pentagon": {
        const n = kind === "quadrilateral" ? 4 : 5;
        const S = 180 * (n - 2);
        const [lo, hi] = n === 4 ? [55, 150] : [80, 155];
        const gs = Array.from({ length: n - 1 }, () => rng.int(lo, hi));
        const xv = S - gs.reduce((a, b) => a + b, 0);
        if (xv < lo || xv > hi + 5 || gs.includes(xv)) return null;
        x = R(xv);
        given = gs.map((g) => R(g));
        const k = rng.int(0, n - 1);
        const angles = [...gs.slice(0, k), xv, ...gs.slice(k)];
        const lens = Array.from({ length: n - 2 }, () => 3 + rng.int(0, 30) / 10);
        const ps = polygonWithAngles(angles, lens, rot);
        if (!ps) return null;
        figure = fit([polygonEl(ps), ...angles.flatMap((a, i) => cornerMark(ps, i, i === k ? "x" : R(a), 0.75))], `iang.alt-${kind}`, ps.map(P));
        params = { kind, given: gs.join(" "), at: k, rot };
        const sum = S - xv;
        wrong = [cand(R(S + 180 - sum), "iang-sum-wrong-polygon"), ...gs.map((g) => cand(R(xv + g), "iang-forgot-one")), cand(R(S, n), "iang-assumed-regular")];
        steps = [
          { message: { key: "iang.step.sum", params: { n, t: n - 2 } }, math: `(${n}-2)\\cdot 180^\\circ=${S}^\\circ` },
          { message: { key: "iang.step.missing" }, math: `x=${S}^\\circ-(${gs.map((g) => `${g}^\\circ`).join("+")})=${S}^\\circ-${sum}^\\circ=${xv}^\\circ` },
        ];
        break;
      }
      case "regular-angle":
      case "regular-sides": {
        const n = rng.pick(REGULAR_N);
        const ext = R(360, n);
        const int = sub(T180, ext);
        const S = R(180 * (n - 2));
        if (kind === "regular-angle") {
          x = int;
          given = [R(n)];
          prompt = variant(rng, "iang.regular-angle", 3, { n });
          params = { kind, n };
          wrong = [cand(ext, "iang-exterior"), cand(R(180, n), "iang-half-exterior"), cand(R(180 * n - 360, n - 1), "iang-divided-wrong"), cand(div(R(180 * (n - 1)), R(n)), "iang-sum-n-1")];
          steps = [
            { message: { key: "iang.step.sum", params: { n, t: n - 2 } }, math: `(${n}-2)\\cdot 180^\\circ=${dg(S)}` },
            { message: { key: "iang.step.regular-angle", params: { n } }, math: `${dg(S)}\\div ${n}=${dg(x)}` },
          ];
        } else {
          x = R(n);
          given = [int];
          prompt = variant(rng, "iang.regular-sides", 3, { a: dt(int) });
          params = { kind, a: decAscii(int) };
          wrong = [cand(div(T360, int), "iang-used-interior"), cand(div(T180, ext), "iang-180-not-360"), cand(R(n + 2), "iang-plus-two"), cand(R(n - 2), "iang-minus-two")];
          steps = [
            { message: { key: "iang.step.exterior-of-regular" }, math: `180^\\circ-${dg(int)}=${dg(ext)}` },
            { message: { key: "iang.step.sides" }, math: `n=360^\\circ\\div ${dg(ext)}=${n}` },
          ];
          keep = (r) => r.num > 0 && decText(r) !== null && placesOf(r) <= 2;
        }
        if (placesOf(int) > 1) return null;
        break;
      }
      default:
        return null;
    }
    if (!keep(x) || given.some((g) => eq(g, x))) return null;
    return finish(rng, {
      prompt,
      figure,
      params,
      answer: x,
      fmt: "dec",
      candidates: wrong,
      fallbacks: nearScale(x),
      pick: { keep },
      solution: steps,
      hint: `hint.iang.${kind}`,
      minModelled: 2,
    });
  },
});

// ---------------------------------------------------------------------------------------------
// geometry.triangle-classify

type SideType = "equilateral" | "isosceles" | "scalene";
type AngleType = "acute" | "right" | "obtuse";
const sideType = (s: number[]): SideType => {
  const [a, b, c] = [...s].sort((p, q) => p - q) as [number, number, number];
  return a === c ? "equilateral" : a === b || b === c ? "isosceles" : "scalene";
};
const angleType = (angs: number[]): AngleType => (Math.max(...angs) === 90 ? "right" : Math.max(...angs) > 90 ? "obtuse" : "acute");
const forms = (s: number[]) => {
  const [a, b, c] = [...s].sort((p, q) => p - q) as [number, number, number];
  return a + b > c;
};

/** Three whole side lengths of the given type that form a triangle. */
function sidesOf(rng: Rng, t: SideType | "none", max: number): number[] | null {
  const a = rng.int(2, max);
  let s: number[];
  if (t === "equilateral") s = [a, a, a];
  else if (t === "isosceles") s = [a, a, rng.int(1, Math.min(2 * a - 1, max))];
  else if (t === "scalene") s = [a, rng.int(2, max), rng.int(2, max)];
  else {
    const b = rng.int(2, max);
    // a + b = c (flat) or a + b < c.
    s = [a, b, a + b + (rng.chance(0.4) ? 0 : rng.int(1, 4))];
  }
  if (t !== "none" && (!forms(s) || sideType(s) !== t)) return null;
  return rng.shuffle(s);
}
/** Three whole angles of a triangle (adding up to 180°) of the given type, all at least 10°. */
function anglesOf(rng: Rng, t: AngleType, iso: boolean | null = null): number[] | null {
  let big: number;
  if (t === "right") big = 90;
  else if (t === "obtuse") big = rng.int(91, 160);
  else big = rng.int(45, 89);
  let s: number;
  if (iso === true) {
    if ((180 - big) % 2 !== 0) return null;
    s = (180 - big) / 2;
  } else s = rng.int(10, 180 - big - 10);
  const angs = [big, s, 180 - big - s];
  if (angs.some((v) => v < 10) || angleType(angs) !== t) return null;
  // Never equilateral: it would count as isosceles in some books and not in others.
  if (new Set(angs).size === 1) return null;
  const isIso = new Set(angs).size < 3;
  if (iso !== null && isIso !== iso) return null;
  return rng.shuffle(angs);
}

const TRI_KINDS = ["sides", "angles", "angles-two", "inequality", "both"] as const;

export const triangleClassify = defineExercise({
  id: "geometry.triangle-classify",
  topic: "geometry.polygons",
  tags: ["triangle", "classification", "isosceles", "right-triangle", "triangle-inequality"],
  curriculum: ["CO.MEN.6.PEV", "CO.MEN.7.PEV", "US.CCSS.7.G.A.2"],
  description:
    "Tick every triangle of one kind among five or six. Level 0: by sides (equilateral, isosceles, scalene) from the three side lengths; level 1: by angles (acute, right, obtuse) from the three angles, with measures near 90°; level 2: by angles, or isosceles, when only two angles are given and the third must be worked out; level 3: which sets of three lengths can be the sides of a triangle (triangle inequality, including a + b = c); level 4: by sides and angles at once (right isosceles, obtuse scalene...) from two angles. Equilateral triangles are not mixed with isosceles ones, so the answer does not depend on whether equilateral counts as isosceles.",
  levels: 5,
  formats: ["multi-select"],
  generate({ rng, level }) {
    const kind = TRI_KINDS[level]!;
    const count = level === 0 ? 5 : 6;
    let target: string;
    const opts: { display: string; correct: boolean; errorType?: string }[] = [];
    // The same triangle in another order counts as a repeat.
    const sameTriangle = (a: string, b: string) => (a.match(/\d+/g) ?? []).sort().join() === (b.match(/\d+/g) ?? []).sort().join();
    const add1 = (display: string, correct: boolean, errorType: string) => {
      if (opts.some((o) => sameTriangle(o.display, display))) return false;
      opts.push({ display, correct, ...(!correct && { errorType }) });
      return true;
    };
    const sidesText = (s: number[]) => s.join(", ");
    const angText = (a: number[]) => a.map((v) => `${v}°`).join(", ");
    let promptKey: string;
    let steps: SolutionStep[];
    const nCorrect = rng.int(1, Math.min(3, count - 2));
    const fill = (make: (correct: boolean) => { display: string; errorType: string } | null) => {
      for (let tries = 0; opts.filter((o) => o.correct).length < nCorrect && tries < 60; tries++) {
        const o = make(true);
        if (o) add1(o.display, true, "");
      }
      for (let tries = 0; opts.length < count && tries < 120; tries++) {
        const o = make(false);
        if (o) add1(o.display, false, o.errorType);
      }
      return opts.filter((o) => o.correct).length === nCorrect && opts.length === count;
    };
    if (kind === "sides") {
      const t = rng.pick(["equilateral", "isosceles", "scalene"] as const);
      target = t;
      // Never equilateral among isosceles ones (equilateral counts as isosceles in some books, not in others).
      const others: SideType[] = t === "isosceles" ? ["scalene"] : t === "equilateral" ? ["isosceles", "scalene"] : ["isosceles", "equilateral"];
      if (
        !fill((ok) => {
          const tt = ok ? t : rng.pick(others);
          const s = sidesOf(rng, tt, 15);
          return s && { display: sidesText(s), errorType: `tri-is-${tt}` };
        })
      )
        return null;
      promptKey = "tri.sides";
      steps = [{ message: { key: `tri.step.side.${t}` } }];
    } else if (kind === "angles" || kind === "angles-two") {
      const t = kind === "angles-two" && rng.chance(0.25) ? "isosceles" : rng.pick(["acute", "right", "obtuse"] as const);
      target = t;
      const twoOf = (a: number[]) => {
        // Give two of the three angles; for an isosceles target, the equal pair is split between given and hidden.
        const i = rng.int(0, 2);
        return a.filter((_, k) => k !== i);
      };
      if (
        !fill((ok) => {
          let a: number[] | null;
          let et: string;
          if (t === "isosceles") {
            const at = rng.pick(["acute", "right", "obtuse"] as const);
            a = anglesOf(rng, at, ok);
            et = "tri-is-scalene";
          } else {
            const at: AngleType = ok ? t : rng.pick((["acute", "right", "obtuse"] as const).filter((v) => v !== t));
            a = anglesOf(rng, at);
            et = `tri-is-${at}`;
            // Measures near 90° make the type harder to see at a glance.
            if (a && level >= 1 && !ok && rng.chance(0.4) && !a.some((v) => v >= 85 && v <= 95)) return null;
          }
          if (!a) return null;
          const shown = kind === "angles-two" ? twoOf(a) : a;
          return { display: angText(shown), errorType: et };
        })
      )
        return null;
      promptKey = kind === "angles" ? "tri.angles" : "tri.angles-two";
      steps = kind === "angles-two" ? [{ message: { key: "tri.step.third" } }, { message: { key: `tri.step.angle.${t}` } }] : [{ message: { key: `tri.step.angle.${t}` } }];
    } else if (kind === "inequality") {
      target = "triangle";
      if (
        !fill((ok) => {
          const s = ok ? sidesOf(rng, rng.pick(["isosceles", "scalene", "scalene"] as const), 20) : sidesOf(rng, "none", 12);
          if (!s) return null;
          const sorted = [...s].sort((p, q) => p - q);
          return { display: sidesText(s), errorType: sorted[0]! + sorted[1]! === sorted[2]! ? "tri-flat" : "tri-too-long" };
        })
      )
        return null;
      promptKey = "tri.inequality";
      steps = [{ message: { key: "tri.step.inequality" } }];
    } else {
      const combos: [AngleType, SideType][] = [
        ["right", "isosceles"],
        ["right", "scalene"],
        ["obtuse", "isosceles"],
        ["obtuse", "scalene"],
        ["acute", "isosceles"],
        ["acute", "scalene"],
      ];
      const [ta, ts] = rng.pick(combos);
      target = `${ta}-${ts}`;
      if (
        !fill((ok) => {
          const [ca, cs] = ok ? [ta, ts] : rng.pick(combos.filter(([a, s]) => a !== ta || s !== ts));
          const a = anglesOf(rng, ca, cs === "isosceles");
          if (!a) return null;
          const i = rng.int(0, 2);
          const shown = a.filter((_, k) => k !== i);
          return { display: angText(shown), errorType: ca !== ta ? `tri-is-${ca}` : `tri-is-${cs}` };
        })
      )
        return null;
      promptKey = "tri.both";
      steps = [{ message: { key: "tri.step.third" } }, { message: { key: `tri.step.angle.${ta}` } }, { message: { key: `tri.step.side-from-angles.${ts}` } }];
    }
    const options: SelectOption[] = rng.shuffle(opts).map((o) => ({ display: o.display, correct: o.correct, ...(o.errorType && { errorType: o.errorType }) }));
    const hints: InstanceBody["hints"] = { general: { key: `hint.tri.${kind}` } };
    for (const o of options) if (o.errorType) hints[o.errorType] = { key: `hint.${o.errorType}` };
    const [ta, ts] = target.split("-");
    return {
      prompt: variant(rng, promptKey, 3, kind === "both" ? { a: ta!, s: ts! } : { t: target }),
      params: { kind, target, options: options.map((o) => o.display) },
      answer: { kind: "select", options },
      distractors: [],
      hints,
      solution: [...steps, { message: { key: "tri.step.selected" }, math: options.filter((o) => o.correct).map((o) => `(${o.display.replace(/°/g, "^\\circ")})`).join(",\\ ") }],
    };
  },
});

export const geometryAngles = [anglePairs, parallelTransversal, interiorAngles, triangleClassify];
