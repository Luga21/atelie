"use client";
/**
 * Gamificação do player na identidade Saipos.
 *
 * Quatro momentos, do mais discreto ao mais marcante:
 *   A. correct → aviso rápido com o Allen em miniatura, partículas e +nozes
 *   B. lesson  → banner "etapa concluída" com a bicicleta de tele-entrega avançando no progresso
 *   C. module  → cartão Mirtilo com o Allen, o Quadrinho e confetes moderados
 *   D. course  → tela própria (CourseCelebration) com fanfarra e confetes
 *
 * A camada (`GamificationLayer`) é sticky dentro do player: cobre a área visível tanto em
 * tela cheia quanto na moldura de celular do preview, sem usar position: fixed.
 */
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import { BrandImg, BrandMono, BRAND_LOOP_PATH, pick, SAIPOS_ASSETS, SAIPOS_COLORS as C, SAIPOS_VOICE } from "@/brand/saipos";
import { Confetti } from "./fx";
import { playSound } from "./sound";

export type Celebration =
  | { kind: "correct"; blockId: string; nuts: number }
  | { kind: "lesson"; nuts: number; fromPct: number; toPct: number }
  | { kind: "module"; moduleTitle: string; moduleNumber: number; nuts: number }
  | { kind: "course" };

export interface GamificationApi {
  enabled: boolean;
  soundOn: boolean;
  reducedMotion: boolean;
  toggleSound(): void;
  celebrate(c: Celebration): void;
}

const disabledApi: GamificationApi = { enabled: false, soundOn: false, reducedMotion: false, toggleSound: () => {}, celebrate: () => {} };
export const GamificationContext = createContext<GamificationApi>(disabledApi);
export const useGamification = () => useContext(GamificationContext);

const SOUND_KEY = "atelie:gx-sound";
const ROBOTO = "https://fonts.googleapis.com/css2?family=Roboto:wght@400;500;700&display=swap";

type Toast =
  | { id: number; kind: "correct"; title: string; nuts: number }
  | { id: number; kind: "lesson"; title: string; sub: string; nuts: number; fromPct: number; toPct: number };

type ModuleCard = { id: number; moduleTitle: string; moduleNumber: number; nuts: number };

function readSoundPref(fallback: boolean): boolean {
  try {
    const v = localStorage.getItem(SOUND_KEY);
    return v === null ? fallback : v === "on";
  } catch {
    return fallback;
  }
}

