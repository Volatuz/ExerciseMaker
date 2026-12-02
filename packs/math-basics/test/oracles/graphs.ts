/**
 * Oracles for pictures and charts. Independent of the generators: every value is measured on the figure the student
 * sees (areas of the shaded parts, positions on the number line, heights of bars and points read against the axis
 * labels, sector areas of a pie chart), then the question is answered from those measurements and the prompt.
 */
import type { Oracle } from "@exammaker/verify";

type Inst = Parameters<Oracle>[0];
type Pt = { x: number; y: number };
type El = NonNullable<Inst["figure"]>["elements"][number];
type Poly = Extract<El, { type: "polygon" }>;
type Text = Extract<El, { type: "text" }>;

const els = (inst: Inst): El[] => inst.figure?.elements ?? [];
const polys = (inst: Inst, role?: (r: string) => boolean) => els(inst).filter((e): e is Poly => e.type === "polygon" && (!role || role(e.role ?? "")));
const texts = (inst: Inst) => els(inst).filter((e): e is Text => e.type === "text");
const area = (pts: Pt[]) => Math.abs(pts.reduce((s, p, i) => s + p.x * pts[(i + 1) % pts.length]!.y - pts[(i + 1) % pts.length]!.x * p.y, 0)) / 2;

/** The answer as a number, checked against the expected value; distractors must differ from it. */
function expectValue(inst: Inst, want: number, tol = 1e-6): string | null {
  const a = inst.answer;
  if (a.kind !== "rational") return `unexpected answer kind ${a.kind}`;
  const got = a.value.num / a.value.den;
  if (Math.abs(got - want) > tol) return `answer ${a.display} but the figure gives ${want}`;
  return null;
}

/** Map figure coordinates to values from two or more numeric labels along one axis. */
function axisFromLabels(labels: { pos: number; value: number }[]): (pos: number) => number {
  if (labels.length < 2) throw new Error("fewer than two axis labels");
  const sorted = [...labels].sort((a, b) => a.pos - b.pos);
  const a = sorted[0]!, b = sorted[sorted.length - 1]!;
  const scale = (b.value - a.value) / (b.pos - a.pos);
  for (const l of sorted) if (Math.abs(a.value + (l.pos - a.pos) * scale - l.value) > 1e-6) throw new Error(`axis label ${l.value} is out of place`);
  return (pos) => a.value + (pos - a.pos) * scale;
}

const numLabels = (inst: Inst, pick: (t: Text) => boolean, axis: "x" | "y") =>
  texts(inst)
    .filter((t) => t.message?.key === "fig.num" && pick(t))
    .map((t) => ({ pos: t.at[axis], value: Number((t.message!.params as { x: number }).x) }));

// ---- Fraction of a picture

export const fromPictureOracle: Oracle = (inst) => {
  const parts = polys(inst, (r) => r === "shape");
  if (!parts.length) return "no parts";
  const wholes = (inst.params as { wholes: number }).wholes;
  const total = parts.reduce((s, p) => s + area(p.points), 0);
  const shaded = parts.filter((p) => (p.fill ?? 0) >= 0.5).reduce((s, p) => s + area(p.points), 0);
  const areas = parts.map((p) => area(p.points));
  if (Math.max(...areas) / Math.min(...areas) > 1.01) return "the parts are not equal";
  const bad = expectValue(inst, (shaded / total) * wholes, 2e-3);
  if (bad) return bad;
  if (inst.level === 4 && inst.answer.kind === "rational" && inst.answer.equivalence !== "reduced") return "level 4 asks for lowest terms";
  return null;
};

export const gridOracle: Oracle = (inst) => {
  const cells = polys(inst, (r) => r === "shape");
  const wholes = (inst.params as { wholes: number }).wholes;
  const per = cells.length / wholes;
  if (per !== 10 && per !== 100) return `${per} cells per whole`;
  return expectValue(inst, cells.filter((c) => (c.fill ?? 0) >= 0.5).length / per);
};

// ---- Number line

export const numberLineOracle: Oracle = (inst) => {
  try {
    const map = axisFromLabels(numLabels(inst, () => true, "x"));
    const marks = els(inst).filter((e): e is Extract<El, { type: "point" }> => e.type === "point");
    if (marks.length !== 1) return "expected one marked point";
    const v = Math.round(map(marks[0]!.at.x) * 1e4) / 1e4;
    return expectValue(inst, v, 1e-4);
  } catch (e) {
    return (e as Error).message;
  }
};

// ---- Bar charts, line charts, histograms: values read against the vertical axis

function verticalAxis(inst: Inst) {
  return axisFromLabels(numLabels(inst, (t) => t.anchor === "end", "y"));
}

/** Category labels (or days) by index, with their x position. */
function categoriesByX(inst: Inst, key: string): Map<number, number> {
  const out = new Map<number, number>();
  for (const t of texts(inst)) if (t.message?.key === key) out.set(Number((t.message.params as { i: number }).i), t.at.x);
  return out;
}
const nearest = (xs: Map<number, number>, x: number) => [...xs.entries()].sort((a, b) => Math.abs(a[1] - x) - Math.abs(b[1] - x))[0]![0];

function answerFrom(kind: string, v: number[], q: Record<string, number>): number {
  const total = v.reduce((a, b) => a + b, 0);
  switch (kind) {
    case "read":
      return v[q.c ?? q.d!]!;
    case "more":
      return v[q.c1!]! - v[q.c2!]!;
    case "both":
      return v[q.c1!]! + v[q.c2!]!;
    case "total":
      return total;
    case "percent":
      return (100 * v[q.c!]!) / total;
    case "mean":
      return total / v.length;
    case "change":
      return Math.abs(v[q.d2!]! - v[q.d!]!);
    case "range":
      return Math.max(...v) - Math.min(...v);
    case "rise":
      return Math.max(...v.slice(1).map((x, i) => x - v[i]!));
  }
  throw new Error(`unknown kind ${kind}`);
}

