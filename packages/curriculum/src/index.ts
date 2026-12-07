/**
 * Curriculum-neutral classification shared by every pack:
 *
 *  - the skill graph: what an exercise practises, as a tree of any depth with the subject at the root
 *    (`math` › `math.number` › `math.number.fractions` › `math.number.fractions.operations`), plus prerequisite
 *    links. A skill's parent is its id without the last segment.
 *  - curriculum frameworks: one file per country or standard (Colombia's MEN standards, the US Common Core...),
 *    mapping each grade and code to generator ids. Grades live only here, because each country teaches a skill
 *    in its own grade. The stage of each level (core `Stage`) is the curriculum-neutral scale.
 *
 * Everything here is plain data plus small lookups. Names are catalog keys (see `locales/`): `skill.<id>`,
 * `stage.<stage>`, `framework.<id>` and `framework.<id>.grade.<grade>`.
 */
import { SKILL_ID_RE, STAGES, type Stage } from "@exammaker/core";
import mathSkills from "../skills/math.json";
import coMen from "../frameworks/co-men.json";
import usCcss from "../frameworks/us-ccss.json";
import en from "../locales/en.json";
import es from "../locales/es.json";

export interface SkillNode {
  id: string;
  /** The id without its last segment; null for a subject (the root of a tree). */
  parent: string | null;
  /** Skills worth mastering first. */
  prereqs: readonly string[];
}

/** One code of a framework and the generators that practise it (at any of their levels). */
export interface CurriculumMapping {
  code: string;
  generators: readonly string[];
}

export interface CurriculumGrade {
  /** As the framework names it: "6", "K", "HS". */
  id: string;
  mappings: readonly CurriculumMapping[];
}

export interface Framework {
  /** Also the prefix of its codes, e.g. "CO.MEN" for "CO.MEN.6.PNS". */
  id: string;
  grades: readonly CurriculumGrade[];
}

interface SkillFile {
  subject: string;
  skills: { id: string; prereqs?: string[] }[];
}

const parentOf = (id: string): string | null => (id.includes(".") ? id.slice(0, id.lastIndexOf(".")) : null);

function nodes(file: SkillFile): SkillNode[] {
  return file.skills.map((s) => Object.freeze({ id: s.id, parent: parentOf(s.id), prereqs: Object.freeze([...(s.prereqs ?? [])]) }));
}

/** Every skill of every subject, parents before children, in the files' order. */
export const skills: readonly SkillNode[] = Object.freeze([...nodes(mathSkills as SkillFile)]);

const skillMap = new Map(skills.map((s) => [s.id, s]));

export const skillById = (id: string): SkillNode | undefined => skillMap.get(id);
export const isSkill = (id: string): boolean => skillMap.has(id);

/** The skill and its ancestors, from the subject down: ["math", "math.number", "math.number.fractions"]. */
export function skillPath(id: string): string[] {
  const path: string[] = [];
  for (let s: string | null = id; s !== null; s = parentOf(s)) path.unshift(s);
  return path;
}

/** Whether `id` is `skill` or below it in the tree (`math.number.fractions.operations` is under `math.number`). */
export const isUnder = (id: string, skill: string): boolean => id === skill || id.startsWith(`${skill}.`);

/** The skills directly below `id` (or the subjects, for null), in file order. */
export const childrenOf = (id: string | null): SkillNode[] => skills.filter((s) => s.parent === id);

/** Every framework, in a stable order. */
export const frameworks: readonly Framework[] = Object.freeze([coMen as Framework, usCcss as Framework]);

export const frameworkById = (id: string): Framework | undefined => frameworks.find((f) => f.id === id);

/** The generator ids a framework maps to one of its grades, sorted. Empty for an unknown framework or grade. */
export function generatorsForGrade(framework: string, grade: string): string[] {
  const g = frameworkById(framework)?.grades.find((x) => x.id === grade);
  return g ? [...new Set(g.mappings.flatMap((m) => m.generators))].sort() : [];
}

/** Every framework grade that maps a generator, e.g. "fractions.compare" → [{ framework: "US.CCSS", grade: "4" }]. */
export function gradesOf(generator: string): { framework: string; grade: string }[] {
  const out: { framework: string; grade: string }[] = [];
  for (const f of frameworks) for (const g of f.grades) if (g.mappings.some((m) => m.generators.includes(generator))) out.push({ framework: f.id, grade: g.id });
  return out;
}

