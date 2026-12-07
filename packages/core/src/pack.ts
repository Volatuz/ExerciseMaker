/**
 * Packs and the registry that combines them.
 *
 * A pack is a set of generators for one subject and band of stages, with its message catalogs and its place in the
 * browsing tree. Apps never import a pack's generators directly: they build a registry from the packs they ship and
 * read generators, the merged browsing tree and the merged catalogs from it. Adding a pack is then a one-line change
 * in the list of packs, and the registry refuses combinations that would make two packs step on each other.
 */
import type { ExerciseDefinition } from "./define.js";
import { isStage, type Stage, STAGES, stagesOf, stageRank } from "./stages.js";
import type { TaxonomyArea } from "./types.js";

/** Message catalogs by language: `{ en: { key: text }, es: { ... } }`. English is the source and fallback. */
export type Catalogs = Readonly<Record<string, Readonly<Record<string, string>>>>;

/**
 * Shared code with message catalogs of its own, used by several packs (for example the math kit, which writes the
 * "read the list backwards" step of every ordering exercise). The registry registers each library once.
 */
export interface Library {
  readonly id: string;
  readonly locales: Catalogs;
}

/** What a pack is about: read by the registry and by the repository tooling (`pack.json` in the pack folder). */
export interface PackManifest {
  /** Unique id, also the folder name under packs/ ("math-basics", "math-early"). */
  readonly id: string;
  /** Root of the skill graph its generators belong to ("math"). Every skill of its generators starts with it. */
  readonly subject: string;
  /** Stages its levels cover, from the youngest. Every classified level must sit in this band. */
  readonly stages: readonly Stage[];
  /**
   * Start of every message key the pack defines, such as "early." and "hint.early-" (besides the labels of its own
   * areas and subtopics, `taxonomy.area.<area>` and `taxonomy.subtopic.<area>.<subtopic>`). No key of another pack
   * or library may start with one of them, so a pack owns its prefixes. Prompt keys are stored in every published
   * instance, so they can never be renamed later: a new pack picks its prefixes once, here.
   *
   * `null` only for math-basics, which predates the rule: its keys stay as they are, and other packs may not
   * define any of them (the registry checks exact keys for every pack).
   */
  readonly keyPrefixes: readonly string[] | null;
}

export interface Pack {
  readonly manifest: PackManifest;
  readonly generators: readonly ExerciseDefinition[];
  /** The pack's own messages. Library messages stay in the library. */
  readonly locales: Catalogs;
  /** Where its generators sit when browsing. Areas with the same id in two packs are merged. */
  readonly taxonomy: readonly TaxonomyArea[];
  /** Libraries whose messages its generators use. */
  readonly libraries?: readonly Library[];
}

export interface Registry {
  readonly packs: readonly Pack[];
  /** Every generator, pack by pack, in each pack's order. */
  readonly generators: readonly ExerciseDefinition[];
  /** The generator with this id, if a pack has it. */
  generator(id: string): ExerciseDefinition | undefined;
  /** The pack a generator comes from. */
  packOf(id: string): Pack | undefined;
  /** Browsing tree of all packs: areas in order of first appearance; a shared area lists its subtopics pack by pack. */
  readonly taxonomy: readonly TaxonomyArea[];
  /** Messages of every library and pack, merged by language. */
  readonly locales: Catalogs;
}

/** Every message of a pack together with those of its libraries: what rendering its instances needs. */
export function packLocales(pack: Pack): Catalogs {
  return mergeCatalogs([...(pack.libraries ?? []).map((l) => l.locales), pack.locales]);
}

function mergeCatalogs(sources: readonly Catalogs[]): Catalogs {
  const out: Record<string, Record<string, string>> = {};
  for (const source of sources) for (const [lang, msgs] of Object.entries(source)) out[lang] = { ...out[lang], ...msgs };
  return out;
}

const keysOf = (c: Catalogs) => new Set(Object.values(c).flatMap((m) => Object.keys(m)));

/** Problems with one pack on its own: manifest, classification against it, and its keys against its prefixes. */
export function packProblems(pack: Pack): string[] {
  const problems: string[] = [];
  const m = pack.manifest;
  const at = `pack ${m.id}`;
  if (!/^[a-z][a-z0-9-]*$/.test(m.id)) problems.push(`${at}: id must be lowercase words joined by "-"`);
  if (!/^[a-z][a-z0-9-]*$/.test(m.subject)) problems.push(`${at}: subject "${m.subject}" is not a skill id segment`);
  if (!m.stages.length) problems.push(`${at}: list the stages it covers`);
  for (const s of m.stages) if (!isStage(s)) problems.push(`${at}: unknown stage "${s}" (one of ${STAGES.join(", ")})`);
  if (m.stages.some((s, i) => i > 0 && stageRank(s) <= stageRank(m.stages[i - 1]!))) problems.push(`${at}: stages must be in order, each once`);
  if (m.keyPrefixes !== null) {
    if (!m.keyPrefixes.length) problems.push(`${at}: declare at least one key prefix`);
    for (const p of m.keyPrefixes) if (!/^[a-z][a-z0-9.-]*[.-]$/.test(p) || p.includes("..")) problems.push(`${at}: key prefix "${p}" must end with "." or "-"`);
    for (const p of m.keyPrefixes) for (const q of m.keyPrefixes) if (p !== q && q.startsWith(p)) problems.push(`${at}: key prefix "${q}" is inside "${p}"`);
    if (!pack.locales.en) problems.push(`${at}: needs an English catalog`);
    // Besides its prefixes, a pack may label the areas and subtopics of its own browsing tree (labels are never
    // stored in instances; two packs labelling the same area clash as an exact key in registryProblems).
    const labels = new Set(pack.taxonomy.flatMap((a) => [`taxonomy.area.${a.id}`, ...a.subtopics.map((s) => `taxonomy.subtopic.${a.id}.${s.id}`)]));
    for (const key of keysOf(pack.locales)) if (!labels.has(key) && !m.keyPrefixes.some((p) => key.startsWith(p))) problems.push(`${at}: key "${key}" does not start with one of its prefixes (${m.keyPrefixes.join(", ")})`);
  }
  const band = new Set<string>(m.stages);
  for (const def of pack.generators) {
    for (const s of def.skills ?? []) if (s !== m.subject && !s.startsWith(`${m.subject}.`)) problems.push(`${at}: ${def.id} has skill "${s}" outside the subject "${m.subject}"`);
    for (const s of stagesOf(def) ?? []) if (!band.has(s)) problems.push(`${at}: ${def.id} has a level at "${s}", outside the pack's stages (${m.stages.join(", ")})`);
  }
  const listed = pack.taxonomy.flatMap((a) => a.subtopics.flatMap((s) => s.generators));
  const ids = new Set(pack.generators.map((g) => g.id));
  for (const id of listed) if (!ids.has(id)) problems.push(`${at}: its taxonomy lists "${id}", which it does not have`);
  return problems;
}

