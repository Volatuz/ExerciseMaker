#!/usr/bin/env node
import { mkdirSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { parseArgs } from "node:util";
import { assembleExam, generate, MAX_LEVELS, RESPONSE_FORMATS } from "@exammaker/core";
import type { ExerciseDefinition, ExerciseInstance, Level, ResponseFormat } from "@exammaker/core";
import { renderSvg } from "@exammaker/figures";
import { registry } from "@exammaker/registry";
import { fitToGenerator, renderExamHtml } from "@exammaker/render-web";
import { buildCatalog, formatText, parseItems } from "./text.js";

const USAGE = `exammaker <command> [options]

Commands
  list                       List available generators
  generate                   Print exercises as JSON (or text with --text)
  exam                       Write a standalone HTML exam (print it to PDF from a browser)

Options (generate, exam)
  --topic <t>      generator id or topic prefix, e.g. combinatorics, algebra.linear-equations, all (default: all)
  --n <count>      number of exercises per generator (default: 3)
  --seed <s>       seed; same seed + level gives identical output (default: 1)
  --level <0-4>    difficulty, 0 = easiest (default: 0). Exercises have 1 to 5 levels; one with fewer
                   levels than asked uses its hardest.
  --format <f>     answer type: choice, open, true-false, multi-select, order or match (default: each
                   exercise's own default). Exercises that do not offer it are left out.
  --items <list>   exact exam plan instead of --topic/--n/--level/--format: comma-separated
                   generator:level:count or generator:level:count:format,
                   e.g. algebra.linear-equations:1:3,geometry.slope-two-points:0:2:open (same as the web exam builder)
  --locale <l>     message locale, e.g. en, es (default: en)
  --text           generate: human-readable output instead of JSON
  --svg-dir <dir>  write each figure as an .svg file into <dir>
  --out <file>     exam: output HTML path (default: exam.html)
  --key            exam: append the answer key
  --title <t>      exam: title (default: localised "ExamMaker sample exam")
`;

const catalog = buildCatalog();

function select(topic: string): ExerciseDefinition[] {
  if (topic === "all") return [...registry.generators];
  const hits = registry.generators.filter((g) => [g.id, g.topic, ...g.tags].some((k) => k === topic || k.startsWith(`${topic}.`)) || g.id.split(".").includes(topic) || g.id.includes(topic));
  if (!hits.length) throw new Error(`No generator matches "${topic}". Run "exammaker list".`);
  return hits;
}

function main(argv: string[]): number {
  const [command, ...rest] = argv;
  if (!command || command === "--help" || command === "-h") {
    process.stdout.write(USAGE);
    return command ? 0 : 1;
  }
  const { values } = parseArgs({
    args: rest,
    options: {
      topic: { type: "string", default: "all" },
      n: { type: "string", default: "3" },
      seed: { type: "string", default: "1" },
      level: { type: "string", default: "0" },
      format: { type: "string" },
      locale: { type: "string", default: "en" },
      text: { type: "boolean", default: false },
      key: { type: "boolean", default: false },
      "svg-dir": { type: "string" },
      out: { type: "string", default: "exam.html" },
      items: { type: "string" },
      title: { type: "string" },
    },
  });

  if (command === "list") {
    for (const g of registry.generators) console.log(`${g.id.padEnd(32)} ${g.topic.padEnd(36)} ${`${g.levels} level${g.levels === 1 ? "" : "s"}`.padEnd(9)} ${g.formats.join(",").padEnd(36)} ${g.description}`);
    return 0;
  }

  const level = Number(values.level);
  if (!/^\d$/.test(values.level as string) || level >= MAX_LEVELS) throw new Error(`--level must be 0 to ${MAX_LEVELS - 1} (got "${values.level}")`);
  const format = values.format as ResponseFormat | undefined;
  if (format !== undefined && !RESPONSE_FORMATS.includes(format)) throw new Error(`--format must be one of ${RESPONSE_FORMATS.join(", ")} (got "${format}")`);
  const n = Number(values.n);
  if (!Number.isInteger(n) || n < 1 || n > 1000) throw new Error("--n must be an integer from 1 to 1000");
  const locale = values.locale as string;
  if (!catalog.localesAvailable().includes(locale)) throw new Error(`Unknown locale "${locale}". Available: ${catalog.localesAvailable().join(", ")}`);

  const chosen = () => {
    const defs = select(values.topic as string);
    const offering = format === undefined ? defs : defs.filter((d) => d.formats.includes(format));
    if (!offering.length) throw new Error(`No matching generator offers the "${format}" format. Run "exammaker list".`);
    return offering;
  };
  const items: ExerciseInstance[] =
    values.items !== undefined
      ? assembleExam(registry.generators, parseItems(values.items, registry.generators), values.seed as string)
      : chosen().flatMap((def) => {
          const fit = fitToGenerator(def, level, format ?? null);
          return Array.from({ length: n }, (_, i) => generate(def, { seed: values.seed as string, level: fit.level as Level, format: fit.format, index: i }));
        });

  const svgDir = values["svg-dir"];
  if (svgDir) {
    mkdirSync(svgDir, { recursive: true });
    for (const it of items) {
      if (!it.figure) continue;
      const file = join(svgDir, `${it.generator}-L${it.level}-${it.seed}-${it.index}.svg`);
      writeFileSync(file, renderSvg(it.figure, { title: catalog.t(it.figure.alt, locale), t: (m) => catalog.t(m, locale) }));
      console.error(`wrote ${file}`);
    }
  }

  if (command === "generate") {
    if (values.text) {
      for (const line of formatText(items, catalog, locale)) console.log(line);
    } else {
      console.log(JSON.stringify(items, null, 2));
    }
    return 0;
  }

  if (command === "exam") {
    const out = values.out as string;
    mkdirSync(dirname(out), { recursive: true });
    const title = values.title?.trim() || catalog.t({ key: "cli.examTitle" }, locale);
    const html = renderExamHtml(items, { title, locale, catalog, answerKey: values.key, seed: values.seed as string });
    writeFileSync(out, html);
    console.error(`wrote ${out} (${items.length} questions). Open it in a browser and print it, choosing "Save as PDF" for a PDF.`);
    return 0;
  }

  throw new Error(`Unknown command "${command}"\n\n${USAGE}`);
}

try {
  process.exitCode = main(process.argv.slice(2));
} catch (e) {
  console.error(`error: ${(e as Error).message}`);
  process.exitCode = 1;
}
