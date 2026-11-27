import type { Block } from "@/core/model/types";
import { uid } from "@/core/model/ids";
import { DEFAULT_BLOCK_STYLE, type BlockDefinition } from "./definition";

const definitions = new Map<string, BlockDefinition>();

/** Registra um tipo de bloco. Chamado uma vez por tipo em blocks/definitions.ts. */
export function registerBlock(def: BlockDefinition): void {
  if (definitions.has(def.type)) throw new Error(`Bloco "${def.type}" já registrado`);
  definitions.set(def.type, def);
}

export function getBlockDefinition(type: string): BlockDefinition | undefined {
  return definitions.get(type);
}

export function listBlockDefinitions(): BlockDefinition[] {
  return [...definitions.values()];
}

/** Cria uma nova instância de bloco com os valores padrão da definição. */
export function createBlock(type: string): Block {
  const def = definitions.get(type);
  if (!def) throw new Error(`Tipo de bloco desconhecido: ${type}`);
  const data = def.create();
  return {
    id: uid("b"),
    type,
    version: def.version,
    content: data.content,
    settings: data.settings,
    style: { ...DEFAULT_BLOCK_STYLE, ...data.style },
  };
}

/** Cópia profunda com novo id (o conteúdo não guarda referências cruzadas, então é seguro). */
export function cloneBlock(block: Block): Block {
  // JSON (e não structuredClone) para também funcionar com rascunhos (Proxy) do Immer.
  return { ...(JSON.parse(JSON.stringify(block)) as Block), id: uid("b") };
}

function isPlainObject(v: unknown): v is Record<string, unknown> {
  return typeof v === "object" && v !== null && !Array.isArray(v);
}

/** Completa chaves ausentes de `target` com os valores de `defaults` (recursivo apenas em objetos). */
function fillDefaults<T>(target: unknown, defaults: T): T {
  if (!isPlainObject(target) || !isPlainObject(defaults)) return (target ?? defaults) as T;
  const out: Record<string, unknown> = { ...target };
  for (const [k, dv] of Object.entries(defaults)) {
    if (!(k in out) || out[k] === undefined) out[k] = structuredClone(dv);
    else if (isPlainObject(dv) && isPlainObject(out[k])) out[k] = fillDefaults(out[k], dv);
  }
  return out as T;
}

/**
 * Garante `id` em todo item de lista (alternativas, cards, abas, etapas…).
 * JSON gerado fora da ferramenta (ex.: por IA) costuma omitir esses ids,
 * dos quais dependem a correção das atividades e as chaves de renderização.
 */
function ensureItemIds(value: unknown): unknown {
  if (Array.isArray(value)) {
    return value.map((item) => {
      if (!isPlainObject(item)) return item;
      const fixed = ensureItemIds(item) as Record<string, unknown>;
      return typeof fixed.id === "string" && fixed.id ? fixed : { ...fixed, id: uid("i") };
    });
  }
  if (isPlainObject(value)) {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(value)) out[k] = ensureItemIds(v);
    return out;
  }
  return value;
}

/** Versão "em branco" de um item modelo: textos vazios, booleanos falsos, listas vazias (números e nulos mantidos). */
function blank(v: unknown): unknown {
  if (typeof v === "string") return "";
  if (typeof v === "boolean") return false;
  if (Array.isArray(v)) return [];
  if (isPlainObject(v)) {
    const out: Record<string, unknown> = {};
    for (const [k, x] of Object.entries(v)) if (k !== "id") out[k] = blank(x);
    return out;
  }
  return v;
}

/**
 * Completa os campos de cada item de lista usando como modelo o 1º item dos padrões do bloco
 * (ex.: alternativa sem "feedback" ganha feedback ""). Recursivo para listas aninhadas
 * (cenas → escolhas). Sem isso, um item incompleto quebraria a renderização.
 */
