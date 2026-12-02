/**
 * Message catalogs, assembled from one base file per language plus one file per group of generators
 * (locales/parts/<part>.<lang>.json). A key must be defined in exactly one file per language
 * (test/catalogs.test.ts checks it), so merging never silently overrides a message.
 */
import en from "../locales/en.json";
import es from "../locales/es.json";
import commonEn from "../locales/parts/common.en.json";
import commonEs from "../locales/parts/common.es.json";
import integersEn from "../locales/parts/integers.en.json";
import integersEs from "../locales/parts/integers.es.json";
import fractionsEn from "../locales/parts/fractions.en.json";
import fractionsEs from "../locales/parts/fractions.es.json";
import decimalsEn from "../locales/parts/decimals.en.json";
import decimalsEs from "../locales/parts/decimals.es.json";
import proportionMeasureEn from "../locales/parts/proportion-measure.en.json";
import proportionMeasureEs from "../locales/parts/proportion-measure.es.json";
import geometryEn from "../locales/parts/geometry.en.json";
import geometryEs from "../locales/parts/geometry.es.json";
import numerationEn from "../locales/parts/numeration.en.json";
import numerationEs from "../locales/parts/numeration.es.json";
import numberTheoryEn from "../locales/parts/number-theory.en.json";
import numberTheoryEs from "../locales/parts/number-theory.es.json";
import fractionTypesEn from "../locales/parts/fraction-types.en.json";
import fractionTypesEs from "../locales/parts/fraction-types.es.json";
import setsEn from "../locales/parts/sets.en.json";
import setsEs from "../locales/parts/sets.es.json";
import grade7AppliedEn from "../locales/parts/grade7-applied.en.json";
import grade7AppliedEs from "../locales/parts/grade7-applied.es.json";
import geometryFiguresEn from "../locales/parts/geometry-figures.en.json";
import geometryFiguresEs from "../locales/parts/geometry-figures.es.json";
import graphsEn from "../locales/parts/graphs.en.json";
import graphsEs from "../locales/parts/graphs.es.json";
import numbersExtraEn from "../locales/parts/numbers-extra.en.json";
import numbersExtraEs from "../locales/parts/numbers-extra.es.json";
import ratiosEn from "../locales/parts/ratios.en.json";
import ratiosEs from "../locales/parts/ratios.es.json";
import measuresExtraEn from "../locales/parts/measures-extra.en.json";
import measuresExtraEs from "../locales/parts/measures-extra.es.json";
import geometryExtraEn from "../locales/parts/geometry-extra.en.json";
import geometryExtraEs from "../locales/parts/geometry-extra.es.json";
import geometryAnglesEn from "../locales/parts/geometry-angles.en.json";
import geometryAnglesEs from "../locales/parts/geometry-angles.es.json";
import geometryShapesEn from "../locales/parts/geometry-shapes.en.json";
import geometryShapesEs from "../locales/parts/geometry-shapes.es.json";
import statsExtraEn from "../locales/parts/stats-extra.en.json";
import statsExtraEs from "../locales/parts/stats-extra.es.json";
import extraEn from "../locales/parts/grade67-extra.en.json";
import extraEs from "../locales/parts/grade67-extra.es.json";

type Messages = Record<string, string>;

/** Every catalog file, by language and part name. */
export const localeParts: Record<string, Record<string, Messages>> = {
  en: { base: en, common: commonEn, integers: integersEn, fractions: fractionsEn, decimals: decimalsEn, "proportion-measure": proportionMeasureEn, geometry: geometryEn, numeration: numerationEn, "number-theory": numberTheoryEn, "fraction-types": fractionTypesEn, sets: setsEn, "grade7-applied": grade7AppliedEn, "geometry-figures": geometryFiguresEn, graphs: graphsEn, "grade67-extra": extraEn, "numbers-extra": numbersExtraEn, ratios: ratiosEn, "measures-extra": measuresExtraEn, "geometry-extra": geometryExtraEn, "geometry-angles": geometryAnglesEn, "geometry-shapes": geometryShapesEn, "stats-extra": statsExtraEn },
  es: { base: es, common: commonEs, integers: integersEs, fractions: fractionsEs, decimals: decimalsEs, "proportion-measure": proportionMeasureEs, geometry: geometryEs, numeration: numerationEs, "number-theory": numberTheoryEs, "fraction-types": fractionTypesEs, sets: setsEs, "grade7-applied": grade7AppliedEs, "geometry-figures": geometryFiguresEs, graphs: graphsEs, "grade67-extra": extraEs, "numbers-extra": numbersExtraEs, ratios: ratiosEs, "measures-extra": measuresExtraEs, "geometry-extra": geometryExtraEs, "geometry-angles": geometryAnglesEs, "geometry-shapes": geometryShapesEs, "stats-extra": statsExtraEs },
};

export const locales: Record<string, Messages> = Object.fromEntries(
  Object.entries(localeParts).map(([lang, parts]) => [lang, Object.assign({}, ...Object.values(parts)) as Messages]),
);
