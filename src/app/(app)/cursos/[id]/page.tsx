"use client";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { CursoForm } from "@/components/CursoForm";
import { ItemAnotacao } from "@/components/ItemAnotacao";
import { CursoPoster } from "@/components/CursoPoster";
import { resize } from "@/components/CoverPicker";
import { carregarCursos, CURSO_STATUS, excluirCurso, progresso, salvarAnotacao, salvarCapaCurso, salvarCurso, type Anotacao, type Curso } from "@/lib/cursos";

export default function PaginaCurso() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const [course, setCourse] = useState<Curso | null | undefined>(undefined);
  const [notes, setNotes] = useState<Anotacao[]>([]);
  const [lesson, setLesson] = useState("");
  const [body, setBody] = useState("");
  const [editing, setEditing] = useState(false);
  const [err, setErr] = useState("");

  const load = useCallback(async () => {
    try {
      const data = await carregarCursos();
      setCourse(data.courses.find((c) => c.id === id) ?? null);
      setNotes(data.notes.filter((n) => n.course_id === id));
    } catch (e) { setErr(e instanceof Error ? e.message : "Não consegui abrir o curso."); setCourse(null); }
  }, [id]);
  useEffect(() => { load(); }, [load]);

  async function run(task: () => Promise<void>) {
    try { await task(); setErr(""); await load(); return true; }
    catch (e) { setErr(e instanceof Error ? e.message : "Algo deu errado."); return false; }
  }

  if (course === undefined) return <p role="status">Carregando…</p>;
  if (!course) return <p>{err || "Curso não encontrado."} <Link href="/cursos" className="underline">Voltar ao Hub</Link></p>;
  const pct = progresso(course);
  const step = (delta: number) => run(() => {
    const done = Math.max(0, Math.min(course.lessons_total, course.lessons_done + delta));
    const { id: _id, created_at: _c, ...rest } = course;
    return salvarCurso({ ...rest, lessons_done: done, status: done >= course.lessons_total ? "concluido" : done > 0 ? "fazendo" : course.status }, course.id);
  });

  async function add(e: React.FormEvent) {
    e.preventDefault();
    if (!body.trim()) return;
    if (await run(() => salvarAnotacao({ course_id: id, lesson: lesson.trim(), body: body.trim() }))) setBody("");
  }

  function pickImage(input: HTMLInputElement) {
    const file = input.files?.[0];
    input.value = ""; // permite escolher o mesmo arquivo de novo
    if (file) run(async () => salvarCapaCurso(id, await resize(file).catch(() => { throw new Error("Não consegui ler essa imagem. Use um arquivo JPG ou PNG."); })));
  }
  const temImagem = !!(course.cover || course.cover_path);

  return (
    <div>
      <Link href="/cursos" className="underline">← Hub de Aprendizagem</Link>
      <div className="mt-3 flex flex-col gap-5 sm:flex-row sm:items-start">
        <div className="w-44 shrink-0">
          <CursoPoster curso={course} />
          <label className="btn sec mt-2 block w-full cursor-pointer text-center focus-within:outline-3 focus-within:outline-nilo">
            Trocar imagem
            <input type="file" accept="image/*" className="sr-only" aria-label="Escolher imagem do curso" onChange={(e) => pickImage(e.target)} />
          </label>
          {temImagem && <button type="button" className="mt-1 w-full min-h-9 text-sm underline cursor-pointer" onClick={() => run(() => salvarCapaCurso(id, null))}>Remover imagem</button>}
        </div>
        <div className="min-w-0 flex-1">
      {editing ? (
        <div className="mt-3"><CursoForm curso={course} onCancel={() => setEditing(false)} onDone={() => { setEditing(false); load(); }} /></div>
      ) : (
        <>
          <h1 className="font-serif text-4xl">{course.title}</h1>
          <p className="text-tinta-2">{[course.provider, CURSO_STATUS[course.status]].filter(Boolean).join(" · ")}</p>
          <div className="flex flex-wrap items-center gap-2 mt-3">
            {course.url && /^https?:\/\//i.test(course.url) && <a className="btn" href={course.url} target="_blank" rel="noopener noreferrer">Ir para o curso ↗</a>}
            <button className="btn sec" onClick={() => setEditing(true)}>Editar</button>
            <button className="btn danger" onClick={async () => {
              if (!confirm(`Excluir “${course.title}” e todas as anotações dele? Isso não pode ser desfeito.`)) return;
              try { await excluirCurso(course.id); router.replace("/cursos"); } catch (e) { setErr(e instanceof Error ? e.message : "Não consegui excluir."); }
            }}>Excluir</button>
          </div>
          {course.lessons_total > 0 && (
            <div className="card mt-4 !p-4">
              <div className="flex items-center gap-3">
                <p className="flex-1 font-semibold">{course.lessons_done} de {course.lessons_total} aulas · {pct}%</p>
                <button className="btn sec !min-h-9 !px-3 !py-1" aria-label="Desmarcar uma aula" disabled={course.lessons_done <= 0} onClick={() => step(-1)}>−</button>
                <button className="btn !min-h-9 !px-3 !py-1" disabled={course.lessons_done >= course.lessons_total} onClick={() => step(1)}>+ Aula concluída</button>
              </div>
              <div className="h-2 mt-2 rounded bg-papel-2" role="progressbar" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100} aria-label="Progresso do curso">
                <div className="h-2 rounded bg-nilo" style={{ width: `${pct}%` }} />
              </div>
            </div>
          )}
        </>
      )}
        </div>
      </div>

      <h2 className="font-serif text-2xl mt-6">Anotações</h2>
      <form onSubmit={add} className="card mt-2 !p-4">
        <input className="field max-w-sm mb-2" aria-label="Aula ou módulo" placeholder="Aula ou módulo (opcional)" value={lesson} onChange={(e) => setLesson(e.target.value)} />
        <textarea className="field" rows={3} aria-label="Nova anotação" placeholder="O que você quer anotar desta aula?" value={body} onChange={(e) => setBody(e.target.value)} />
        <button className="btn mt-3" disabled={!body.trim()}>Guardar anotação</button>
      </form>
      {err && <p role="alert" className="mt-2 text-argila font-semibold">{err}</p>}
      {notes.length === 0 ? <p className="mt-3 text-tinta-2">Nenhuma anotação deste curso ainda.</p> : (
        <ul className="mt-3 space-y-3">{notes.map((n) => <ItemAnotacao key={n.id} note={n} onChange={load} />)}</ul>
      )}
    </div>
  );
}