/** Estado e ações da gamificação para um player. */
export function useGamificationController(settings: { enabled: boolean; sound: boolean }) {
  const [soundOn, setSoundOn] = useState(() => (typeof window === "undefined" ? settings.sound : readSoundPref(settings.sound)));
  const [reducedMotion, setReduced] = useState(false);
  const [toast, setToast] = useState<Toast | null>(null);
  const [moduleCard, setModuleCard] = useState<ModuleCard | null>(null);
  const viewportRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const fxRef = useRef<Confetti | null>(null);
  const seq = useRef(0);
  const soundRef = useRef(soundOn);
  soundRef.current = soundOn;
  const reducedRef = useRef(reducedMotion);
  reducedRef.current = reducedMotion;

  useEffect(() => {
    if (!settings.enabled) return;
    const mq = window.matchMedia?.("(prefers-reduced-motion: reduce)");
    setReduced(!!mq?.matches);
    const onChange = (e: MediaQueryListEvent) => setReduced(e.matches);
    mq?.addEventListener?.("change", onChange);
    // Roboto é a tipografia de texto da marca (e a reserva da Iquost nos títulos).
    if (!document.querySelector(`link[href="${ROBOTO}"]`)) {
      const link = document.createElement("link");
      link.rel = "stylesheet";
      link.href = ROBOTO;
      document.head.appendChild(link);
    }
    return () => mq?.removeEventListener?.("change", onChange);
  }, [settings.enabled]);

  const fx = useCallback(() => {
    if (!canvasRef.current) return null;
    fxRef.current ??= new Confetti(canvasRef.current);
    return fxRef.current;
  }, []);
  useEffect(() => () => fxRef.current?.destroy(), []);

  /** Posição de um elemento relativa à área visível do player. */
  const pointOf = useCallback((el: Element | null): [number, number] | null => {
    const vp = viewportRef.current;
    if (!el || !vp) return null;
    const a = el.getBoundingClientRect();
    const b = vp.getBoundingClientRect();
    return [a.left - b.left + a.width / 2, a.top - b.top + a.height / 2];
  }, []);

  /** Noz voando do aviso até o contador da barra superior. */
  const flyNut = useCallback(() => {
    const vp = viewportRef.current;
    if (!vp || reducedRef.current) return;
    const from = pointOf(vp.querySelector(".gx-toast .gx-chip"));
    const to = pointOf(vp.closest(".cp")?.querySelector(".gx-counter") ?? null);
    if (!from || !to) return;
    const nut = document.createElement("span");
    nut.className = "gx-flying-nut";
    nut.style.setProperty("--gx-noz-mask", `url("${SAIPOS_ASSETS.noz}")`);
    nut.style.left = `${from[0]}px`;
    nut.style.top = `${from[1]}px`;
    vp.appendChild(nut);
    nut
      .animate(
        [{ transform: "translate(-50%,-50%) scale(1)" }, { transform: `translate(calc(-50% + ${to[0] - from[0]}px), calc(-50% + ${to[1] - from[1]}px)) scale(.7)` }],
        { duration: 750, easing: "cubic-bezier(.5,-.3,.3,1)" },
      )
      .finished.then(() => nut.remove(), () => nut.remove());
  }, [pointOf]);

  const celebrate = useCallback(
    (c: Celebration) => {
      if (!settings.enabled) return;
      const id = ++seq.current;
      const motion = !reducedRef.current;
      if (c.kind === "correct") {
        setToast({ id, kind: "correct", title: pick(SAIPOS_VOICE.correct, id), nuts: c.nuts });
        if (soundRef.current) playSound("correct");
        requestAnimationFrame(() => {
          const p = pointOf(document.querySelector(`[data-block-id="${c.blockId}"] .cr-feedback.is-correct`));
          if (p && motion) fx()?.burst(p[0], p[1] - 10, 22, { spread: 4.2, colors: [C.curacao, C.acafrao, C.curacao], size: 6, gravity: 0.05, life: 40, circlesOnly: true });
        });
        if (c.nuts > 0) setTimeout(flyNut, 550);
      } else if (c.kind === "lesson") {
        const line = pick(SAIPOS_VOICE.lesson, id);
        setToast({ id, kind: "lesson", title: line.title, sub: line.sub, nuts: c.nuts, fromPct: c.fromPct, toPct: c.toPct });
        if (soundRef.current) playSound("lesson");
        if (c.nuts > 0) setTimeout(flyNut, 900);
      } else if (c.kind === "module") {
        setToast(null);
        setModuleCard({ id, moduleTitle: c.moduleTitle, moduleNumber: c.moduleNumber, nuts: c.nuts });
        if (soundRef.current) playSound("module");
        if (motion)
          setTimeout(() => {
            const card = viewportRef.current?.querySelector(".gx-module");
            const r = card?.getBoundingClientRect();
            const vp = viewportRef.current?.getBoundingClientRect();
            if (!r || !vp) return;
            fx()?.burst(r.left - vp.left + r.width * 0.25, r.top - vp.top + 40, 40, { spread: 7 });
            fx()?.burst(r.left - vp.left + r.width * 0.8, r.top - vp.top + 40, 30, { spread: 6 });
          }, 250);
      } else if (c.kind === "course") {
        setToast(null);
        setModuleCard(null);
        if (soundRef.current) playSound("course");
        if (motion)
          setTimeout(() => {
            const p = pointOf(document.querySelector(".gx-final-allen"));
            const f = fx();
            if (p) f?.burst(p[0], p[1], 90, { spread: 11, size: 10, life: 110 });
            setTimeout(() => f?.rain(70), 450);
            setTimeout(() => f?.rain(50), 1350);
          }, 350);
      }
    },
    [settings.enabled, fx, flyNut, pointOf],
  );

  // O aviso some sozinho.
  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast((cur) => (cur?.id === toast.id ? null : cur)), toast.kind === "correct" ? 2600 : 3400);
    return () => clearTimeout(t);
  }, [toast]);

  const toggleSound = useCallback(() => {
    setSoundOn((on) => {
      try {
        localStorage.setItem(SOUND_KEY, on ? "off" : "on");
      } catch {
        /* preferência só nesta sessão */
      }
      return !on;
    });
  }, []);

  const api = useMemo<GamificationApi>(
    () => ({ enabled: settings.enabled, soundOn, reducedMotion, toggleSound, celebrate }),
    [settings.enabled, soundOn, reducedMotion, toggleSound, celebrate],
  );

  const layer = settings.enabled ? (
    <GamificationLayer
      viewportRef={viewportRef}
      canvasRef={canvasRef}
      toast={toast}
      moduleCard={moduleCard}
      reducedMotion={reducedMotion}
      onCloseModule={() => setModuleCard(null)}
    />
  ) : null;

  return { api, layer };
}

/* ------------------------------------------------------------------ Camada */
function GamificationLayer({ viewportRef, canvasRef, toast, moduleCard, reducedMotion, onCloseModule }: {
  viewportRef: React.RefObject<HTMLDivElement | null>;
  canvasRef: React.RefObject<HTMLCanvasElement | null>;
  toast: Toast | null;
  moduleCard: ModuleCard | null;
  reducedMotion: boolean;
  onCloseModule: () => void;
}) {
  return (
    <div className={`gx-layer ${reducedMotion ? "gx-reduced" : ""}`}>
      <div className="gx-viewport" ref={viewportRef}>
        <canvas className="gx-canvas" ref={canvasRef} aria-hidden />
        <div className="gx-live" aria-live="polite">
          {toast && (toast.kind === "correct" ? <CorrectToast key={toast.id} t={toast} /> : <LessonToast key={toast.id} t={toast} />)}
        </div>
        {moduleCard && <ModuleCelebration key={moduleCard.id} card={moduleCard} onClose={onCloseModule} />}
      </div>
    </div>
  );
}

