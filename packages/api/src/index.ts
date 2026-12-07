/**
 * ExamMaker public API: list the exercises, generate them, and build exams, with every text already in the
 * language you ask for. Runs the same in Node and in the browser, offline: no server, no network calls.
 *
 * Three functions do the work: `list`, `generate` and `exam`. `locales` and `VERSION` describe what this build
 * offers; `stages`, `skills` and `curricula` describe the classification `list` can filter by. Everything returned is plain JSON (strings, numbers, arrays), except that the raw language-neutral
 * `ExerciseInstance` is kept under `instance` for programs that want it.
 */
import { assembleExam, createRegistry, isStage, levelRange, localizeLatexDecimals, MAX_ITEM_COUNT, RESPONSE_FORMATS, STAGES, stagesOf } from "@exammaker/core";
import type { Answer, ExamItem, ExerciseDefinition, ExerciseInstance, Level, MessageRef, Pack, Registry, ResponseFormat, Stage } from "@exammaker/core";
import {
  frameworkById,
  frameworkLabelKey,
  frameworks,
  generatorsForGrade,
  gradeLabelKey,
  gradesOf,
  isSkill,
  isUnder,
  locales as curriculumLocales,
  skillLabelKey,
  skills as skillNodes,
  stageLabelKey,
} from "@exammaker/curriculum";
import { renderSvg } from "@exammaker/figures";
import { Catalog } from "@exammaker/i18n";
import { registry as bundledRegistry } from "@exammaker/registry";
import {
  answerText,
  areaLabelKey,
  browseTree,
  choicesFor,
  choiceText,
  formatLabelKey,
  itemChoice,
  keyEntry,
  levelLabelKey,
  locate,
  MAX_QUESTIONS,
  MAX_ROWS,
  MAX_TITLE_LENGTH,
  normalizeSeed,
  normalizeTitle,
  renderExamHtml,
  subtopicLabelKey,
  trueFalseClaim,
  webLocales,
  type Choice,
} from "@exammaker/render-web";

export type { Answer, ExerciseDefinition, ExerciseInstance, Level, Pack, PackManifest, ResponseFormat, Stage } from "@exammaker/core";

/** Version of this package. The major version is the API version (`/api/v1/` on the website serves 1.x). */
export const VERSION = "1.1.0";

/** Every response format, for reference: choice, open, true-false, multi-select, order and match. */
export const FORMATS: readonly ResponseFormat[] = RESPONSE_FORMATS;

/** Limits shared with the web exam builder. */
export const LIMITS = {
  /** Most exercises `generate` returns in one call, and most of one row of an exam. */
  count: MAX_ITEM_COUNT,
  /** Most rows in an exam. */
  rows: MAX_ROWS,
  /** Most questions in an exam. */
  questions: MAX_QUESTIONS,
  /** Longest seed, in characters. */
  seedLength: 64,
  /** Longest exam title, in characters. */
  titleLength: MAX_TITLE_LENGTH,
} as const;

// ---------------------------------------------------------------------------------------------------------------
// Types

/** A localised name with its stable id. */
export interface Named {
  id: string;
  name: string;
}

/** One exercise generator, as `list` describes it. */
export interface GeneratorInfo {
  /** Stable id, e.g. "fractions.add-subtract". Pass it to `generate` and `exam`. */
  id: string;
  /** Name in the requested language (English when that language has no name for it yet). */
  name: string;
  /** English summary written by the generator's author: what each level asks. */
  description: string;
  /** Where the web app files it: Area > Subtopic > exercise. */
  area: Named;
  subtopic: Named;
  /** Topic path stored in every instance, e.g. "arithmetic.fractions". */
  topic: string;
  tags: string[];
  curriculum: string[];
  /**
   * What it practises: skills from `skills()`, the main one first. Empty for a generator that declares none.
   * Since 1.1.
   */
  skills: Named[];
  /**
   * The stage of each level, easiest first (one entry per level): where that level's content is typically taught,
   * on a scale from early childhood to university that does not depend on any country. Empty for a generator that
   * declares none. Since 1.1.
   */
  stages: Named[];
  /** Every grade of a curriculum framework that lists it (`curricula()`), e.g. Colombia, grade 6. Since 1.1. */
  grades: { framework: Named; grade: Named }[];
  /** How many difficulty levels it has (1 to 5). Levels are numbered from 0, the easiest. */
  levels: number;
  /** The name of each level in the requested language, easiest first ("Very easy" ... "Very hard" with 5). */
  levelNames: string[];
  /** Response formats it supports; the first is its default. */
  formats: ResponseFormat[];
  /** The name of each format in the requested language, in the same order as `formats`. */
  formatNames: string[];
  defaultFormat: ResponseFormat;
}