/** Problems with a combination of packs: everything packProblems finds, plus clashes between packs. */
export function registryProblems(packs: readonly Pack[]): string[] {
  const problems = packs.flatMap(packProblems);
  const packIds = new Set<string>();
  for (const p of packs) {
    if (packIds.has(p.manifest.id)) problems.push(`pack ${p.manifest.id} is listed twice`);
    packIds.add(p.manifest.id);
  }
  const owner = new Map<string, string>();
  for (const p of packs) {
    for (const g of p.generators) {
      const other = owner.get(g.id);
      if (other) problems.push(`generator ${g.id} is in both ${other} and ${p.manifest.id}`);
      else owner.set(g.id, p.manifest.id);
    }
  }
  // Each library once (by id), then each pack: no message key may be defined by two of them.
  const sources: { name: string; keys: Set<string> }[] = [];
  const libraries = new Map<string, Library>();
  for (const p of packs) {
    for (const l of p.libraries ?? []) {
      const seen = libraries.get(l.id);
      if (seen && seen !== l) problems.push(`library ${l.id} comes in two different copies`);
      if (!seen) {
        libraries.set(l.id, l);
        sources.push({ name: `library ${l.id}`, keys: keysOf(l.locales) });
      }
    }
  }
  for (const p of packs) sources.push({ name: `pack ${p.manifest.id}`, keys: keysOf(p.locales) });
  const definedBy = new Map<string, string>();
  for (const s of sources) {
    for (const key of s.keys) {
      const other = definedBy.get(key);
      if (other) problems.push(`message "${key}" is defined by both ${other} and ${s.name}`);
      else definedBy.set(key, s.name);
    }
  }
  // A pack owns its prefixes: no other source may define a key under them, and two packs' prefixes may not nest.
  for (const p of packs) {
    for (const prefix of p.manifest.keyPrefixes ?? []) {
      for (const s of sources) {
        if (s.name === `pack ${p.manifest.id}`) continue;
        const hit = [...s.keys].find((k) => k.startsWith(prefix));
        if (hit) problems.push(`${s.name} defines "${hit}", under the key prefix "${prefix}" of pack ${p.manifest.id}`);
      }
      for (const q of packs) {
        if (q === p) continue;
        for (const other of q.manifest.keyPrefixes ?? []) {
          if (other.startsWith(prefix)) problems.push(`key prefix "${other}" of pack ${q.manifest.id} is inside "${prefix}" of pack ${p.manifest.id}`);
        }
      }
    }
  }
  return problems;
}

/** Merge browsing trees: areas in order of first appearance, subtopics of a shared area merged the same way. */
function mergeTaxonomies(trees: readonly (readonly TaxonomyArea[])[]): TaxonomyArea[] {
  const out: TaxonomyArea[] = [];
  for (const tree of trees) {
    for (const area of tree) {
      let a = out.find((x) => x.id === area.id);
      if (!a) {
        a = { id: area.id, subtopics: [] };
        out.push(a);
      }
      for (const sub of area.subtopics) {
        const s = a.subtopics.find((x) => x.id === sub.id);
        if (s) s.generators.push(...sub.generators);
        else a.subtopics.push({ id: sub.id, generators: [...sub.generators] });
      }
    }
  }
  return out;
}

/** Combine packs. Throws with every problem found when they cannot be combined (see registryProblems). */
export function createRegistry(packs: readonly Pack[]): Registry {
  const problems = registryProblems(packs);
  if (problems.length) throw new Error(`exammaker: these packs cannot be combined:\n- ${problems.join("\n- ")}`);
  const generators = packs.flatMap((p) => p.generators);
  const byId = new Map(generators.map((g) => [g.id, g]));
  const packById = new Map(packs.flatMap((p) => p.generators.map((g) => [g.id, p] as const)));
  const libraries = [...new Map(packs.flatMap((p) => p.libraries ?? []).map((l) => [l.id, l])).values()];
  return {
    packs: [...packs],
    generators,
    generator: (id) => byId.get(id),
    packOf: (id) => packById.get(id),
    taxonomy: mergeTaxonomies(packs.map((p) => p.taxonomy)),
    locales: mergeCatalogs([...libraries.map((l) => l.locales), ...packs.map((p) => p.locales)]),
  };
}
