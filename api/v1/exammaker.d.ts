/*! exammaker 1.1.0 | code: MIT, exercise content: CC BY-SA 4.0 | https://github.com/Volatuz/ExerciseMaker */
type SchemaVersion = 2 | 3;
/** Difficulty level, 0 = easiest. A generator has from 1 to 5 levels (`ExerciseDefinition.levels`). */
export type Level = 0 | 1 | 2 | 3 | 4;
type LevelCount = 1 | 2 | 3 | 4 | 5;
/**
 * How the student answers.
 *  - choice:       pick the one correct option among the answer and its distractors
 *  - open:         type the answer (several fields when the answer has several parts)
 *  - true-false:   say whether a proposed answer (the answer or one distractor) is right
 *  - multi-select: tick every correct option (answer kind "select")
 *  - order:        put items in order (answer kind "order")
 *  - match:        pair each item on the left with one on the right (answer kind "match")
 * choice, open and true-false work for any instance whose answer is a single value with distractors, so most
 * generators support all three without extra code. The other formats need an answer built for them.
 */
export type ResponseFormat = "choice" | "open" | "true-false" | "multi-select" | "order" | "match";
type Scalar = string | number;
interface MessageRef {
	key: string;
	params?: Record<string, Scalar>;
}
interface Rational {
	num: number;
	den: number;
}
type Equivalence = "value" | "reduced" | "decimal";
type NumberForm = "fraction" | "mixed" | "decimal";
interface Item {
	display: string;
	math?: string;
	/** Localisable form of a word-valued item; see Distractor.displayMessage. */
	displayMessage?: MessageRef;
}
interface SelectOption extends Item {
	correct: boolean;
	errorType?: string;
}
type ValueAnswer = {
	kind: "rational";
	value: Rational;
	display: string;
	math?: string;
	equivalence: Equivalence;
	tolerance?: number;
	form?: NumberForm;
} | {
	kind: "keyword";
	/** Accepted typed responses, in any supported language. */
	accepted: string[];
	/** Stable, language-neutral fallback text (English). Renderers show `displayMessage` when present. */
	display: string;
	displayMessage?: MessageRef;
} | {
	kind: "expression";
	canonical: string;
	display: string;
	math?: string;
	equivalence: "normalized-string" | "symbolic";
};
export type Answer = ValueAnswer
/** Several values, each typed in its own field (open format). */
 | {
	kind: "multi";
	parts: {
		label: MessageRef;
		answer: ValueAnswer;
	}[];
}
/** Multi-select: every option, in display order; one or more are correct and at least one is not. */
 | {
	kind: "select";
	options: SelectOption[];
}
/** Order: `items` in display order; `order` lists item indices in the correct order. */
 | {
	kind: "order";
	items: Item[];
	order: number[];
}
/** Match: `left[i]` goes with `right[pairs[i]]`. `right` is in display order and may hold extra items. */
 | {
	kind: "match";
	left: Item[];
	right: Item[];
	pairs: number[];
};
interface Distractor {
	display: string;
	math?: string;
	/**
	 * Localisable form of a word-valued option (e.g. "undefined"). When present, renderers show this message and
	 * `display` is only the stable English fallback used for comparison and tests.
	 */
	displayMessage?: MessageRef;
	errorType: string;
}
interface SolutionStep {
	message: MessageRef;
	math?: string;
}
interface Point {
	x: number;
	y: number;
}
type FigureElement = {
	type: "line";
	through: [
		Point,
		Point
	];
	role?: string;
	dashed?: boolean;
} | {
	type: "segment";
	from: Point;
	to: Point;
	role?: string;
	dashed?: boolean;
} | {
	type: "point";
	at: Point;
	label?: string;
	role?: string;
}
/** A closed polygon, lightly filled; `fill` sets the fill opacity (default 0.12), e.g. for shaded parts and bars. */
 | {
	type: "polygon";
	points: Point[];
	role?: string;
	dashed?: boolean;
	fill?: number;
}
/** An arrow from `from` to `to` (a translation vector). */
 | {
	type: "arrow";
	from: Point;
	to: Point;
	role?: string;
}
/**
 * An angle mark: the arc of radius `radius` (in figure units) around `center`, counterclockwise from direction
 * `from` to direction `to` (degrees, 0 = to the right). A 90° mark is drawn as a small square.
 */
 | {
	type: "arc";
	center: Point;
	radius: number;
	from: number;
	to: number;
	role?: string;
}
/** A protractor (half circle above `center`) with a degree scale both ways: 0 on the right inside, 0 on the left outside. */
 | {
	type: "protractor";
	center: Point;
	radius: number;
}
/**
 * A short text placed at a point: a letter, a number, or a translatable label. `text` is the language-neutral
 * fallback; with `message` the renderer shows that message in the reader's language instead (axis labels,
 * category names, numbers with a decimal comma). Default: 14px bold, centered.
 */
 | {
	type: "text";
	at: Point;
	text: string;
	message?: MessageRef;
	role?: string;
	size?: number;
	anchor?: "start" | "middle" | "end";
	bold?: boolean;
}
/** Schema v3. A circle of radius `radius` (figure units) around `center`; `fill` is the fill opacity (default 0, empty). */
 | {
	type: "circle";
	center: Point;
	radius: number;
	role?: string;
	dashed?: boolean;
	fill?: number;
}
/** Schema v3. An open broken line through `points`, in order: a function graph, a path, a broken line. */
 | {
	type: "polyline";
	points: Point[];
	role?: string;
	dashed?: boolean;
};
interface FigureSpec {
	/** cartesian: grid, axes and tick labels. plain: only the elements, at the same scale on both axes. */
	kind: "cartesian" | "plain";
	viewport: {
		xMin: number;
		xMax: number;
		yMin: number;
		yMax: number;
	};
	/** Grid spacing (cartesian only; ignored by plain figures). */
	gridStep: number;
	/** Alt text for accessibility. */
	alt: MessageRef;
	elements: FigureElement[];
}
export interface ExerciseInstance {
	/** 2, or 3 when the instance uses a v3 feature (docs/schema.md). */
	schemaVersion: SchemaVersion;
	/** Deterministic: `${generator}/L${level}/${seed}/${index}`, plus `/${format}` when the format is not "choice". */
	id: string;
	generator: string;
	seed: string;
	index: number;
	/** 0 = easiest, up to `levels - 1`. */
	level: Level;
	/** How many levels the generator has (1 to 5), so `level` can be read as "level 2 of 4". */
	levels: LevelCount;
	/** How the student answers. */
	format: ResponseFormat;
	topic: string;
	tags: string[];
	curriculum: string[];
	prompt: MessageRef;
	/** LaTeX shown with the prompt, if any. */
	math?: string;
	figure?: FigureSpec;
	/** Structured parameters the generator drew. Lets independent checkers recompute the answer. */
	params: Record<string, unknown>;
	answer: Answer;
	/** Plausible wrong values (three for choice and true-false). Empty for multi-select, order and match. */
	distractors: Distractor[];
	/** Keyed by distractor errorType, plus an optional "general" hint. */
	hints: Record<string, MessageRef>;
	solution: SolutionStep[];
}
interface TaxonomyArea {
	id: string;
	subtopics: {
		id: string;
		generators: string[];
	}[];
}
type InstanceBody = Pick<ExerciseInstance, "prompt" | "math" | "figure" | "params" | "answer" | "distractors" | "hints" | "solution">;
declare class Rng {
	private readonly nextFloat;
	constructor(seed: string);
	/** Float in [0, 1). */
	next(): number;
	/** Integer in [min, max], both inclusive. */
	int(min: number, max: number): number;
	/** +1 or -1. */
	sign(): 1 | -1;
	/** True with probability p. */
	chance(p: number): boolean;
	pick<T>(items: readonly T[]): T;
	/** Returns a shuffled copy (Fisher-Yates). */
	shuffle<T>(items: readonly T[]): T[];
}
export type Stage = "early-childhood" | "primary" | "lower-secondary" | "upper-secondary" | "university-intro" | "university-advanced";
interface LevelInfo {
	/** Where the content of this level is typically taught. */
	stage: Stage;
}
interface GeneratorContext {
	rng: Rng;
	level: Level;
	/**
	 * The requested response format, one of the definition's `formats`. Generators that only use the standard
	 * formats (choice, open, true-false) can ignore it: those formats share one body, so the same seed asks the same
	 * question in each of them.
	 */
	format: ResponseFormat;
}
export interface ExerciseDefinition {
	/** Stable dotted id, e.g. "combinatorics.combinations". Never rename once published. */
	id: string;
	/** Topic path, e.g. "statistics.combinatorics". */
	topic: string;
	tags: string[];
	/** Free-form curriculum codes, e.g. "US.CCSS.HSS-CP.B.9". */
	curriculum: string[];
	/** English summary, for `exammaker list` and docs. */
	description: string;
	/** How many difficulty levels the generator has, 1 to 5. Levels are numbered from 0 (easiest). */
	levels: LevelCount;
	/**
	 * Response formats the generator supports, the default first. Use STANDARD_FORMATS (choice, open, true-false)
	 * for an answer with three distractors; multi-select, order and match need the generator to build that answer
	 * when `ctx.format` asks for it.
	 */
	formats: readonly ResponseFormat[];
	/**
	 * What the exercise practises: ids in the skill graph (`@exammaker/curriculum`), the main skill first, e.g.
	 * "math.number.fractions.operations". Optional for third-party definitions; every pack in this repository
	 * declares it (a test checks that each id exists).
	 */
	skills?: readonly string[];
	/**
	 * One entry per level, easiest first: the stage where that level's content is typically taught (see
	 * `stages.ts`). Optional for third-party definitions; every pack in this repository declares it.
	 */
	levelInfo?: readonly LevelInfo[];
	/** Return null to reject the draw; the framework redraws from the same stream (still deterministic). */
	generate(ctx: GeneratorContext): InstanceBody | null;
}
type Catalogs = Readonly<Record<string, Readonly<Record<string, string>>>>;
interface Library {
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
/** Version of this package. The major version is the API version (`/api/v1/` on the website serves 1.x). */
export declare const VERSION = "1.1.0";
/** Every response format, for reference: choice, open, true-false, multi-select, order and match. */
export declare const FORMATS: readonly ResponseFormat[];
/** Limits shared with the web exam builder. */
export declare const LIMITS: {
	/** Most exercises `generate` returns in one call, and most of one row of an exam. */
	readonly count: 50;
	/** Most rows in an exam. */
	readonly rows: 40;
	/** Most questions in an exam. */
	readonly questions: 200;
	/** Longest seed, in characters. */
	readonly seedLength: 64;
	/** Longest exam title, in characters. */
	readonly titleLength: 120;
};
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
	grades: {
		framework: Named;
		grade: Named;
	}[];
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
export type Solution = {
	format: "choice";
	option: number;
} | {
	format: "true-false";
	true: boolean;
} | {
	format: "multi-select";
	options: number[];
} | {
	format: "order";
	order: number[];
} | {
	format: "match";
	pairs: number[];
} | {
	format: "open";
	values: string[];
};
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
	figure?: {
		svg: string;
		alt: string;
	};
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
	answer: {
		text: string;
		math?: string;
		key: string;
		solution: Solution;
	};
	/** Worked solution, step by step. */
	steps: {
		text: string;
		math?: string;
	}[];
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
export declare function packs(): PackInfo[];
/**
 * Add a pack of generators (for example one you wrote, or one published apart from this package). From then on
 * `list`, `generate` and `exam` include its generators and render its texts. Using the same pack object again does
 * nothing. Throws, changing nothing, when the pack clashes with those in use: a generator id or a message key that
 * another pack already has, or a key under another pack's key prefix. Since 1.1.
 */
export declare function use(pack: Pack): void;
/** Languages this build can write exercises in. English is always complete; the others may fall back to it per text. */
export declare function locales(): string[];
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
/**
 * Every generator, in the web app's browsing order (Area > Subtopic > exercise), with names in `locale`. The
 * filters (`topic`, `skill`, `stage`, `curriculum`, `grade`) combine: a generator must match each one given.
 */
export declare function list(options?: ListOptions): GeneratorInfo[];
/** The stages, from early childhood to advanced university courses, with names in `locale`. Since 1.1. */
export declare function stages(options?: {
	locale?: string;
}): Named[];
/** Every skill of the skill graph, parents before their children, with names in `locale`. Since 1.1. */
export declare function skills(options?: {
	locale?: string;
}): SkillInfo[];
/** The curriculum frameworks (Colombia's MEN standards, the US Common Core...) and their grades. Since 1.1. */
export declare function curricula(options?: {
	locale?: string;
}): CurriculumInfo[];
/**
 * Exercises of one generator, level and format, with every text in `locale`. Deterministic: the same options
 * always give the same exercises, in Node and in the browser. With count > 1 the exercises are all different
 * when the generator can make that many at that level.
 *
 * Throws a RangeError naming the problem for an unknown generator, level, format or locale, or a count out of range.
 */
export declare function generate(options: GenerateOptions): Exercise[];
/**
 * A whole exam: the questions in row order, the answer key, and a standalone printable HTML page. Rows that
 * repeat a generator, level and format continue the same sequence, so they add new questions, not copies.
 * The same rows and seed make the same exam as the web exam builder.
 *
 * Throws a RangeError for a bad row, more than 40 rows or 200 questions, or an unknown locale.
 */
export declare function exam(options: ExamOptions): Exam;

export {};