/** Something shown to the student: an option, an item to put in order, one side of a pair. */
export interface Shown {
  /** Plain text in the requested language (decimals with that language's separator). */
  text: string;
  /** LaTeX of the same thing, when it is a formula. Render it with KaTeX or MathJax, or show `text`. */
  math?: string;
}

export interface ShownOption extends Shown {
  correct: boolean;
}

/**
 * The right answer in a form a program can compare with a student's response:
 * - choice: the index of the right option in `options`;
 * - true-false: whether `claim` is the right answer;
 * - multi-select: the indices of the right options;
 * - order: the indices of `items` in the right order;
 * - match: for each item of `left`, the index of its partner in `right`;
 * - open: the value as the student would type it, one per field (several when `fields` has several labels).
 */
export type Solution =
  | { format: "choice"; option: number }
  | { format: "true-false"; true: boolean }
  | { format: "multi-select"; options: number[] }
  | { format: "order"; order: number[] }
  | { format: "match"; pairs: number[] }
  | { format: "open"; values: string[] };

/** One exercise, ready to show: every text in the requested language. */
export interface Exercise {
  /** Unique and reproducible: generator, level, seed, index and (if not choice) format. */
  id: string;
  generator: string;
  level: number;
  /** How many levels its generator has. */
  levels: number;
  format: ResponseFormat;
  seed: string;
  index: number;
  locale: string;
  /**
   * True when some text of this exercise is not translated into `locale` yet and is shown in English instead.
   * English is always complete; other languages may be partial.
   */
  fallback: boolean;
  /** The question. */
  prompt: string;
  /** LaTeX shown under the question (an equation, a list of data), if any. */
  math?: string;
  /** The figure as a standalone SVG element, with its description for screen readers. */
  figure?: { svg: string; alt: string };
  /** How to answer, e.g. "Choose the correct answer." */
  directive: string;
  /** choice: the answer and its distractors, shuffled the same way every time. multi-select: every option. */
  options?: ShownOption[];
  /** true-false: the proposed answer the student says is right or wrong. */
  claim?: Shown;
  /** order: the items as shown, to be put in order. */
  items?: Shown[];
  /** match: the items to pair, and the items to pair them with (the right column may have extras). */
  left?: Shown[];
  right?: Shown[];
  /** open: one label per field to type in ("x", "Remainder"); a single field has the label "Answer". */
  fields?: string[];
  /**
   * The right answer: `text` in full, `math` as LaTeX when it is a single formula, `key` as printed in an answer
   * key ("b", "T", "1c 2a"), and `solution` for programs.
   */
  answer: { text: string; math?: string; key: string; solution: Solution };
  /** Worked solution, step by step. */
  steps: { text: string; math?: string }[];
  /** Hints for common mistakes, by error type, plus "general" when the generator has one. */
  hints: Record<string, string>;
  /** The raw, language-neutral instance (schema v2, see docs/schema.md). */
  instance: ExerciseInstance;
}

export interface GenerateOptions {
  /** Generator id from `list()`. */
  generator: string;
  /** Difficulty from 0 (easiest) to `levels - 1`. Default 0. */
  level?: number;
  /** Response format. Default: the generator's default format. */
  format?: ResponseFormat;
  /** Same seed, generator, level and format give the same exercises. Default "1". */
  seed?: string | number;
  /** How many exercises (1 to 50). They are all different when the generator has enough variety. Default 1. */
  count?: number;
  /** Language, e.g. "en" or "es". Default "en". */
  locale?: string;
}

/** One row of an exam: `count` exercises of one generator at one level, answered in one format. */
export interface ExamRow {
  generator: string;
  /** Default 0. */
  level?: number;
  /** Default 1. */
  count?: number;
  /** Default: the generator's default format. */
  format?: ResponseFormat;
}

