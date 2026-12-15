"use client";
import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { CursoForm } from "@/components/CursoForm";
import { CursoPoster } from "@/components/CursoPoster";
import { CursoCapa } from "@/components/CursoCapa";
import { aulasAlcancadas } from "@/lib/progresso";
import { isDemo } from "@/lib/demo";
import { carregarCursos, CURSO_STATUS, type Anotacao, type Curso, type CursoStatus } from "@/lib/cursos";

export default function Hub() {
  const [courses, setCourses] = useState<Curso[]>([]);
  const [notes, setNotes] = useState<Anotacao[]>([]);
  const [filter, setFilter] = useState<CursoStatus | "todos">("todos");
  const [q, setQ] = useState("");
  const [adding, setAdding] = useState(false);
  const [loading, setLoading] = useState(true);
  const [err, setErr] = useState("");

  const load = useCallback(async () => {
    try {
      const data = await carregarCursos();
      setCourses(data.courses); setNotes(data.notes); setErr("");
    } catch (e) { setErr(e instanceof Error ? e.message : "Não consegui carregar os cursos."); }
    setLoading(false);
  }, []);
  useEffect(() => { load(); }, [load]);

  const shown = courses.filter((c) => (filter === "todos" || c.status === filter) && `${c.title} ${c.provider}`.toLowerCase().includes(q.toLowerCase()));
  const count = (s: CursoStatus) => courses.filter((c) => c.status === s).length;

  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="font-serif text-4xl">Hub de Aprendizagem</h1>
        <button className="btn" onClick={() => setAdding(true)}>+ Novo curso</button>
      </div>
      {isDemo() && <p className="mt-1 text-sm text-tinta-2">Seus cursos e anotações ficam salvos só neste navegador.</p>}
      {err && <p role="alert" className="mt-2 text-argila font-semibold">{err}</p>}

      {adding && <div className="mt-4"><CursoForm onCancel={() => setAdding(false)} onDone={() => { setAdding(false); load(); }} /></div>}

      <ul className="grid grid-cols-3 gap-3 mt-4" aria-label="Resumo">
        {[["Em andamento", count("fazendo")], ["Concluídos", count("concluido")], ["Anotações", notes.length]].map(([label, value]) => (
          <li key={label} className="card kpi !p-3"><p className="kpi-label">{label}</p><p className="kpi-value">{value}</p></li>
        ))}
      </ul>

      <div className="mt-4 flex flex-wrap gap-2 items-center">
        <label htmlFor="bc" className="sr-only">Buscar curso</label>
        <input id="bc" type="search" className="field max-w-xs" placeholder="Buscar curso ou plataforma" value={q} onChange={(e) => setQ(e.target.value)} />
        <div role="group" aria-label="Filtrar por situação" className="flex flex-wrap gap-2">
          {(["todos", "quero", "fazendo", "concluido"] as const).map((s) => (
            <button key={s} aria-pressed={filter === s} onClick={() => setFilter(s)} className={`btn ${filter === s ? "" : "sec"}`}>{s === "todos" ? "Todos" : CURSO_STATUS[s]}</button>
          ))}
        </div>
      </div>

      {loading ? <p className="mt-6" role="status">Carregando…</p> : shown.length === 0 ? (
        <p className="mt-6 text-tinta-2">{courses.length ? "Nenhum curso com esse filtro." : "Nenhum curso aqui ainda. Cadastre o primeiro em “Novo curso”."}</p>
      ) : (
        <ul className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-5 lg:grid-cols-4">
          {shown.map((c) => {
            const total = notes.filter((n) => n.course_id === c.id).length;
            return (
              <li key={c.id}>
                <CursoCapa curso={c} onChange={load}>
                <Link href={`/cursos/${c.id}`} className="block rounded-xl"
                  aria-label={`Abrir ${c.title}, ${CURSO_STATUS[c.status]}, ${total} ${total === 1 ? "anotação" : "anotações"}`}>
                  <CursoPoster curso={{ ...c, lessons_done: aulasAlcancadas(c, notes.filter((n) => n.course_id === c.id)) }} />
                </Link>
                </CursoCapa>
                {c.url && /^https?:\/\//i.test(c.url) && (
                  <a className="btn sec mt-2 block w-full text-center" href={c.url} target="_blank" rel="noopener noreferrer" aria-label={`Ir para o site do curso ${c.title}`}>Ir para o curso ↗</a>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}