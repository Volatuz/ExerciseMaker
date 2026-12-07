/**
 * Which schema version an instance needs.
 *
 * Version 3 is version 2 plus a few additions that a v2 reader would not know how to show. Only instances that use
 * one of them say 3; every other instance stays 2, exactly as before. A program that reads instances can therefore
 * keep handling v2 and skip (or upgrade for) v3, and adding v3 features changes no published exercise.
 *
 * To add a v3 feature: add it to the types, list it here, support it in every renderer (figures, web, API), and
 * add a test that an instance using it says 3.
 */
import type { Answer, FigureElement, FigureSpec, SchemaVersion } from "./types.js";

/** The newest version. */
export const LATEST_SCHEMA_VERSION: SchemaVersion = 3;

/** Figure elements only v3 instances may contain. */
export const V3_FIGURE_ELEMENTS: readonly FigureElement["type"][] = ["circle", "polyline"];

/** Answer kinds only v3 instances may contain. None yet: the first new answer kind goes here. */
export const V3_ANSWER_KINDS: readonly Answer["kind"][] = [];

/** The v3 features an instance (or a generator's output) uses, e.g. ["figure element circle"]. Empty for v2. */
export function v3Features(body: { answer: Answer; figure?: FigureSpec }): string[] {
  const out = new Set<string>();
  const kinds = [body.answer.kind, ...(body.answer.kind === "multi" ? body.answer.parts.map((p) => p.answer.kind) : [])];
  for (const k of kinds) if (V3_ANSWER_KINDS.includes(k)) out.add(`answer kind ${k}`);
  for (const e of body.figure?.elements ?? []) if (V3_FIGURE_ELEMENTS.includes(e.type)) out.add(`figure element ${e.type}`);
  return [...out];
}

/** 3 when the instance uses a v3 feature, else 2. `generate` sets `schemaVersion` with it. */
export function schemaVersionOf(body: { answer: Answer; figure?: FigureSpec }): SchemaVersion {
  return v3Features(body).length ? 3 : 2;
}