/** An exam row with every default filled in. */
export interface ResolvedExamRow {
  generator: string;
  level: Level;
  count: number;
  format: ResponseFormat;
}

export interface ExamOptions {
  /**
   * The exercises in order: an array of rows, or the same rows as text, comma-separated, each written
   * `generator_level_count` or `generator_level_count_format` (the `q=` values of a web exam-builder link).
   */
  items: readonly ExamRow[] | string;
  /** Default "1". The web exam builder with the same rows and seed makes the same exam. */
  seed?: string | number;
  /** Default "en". */
  locale?: string;
  /** Default: "Exam" in the requested language. */
  title?: string;
  /** Add the answer key and worked solutions after the questions (on a new page when printed). Default true. */
  answerKey?: boolean;
  /**
   * LaTeX to HTML, e.g. `(tex) => katex.renderToString(tex, { throwOnError: false })`. Without it the page loads
   * KaTeX from a CDN to typeset the formulas when opened.
   */
  renderMath?: (latex: string) => string;
}

export interface Exam {
  title: string;
  seed: string;
  locale: string;
  /** The rows as they were used (defaults filled in). */
  rows: ResolvedExamRow[];
  /** The questions in order. */
  exercises: Exercise[];
  /** The answer-key entry of each question, in order ("b", "T", "12", ...). */
  key: string[];
  /** A standalone HTML page: questions, then (with answerKey) the key and worked solutions. Print it or save it. */
  html: string;
}

// ---------------------------------------------------------------------------------------------------------------
// Catalog and lookups

// Everything below reads the packs in use through these, which `use` rebuilds.
let registry: Registry;
let generators: readonly ExerciseDefinition[];
let byId: Map<string, ExerciseDefinition>;
let tree: ReturnType<typeof browseTree>;
let catalog: Catalog;
let available: string[];

function load(next: Registry): void {
  registry = next;
  generators = next.generators;
  byId = new Map(generators.map((g) => [g.id, g]));
  tree = browseTree(next.taxonomy, generators.map((g) => g.id));
  catalog = new Catalog("en");
  for (const source of [next.locales, webLocales, curriculumLocales]) for (const [l, m] of Object.entries(source)) catalog.register(l, m);
  available = catalog.localesAvailable();
}

load(bundledRegistry);

/** A pack in use, as `packs` describes it. Since 1.1. */
export interface PackInfo {
  id: string;
  /** Root of the skill graph its generators belong to ("math"). */
  subject: string;
  /** Stages its levels cover, youngest first. */
  stages: Stage[];
  /** How many generators it adds. */
  generators: number;
}

/** The packs in use: the ones this build ships, then any added with `use`. Since 1.1. */
export function packs(): PackInfo[] {
  return registry.packs.map((p) => ({ id: p.manifest.id, subject: p.manifest.subject, stages: [...p.manifest.stages], generators: p.generators.length }));
}

/**
 * Add a pack of generators (for example one you wrote, or one published apart from this package). From then on
 * `list`, `generate` and `exam` include its generators and render its texts. Using the same pack object again does
 * nothing. Throws, changing nothing, when the pack clashes with those in use: a generator id or a message key that
 * another pack already has, or a key under another pack's key prefix. Since 1.1.
 */
export function use(pack: Pack): void {
  if (registry.packs.includes(pack)) return;
  let next: Registry;
  try {
    next = createRegistry([...registry.packs, pack]);
  } catch (e) {
    fail((e as Error).message.replace(/^exammaker: /, ""));
  }
  load(next);
}

/** Languages this build can write exercises in. English is always complete; the others may fall back to it per text. */
export function locales(): string[] {
  return [...available];
}

function fail(message: string): never {
  throw new RangeError(`exammaker: ${message}`);
}

function localeOf(value: string | undefined): string {
  const locale = value ?? "en";
  if (!available.includes(locale)) fail(`unknown locale "${locale}" (available: ${available.join(", ")})`);
  return locale;
}

function definition(id: unknown): ExerciseDefinition {
  if (typeof id !== "string" || !id) fail("give a generator id (see list())");
  const def = byId.get(id);
  if (!def) fail(`unknown generator "${id}" (see list() for the ${generators.length} ids)`);
  return def;
}

