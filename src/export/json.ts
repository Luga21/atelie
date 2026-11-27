/**
 * Exportação/importação do projeto editável em JSON.
 * As mídias locais são embutidas em base64, tornando o arquivo autocontido.
 */
import { uid } from "@/core/model/ids";
import { collectAssetIds, CourseFormatError, normalizeCourse, remapAssetIds } from "@/core/model/schema";
import type { Course } from "@/core/model/types";
import { buildImportReport, type ImportReport } from "@/core/model/validate";
import { assetRepository, courseRepository } from "@/storage/repository";
import { base64ToBlob, blobToBase64, downloadBlob, slugify } from "./download";

export const PROJECT_FORMAT = "atelie-course";
export const PROJECT_FORMAT_VERSION = 1;

interface ProjectFile {
  format: typeof PROJECT_FORMAT;
  formatVersion: number;
  exportedAt: string;
  course: Course;
  assets: Record<string, { name: string; mime: string; data: string }>;
}

export async function buildProjectFile(course: Course): Promise<ProjectFile> {
  const assets: ProjectFile["assets"] = {};
  for (const id of collectAssetIds(course)) {
    const a = await assetRepository.get(id);
    if (a) assets[id] = { name: a.name, mime: a.mime, data: await blobToBase64(a.blob) };
  }
  return { format: PROJECT_FORMAT, formatVersion: PROJECT_FORMAT_VERSION, exportedAt: new Date().toISOString(), course, assets };
}

export async function exportCourseJson(course: Course) {
  const file = await buildProjectFile(course);
  downloadBlob(new Blob([JSON.stringify(file)], { type: "application/json" }), `${slugify(course.title)}.course.json`);
}

/**
 * Lê o texto de um projeto com tolerância a desvios comuns de JSON gerado por IA:
 * cercas de código (```json), texto antes/depois do objeto, e ausência do envelope
 * { format, course } (aceita o objeto do curso diretamente ou { course }).
 */
export function parseProjectText(text: string): { course: unknown; assets: Record<string, unknown> } {
  let body = text.trim().replace(/^﻿/, "");
  const fence = body.match(/```(?:json)?\s*([\s\S]*?)```/i);
  if (fence) body = fence[1].trim();
  const start = body.indexOf("{");
  const end = body.lastIndexOf("}");
  if (start < 0 || end <= start) throw new CourseFormatError("Não encontrei um objeto JSON no conteúdo.");
  let parsed: any;
  try {
    parsed = JSON.parse(body.slice(start, end + 1));
  } catch (e) {
    throw new CourseFormatError(`JSON inválido: ${(e as Error).message}`);
  }
  if (parsed?.format && parsed.format !== PROJECT_FORMAT) {
    throw new CourseFormatError(`Formato "${parsed.format}" não reconhecido (esperado "${PROJECT_FORMAT}").`);
  }
  if (typeof parsed?.formatVersion === "number" && parsed.formatVersion > PROJECT_FORMAT_VERSION) {
    throw new CourseFormatError("O arquivo foi exportado por uma versão mais nova da ferramenta.");
  }
  const course = parsed?.course ?? (Array.isArray(parsed?.modules) ? parsed : null);
  if (!course) throw new CourseFormatError('O JSON não contém um treinamento (esperado "course" com "modules").');
  return { course, assets: parsed.assets ?? {} };
}

export interface ImportResult {
  course: Course;
  report: ImportReport;
}

/**
 * Importa um projeto a partir do texto. Sempre cria um novo treinamento (novos ids de curso e mídias),
 * para nunca sobrescrever um projeto existente. Devolve também o relatório de revisão.
 */
export async function importCourseText(text: string): Promise<ImportResult> {
  const parsed = parseProjectText(text);
  const raw = parsed.course as any;
  const base = normalizeCourse(raw);
  const newId = uid("c");
  const map = new Map<string, string>();
  for (const [oldId, a] of Object.entries<any>(parsed.assets)) {
    if (!a?.data || !a?.mime) continue;
    const stored = await assetRepository.put(newId, base64ToBlob(a.data, a.mime), String(a.name ?? "arquivo"));
    map.set(oldId, stored.id);
  }
  const now = Date.now();
  const course: Course = {
    ...remapAssetIds(base, map),
    id: newId,
    folderId: null,
    createdAt: now,
    updatedAt: now,
    // Backup reimportado mantém o identificador do pacote SCORM; curso novo (ex.: gerado por IA) ganha um próprio.
    lms: { ...base.lms, identifier: raw?.lms?.identifier ? base.lms.identifier : `pkg_${newId.replace(/^c_/, "")}` },
  };
  await courseRepository.save(course);
  return { course, report: buildImportReport(course) };
}

export async function importCourseJson(file: File): Promise<ImportResult> {
  return importCourseText(await file.text());
}
