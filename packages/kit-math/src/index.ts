/**
 * Helpers shared by the math packs. Each part is its own entry point, because some names repeat between them
 * (`add` and `sub` are point arithmetic in plane and expression builders in expr):
 *
 *   import { finish, R } from "@exammaker/kit-math/kit";
 *   import { plane } from "@exammaker/kit-math/plane";
 *   import { chartFigure } from "@exammaker/kit-math/charts";
 *   import { linear, toLatex } from "@exammaker/kit-math/expr";
 *
 * This entry point holds the messages the helpers themselves write into instances (the "read the list backwards"
 * step of ordering answers, the number labels of figures). A pack that uses the kit lists `kitMath` in its
 * `libraries`, so the registry registers these messages once, whatever the number of packs using them.
 */
import type { Library } from "@exammaker/core";
import en from "../locales/en.json";
import es from "../locales/es.json";

export const kitMath: Library = { id: "kit-math", locales: { en, es } };