function levelOf(def: ExerciseDefinition, value: unknown): Level {
  const level = value ?? 0;
  if (typeof level !== "number" || !Number.isInteger(level) || level < 0 || level >= def.levels) {
    fail(`${def.id} has ${def.levels} level${def.levels === 1 ? "" : "s"}: 0${def.levels > 1 ? ` to ${def.levels - 1}` : ""} (got ${JSON.stringify(level)})`);
  }
  return level as Level;
}

function formatOf(def: ExerciseDefinition, value: unknown): ResponseFormat {
  if (value === undefined) return def.formats[0]!;
  if (typeof value !== "string" || !(def.formats as readonly string[]).includes(value)) {
    fail(`${def.id} supports the formats ${def.formats.join(", ")} (got ${JSON.stringify(value)})`);
  }
  return value as ResponseFormat;
}

function countOf(def: ExerciseDefinition, value: unknown): number {
  const count = value ?? 1;
  if (typeof count !== "number" || !Number.isInteger(count) || count < 1 || count > MAX_ITEM_COUNT) {
    fail(`count for ${def.id} must be an integer from 1 to ${MAX_ITEM_COUNT} (got ${JSON.stringify(count)})`);
  }
  return count;
}

function seedOf(value: unknown): string {
  const raw = value ?? "1";
  if (typeof raw !== "string" && !(typeof raw === "number" && Number.isFinite(raw))) fail(`seed must be a string or a number (got ${JSON.stringify(raw)})`);
  const seed = normalizeSeed(String(raw));
  if (seed === null) fail(`seed must have 1 to ${LIMITS.seedLength} characters after trimming (got ${JSON.stringify(raw)})`);
  return seed;
}

// ---------------------------------------------------------------------------------------------------------------
// list

/** A label from the catalog, or `fallback` when no language has it. */
const label = (key: string, locale: string, fallback: string) => (catalog.has(key, locale) || catalog.has(key) ? catalog.t({ key }, locale) : fallback);

export interface ListOptions {
  /** Default "en". */
  locale?: string;
  /**
   * Keep generators whose id, topic, area, subtopic or tags match: equal to it or starting with it followed by a
   * dot (e.g. "fractions", "geometry.angles", "statistics").
   */
  topic?: string;
  /** Keep generators that practise this skill or one below it in `skills()` (e.g. "math.number.fractions"). Since 1.1. */
  skill?: string;
  /** Keep generators with at least one level at this stage (see `stages()`). Since 1.1. */
  stage?: Stage;
  /**
   * Keep generators listed by this curriculum framework or code: a framework id from `curricula()` ("CO.MEN") or the
   * start of a code ("CO.MEN.6", "US.CCSS.7.RP"). Since 1.1.
   */
  curriculum?: string;
  /** With `curriculum` set to a framework id: keep the generators that framework lists for this grade ("6"). Since 1.1. */
  grade?: string;
}

/** A curriculum framework, as `curricula` describes it. Since 1.1. */
export interface CurriculumInfo {
  /** Also the start of its codes, e.g. "CO.MEN". */
  id: string;
  name: string;
  /** Its grades that list at least one generator, in order. */
  grades: Named[];
}

/** A skill, as `skills` describes it. Since 1.1. */
export interface SkillInfo {
  /** Dotted path from the subject: "math.number.fractions.operations". */
  id: string;
  name: string;
  /** The skill above it (its id without the last segment), or null for a subject. */
  parent: string | null;
  /** Skills worth mastering first. */
  prereqs: string[];
}

/** Whether a curriculum filter keeps a generator: one of its own codes, or a framework code listing it, matches. */
function curriculumMatches(def: ExerciseDefinition, curriculum: string): boolean {
  const hit = (code: string) => code === curriculum || code.startsWith(`${curriculum}.`);
  if (def.curriculum.some(hit)) return true;
  return frameworks.some((f) => f.grades.some((g) => g.mappings.some((m) => hit(m.code) && m.generators.includes(def.id))));
}

/**
 * Every generator, in the web app's browsing order (Area > Subtopic > exercise), with names in `locale`. The
 * filters (`topic`, `skill`, `stage`, `curriculum`, `grade`) combine: a generator must match each one given.
 */
