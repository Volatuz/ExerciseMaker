import { readdirSync, readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { isSkill } from "@exammaker/curriculum";
import { pack as mathBasics } from "@exammaker/pack-math-basics";
import { bundledPacks, registry } from "../src/index.js";

const packsDir = fileURLToPath(new URL("../../../packs/", import.meta.url));

describe("bundled packs", () => {
  it("ships every pack in the repository, each with a pack.json that matches what it exports", () => {
    const folders = readdirSync(packsDir, { withFileTypes: true }).filter((d) => d.isDirectory()).map((d) => d.name).sort();
    expect(bundledPacks.map((p) => p.manifest.id).sort()).toEqual(folders);
    for (const p of bundledPacks) expect(JSON.parse(readFileSync(`${packsDir}${p.manifest.id}/pack.json`, "utf8"))).toEqual(p.manifest);
  });

  it("only math-basics keeps unprefixed message keys; every newer pack declares its prefixes", () => {
    for (const p of bundledPacks) if (p.manifest.id !== "math-basics") expect(p.manifest.keyPrefixes?.length, p.manifest.id).toBeGreaterThan(0);
  });

  it("uses subjects that are roots of the skill graph", () => {
    for (const p of bundledPacks) expect(isSkill(p.manifest.subject), p.manifest.subject).toBe(true);
  });
});

describe("registry", () => {
  it("has math-basics as it was: same generators, browsing tree and messages, plus the math kit's messages", () => {
    expect(registry.generators).toEqual(mathBasics.generators);
    expect(registry.taxonomy).toEqual(mathBasics.taxonomy);
    for (const [lang, msgs] of Object.entries(mathBasics.locales)) for (const [k, v] of Object.entries(msgs)) expect(registry.locales[lang]![k]).toBe(v);
    expect(registry.locales.en!["cmp.step.reverse"]).toMatch(/opposite order/);
    expect(registry.locales.es!["fig.num"]).toBe("{x}");
  });
});
