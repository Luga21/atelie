"use client";
import { useEffect, useRef } from "react";
import { BrandImg, BrandMono, BRAND_LOOP_PATH, pick, SAIPOS_COLORS as C, SAIPOS_VOICE } from "@/brand/saipos";
import type { Course } from "@/core/model/types";
import type { CourseOutcome, ProgressState } from "../progress";
import { useGamification } from "./Gamification";

/** D. Conclusão do treinamento: a maior celebração, com o Allen como protagonista. */
export function CourseCelebration({ course, state, outcome, nuts, onRestart, onReview }: {
  course: Course;
  state: ProgressState;
  outcome: CourseOutcome;
  nuts: number;
  onRestart: () => void;
  onReview: () => void;
}) {
  const gx = useGamification();
  const played = useRef(false);
  const titleRef = useRef<HTMLHeadingElement>(null);

  useEffect(() => {
    titleRef.current?.focus({ preventScroll: true });
    if (played.current || !outcome.completed) return;
    played.current = true;
    gx.celebrate({ kind: "course" });
  }, [gx, outcome.completed]);

  const lessons = course.modules.reduce((n, m) => n + m.lessons.length, 0);
  const doneLessons = state.completedLessons.filter((id) => course.modules.some((m) => m.lessons.some((l) => l.id === id))).length;
  const doneModules = course.modules.filter((m) => m.lessons.length && m.lessons.every((l) => state.completedLessons.includes(l.id))).length;
  const answered = Object.values(state.activities).filter((a) => a.attempts > 0).length;
  const pct = lessons ? Math.round((doneLessons / lessons) * 100) : 0;
  const sub = pick(SAIPOS_VOICE.course.subs, course.title.length);

  return (
    <section className="gx-final" aria-labelledby="gx-final-title">
      <svg className="gx-final-loop gx-draw" viewBox="0 0 560 240" aria-hidden>
        <path d={BRAND_LOOP_PATH} stroke={C.curacao} strokeWidth="30" opacity=".55" pathLength={1} />
      </svg>
      <div className="gx-final-inner">
        <div className="gx-final-allen">
          <svg className="gx-ring" viewBox="0 0 380 380" aria-hidden>
            <circle className="gx-ring-bg" cx="190" cy="190" r="175" />
            <circle className="gx-ring-val" cx="190" cy="190" r="175" pathLength={1} style={{ ["--to" as string]: 1 - pct / 100 }} />
          </svg>
          <span className="gx-allen-circle is-acafrao"><BrandImg name="allen" alt="Allen, mascote da Saipos, comemorando" /></span>
          <span className="gx-pct">{pct}%</span>
          <span className="gx-medal" style={{ left: "-12%", top: "18%", width: 84, height: 84 }}><BrandImg name="mao01" /></span>
          <span className="gx-medal" style={{ right: "-5%", top: "2%" }}><BrandMono name="noz" color={C.curacao} /></span>
          <span className="gx-medal" style={{ left: "-3%", bottom: "-2%", width: 62, height: 62 }}><BrandMono name="chef" color={C.mirtilo} /></span>
        </div>

        <div className="gx-final-text">
          <span className="gx-pill">{course.title}</span>
          <h1 ref={titleRef} tabIndex={-1} id="gx-final-title" className="gx-title">
            {outcome.completed ? (
              <>{SAIPOS_VOICE.course.title} <em>{SAIPOS_VOICE.course.highlight}</em></>
            ) : (
              <>Você chegou ao fim. <em>Faltam algumas aulas.</em></>
            )}
          </h1>
          <p className="gx-final-sub">{outcome.completed ? sub : "Revise as aulas pendentes pelo menu para concluir o treinamento."}</p>

          <div className="gx-receipt">
            <div className="gx-receipt-head"><BrandImg name="notinha" className="gx-receipt-icon" /><b>Sua jornada</b></div>
            <dl>
              <dt>Módulos</dt><dd>{doneModules} de {course.modules.length}</dd>
              <dt>Aulas</dt><dd>{doneLessons} de {lessons}</dd>
              <dt>Atividades respondidas</dt><dd>{answered}</dd>
              {outcome.maxScore > 0 && (<><dt>Aproveitamento</dt><dd>{Math.round((outcome.scaled ?? 0) * 100)}%</dd></>)}
              <dt className="is-total">Nozes conquistadas</dt><dd className="is-total">{nuts}</dd>
            </dl>
          </div>

          <div className="gx-final-actions">
            <button type="button" className="gx-btn is-primary" onClick={onReview}>Revisar conteúdo</button>
            <button type="button" className="gx-btn is-ghost" onClick={onRestart}>Recomeçar</button>
          </div>
        </div>
      </div>
    </section>
  );
}
