/** Tiny expression tree for linear equations: renders to LaTeX (for students) and ASCII (stored in params for checkers). */

export type Expr =
  | { t: "n"; v: number }
  | { t: "v"; name: string }
  | { t: "add" | "sub" | "mul" | "div"; l: Expr; r: Expr };

export const num = (v: number): Expr => ({ t: "n", v });
export const variable = (name: string): Expr => ({ t: "v", name });
export const mul = (l: Expr, r: Expr): Expr => ({ t: "mul", l, r });
export const div = (l: Expr, r: Expr): Expr => ({ t: "div", l, r });
/** a + b, written as a - |b| when b is a negative constant. */
export const add = (l: Expr, r: Expr): Expr => (r.t === "n" && r.v < 0 ? { t: "sub", l, r: num(-r.v) } : { t: "add", l, r });
export const sub = (l: Expr, r: Expr): Expr => (r.t === "n" && r.v < 0 ? { t: "add", l, r: num(-r.v) } : { t: "sub", l, r });
/** coefficient times variable: 1x -> x, -1x -> -x. */
export const term = (a: number, name: string): Expr => (a === 1 ? variable(name) : mul(num(a), variable(name)));
/** a x + b */
export const linear = (a: number, name: string, b: number): Expr => (b === 0 ? term(a, name) : add(term(a, name), num(b)));

const isSum = (e: Expr) => e.t === "add" || e.t === "sub";

export function toLatex(e: Expr): string {
  switch (e.t) {
    case "n":
      return String(e.v);
    case "v":
      return e.name;
    case "add":
      return `${toLatex(e.l)}+${toLatex(e.r)}`;
    case "sub":
      return `${toLatex(e.l)}-${isSum(e.r) ? `(${toLatex(e.r)})` : toLatex(e.r)}`;
    case "mul": {
      const r = isSum(e.r) ? `(${toLatex(e.r)})` : toLatex(e.r);
      const l = isSum(e.l) ? `(${toLatex(e.l)})` : e.l.t === "n" && e.l.v === -1 ? "-" : toLatex(e.l);
      return e.r.t === "n" || e.r.t === "div" ? `${l}\\cdot ${r}` : `${l}${r}`;
    }
    case "div":
      return `\\frac{${toLatex(e.l)}}{${toLatex(e.r)}}`;
  }
}

export function toAscii(e: Expr): string {
  switch (e.t) {
    case "n":
      return String(e.v);
    case "v":
      return e.name;
    case "add":
      return `${toAscii(e.l)}+${toAscii(e.r)}`;
    case "sub":
      return `${toAscii(e.l)}-${isSum(e.r) ? `(${toAscii(e.r)})` : toAscii(e.r)}`;
    case "mul": {
      const p = (x: Expr) => (isSum(x) ? `(${toAscii(x)})` : toAscii(x));
      return `${p(e.l)}*${p(e.r)}`;
    }
    case "div":
      return `(${toAscii(e.l)})/(${toAscii(e.r)})`;
  }
}