export function list(options: ListOptions = {}): GeneratorInfo[] {
  const locale = localeOf(options.locale);
  const topic = options.topic?.trim();
  const skill = options.skill?.trim();
  if (skill && !isSkill(skill)) fail(`unknown skill "${skill}" (see skills())`);
  const stage = options.stage;
  if (stage !== undefined && !isStage(stage)) fail(`unknown stage ${JSON.stringify(stage)} (one of ${STAGES.join(", ")})`);
  const curriculum = options.curriculum?.trim();
  const grade = options.grade?.trim();
  let inGrade: Set<string> | null = null;
  if (grade) {
    const framework = curriculum ? frameworkById(curriculum) : undefined;
    if (!framework) fail(`grade needs curriculum set to a framework id (one of ${frameworks.map((f) => f.id).join(", ")})`);
    if (!framework.grades.some((g) => g.id === grade)) fail(`${framework.id} lists no generators for grade "${grade}" (grades: ${framework.grades.map((g) => g.id).join(", ")})`);
    inGrade = new Set(generatorsForGrade(framework.id, grade));
  }
  const out: GeneratorInfo[] = [];
  for (const area of tree) {
    for (const sub of area.subtopics) {
      for (const id of sub.generators) {
        const def = byId.get(id)!;
        if (topic) {
          const keys = [def.id, def.topic, area.id, `${area.id}.${sub.id}`, ...def.tags];
          if (!keys.some((k) => k === topic || k.startsWith(`${topic}.`))) continue;
        }
        if (skill && !(def.skills ?? []).some((s) => isUnder(s, skill))) continue;
        if (stage && !(stagesOf(def) ?? []).includes(stage)) continue;
        if (inGrade ? !inGrade.has(def.id) : curriculum && !curriculumMatches(def, curriculum)) continue;
        out.push({
          id,
          name: label(`ui.generatorName.${id}`, locale, def.description),
          description: def.description,
          area: { id: area.id, name: label(areaLabelKey(area.id), locale, area.id) },
          subtopic: { id: sub.id, name: label(subtopicLabelKey(area.id, sub.id), locale, sub.id) },
          topic: def.topic,
          tags: [...def.tags],
          curriculum: [...def.curriculum],
          skills: (def.skills ?? []).map((s) => ({ id: s, name: label(skillLabelKey(s), locale, s) })),
          stages: (stagesOf(def) ?? []).map((s) => ({ id: s, name: label(stageLabelKey(s), locale, s) })),
          grades: gradesOf(def.id).map(({ framework, grade }) => ({
            framework: { id: framework, name: label(frameworkLabelKey(framework), locale, framework) },
            grade: { id: grade, name: label(gradeLabelKey(framework, grade), locale, grade) },
          })),
          levels: def.levels,
          levelNames: levelRange(def.levels).map((l) => catalog.t({ key: levelLabelKey(def.levels, l) }, locale)),
          formats: [...def.formats],
          formatNames: def.formats.map((f) => catalog.t({ key: formatLabelKey(f) }, locale)),
          defaultFormat: def.formats[0]!,
        });
      }
    }
  }
  return out;
}

/** The stages, from early childhood to advanced university courses, with names in `locale`. Since 1.1. */
export function stages(options: { locale?: string } = {}): Named[] {
  const locale = localeOf(options.locale);
  return STAGES.map((s) => ({ id: s, name: label(stageLabelKey(s), locale, s) }));
}

/** Every skill of the skill graph, parents before their children, with names in `locale`. Since 1.1. */
export function skills(options: { locale?: string } = {}): SkillInfo[] {
  const locale = localeOf(options.locale);
  return skillNodes.map((s) => ({ id: s.id, name: label(skillLabelKey(s.id), locale, s.id), parent: s.parent, prereqs: [...s.prereqs] }));
}

/** The curriculum frameworks (Colombia's MEN standards, the US Common Core...) and their grades. Since 1.1. */
export function curricula(options: { locale?: string } = {}): CurriculumInfo[] {
  const locale = localeOf(options.locale);
  return frameworks.map((f) => ({
    id: f.id,
    name: label(frameworkLabelKey(f.id), locale, f.id),
    grades: f.grades.map((g) => ({ id: g.id, name: label(gradeLabelKey(f.id, g.id), locale, g.id) })),
  }));
}

// ---------------------------------------------------------------------------------------------------------------
// Rendering one instance

