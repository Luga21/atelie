/**
 * Nozes: a pontuação da gamificação (a noz é o símbolo de valor da marca Saipos).
 * São derivadas do progresso, e não armazenadas: o mesmo estado sempre gera o mesmo total,
 * inclusive após retomar um curso pelo SCORM (o suspend_data já guarda tudo o que é preciso).
 */
import type { ActivityResult } from "@/blocks/engine/context";
import type { Course } from "@/core/model/types";
import type { ProgressState } from "../progress";

export const NUTS = {
  /** Acerto na primeira tentativa. */
  correctFirstTry: 3,
  /** Acerto após errar. */
  correctRetry: 1,
  lesson: 2,
  module: 10,
} as const;

/** Nozes de uma atividade (0 se não foi concluída com sucesso). */
export function nutsForActivity(r: ActivityResult | undefined): number {
  if (!r?.passed) return 0;
  return r.attempts <= 1 ? NUTS.correctFirstTry : NUTS.correctRetry;
}

export function computeNuts(course: Course, state: ProgressState): number {
  let total = 0;
  for (const r of Object.values(state.activities)) total += nutsForActivity(r);
  const done = new Set(state.completedLessons);
  for (const m of course.modules) {
    const lessons = m.lessons.filter((l) => done.has(l.id)).length;
    total += lessons * NUTS.lesson;
    if (m.lessons.length > 0 && lessons === m.lessons.length) total += NUTS.module;
  }
  return total;
}