function NutChip({ n }: { n: number }) {
  return (
    <span className="gx-chip" aria-label={`Mais ${n} ${n === 1 ? "noz" : "nozes"}`}>
      <BrandMono name="noz" color={C.acafrao} className="gx-chip-nut" />+{n}
    </span>
  );
}

function CorrectToast({ t }: { t: Extract<Toast, { kind: "correct" }> }) {
  return (
    <div className="gx-toast is-correct" role="status">
      <span className="gx-allen-mini"><BrandImg name="allen" /></span>
      <span className="gx-toast-text"><b>{t.title}</b></span>
      {t.nuts > 0 && <NutChip n={t.nuts} />}
    </div>
  );
}

function LessonToast({ t }: { t: Extract<Toast, { kind: "lesson" }> }) {
  const [pct, setPct] = useState(t.fromPct);
  useEffect(() => {
    const r = requestAnimationFrame(() => requestAnimationFrame(() => setPct(t.toPct)));
    return () => cancelAnimationFrame(r);
  }, [t.toPct]);
  return (
    <div className="gx-toast is-lesson" role="status">
      <span className="gx-badge" aria-hidden>
        <svg width="22" height="22" viewBox="0 0 24 24"><path d="M5 12.5l4.5 4.5L19 7.5" /></svg>
      </span>
      <span className="gx-toast-text">
        <b>{t.title}</b>
        <span>{t.sub}</span>
        <span className="gx-track" aria-label={`Progresso do treinamento: ${t.toPct}%`}>
          <span className="gx-fill" style={{ width: `${pct}%` }} />
          <BrandImg name="tele" className="gx-bike" style={{ left: `${pct}%` }} />
        </span>
      </span>
      {t.nuts > 0 && <NutChip n={t.nuts} />}
    </div>
  );
}

function ModuleCelebration({ card, onClose }: { card: ModuleCard; onClose: () => void }) {
  const btn = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    btn.current?.focus({ preventScroll: true });
    const esc = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    document.addEventListener("keydown", esc);
    return () => document.removeEventListener("keydown", esc);
  }, [onClose]);
  return (
    <div className="gx-backdrop" onClick={onClose}>
      <div className="gx-module" role="dialog" aria-modal="true" aria-labelledby="gx-module-title" onClick={(e) => e.stopPropagation()}>
        <span className="gx-tab">Módulo {card.moduleNumber} concluído</span>
        <span className="gx-allen-circle is-curacao"><BrandImg name="allen" alt="Allen, mascote da Saipos" /></span>
        <div className="gx-module-text">
          <h2 id="gx-module-title" className="gx-title">{SAIPOS_VOICE.module.title}</h2>
          <p>{SAIPOS_VOICE.module.sub} <b className="gx-module-name">{card.moduleTitle}</b></p>
          {card.nuts > 0 && <p className="gx-module-nuts"><BrandMono name="noz" color={C.acafrao} className="gx-chip-nut" /> +{card.nuts} nozes</p>}
          <button ref={btn} type="button" className="gx-btn is-light" onClick={onClose}>Continuar →</button>
        </div>
        <span className="gx-frame" aria-hidden><BrandMono name="quadrinho" color={C.chantilly} className="gx-frame-art" /></span>
        <svg className="gx-loop gx-draw" viewBox="0 0 560 240" preserveAspectRatio="none" aria-hidden>
          <path d={BRAND_LOOP_PATH} stroke={C.acafrao} strokeWidth="22" pathLength={1} />
        </svg>
      </div>
    </div>
  );
}

/** Contador de nozes da barra superior do player. */
export function NutsCounter({ value }: { value: number }) {
  const ref = useRef<HTMLSpanElement>(null);
  const prev = useRef(value);
  useEffect(() => {
    if (value !== prev.current && ref.current) {
      ref.current.classList.remove("is-bump");
      void ref.current.offsetWidth;
      ref.current.classList.add("is-bump");
    }
    prev.current = value;
  }, [value]);
  return (
    <span ref={ref} className="gx-counter" title="Nozes conquistadas" aria-label={`${value} nozes conquistadas`}>
      <BrandMono name="noz" color={C.acafrao} className="gx-chip-nut" />
      {value}
    </span>
  );
}

export function SoundToggle() {
  const gx = useGamification();
  if (!gx.enabled) return null;
  return (
    <button type="button" className="cp-icon-btn gx-sound" onClick={gx.toggleSound} aria-pressed={gx.soundOn} aria-label={gx.soundOn ? "Desligar sons" : "Ligar sons"} title={gx.soundOn ? "Desligar sons" : "Ligar sons"}>
      {gx.soundOn ? (
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M4 9v6h4l5 4V5L8 9z" /><path d="M16 9a4 4 0 0 1 0 6M18.5 6.5a7.5 7.5 0 0 1 0 11" /></svg>
      ) : (
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M4 9v6h4l5 4V5L8 9z" /><path d="m17 9 5 5m0-5-5 5" /></svg>
      )}
    </button>
  );
}