/**
 * The grade a code names: its third segment ("CO.MEN.6.PNS" → "6", "US.CCSS.5.MD.A.1" → "5"), with every US high
 * school code ("US.CCSS.HSA-REI.B.3") under "HS".
 */
export function codeGrade(code: string): string | null {
  const seg = code.split(".")[2];
  if (!seg) return null;
  return seg.startsWith("HS") ? "HS" : seg;
}

/** Catalogs with the names of skills, stages, frameworks and grades. English is complete. */
export const locales: Record<string, Record<string, string>> = { en, es };

export const skillLabelKey = (id: string) => `skill.${id}`;
export const stageLabelKey = (stage: Stage) => `stage.${stage}`;
export const frameworkLabelKey = (id: string) => `framework.${id}`;
export const gradeLabelKey = (framework: string, grade: string) => `framework.${framework}.grade.${grade}`;

/**
 * Problems with the skill graph and the frameworks on their own (no generators needed): bad or duplicate ids, a
 * skill whose parent is missing or listed after it, unknown or cyclic prerequisites, codes outside their framework
 * or grade, and names missing in English. Empty when all is well.
 */
export function dataProblems(): string[] {
  const problems: string[] = [];
  const seen = new Set<string>();
  for (const s of skills) {
    if (!SKILL_ID_RE.test(s.id)) problems.push(`skill "${s.id}": invalid id`);
    if (seen.has(s.id)) problems.push(`skill "${s.id}": listed twice`);
    if (s.parent !== null && !seen.has(s.parent)) problems.push(`skill "${s.id}": parent "${s.parent}" missing or listed after it`);
    seen.add(s.id);
    if (!en[skillLabelKey(s.id) as keyof typeof en]) problems.push(`skill "${s.id}": no English name`);
  }
  for (const s of skills) for (const p of s.prereqs) {
    if (!skillMap.has(p)) problems.push(`skill "${s.id}": unknown prerequisite "${p}"`);
    else if (isUnder(s.id, p) || isUnder(p, s.id)) problems.push(`skill "${s.id}": prerequisite "${p}" is its own ancestor or descendant`);
  }
  // Prerequisites must not loop (a needs b needs ... a).
  const state = new Map<string, "open" | "done">();
  const visit = (id: string, trail: string[]): void => {
    if (state.get(id) === "done") return;
    if (state.get(id) === "open") return void problems.push(`prerequisite cycle: ${[...trail, id].join(" → ")}`);
    state.set(id, "open");
    for (const p of skillMap.get(id)?.prereqs ?? []) visit(p, [...trail, id]);
    state.set(id, "done");
  };
  for (const s of skills) visit(s.id, []);
  for (const stage of STAGES) if (!en[stageLabelKey(stage) as keyof typeof en]) problems.push(`stage "${stage}": no English name`);
  const fwSeen = new Set<string>();
  for (const f of frameworks) {
    if (fwSeen.has(f.id)) problems.push(`framework "${f.id}": listed twice`);
    fwSeen.add(f.id);
    if (!en[frameworkLabelKey(f.id) as keyof typeof en]) problems.push(`framework "${f.id}": no English name`);
    const grades = new Set<string>();
    for (const g of f.grades) {
      if (grades.has(g.id)) problems.push(`${f.id} grade ${g.id}: listed twice`);
      grades.add(g.id);
      if (!en[gradeLabelKey(f.id, g.id) as keyof typeof en]) problems.push(`${f.id} grade ${g.id}: no English name`);
      const codes = new Set<string>();
      for (const m of g.mappings) {
        if (!m.code.startsWith(`${f.id}.`)) problems.push(`${f.id} grade ${g.id}: code "${m.code}" is not in this framework`);
        else if (codeGrade(m.code) !== g.id) problems.push(`${f.id} grade ${g.id}: code "${m.code}" names another grade`);
        if (codes.has(m.code)) problems.push(`${f.id} grade ${g.id}: code "${m.code}" listed twice`);
        codes.add(m.code);
        if (m.generators.length === 0) problems.push(`${m.code}: no generators`);
        if (new Set(m.generators).size !== m.generators.length) problems.push(`${m.code}: a generator is listed twice`);
      }
    }
  }
  return problems;
}
