#!/usr/bin/env node
import { mkdirSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { parseArgs } from "node:util";
import { assembleExam, generate, LEVELS } from "@exammaker/core";
import type { ExerciseDefinition, ExerciseInstance, Level } from "@exammaker/core";
import { renderSvg } from "@exammaker/figures";
import { pack } from "@exammaker/pack-math-basics";
import { renderExamHtml } from "@exammaker/render-web";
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
  --level <0|1|2>  difficulty (default: 0)
  --items <list>   exact exam plan instead of --topic/--n/--level: comma-separated generator:level:count,
                   e.g. algebra.linear-equations:1:3,geometry.slope-two-points:0:2 (same as the web exam builder)
  --locale <l>     message locale, e.g. en, es (default: en)
  --text           generate: human-readable output instead of JSON
  --svg-dir <dir>  write each figure as an .svg file into <dir>
  --out <file>     exam: output HTML path (default: exam.html)
  --key            exam: append the answer key
  --title <t>      exam: title (default: localised "ExamMaker sample exam")
`;

const catalog = buildCatalog();

function select(topic: string): ExerciseDefinition[] {
  if (topic === "all") return pack.generators;
  const hits = pack.generators.filter((g) => [g.id, g.topic, ...g.tags].some((k) => k === topic || k.startsWith(`${topic}.`)) || g.id.split(".").includes(topic) || g.id.includes(topic));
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
    for (const g of pack.generators) console.log(`${g.id.padEnd(32)} ${g.topic.padEnd(36)} ${g.description}`);
    return 0;
  }

  const level = Number(values.level);
  if (!LEVELS.includes(level as Level)) throw new Error(`--level must be 0, 1 or 2 (got "${values.level}")`);
  const n = Number(values.n);
  if (!Number.isInteger(n) || n < 1 || n > 1000) throw new Error("--n must be an integer from 1 to 1000");
  const locale = values.locale as string;
  if (!catalog.localesAvailable().includes(locale)) throw new Error(`Unknown locale "${locale}". Available: ${catalog.localesAvailable().join(", ")}`);

  const items: ExerciseInstance[] =
    values.items !== undefined
      ? assembleExam(pack.generators, parseItems(values.items, pack.generators.map((g) => g.id)), values.seed as string)
      : select(values.topic as string).flatMap((def) =>
          Array.from({ length: n }, (_, i) => generate(def, { seed: values.seed as string, level: level as Level, index: i })),
        );

  const svgDir = values["svg-dir"];
  if (svgDir) {
    mkdirSync(svgDir, { recursive: true });
    for (const it of items) {
      if (!it.figure) continue;
      const file = join(svgDir, `${it.generator}-L${it.level}-${it.seed}-${it.index}.svg`);
      writeFileSync(file, renderSvg(it.figure, { title: catalog.t(it.figure.alt, locale) }));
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
