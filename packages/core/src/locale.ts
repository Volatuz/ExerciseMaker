/**
 * Locale-aware number text. Instances store numbers in a language-neutral form ("3.5", "-\frac{1}{2}");
 * renderers localise them at display time, and answer checking accepts the reader's decimal separator.
 */

const cache = new Map<string, string>();

/** The decimal separator for a BCP 47 locale ("." for en, "," for es). Falls back to "." for unknown locales. */
export function decimalSeparator(locale: string): string {
  let sep = cache.get(locale);
  if (sep === undefined) {
    try {
      sep = new Intl.NumberFormat(locale).formatToParts(1.5).find((p) => p.type === "decimal")?.value ?? ".";
    } catch {
      sep = ".";
    }
    cache.set(locale, sep);
  }
  return sep;
}

/** "3.5" -> "3,5" in es. Only a point between two digits changes, so "x = 2.5" works and prose is untouched. */
export function localizeDecimals(text: string, locale: string): string {
  const sep = decimalSeparator(locale);
  return sep === "." ? text : text.replace(/(\d)\.(?=\d)/g, `$1${sep}`);
}

/** Same for LaTeX: a comma needs braces ("3{,}5") or TeX adds a space after it. */
export function localizeLatexDecimals(latex: string, locale: string): string {
  const sep = decimalSeparator(locale);
  if (sep === ".") return latex;
  return latex.replace(/(\d)\.(?=\d)/g, sep === "," ? "$1{,}" : `$1${sep}`);
}
