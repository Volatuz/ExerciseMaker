/**
 * The packs the web app, the CLI and the API ship, and the registry built from them. Apps read generators, the
 * browsing tree and the message catalogs from `registry`, never from a pack, so shipping a new pack is one line in
 * `bundledPacks` (plus its dependency in package.json). `createRegistry` refuses packs that clash (same generator
 * id, same message key, a key under another pack's prefix), so this module fails to load rather than ship a clash.
 */
import { createRegistry, type Pack, type Registry } from "@exammaker/core";
import { pack as mathBasics } from "@exammaker/pack-math-basics";

/** In browsing order: a pack's areas come after those of the packs before it. */
export const bundledPacks: readonly Pack[] = [mathBasics];

export const registry: Registry = createRegistry(bundledPacks);
