import type { Answer, ExerciseInstance, Item, MessageRef } from "./types.js";

/** Every item an answer shows: the value itself, options, items to order or to match. */
export function answerItems(a: Answer): Item[] {
  switch (a.kind) {
    case "rational":
    case "keyword":
    case "expression":
      return [a];
    case "multi":
      return a.parts.map((p) => p.answer);
    case "select":
      return a.options;
    case "order":
      return a.items;
    case "match":
      return [...a.left, ...a.right];
  }
}

/** Every message an instance can show: prompt, hints, solution steps, figure alt text, part labels and worded items. */
export function messageRefs(inst: ExerciseInstance): MessageRef[] {
  const shown: Item[] = [...answerItems(inst.answer), ...inst.distractors];
  return [
    inst.prompt,
    ...Object.values(inst.hints),
    ...inst.solution.map((s) => s.message),
    ...(inst.figure ? [inst.figure.alt, ...inst.figure.elements.flatMap((e) => (e.type === "text" && e.message ? [e.message] : []))] : []),
    ...(inst.answer.kind === "multi" ? inst.answer.parts.map((p) => p.label) : []),
    ...shown.flatMap((x) => (x.displayMessage ? [x.displayMessage] : [])),
  ];
}