/** Every message key an instance shows, to tell whether some text falls back to English. */
function keysOf(inst: ExerciseInstance): string[] {
  const keys: string[] = [inst.prompt.key, `exam.directive.${inst.format}`];
  const item = (x: { displayMessage?: MessageRef }) => {
    if (x.displayMessage) keys.push(x.displayMessage.key);
  };
  if (inst.figure) {
    keys.push(inst.figure.alt.key);
    for (const e of inst.figure.elements) if (e.type === "text" && e.message) keys.push(e.message.key);
  }
  const a = inst.answer;
  if (a.kind === "keyword") item(a);
  if (a.kind === "multi") for (const p of a.parts) keys.push(p.label.key);
  if (a.kind === "select") a.options.forEach(item);
  if (a.kind === "order") a.items.forEach(item);
  if (a.kind === "match") [...a.left, ...a.right].forEach(item);
  inst.distractors.forEach(item);
  for (const h of Object.values(inst.hints)) keys.push(h.key);
  for (const s of inst.solution) keys.push(s.message.key);
  return keys;
}

function solutionOf(inst: ExerciseInstance, locale: string, options: ShownOption[] | undefined, claim: Choice | undefined): Solution {
  const a: Answer = inst.answer;
  switch (inst.format) {
    case "choice":
      return { format: "choice", option: options!.findIndex((o) => o.correct) };
    case "true-false":
      return { format: "true-false", true: claim!.correct };
    case "multi-select":
      return { format: "multi-select", options: a.kind === "select" ? a.options.flatMap((o, i) => (o.correct ? [i] : [])) : [] };
    case "order":
      return { format: "order", order: a.kind === "order" ? [...a.order] : [] };
    case "match":
      return { format: "match", pairs: a.kind === "match" ? [...a.pairs] : [] };
    case "open": {
      const value = (v: { display: string; displayMessage?: MessageRef }) => catalog.display(v, locale);
      return { format: "open", values: a.kind === "multi" ? a.parts.map((p) => value(p.answer)) : a.kind === "select" || a.kind === "order" || a.kind === "match" ? [] : [value(a)] };
    }
  }
}

function render(inst: ExerciseInstance, locale: string): Exercise {
  const t = (m: MessageRef) => catalog.t(m, locale);
  const tex = (latex: string) => localizeLatexDecimals(latex, locale);
  const shown = (c: Choice): Shown => {
    const text = choiceText(c, catalog, locale);
    return c.math !== undefined ? { text, math: tex(c.math) } : { text };
  };
  const a = inst.answer;
  const out: Partial<Exercise> = {};
  let claim: Choice | undefined;
  switch (inst.format) {
    case "choice":
      out.options = choicesFor(inst).map((c) => ({ ...shown(c), correct: c.correct }));
      break;
    case "true-false":
      claim = trueFalseClaim(inst);
      out.claim = shown(claim);
      break;
    case "multi-select":
      if (a.kind === "select") out.options = a.options.map((o) => ({ ...shown(itemChoice(o, o.correct)), correct: o.correct }));
      break;
    case "order":
      if (a.kind === "order") out.items = a.items.map((x) => shown(itemChoice(x)));
      break;
    case "match":
      if (a.kind === "match") {
        out.left = a.left.map((x) => shown(itemChoice(x)));
        out.right = a.right.map((x) => shown(itemChoice(x)));
      }
      break;
    case "open":
      out.fields = a.kind === "multi" ? a.parts.map((p) => t(p.label)) : [t({ key: "exam.answer" })];
      break;
  }
  const exercise: Exercise = {
    id: inst.id,
    generator: inst.generator,
    level: inst.level,
    levels: inst.levels,
    format: inst.format,
    seed: inst.seed,
    index: inst.index,
    locale,
    fallback: locale !== "en" && keysOf(inst).some((k) => !catalog.has(k, locale)),
    prompt: t(inst.prompt),
    ...(inst.math !== undefined && { math: tex(inst.math) }),
    ...(inst.figure && { figure: { svg: renderSvg(inst.figure, { title: t(inst.figure.alt), id: inst.id.replace(/[^A-Za-z0-9-]/g, "-"), t }), alt: t(inst.figure.alt) } }),
    directive: t({ key: `exam.directive.${inst.format}` }),
    ...out,
    answer: {
      text: answerText(a, catalog, locale),
      ...((a.kind === "rational" || a.kind === "expression") && a.math !== undefined && { math: tex(a.math) }),
      key: keyEntry(inst, catalog, locale),
      solution: solutionOf(inst, locale, out.options, claim),
    },
    steps: inst.solution.map((s) => ({ text: t(s.message), ...(s.math !== undefined && { math: tex(s.math) }) })),
    hints: Object.fromEntries(Object.entries(inst.hints).map(([k, m]) => [k, t(m)])),
    instance: inst,
  };
  return exercise;
}

