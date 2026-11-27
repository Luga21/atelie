/**
 * Relatório de um treinamento importado: o que entrou e o que o autor deve revisar.
 * Usado principalmente para cursos gerados fora da ferramenta (ex.: agente de IA).
 */
import "@/blocks/definitions";
import { getBlockDefinition, validateBlock } from "@/blocks/engine/registry";
import type { Course } from "./types";

export interface ImportIssue {
  where: string;
  message: string;
}

export interface ImportReport {
  modules: number;
  lessons: number;
  blocks: number;
  byType: Record<string, number>;
  issues: ImportIssue[];
}

/** Campo de mídia principal de cada tipo: sem ele, o bloco fica incompleto para o aluno. */
const MEDIA_FIELD: Record<string, string> = { image: "media", "text-image": "media", video: "source", audio: "source", hotspots: "media" };

export function buildImportReport(course: Course): ImportReport {
  const issues: ImportIssue[] = [];
  const byType: Record<string, number> = {};
  let lessons = 0;
  let blocks = 0;

  if (course.modules.length === 0) issues.push({ where: "Treinamento", message: "nenhum módulo" });

  course.modules.forEach((m, mi) => {
    const mWhere = `Módulo ${mi + 1} (${m.title || "sem título"})`;
    if (!m.title.trim()) issues.push({ where: mWhere, message: "módulo sem título" });
    if (m.lessons.length === 0) issues.push({ where: mWhere, message: "módulo sem aulas" });
    m.lessons.forEach((l, li) => {
      lessons++;
      const lWhere = `${mWhere} › Aula ${li + 1} (${l.title || "sem título"})`;
      if (!l.title.trim()) issues.push({ where: lWhere, message: "aula sem título" });
      if (l.blocks.length === 0) issues.push({ where: lWhere, message: "aula sem conteúdo" });
      l.blocks.forEach((b, bi) => {
        blocks++;
        byType[b.type] = (byType[b.type] ?? 0) + 1;
        const name = getBlockDefinition(b.type)?.name ?? b.type;
        const where = `${lWhere} › Bloco ${bi + 1} (${name})`;
        for (const message of validateBlock(b)) issues.push({ where, message });
        const content = b.content as Record<string, unknown>;
        const mediaKey = MEDIA_FIELD[b.type];
        if (mediaKey && !content?.[mediaKey]) issues.push({ where, message: "mídia pendente: adicione no editor" });
        if (b.type === "gallery" && Array.isArray(content?.images) && content.images.every((i: { media?: unknown }) => !i.media)) {
          issues.push({ where, message: "imagens pendentes: adicione no editor" });
        }
        if (content && typeof content === "object") {
          for (const [k, v] of Object.entries(content)) {
            if (Array.isArray(v) && v.length === 0 && getBlockDefinition(b.type)) issues.push({ where, message: `lista "${k}" vazia` });
          }
        }
      });
    });
  });

  return { modules: course.modules.length, lessons, blocks, byType, issues };
}
