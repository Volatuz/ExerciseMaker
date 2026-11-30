import { IntlMessageFormat } from "intl-messageformat";
import { localizeDecimals } from "@exammaker/core";
import type { MessageRef } from "@exammaker/core";

export type Messages = Record<string, string>;

/**
 * Message catalog using ICU MessageFormat strings (via intl-messageformat).
 * Packs ship one JSON file per locale and register them here; English is the fallback.
 */
export class Catalog {
  private readonly locales = new Map<string, Messages>();
  private readonly cache = new Map<string, IntlMessageFormat>();

  constructor(readonly fallback = "en") {}

  register(locale: string, messages: Messages): this {
    this.locales.set(locale, { ...(this.locales.get(locale) ?? {}), ...messages });
    for (const k of [...this.cache.keys()]) if (k.startsWith(`${locale}\u0000`)) this.cache.delete(k);
    return this;
  }

  has(key: string, locale = this.fallback): boolean {
    return this.locales.get(locale)?.[key] !== undefined;
  }

  keys(locale = this.fallback): string[] {
    return Object.keys(this.locales.get(locale) ?? {});
  }

  localesAvailable(): string[] {
    return [...this.locales.keys()];
  }

  raw(key: string, locale: string): string | undefined {
    return this.locales.get(locale)?.[key] ?? this.locales.get(this.fallback)?.[key];
  }

  /**
   * Text to show for an answer or option: its `displayMessage` in this locale if it has one, else its `display`
   * with decimals in the locale's form ("3.5" becomes "3,5" in es).
   */
  display(item: { display: string; displayMessage?: MessageRef }, locale = this.fallback): string {
    return item.displayMessage ? this.t(item.displayMessage, locale) : localizeDecimals(item.display, locale);
  }

  /** Render a message reference. Throws on a missing key: untranslated prompts must never ship silently. */
  t(ref: MessageRef, locale = this.fallback): string {
    const template = this.raw(ref.key, locale);
    if (template === undefined) throw new Error(`Missing message "${ref.key}" (locale ${locale})`);
    const lang = this.locales.get(locale)?.[ref.key] !== undefined ? locale : this.fallback;
    const cacheKey = `${lang}\u0000${ref.key}`;
    let fmt = this.cache.get(cacheKey);
    if (!fmt) {
      fmt = new IntlMessageFormat(template, lang);
      this.cache.set(cacheKey, fmt);
    }
    // Decimals in params follow the locale: "41.4; 45.8" reads "41,4; 45,8" in es. Integers stay numbers so
    // plural/select keep working. Generators that list decimals must separate them with "; ", not ", ".
    const local = (v: string | number) => (typeof v === "string" ? localizeDecimals(v, lang) : Number.isInteger(v) ? v : localizeDecimals(String(v), lang));
    const params = Object.fromEntries(Object.entries(ref.params ?? {}).map(([k, v]) => [k, local(v)]));
    return String(fmt.format(params));
  }
}

/** Placeholder names used in an ICU string, e.g. "{n} of {r}" -> ["n","r"]. Used by catalog consistency tests. */
export function placeholders(template: string): string[] {
  const ast = new IntlMessageFormat(template, "en").getAst();
  const names = new Set<string>();
  // The slice of the ICU AST we read: argument-like nodes (types 1-6) carry a name; select/plural carry options.
  type AstNode = { type: number; value?: unknown; options?: Record<string, { value: AstNode[] }> };
  const walk = (nodes: AstNode[]) => {
    for (const n of nodes) {
      if (n.type >= 1 && n.type <= 6 && typeof n.value === "string") names.add(n.value);
      if (n.options) for (const o of Object.values(n.options)) walk(o.value);
    }
  };
  walk(ast as unknown as AstNode[]);
  return [...names].sort();
}
