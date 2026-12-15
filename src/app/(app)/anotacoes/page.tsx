"use client";
import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { ItemAnotacao } from "@/components/ItemAnotacao";
import { carregarCursos, type Anotacao, type Curso } from "@/lib/cursos";

export default function Anotacoes() {
  const [courses, setCourses] = useState<Curso[]>([]);
  const [notes, setNotes] = useState<Anotacao[]>([]);
  const [course, setCourse] = useState("");
  const [q, setQ] = useState("");
  const [loading, setLoading] = useState(true);
  const [err, setErr] = useState("");

  const load = useCallback(async () => {
    try {
      const data = await carregarCursos();
      setCourses(data.courses); setNotes(data.notes); setErr("");
    } catch (e) { setErr(e instanceof Error ? e.message : "Não consegui carregar as anotações."); }
    setLoading(false);
  }, []);
  useEffect(() => { load(); }, [load]);

  const title = (id: string) => courses.find((c) => c.id === id)?.title ?? "";
  const shown = notes.filter((n) => (!course || n.course_id === course) && `${n.lesson} ${n.body}`.toLowerCase().includes(q.toLowerCase()));

  return (
    <div>
      <h1 className="font-serif text-4xl">Anotações</h1>
      <p className="text-tinta-2">Tudo o que você anotou nos seus cursos.</p>
      {err && <p role="alert" className="mt-2 text-argila font-semibold">{err}</p>}
      <div className="mt-4 flex flex-wrap gap-2">
        <label className="sr-only" htmlFor="ab">Buscar nas anotações</label>
        <input id="ab" type="search" className="field max-w-xs" placeholder="Buscar nas anotações" value={q} onChange={(e) => setQ(e.target.value)} />
        <label className="sr-only" htmlFor="ac">Curso</label>
        <select id="ac" className="field max-w-xs" value={course} onChange={(e) => setCourse(e.target.value)}>
          <option value="">Todos os cursos</option>
          {courses.map((c) => <option key={c.id} value={c.id}>{c.title}</option>)}
        </select>
      </div>
      {loading ? <p className="mt-6" role="status">Carregando…</p> : shown.length === 0 ? (
        <p className="mt-6 text-tinta-2">
          {notes.length ? "Nenhuma anotação com esse filtro." : <>Nenhuma anotação ainda. Abra um curso no <Link href="/cursos" className="underline">Hub de Aprendizagem</Link> e anote por lá.</>}
        </p>
      ) : (
        <ul className="mt-4 space-y-3">{shown.map((n) => <ItemAnotacao key={n.id} note={n} course={title(n.course_id)} onChange={load} />)}</ul>
      )}
    </div>
  );
}