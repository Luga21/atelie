/**
 * Efeitos sonoros sintetizados com Web Audio: sem arquivos de áudio, sem licenças, leves,
 * e funcionam offline e nos pacotes exportados (HTML/SCORM).
 * Quatro intensidades, do acerto (curto) à conclusão do treinamento (mais completo).
 */
export type SoundName = "correct" | "lesson" | "module" | "course";

let ctx: AudioContext | null = null;

function audio(): AudioContext | null {
  if (typeof window === "undefined") return null;
  const Ctor = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!Ctor) return null;
  ctx ??= new Ctor();
  if (ctx.state === "suspended") ctx.resume().catch(() => undefined);
  return ctx;
}

function tone(ac: AudioContext, freq: number, at: number, dur: number, opts: { type?: OscillatorType; gain?: number } = {}) {
  const o = ac.createOscillator();
  const g = ac.createGain();
  const t0 = ac.currentTime + at;
  o.type = opts.type ?? "sine";
  o.frequency.setValueAtTime(freq, t0);
  g.gain.setValueAtTime(0, t0);
  g.gain.linearRampToValueAtTime(opts.gain ?? 0.14, t0 + 0.012);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  o.connect(g).connect(ac.destination);
  o.start(t0);
  o.stop(t0 + dur + 0.05);
}

const NOTES = { G4: 392, C5: 523.25, E5: 659.25, G5: 783.99, B5: 987.77, C6: 1046.5, E6: 1318.5, G6: 1567.98, C4: 130.81 * 2 };

const PATTERNS: Record<SoundName, (ac: AudioContext) => void> = {
  correct: (ac) => {
    tone(ac, NOTES.E5, 0, 0.18, { type: "triangle" });
    tone(ac, NOTES.B5, 0.09, 0.28, { type: "triangle" });
  },
  lesson: (ac) => [NOTES.C5, NOTES.E5, NOTES.G5].forEach((f, i) => tone(ac, f, i * 0.08, 0.3, { type: "triangle", gain: 0.12 })),
  module: (ac) => {
    [NOTES.G4, NOTES.C5, NOTES.E5, NOTES.G5].forEach((f, i) => tone(ac, f, i * 0.09, 0.42, { type: "triangle", gain: 0.13 }));
    tone(ac, NOTES.G6, 0.42, 0.6, { gain: 0.045 });
  },
  course: (ac) => {
    tone(ac, NOTES.C4 / 2, 0, 1.6, { gain: 0.06 });
    [NOTES.C5, NOTES.E5, NOTES.G5, NOTES.C6].forEach((f, i) => tone(ac, f, i * 0.12, 0.5, { type: "triangle", gain: 0.13 }));
    tone(ac, NOTES.E6, 0.55, 0.9, { gain: 0.06 });
    tone(ac, NOTES.C6, 0.55, 1.1, { type: "triangle", gain: 0.09 });
  },
};

export function playSound(name: SoundName) {
  try {
    const ac = audio();
    if (ac) PATTERNS[name](ac);
  } catch {
    /* áudio indisponível: a experiência visual continua */
  }
}
