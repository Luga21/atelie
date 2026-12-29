import { inlineToText } from "@/core/richtext/inline";
import type { MediaRef } from "@/core/model/types";
import { uid } from "@/core/model/ids";
import type { BlockDefinition } from "../../engine/definition";

/* ------------------------------------------------------ Cenário ramificado */
/**
 * Referências internas (choice.target → scene.id) ficam restritas ao próprio bloco.
 * Duplicar o bloco preserva os ids internos (só o id do bloco muda), então elas continuam válidas.
 */
export const END = "__end__";
export interface ScenarioChoice { id: string; text: string; feedback: string; target: string }
export interface ScenarioScene {
  id: string;
  title: string;
  html: string;
  media: MediaRef | null;
  choices: ScenarioChoice[];
  /** Cenas sem escolhas são finais; o desfecho define a mensagem e a pontuação. */
  outcome: "success" | "neutral" | "failure";
}
export interface ScenarioContent { title: string; intro: string; startSceneId: string; scenes: ScenarioScene[] }
export interface ScenarioSettings { showFeedback: boolean; points: number; allowRestart: boolean }

export function createScene(title: string, outcome: ScenarioScene["outcome"] = "neutral"): ScenarioScene {
  return { id: uid("sc"), title, html: "<p>Descreva a situação.</p>", media: null, choices: [], outcome };
}

/** Verificações estruturais do cenário (painel do editor e relatório de importação). */
export function scenarioIssues(c: ScenarioContent): string[] {
  const issues: string[] = [];
  const ids = new Set(c.scenes.map((s) => s.id));
  if (!ids.has(c.startSceneId)) issues.push("Defina a cena inicial.");
  const reachable = new Set<string>();
  const walk = (id: string) => {
    if (reachable.has(id) || !ids.has(id)) return;
    reachable.add(id);
    c.scenes.find((s) => s.id === id)?.choices.forEach((ch) => walk(ch.target));
  };
  walk(c.startSceneId);
  const orphan = c.scenes.filter((s) => !reachable.has(s.id));
  if (orphan.length) issues.push(`Cenas sem caminho a partir do início: ${orphan.map((s) => inlineToText(s.title)).join(", ")}.`);
  if (!c.scenes.some((s) => s.choices.length === 0 && reachable.has(s.id))) {
    const endsByChoice = c.scenes.some((s) => s.choices.some((ch) => ch.target === END || !ids.has(ch.target)));
    if (!endsByChoice) issues.push("Nenhum caminho leva a um final.");
  }
  if (!c.scenes.some((s) => s.choices.length === 0 && s.outcome === "success")) issues.push("Não há desfecho positivo: o aluno nunca pontuará.");
  return issues;
}

const OUTCOMES = new Set(["success", "neutral", "failure"]);

export const scenarioBlock: BlockDefinition<ScenarioContent, ScenarioSettings> = {
  type: "scenario",
  version: 1,
  category: "experience",
  name: "Cenário ramificado",
  description: "Situação-problema com escolhas que levam a caminhos e desfechos diferentes.",
  keywords: ["cenário", "ramificado", "simulação", "situação-problema", "decisão", "escolhas", "desafio"],
  create: () => {
    const start = createScene("Um cliente insatisfeito liga");
    const good = createScene("O cliente se acalma", "success");
    const bad = createScene("O cliente pede para falar com o gerente", "failure");
    start.html = "<p>O cliente relata que o pedido chegou errado e está irritado. O que você faz?</p>";
    good.html = "<p>Você ouviu com atenção, reconheceu o problema e propôs uma solução. O cliente agradece.</p>";
    bad.html = "<p>O cliente sentiu que não foi ouvido e a situação escalou.</p>";
    start.choices = [
      { id: uid("ch"), text: "Ouço com atenção e peço desculpas pelo transtorno", feedback: "Empatia primeiro reduz a tensão.", target: good.id },
      { id: uid("ch"), text: "Explico que o erro foi da transportadora", feedback: "Transferir a culpa aumenta a frustração.", target: bad.id },
    ];
    return {
      content: { title: "Situação-problema", intro: "Tome decisões e veja as consequências.", startSceneId: start.id, scenes: [start, good, bad] },
      settings: { showFeedback: true, points: 1, allowRestart: true },
    };
  },
  scoring: { maxScore: (d) => d.settings.points },
  // JSON externo: desfecho inválido vira "neutral", destino inexistente encerra o cenário,
  // e sem cena inicial válida começa pela primeira cena.
  repair: (d) => {
    const ids = new Set(d.content.scenes.map((s) => s.id));
    for (const s of d.content.scenes) {
      if (!OUTCOMES.has(s.outcome)) s.outcome = "neutral";
      for (const ch of s.choices) if (!ids.has(ch.target)) ch.target = END;
    }
    if (!ids.has(d.content.startSceneId) && d.content.scenes[0]) d.content.startSceneId = d.content.scenes[0].id;
    return d;
  },
  validate: ({ content }) => scenarioIssues(content).map((s) => s.replace(/\.$/, "").replace(/^./, (c) => c.toLowerCase())),
};

/* ------------------------------------------------ Etapa com desbloqueio */
export interface GateContent { label: string; lockedMessage: string }
export interface GateSettings { requireActivities: boolean }
export const gateBlock: BlockDefinition<GateContent, GateSettings> = {
  type: "gate",
  version: 1,
  category: "experience",
  name: "Etapa com desbloqueio",
  description: "Oculta o restante da aula até o aluno continuar ou concluir as atividades acima.",
  keywords: ["continuar", "desbloqueio", "bloqueio", "etapas", "progressão", "gamificação"],
  create: () => ({
    content: { label: "Continuar", lockedMessage: "Conclua as atividades acima para continuar." },
    settings: { requireActivities: true },
    style: { padding: "s" },
  }),
};

/* --------------------------------------------- Feedback de desempenho */
export interface PerformanceContent { title: string; high: string; medium: string; low: string; empty: string }
export interface PerformanceSettings { scope: "lesson" | "course"; highThreshold: number; lowThreshold: number }
export const performanceBlock: BlockDefinition<PerformanceContent, PerformanceSettings> = {
  type: "performance",
  version: 1,
  category: "experience",
  name: "Feedback de desempenho",
  description: "Mostra ao aluno a pontuação das atividades, com mensagem por faixa de resultado.",
  keywords: ["desempenho", "resultado", "pontuação", "placar", "feedback", "gamificação"],
  create: () => ({
    content: {
      title: "Seu desempenho",
      high: "Excelente! Você domina este conteúdo.",
      medium: "Bom trabalho! Revise os pontos em que teve dúvida.",
      low: "Vale a pena revisar o conteúdo e tentar novamente.",
      empty: "Responda às atividades para ver seu desempenho.",
    },
    settings: { scope: "lesson", highThreshold: 80, lowThreshold: 50 },
  }),
};
