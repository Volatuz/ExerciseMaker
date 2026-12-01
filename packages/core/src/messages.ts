import type { ExerciseInstance, MessageRef } from "./types.js";

/** Every message an instance can show: prompt, hints, solution steps, figure alt text and worded options. */
export function messageRefs(inst: ExerciseInstance): MessageRef[] {
  const shown = [...(inst.answer.kind === "keyword" ? [inst.answer] : []), ...inst.distractors];
  return [
    inst.prompt,
    ...Object.values(inst.hints),
    ...inst.solution.map((s) => s.message),
    ...(inst.figure ? [inst.figure.alt] : []),
    ...shown.flatMap((x) => (x.displayMessage ? [x.displayMessage] : [])),
  ];
}
