/**
 * Formatação de trecho (negrito, itálico, sublinhado, tachado) em campos de texto curtos:
 * títulos, subtítulos, legendas, alternativas etc.
 *
 * O valor continua sendo uma string. Sem formatação, é texto puro, igual ao que cursos antigos
 * e JSON gerado por IA já trazem. Só quando há formatação ele vira HTML restrito às tags abaixo.
 * Tudo passa por parse → serialize, então nenhuma outra tag ou atributo chega à página.
 */

/** b = negrito, n = peso normal (negrito retirado de um texto que já é forte pelo tema, como títulos). */
type Mark = "b" | "n" | "i" | "u" | "s" | "m";
interface Run { text: string; marks: string }

const ORDER: Mark[] = ["b", "n", "i", "u", "s", "m"];
export const NORMAL_WEIGHT_STYLE = "font-weight:normal";
const OPEN: Record<Mark, string> = {
  b: "<strong>", n: `<span style="${NORMAL_WEIGHT_STYLE}">`, i: "<em>", u: "<u>", s: "<s>", m: "<mark>",
};
const CLOSE: Record<Mark, string> = { b: "</strong>", n: "</span>", i: "</em>", u: "</u>", s: "</s>", m: "</mark>" };
const TAG_MARK: Record<string, Mark> = {
  b: "b", strong: "b", i: "i", em: "i", u: "u", s: "s", strike: "s", del: "s", mark: "m",
};

const FORMATTED = /<(strong|b|em|i|u|s|mark|span)(?: style="font-weight:normal")?>[\s\S]*<\/\1>/i;
const TOKEN = /<(\/?)(strong|b|em|i|u|s|mark|span)( style="font-weight:normal")?>|<br\s*\/?>/gi;
const ENTITIES: Record<string, string> = { "&lt;": "<", "&gt;": ">", "&quot;": '"', "&#39;": "'", "&nbsp;": "\u00a0", "&amp;": "&" };

const escape = (s: string) => s.replace(/[&<>]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;" })[c]!);
const unescape = (s: string) => s.replace(/&(?:lt|gt|quot|#39|nbsp|amp);/g, (e) => ENTITIES[e]);

/** Negrito e peso normal se anulam: vale o mais interno. */
function addMark(marks: string, mark: Mark): string {
  const rest = mark === "b" ? marks.replace("n", "") : mark === "n" ? marks.replace("b", "") : marks;
  return ORDER.filter((m) => m === mark || rest.includes(m)).join("");
}

export function isFormatted(value: string): boolean {
  return FORMATTED.test(value);
}

function parse(value: string): Run[] {
  if (!isFormatted(value)) return value ? [{ text: value, marks: "" }] : [];
  const runs: Run[] = [];
  const stack: { tag: string; marks: string }[] = [];
  let marks = "";
  let last = 0;
  for (const m of value.matchAll(TOKEN)) {
    if (m.index > last) runs.push({ text: unescape(value.slice(last, m.index)), marks });
    last = m.index + m[0].length;
    const tag = m[2]?.toLowerCase();
    if (!tag) runs.push({ text: "\n", marks });
    else if (!m[1]) {
      stack.push({ tag, marks });
      const mark = tag === "span" ? (m[3] ? "n" : null) : TAG_MARK[tag];
      if (mark) marks = addMark(marks, mark);
    } else {
      const at = stack.map((x) => x.tag).lastIndexOf(tag);
      if (at >= 0) marks = stack.splice(at)[0].marks;
    }
  }
  if (last < value.length) runs.push({ text: unescape(value.slice(last)), marks });
  return runs;
}

function toHtml(runs: Run[]): string {
  const merged: Run[] = [];
  for (const r of runs) {
    const prev = merged[merged.length - 1];
    if (!r.text) continue;
    if (prev?.marks === r.marks) prev.text += r.text;
    else merged.push({ ...r });
  }
  return merged.map(({ text, marks }) => {
    const list = [...marks] as Mark[];
    return list.map((m) => OPEN[m]).join("") + escape(text) + list.reverse().map((m) => CLOSE[m]).join("");
  }).join("");
}

function serialize(runs: Run[]): string {
  const text = runs.map((r) => r.text).join("");
  if (runs.some((r) => r.text && r.marks)) return toHtml(runs);
  // Texto que contém tags escritas literalmente: o span neutro evita que virem formatação ao reabrir.
  return isFormatted(text) ? `<span>${escape(text)}</span>` : text;
}

/** HTML seguro para exibir o valor. As quebras viram <br> apenas na edição. */
export function inlineToHtml(value: string, breaks = false): string {
  const html = toHtml(parse(value));
  return breaks ? html.replace(/\n/g, "<br>") : html;
}

/** Só o texto, para rótulos de acessibilidade, listas do painel, busca e metadados. */
export function inlineToText(value: string): string {
  return isFormatted(value) ? parse(value).map((r) => r.text).join("") : value;
}

const isBlock = (node: Node) => node.nodeName === "DIV" || node.nodeName === "P";

/** Lê o conteúdo de uma área contentEditable (o DOM que o navegador produz ao formatar). */
export function readInline(root: HTMLElement): string {
  const runs: Run[] = [];
  const push = (text: string, marks: string) => { if (text) runs.push({ text, marks }); };

  const walk = (node: Node, marks: string) => {
    if (node.nodeType === Node.TEXT_NODE) return push(node.textContent ?? "", marks);
    if (!(node instanceof HTMLElement)) return;
    if (node.tagName === "BR") {
      // <br> que apenas mantém uma linha vazia aberta: a quebra já é contada pelo bloco.
      let last: Node = node;
      while (!last.nextSibling && last.parentNode && last.parentNode !== root && !isBlock(last)) last = last.parentNode;
      return isBlock(last) ? undefined : push("\n", marks);
    }
    if (isBlock(node) && node.previousSibling) push("\n", marks);
    const mark = TAG_MARK[node.tagName.toLowerCase()];
    let next = mark ? addMark(marks, mark) : marks;
    const weight = node.style.fontWeight;
    if (weight === "normal" || weight === "400") next = addMark(next, "n");
    else if (weight === "bold" || Number(weight) >= 600) next = addMark(next, "b");
    node.childNodes.forEach((c) => walk(c, next));
  };
  root.childNodes.forEach((c) => walk(c, ""));

  // O navegador mantém uma quebra extra no fim enquanto se digita.
  const tail = runs[runs.length - 1];
  if (tail) tail.text = tail.text.replace(/\n$/, "");
  return serialize(runs);
}

/**
 * Aplica ao valor uma edição feita em campo de texto simples (painel lateral), mantendo a
 * formatação do que não mudou. O trecho novo herda a formatação do caractere anterior.
 */
export function applyTextEdit(value: string, text: string): string {
  if (!isFormatted(value)) return text;
  const chars = parse(value).flatMap((r) => r.text.split("").map((c) => ({ text: c, marks: r.marks })));
  const max = Math.min(chars.length, text.length);
  let start = 0;
  while (start < max && chars[start].text === text[start]) start++;
  let end = 0;
  while (end < max - start && chars[chars.length - 1 - end].text === text[text.length - 1 - end]) end++;
  const marks = (chars[start - 1] ?? chars[start])?.marks ?? "";
  return serialize([
    ...chars.slice(0, start),
    { text: text.slice(start, text.length - end), marks },
    ...chars.slice(chars.length - end),
  ]);
}
