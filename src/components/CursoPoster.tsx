"use client";
import { useEffect, useState } from "react";
import { signedUrl } from "@/lib/supabase";
import { toneOf } from "./Cover";
import { CURSO_STATUS, progresso, type Curso } from "@/lib/cursos";

/** Cartaz do curso, em pé: moldura e sol dourados na cor de "encadernação" do título. */
export function CursoPoster({ curso }: { curso: Curso }) {
  const pct = progresso(curso);
  const [src, setSrc] = useState(curso.cover ?? null);
  useEffect(() => {
    if (curso.cover_path) signedUrl("covers", curso.cover_path).then(setSrc);
    else setSrc(curso.cover ?? null);
  }, [curso.cover, curso.cover_path]);
  return (
    <div style={{ backgroundColor: toneOf(curso.title) }}
      className="relative aspect-[2/3] overflow-hidden rounded-xl text-white shadow-md">
      {src ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={src} alt="" className="absolute inset-0 h-full w-full object-cover" />
      ) : (
      <>
      {/* sol, pirâmide e rolo: o mesmo vocabulário dos enfeites do Papiro */}
      <svg viewBox="0 0 100 150" className="absolute inset-0 h-full w-full" aria-hidden="true">
        <g stroke="#f0cd7a" fill="none" strokeWidth=".7" opacity=".55">
          <circle cx="50" cy="42" r="15" />
          {Array.from({ length: 16 }, (_, i) => <path key={i} d="M50 22v-6" transform={`rotate(${i * 22.5} 50 42)`} />)}
          <path d="M18 76 50 40l32 36z M50 40v36" />
        </g>
        <circle cx="50" cy="42" r="6" fill="#f0cd7a" opacity=".8" />
      </svg>
      </>
      )}
      <div className="absolute inset-0 bg-gradient-to-b from-transparent via-black/30 to-black/85" />
      <div className="absolute inset-1.5 rounded-lg border border-[#f0cd7a]/45" />
      <span className="absolute right-3 top-3 rounded-full bg-black/55 px-2.5 py-0.5 text-[11px] font-bold uppercase tracking-wide text-[#f0cd7a]">
        {CURSO_STATUS[curso.status]}
      </span>
      <div className="absolute inset-x-0 bottom-0 p-4 text-center">
        <p className="font-serif text-lg sm:text-2xl font-bold leading-tight line-clamp-4">{curso.title}</p>
        <p className="mt-2 truncate text-xs uppercase tracking-widest text-[#f0cd7a]">{curso.provider || "Plataforma não informada"}</p>
        <div className="mt-3 h-1 rounded bg-white/25" role="progressbar" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100} aria-label={`Progresso de ${curso.title}`}>
          <div className="h-full rounded bg-[#f0cd7a]" style={{ width: `${pct}%` }} />
        </div>
        <p className="mt-1.5 text-xs text-white/80">{curso.lessons_total ? `${curso.lessons_done} de ${curso.lessons_total} aulas` : `${pct}%`}</p>
      </div>
    </div>
  );
}