"use client";
import { useState } from "react";
import { CURSO_STATUS, salvarCurso, type Curso, type CursoStatus } from "@/lib/cursos";

export function CursoForm({ curso, onDone, onCancel }: { curso?: Curso; onDone: () => void; onCancel: () => void }) {
  const [f, setF] = useState({
    title: curso?.title ?? "", provider: curso?.provider ?? "", url: curso?.url ?? "",
    status: (curso?.status ?? "fazendo") as CursoStatus, total: curso?.lessons_total ? String(curso.lessons_total) : "",
  });
  const [err, setErr] = useState("");

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    const url = f.url.trim();
    if (!f.title.trim()) return setErr("Dê um nome ao curso.");
    if (url && !/^https?:\/\//i.test(url)) return setErr("O link precisa começar com http:// ou https://");
    const total = Math.max(0, Math.floor(Number(f.total) || 0));
    try {
      await salvarCurso({
        title: f.title.trim(), provider: f.provider.trim(), url, status: f.status, lessons_total: total,
        lessons_done: total ? Math.min(curso?.lessons_done ?? 0, total) : curso?.lessons_done ?? 0,
      }, curso?.id);
      onDone();
    } catch (x) { setErr(x instanceof Error ? x.message : "Não consegui salvar o curso."); }
  }

  return (
    <form onSubmit={submit} className="card" aria-label={curso ? "Editar curso" : "Novo curso"}>
      <div className="grid gap-x-3 sm:grid-cols-2">
        <div><label className="lbl !mt-0" htmlFor="ct">Nome do curso</label><input id="ct" className="field" autoFocus value={f.title} onChange={(e) => setF({ ...f, title: e.target.value })} /></div>
        <div><label className="lbl !mt-0" htmlFor="cp">Plataforma ou instituição</label><input id="cp" className="field" value={f.provider} onChange={(e) => setF({ ...f, provider: e.target.value })} /></div>
        <div><label className="lbl" htmlFor="cu">Link (opcional)</label><input id="cu" type="url" className="field" placeholder="https://" value={f.url} onChange={(e) => setF({ ...f, url: e.target.value })} /></div>
        <div><label className="lbl" htmlFor="ca">Total de aulas (opcional)</label><input id="ca" type="number" min={0} className="field" value={f.total} onChange={(e) => setF({ ...f, total: e.target.value })} /></div>
        <div>
          <label className="lbl" htmlFor="cs">Situação</label>
          <select id="cs" className="field" value={f.status} onChange={(e) => setF({ ...f, status: e.target.value as CursoStatus })}>
            {Object.entries(CURSO_STATUS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
          </select>
        </div>
      </div>
      {err && <p role="alert" className="mt-2 text-argila font-semibold">{err}</p>}
      <div className="flex gap-2 mt-4"><button className="btn">Salvar curso</button><button type="button" className="btn sec" onClick={onCancel}>Cancelar</button></div>
    </form>
  );
}