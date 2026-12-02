import { describe, expect, it } from "vitest";
import { Catalog, translationCoverage, translationProblems } from "../src/index.js";

const en = { "a.hello": "Hello {name}", "a.count": "{n, plural, one {# item} other {# items}}", "a.bye": "Bye" };

describe("partial translations", () => {
  it("falls back to English per key and still throws on a key English lacks", () => {
    const c = new Catalog("en").register("en", en).register("es", { "a.hello": "Hola {name}" });
    expect(c.t({ key: "a.hello", params: { name: "Ana" } }, "es")).toBe("Hola Ana");
    expect(c.t({ key: "a.bye" }, "es")).toBe("Bye");
    expect(c.has("a.bye", "es")).toBe(false);
    expect(() => c.t({ key: "a.nope" }, "es")).toThrow(/Missing message "a.nope"/);
  });

  it("accepts a partial translation and reports what is wrong in what it has", () => {
    expect(translationProblems(en, {})).toEqual([]);
    expect(translationProblems(en, { "a.hello": "Hola {name}" })).toEqual([]);
    expect(translationProblems(en, { "a.helo": "Hola" })).toEqual(['"a.helo" is not an English key']);
    expect(translationProblems(en, { "a.hello": "Hola {nombre}" })).toEqual(['"a.hello" has placeholders {nombre} but English has {name}']);
    expect(translationProblems(en, { "a.count": "{n, plural, one {# cosa}" })[0]).toMatch(/^"a.count" is not valid ICU MessageFormat/);
  });

  it("measures coverage against English", () => {
    expect(translationCoverage(en, { "a.hello": "Hola {name}" })).toEqual({ translated: 1, total: 3, missing: ["a.count", "a.bye"] });
    expect(translationCoverage(en, en).missing).toEqual([]);
  });
});

describe("decimals in params", () => {
  it("writes decimals with the locale's separator, both as plain params and through {x, number}", () => {
    const c = new Catalog("en").register("en", { "n.plain": "{x} m", "n.icu": "{x, number} m" }).register("es", { "n.plain": "{x} m", "n.icu": "{x, number} m" });
    expect(c.t({ key: "n.plain", params: { x: 12.5 } }, "es")).toBe("12,5 m");
    expect(c.t({ key: "n.icu", params: { x: 12.5 } }, "es")).toBe("12,5 m");
    expect(c.t({ key: "n.icu", params: { x: 0.4 } }, "en")).toBe("0.4 m");
  });
});