// ---------------------------------------------------------------------------------------------------------------
// generate and exam

/**
 * Exercises of one generator, level and format, with every text in `locale`. Deterministic: the same options
 * always give the same exercises, in Node and in the browser. With count > 1 the exercises are all different
 * when the generator can make that many at that level.
 *
 * Throws a RangeError naming the problem for an unknown generator, level, format or locale, or a count out of range.
 */
export function generate(options: GenerateOptions): Exercise[] {
  if (!options || typeof options !== "object") fail("generate() takes an options object, e.g. { generator: \"fractions.add-subtract\" }");
  const def = definition(options.generator);
  const item: ExamItem = { generator: def.id, level: levelOf(def, options.level), format: formatOf(def, options.format), count: countOf(def, options.count) };
  const locale = localeOf(options.locale);
  return assembleExam(generators, [item], seedOf(options.seed)).map((inst) => render(inst, locale));
}

/** Parse rows written `generator_level_count` or `generator_level_count_format`, comma-separated. */
function parseRows(text: string): ExamRow[] {
  const entries = text.split(/[,\s]+/).filter((e) => e.length > 0);
  return entries.map((entry) => {
    const m = /^([^_]+)_(\d+)_(\d+)(?:_([a-z-]+))?$/.exec(entry);
    if (!m) fail(`exam row "${entry}" must be generator_level_count or generator_level_count_format`);
    const [, generator, level, count, format] = m;
    return { generator: generator!, level: Number(level), count: Number(count), ...(format !== undefined && { format: format as ResponseFormat }) };
  });
}

/**
 * A whole exam: the questions in row order, the answer key, and a standalone printable HTML page. Rows that
 * repeat a generator, level and format continue the same sequence, so they add new questions, not copies.
 * The same rows and seed make the same exam as the web exam builder.
 *
 * Throws a RangeError for a bad row, more than 40 rows or 200 questions, or an unknown locale.
 */
export function exam(options: ExamOptions): Exam {
  if (!options || typeof options !== "object") fail("exam() takes an options object, e.g. { items: [{ generator: \"fractions.add-subtract\", count: 5 }] }");
  const raw = typeof options.items === "string" ? parseRows(options.items) : options.items;
  if (!Array.isArray(raw) || raw.length === 0) fail("exam() needs at least one row in items");
  if (raw.length > MAX_ROWS) fail(`an exam has at most ${MAX_ROWS} rows (got ${raw.length})`);
  const rows: ResolvedExamRow[] = raw.map((r) => {
    if (!r || typeof r !== "object") fail(`each exam row is an object like { generator, level, count, format } (got ${JSON.stringify(r)})`);
    const def = definition(r.generator);
    return { generator: def.id, level: levelOf(def, r.level), count: countOf(def, r.count), format: formatOf(def, r.format) };
  });
  const total = rows.reduce((n, r) => n + r.count, 0);
  if (total > MAX_QUESTIONS) fail(`an exam has at most ${MAX_QUESTIONS} questions (got ${total})`);
  const locale = localeOf(options.locale);
  const seed = seedOf(options.seed);
  if (options.title !== undefined && typeof options.title !== "string") fail("title must be a string");
  const title = normalizeTitle(options.title ?? "") || catalog.t({ key: "exam.defaultTitle" }, locale);
  const instances = assembleExam(generators, rows, seed);
  const exercises = instances.map((inst) => render(inst, locale));
  const html = renderExamHtml(instances, {
    title,
    locale,
    catalog,
    answerKey: options.answerKey ?? true,
    seed,
    ...(options.renderMath && { renderMath: options.renderMath }),
  });
  return { title, seed, locale, rows, exercises, key: exercises.map((e) => e.answer.key), html };
}
