"use client";
/**
 * Primitivas de edição inline. Em modo "view" renderizam conteúdo estático;
 * em modo "edit" viram áreas contentEditable não controladas (o DOM só é
 * sobrescrito quando o valor muda por fora, ex.: desfazer/refazer).
 */
import { createElement, useLayoutEffect, useRef, type ElementType, type KeyboardEvent } from "react";
import { inlineToHtml, isFormatted, readInline } from "@/core/richtext/inline";
import { sanitizeHtml } from "@/core/richtext/sanitize";

interface EditableTextProps {
  value: string;
  onChange?: (value: string) => void;
  editable: boolean;
  as?: ElementType;
  className?: string;
  placeholder?: string;
  /** Permite quebras de linha (Shift+Enter / Enter). */
  multiline?: boolean;
  /** Sem negrito/itálico: para nomes usados também fora do conteúdo (título do curso e da aula). */
  plain?: boolean;
}

function insertPlainText(e: React.ClipboardEvent) {
  e.preventDefault();
  const text = e.clipboardData.getData("text/plain");
  document.execCommand("insertText", false, text);
}

/** Exibe um campo de EditableText, com a formatação de trecho que o autor aplicou. */
export function InlineText({ value, as = "span", className }: { value: string; as?: ElementType; className?: string }) {
  if (!isFormatted(value)) return createElement(as, { className }, value);
  return createElement(as, { className, dangerouslySetInnerHTML: { __html: inlineToHtml(value) } });
}

/** Texto curto editável (títulos, rótulos, opções), com formatação de trecho: ver core/richtext/inline. */
export function EditableText({ value, onChange, editable, as = "span", className, placeholder, multiline, plain }: EditableTextProps) {
  const ref = useRef<HTMLElement>(null);
  const lastEmitted = useRef<string | null>(null);

  useLayoutEffect(() => {
    const el = ref.current;
    if (!el || !editable) return;
    if (value !== lastEmitted.current && readInline(el) !== value) {
      if (isFormatted(value)) el.innerHTML = inlineToHtml(value, true);
      else el.innerText = value;
    }
    lastEmitted.current = value;
  }, [value, editable]);

  if (!editable) {
    return <InlineText as={as} className={className} value={value} />;
  }

  const onKeyDown = (e: KeyboardEvent) => {
    if (plain && (e.ctrlKey || e.metaKey) && /^[biu]$/i.test(e.key)) e.preventDefault();
    if (e.key === "Enter" && !multiline) {
      e.preventDefault();
      (e.currentTarget as HTMLElement).blur();
    }
    if (e.key === "Escape") (e.currentTarget as HTMLElement).blur();
  };

  return createElement(as, {
    ref,
    className: `${className ?? ""} cr-editable`,
    contentEditable: true,
    suppressContentEditableWarning: true,
    spellCheck: true,
    "data-placeholder": placeholder,
    "data-rte": plain ? undefined : "inline",
    onKeyDown,
    onPaste: insertPlainText,
    onInput: (e: React.FormEvent<HTMLElement>) => {
      const v = readInline(e.currentTarget);
      lastEmitted.current = v;
      onChange?.(v);
    },
  });
}

interface RichTextProps {
  html: string;
  onChange?: (html: string) => void;
  editable: boolean;
  className?: string;
  placeholder?: string;
}

/** Texto rico editável. A barra de formatação flutuante é do editor e atua em [data-rte]. */
export function RichText({ html, onChange, editable, className, placeholder }: RichTextProps) {
  const ref = useRef<HTMLDivElement>(null);
  const lastEmitted = useRef<string | null>(null);

  useLayoutEffect(() => {
    const el = ref.current;
    if (!el || !editable) return;
    if (html !== lastEmitted.current) el.innerHTML = sanitizeHtml(html);
    lastEmitted.current = html;
  }, [html, editable]);

  if (!editable) {
    return <div className={`cr-rich ${className ?? ""}`} dangerouslySetInnerHTML={{ __html: sanitizeHtml(html) }} />;
  }

  return (
    <div
      ref={ref}
      className={`cr-rich cr-editable ${className ?? ""}`}
      contentEditable
      suppressContentEditableWarning
      data-rte="block"
      data-placeholder={placeholder}
      onFocus={() => document.execCommand("defaultParagraphSeparator", false, "p")}
      onPaste={(e) => {
        e.preventDefault();
        const rich = e.clipboardData.getData("text/html");
        const plain = e.clipboardData.getData("text/plain");
        if (rich) document.execCommand("insertHTML", false, sanitizeHtml(rich, { keepWeight: false }));
        else document.execCommand("insertText", false, plain);
      }}
      onInput={(e) => {
        const v = sanitizeHtml(e.currentTarget.innerHTML);
        lastEmitted.current = v;
        onChange?.(v);
      }}
    />
  );
}
