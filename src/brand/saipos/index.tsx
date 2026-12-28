/**
 * Identidade Saipos (Brandbook 2026) aplicada à experiência de aprendizagem.
 * Usada pela gamificação do player; o editor do Saipos Kitchen mantém a própria identidade.
 */
import type { CSSProperties } from "react";
import { SAIPOS_ASSETS, type SaiposAsset } from "./assets.generated";

export { SAIPOS_ASSETS, type SaiposAsset };

/** Paleta oficial (p. 23). Chantilly usa o HEX do manual (#FAF5EB); o RGB impresso lá está incorreto. */
export const SAIPOS_COLORS = {
  mirtilo: "#280E5A",
  curacao: "#286EFF",
  vanilla: "#F0EBE2",
  acafrao: "#FFB81C",
  avela: "#DC6B2F",
  tangerina: "#FF4B1E",
  marsala: "#5A190F",
  chantilly: "#FAF5EB",
} as const;

/** Cores dos confetes: só as combinações permitidas sobre Mirtilo e Chantilly (p. 24). */
export const CONFETTI_COLORS = [SAIPOS_COLORS.curacao, SAIPOS_COLORS.acafrao, SAIPOS_COLORS.tangerina, SAIPOS_COLORS.avela, SAIPOS_COLORS.chantilly];

/** Tom de voz (p. 32–36): curto, direto, humano, positivo sem exagero. */
export const SAIPOS_VOICE = {
  correct: ["Boa! Você acertou.", "Mandou bem!", "É isso aí! Continue avançando."],
  lesson: [
    { title: "Mais uma etapa concluída!", sub: "Você está no caminho certo." },
    { title: "Etapa concluída.", sub: "Seguindo no ritmo certo." },
  ],
  module: { title: "Muito bem! Mais um módulo concluído.", sub: "Seu conhecimento está avançando." },
  course: {
    title: "Você chegou lá!",
    highlight: "Treinamento concluído.",
    subs: ["Uma jornada concluída. Hora de colocar em prática!", "Mais conhecimento, mais possibilidades."],
  },
} as const;

export function pick<T>(list: readonly T[], seed: number): T {
  return list[Math.abs(seed) % list.length];
}

/** Ilustração com as cores originais (multicolor), isolada em <img>. */
export function BrandImg({ name, alt = "", className, style }: { name: SaiposAsset; alt?: string; className?: string; style?: CSSProperties }) {
  return <img src={SAIPOS_ASSETS[name]} alt={alt} className={className} style={style} draggable={false} />;
}

/**
 * Ilustração de cor única recolorida via máscara (o Brandbook recolore assim na p. 30).
 * O arquivo original não é alterado. Use só com silhuetas de uma cor.
 */
export function BrandMono({ name, color, className, style, label }: {
  name: SaiposAsset;
  color: string;
  className?: string;
  style?: CSSProperties;
  label?: string;
}) {
  const url = `url("${SAIPOS_ASSETS[name]}")`;
  return (
    <i
      className={className}
      role={label ? "img" : undefined}
      aria-label={label}
      aria-hidden={label ? undefined : true}
      style={{
        display: "block",
        background: color,
        WebkitMaskImage: url,
        maskImage: url,
        WebkitMaskRepeat: "no-repeat",
        maskRepeat: "no-repeat",
        WebkitMaskPosition: "center",
        maskPosition: "center",
        WebkitMaskSize: "contain",
        maskSize: "contain",
        ...style,
      }}
    />
  );
}

/**
 * Elemento gráfico da marca (linha com laço, p. 25–26), redesenhado como traço vetorial.
 * Substituir pelo arquivo oficial quando disponível.
 */
export const BRAND_LOOP_PATH =
  "M0 200 C 140 230, 220 120, 190 70 C 162 20, 90 50, 118 100 C 146 150, 300 160, 380 100 C 430 62, 470 40, 560 40";
