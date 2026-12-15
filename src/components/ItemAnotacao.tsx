"use client";
import Link from "next/link";
import { useState } from "react";
import { excluirAnotacao, salvarAnotacao, type Anotacao } from "@/lib/cursos";

/** Uma anotação, com edição no próprio lugar. `course` aparece na lista geral. */
export function ItemAnotacao({ note, course, onChange }: { note: Anotacao; course?: string; onChange: () => void }) {
  const [edit, setEdit] = useState<{ lesson: string; body: string } | null>(null);
  const [err, setErr] = useState("");
  async function run(task: () => Promise<void>) {
    try { await task(); setErr(""); setEdit(null); onChange(); }
    catch (e) { setErr(e instanceof Error ? e.message : "Algo deu errado."); }
  }

  return (
    <li className="card !p-4">
      {edit ? (
        <form onSubmit={(e) => { e.preventDefault(); if (edit.body.trim()) run(() => salvarAnotacao({ course_id: note.course_id, lesson: edit.lesson.trim(), body: edit.body.trim() }, note.id)); }}>
          <input className="field mb-2" aria-label="Aula ou módulo" placeholder="Aula ou módulo" value={edit.lesson} onChange={(e) => setEdit({ ...edit, lesson: e.target.value })} />
          <textarea className="field" rows={4} aria-label="Anotação" value={edit.body} onChange={(e) => setEdit({ ...edit, body: e.target.value })} />
          <div className="flex gap-2 mt-2"><button className="btn">Salvar</button><button type="button" className="btn sec" onClick={() => setEdit(null)}>Cancelar</button></div>
        </form>
      ) : (
        <>
          {course && <Link href={`/cursos/${note.course_id}`} className="block text-sm font-semibold underline text-tinta-2">{course}</Link>}
          {note.lesson && <h3 className="font-serif font-bold text-nilo">{note.lesson}</h3>}
          <p className="font-serif text-lg leading-8 whitespace-pre-wrap">{note.body}</p>
          <p className="flex flex-wrap items-center gap-4 mt-2 text-sm text-tinta-2">
            <span>{new Date(note.created_at).toLocaleDateString("pt-BR")}</span>
            <button type="button" className="underline min-h-8" onClick={() => setEdit({ lesson: note.lesson, body: note.body })}>Editar</button>
            <button type="button" className="underline min-h-8" onClick={() => { if (confirm("Excluir esta anotação?")) run(() => excluirAnotacao(note.id)); }}>Excluir</button>
          </p>
        </>
      )}
      {err && <p role="alert" className="mt-2 text-argila font-semibold">{err}</p>}
    </li>
  );
}