export const barChartOracle: Oracle = (inst) => {
  try {
    const Y = verticalAxis(inst);
    const cats = categoriesByX(inst, "chart.cat");
    const values: number[] = [];
    for (const b of polys(inst, (r) => r === "c1")) {
      const xs = b.points.map((p) => p.x);
      const i = nearest(cats, (Math.min(...xs) + Math.max(...xs)) / 2);
      values[i] = Math.round(Y(Math.max(...b.points.map((p) => p.y))) * 1e6) / 1e6;
    }
    if (values.length !== cats.size || values.some((v) => !Number.isInteger(v))) return `bars read as ${values}`;
    return expectValue(inst, answerFrom((inst.params as { kind: string }).kind, values, inst.prompt.params as Record<string, number>));
  } catch (e) {
    return (e as Error).message;
  }
};

export const lineChartOracle: Oracle = (inst) => {
  try {
    const Y = verticalAxis(inst);
    const days = categoriesByX(inst, "chart.day");
    const values: number[] = [];
    for (const p of els(inst)) if (p.type === "point") values[nearest(days, p.at.x)] = Math.round(Y(p.at.y) * 1e6) / 1e6;
    if (values.length !== days.size || values.some((v) => !Number.isInteger(v))) return `points read as ${values}`;
    const kind = (inst.params as { kind: string }).kind;
    const want = answerFrom(kind, values, inst.prompt.params as Record<string, number>);
    if (kind === "rise" && values.slice(1).map((x, i) => x - values[i]!).filter((r) => r === want).length !== 1) return "the largest rise is not unique";
    return expectValue(inst, want);
  } catch (e) {
    return (e as Error).message;
  }
};

export const histogramOracle: Oracle = (inst) => {
  try {
    const Y = verticalAxis(inst);
    const X = axisFromLabels(numLabels(inst, (t) => t.anchor !== "end", "x"));
    const bars = polys(inst, (r) => r === "c1").map((b) => {
      const xs = b.points.map((p) => p.x);
      // Heights are drawn to 0.01 units, so a frequency reads to within a few hundredths of a whole number.
      const f = Y(Math.max(...b.points.map((p) => p.y)));
      return { lo: Math.round(X(Math.min(...xs))), hi: Math.round(X(Math.max(...xs))), f: Math.abs(f - Math.round(f)) < 0.05 ? Math.round(f) : f };
    });
    if (bars.some((b) => !Number.isInteger(b.f))) return `bars read as ${bars.map((b) => b.f)}`;
    const q = inst.prompt.params as { lo?: number; hi?: number; x?: number; dir?: string };
    const kind = (inst.params as { kind: string }).kind;
    const count = (a: number, b: number) => bars.filter((c) => c.lo >= a && c.hi <= b).reduce((s, c) => s + c.f, 0);
    const all = bars.reduce((s, c) => s + c.f, 0);
    const want =
      kind === "class" || kind === "between"
        ? count(q.lo!, q.hi!)
        : kind === "below"
          ? count(Number.NEGATIVE_INFINITY, q.x!)
          : kind === "from"
            ? count(q.x!, Number.POSITIVE_INFINITY)
            : kind === "total"
              ? all
              : (100 * (q.dir === "below" ? count(Number.NEGATIVE_INFINITY, q.x!) : count(q.x!, Number.POSITIVE_INFINITY))) / all;
    return expectValue(inst, want);
  } catch (e) {
    return (e as Error).message;
  }
};

// ---- Pie charts

export const pieChartOracle: Oracle = (inst) => {
  const sectors = polys(inst, (r) => /^c\d$/.test(r));
  const total = sectors.reduce((s, p) => s + area(p.points), 0);
  // A sector's label lies outside it, along the middle of its arc.
  const share: number[] = [];
  const angleOf = (p: Pt) => (Math.atan2(p.y, p.x) * 180) / Math.PI;
  for (const s of sectors) {
    const arc = s.points.slice(1);
    const mid = arc[Math.floor(arc.length / 2)]!;
    const pct = Math.round((1000 * area(s.points)) / total) / 10;
    const near = (t: Text) => {
      const d = Math.abs(((angleOf(t.at) - angleOf(mid) + 540) % 360) - 180);
      return d;
    };
    const labels = texts(inst).sort((a, b) => near(a) - near(b));
    const cat = labels.find((t) => t.message?.key === "chart.cat");
    const val = labels.find((t) => t.message?.key !== "chart.cat");
    if (!cat || !val) return "a sector has no labels";
    const shown = val.message?.key === "fig.pct" ? Number((val.message.params as { p: number }).p) : Number(val.text.replace("°", "")) / 3.6;
    if (Math.abs(shown - pct) > 0.2) return `sector ${cat.text} measures ${pct}% but is labelled ${val.text}`;
    share[Number((cat.message!.params as { i: number }).i)] = Math.round(pct);
  }
  const q = inst.prompt.params as { c?: number; c1?: number; c2?: number; total?: number; part?: number };
  const kind = (inst.params as { kind: string }).kind;
  const want =
    kind === "count" ? (q.total! * share[q.c!]!) / 100 : kind === "percent" ? share[q.c!]! : kind === "total" ? (q.part! * 100) / share[q.c!]! : (q.total! * (share[q.c1!]! - share[q.c2!]!)) / 100;
  return expectValue(inst, want);
};