function fillItems(content: unknown, defaults: unknown): unknown {
  if (!isPlainObject(content) || !isPlainObject(defaults)) return content;
  const out: Record<string, unknown> = { ...content };
  for (const [k, dv] of Object.entries(defaults)) {
    const cv = out[k];
    if (Array.isArray(dv) && Array.isArray(cv) && isPlainObject(dv[0])) {
      const template = dv[0];
      // Texto solto no lugar de objeto (ex.: "items": ["A", "B"]) vira o 1º campo de texto do item.
      const textKey = Object.keys(template).find((key) => key !== "id" && typeof template[key] === "string");
      out[k] = cv.map((item) => {
        const obj = typeof item === "string" && textKey ? { [textKey]: item } : item;
        return isPlainObject(obj) ? fillItems(fillDefaults(obj, blank(template)), template) : obj;
      });
    } else if (isPlainObject(dv) && isPlainObject(cv)) {
      out[k] = fillItems(cv, dv);
    }
  }
  return out;
}

/** Campos de texto rico (HTML). Texto puro recebido neles vira parágrafos. */
const RICH_FIELDS = new Set(["html", "question", "prompt", "introHtml", "summaryHtml", "modelAnswer"]);
const escapeHtml = (s: string) => s.replace(/[&<>]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;" })[c]!);

function richTextify(value: unknown, key?: string): unknown {
  if (typeof value === "string" && key && RICH_FIELDS.has(key) && value.trim() && !/<[a-z][\s\S]*>/i.test(value)) {
    return value
      .split(/\n{2,}|\r\n\r\n/)
      .map((p) => p.trim())
      .filter(Boolean)
      .map((p) => `<p>${escapeHtml(p).replace(/\n/g, "<br>")}</p>`)
      .join("");
  }
  if (Array.isArray(value)) return value.map((v) => richTextify(v));
  if (isPlainObject(value)) {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(value)) out[k] = richTextify(v, k);
    return out;
  }
  return value;
}

/**
 * Normaliza um bloco vindo do armazenamento/importação:
 * aplica migrações de versão, completa configurações novas com os padrões,
 * gera ids ausentes, converte texto puro em HTML nos campos ricos e aplica o reparo do tipo.
 * Assim, evoluir um componente não quebra treinamentos já criados, e JSON gerado fora
 * da ferramenta (ex.: por IA) é aceito mesmo quando incompleto.
 * Tipos desconhecidos são preservados intactos (o renderizador mostra um aviso).
 */
export function normalizeBlock(input: Block): Block {
  let raw = input;
  // Campos de conteúdo soltos no bloco, sem "content" (desvio comum em JSON gerado por IA).
  if (raw.content === undefined) {
    const { id, type, version, settings, style, ...rest } = raw as unknown as Record<string, unknown>;
    void id; void type; void version; void settings; void style;
    if (Object.keys(rest).length) raw = { ...raw, content: rest } as Block;
  }
  const def = definitions.get(raw.type);
  const style = fillDefaults(raw.style, DEFAULT_BLOCK_STYLE);
  if (!def) return { ...raw, id: raw.id || uid("b"), style };
  let data = { content: raw.content, settings: raw.settings };
  const from = typeof raw.version === "number" ? raw.version : 1;
  if (from < def.version && def.migrate) data = def.migrate(data, from);
  const defaults = def.create();
  data = {
    content: richTextify(ensureItemIds(fillItems(fillDefaults(data.content, defaults.content), defaults.content))),
    settings: fillDefaults(data.settings, defaults.settings),
  };
  if (def.repair) data = def.repair(data);
  return { id: raw.id || uid("b"), type: raw.type, version: def.version, content: data.content, settings: data.settings, style };
}

/** Problemas de conteúdo de um bloco, para revisão do autor. */
export function validateBlock(block: Block): string[] {
  const def = definitions.get(block.type);
  if (!def) return [`tipo de bloco desconhecido ("${block.type}"); ele será exibido como "não suportado"`];
  return def.validate?.({ content: block.content, settings: block.settings }) ?? [];
}
