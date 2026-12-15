"use client";
import { useState } from "react";
import { sb } from "@/lib/supabase";
import { dateStr } from "@/lib/srs";
import { STATUS_LABEL, type Book, type Status } from "@/lib/models";

export function BookForm({ book, onDone, onCancel }: { book?: Book; onDone: () => void; onCancel: () => void }) {
  const [title, setTitle] = useState(book?.title ?? "");
  const [author, setAuthor] = useState(book?.author ?? "");
  const [pages, setPages] = useState(book?.total_pages?.toString() ?? "");
  const [started, setStarted] = useState(book?.started_on ?? "");
  const [status, setStatus] = useState<Status>(book?.status ?? "quero_ler");
  const [coverUrl, setCoverUrl] = useState(book?.cover_url ?? "");
  const [coverFile, setCoverFile] = useState<File | null>(null);
  const [pdf, setPdf] = useState<File | null>(null);
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);

  async function save(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setErr("");
    const supa = sb();
    const { data: u } = await supa.auth.getUser();
    const uid = u.user?.id;
    if (!uid) { setErr("Sessão expirada. Entre novamente."); setBusy(false); return; }

    const row: Record<string, unknown> = {
      title: title.trim(),
      author: author.trim(),
      total_pages: pages ? Number(pages) : null,
      started_on: started || null,
      status,
      cover_url: coverFile ? null : coverUrl.trim() || null,
    };
    if (status === "lido" && !book?.finished_on) row.finished_on = dateStr();
    let id = book?.id;
    if (id) {
      const { error } = await supa.from("books").update(row).eq("id", id);
      if (error) { setErr(error.message); setBusy(false); return; }
    } else {
      const { data, error } = await supa.from("books").insert(row).select("id").single();
      if (error) { setErr(error.message); setBusy(false); return; }
      id = data.id;
    }
    const extra: Record<string, string> = {};
    if (coverFile) {
      const path = `${uid}/${id}-${Date.now()}-cover`;
      const { error } = await supa.storage.from("covers").upload(path, coverFile, { upsert: true });
      if (error) { setErr(`Capa: ${error.message}`); setBusy(false); return; }
      extra.cover_path = path;
    }
    if (pdf) {
      const path = `${uid}/${id}.pdf`;
      const { error } = await supa.storage.from("pdfs").upload(path, pdf, { upsert: true, contentType: "application/pdf" });
      if (error) { setErr(`PDF: ${error.message}`); setBusy(false); return; }
      extra.pdf_path = path;
    }
    if (Object.keys(extra).length) await supa.from("books").update(extra).eq("id", id!);
    setBusy(false);
    onDone();
  }

  return (
    <form onSubmit={save} className="card" aria-label={book ? "Editar livro" : "Novo livro"}>
      <h2 className="font-serif text-2xl">{book ? "Editar livro" : "Novo livro"}</h2>
      {/* Em telas largas os campos ficam lado a lado, para o formulário caber sem rolar. */}
      <div className="grid sm:grid-cols-6 gap-x-3">
        <div className="sm:col-span-3"><label className="lbl" htmlFor="t">Título</label>
          <input id="t" className="field" required value={title} onChange={(e) => setTitle(e.target.value)} /></div>
        <div className="sm:col-span-3"><label className="lbl" htmlFor="a">Autor</label>
          <input id="a" className="field" value={author} onChange={(e) => setAuthor(e.target.value)} /></div>
        <div className="sm:col-span-2"><label className="lbl" htmlFor="p">Páginas</label>
          <input id="p" type="number" min={1} className="field" value={pages} onChange={(e) => setPages(e.target.value)} /></div>
        <div className="sm:col-span-2"><label className="lbl" htmlFor="d">Data de início</label>
          <input id="d" type="date" className="field" value={started} onChange={(e) => setStarted(e.target.value)} /></div>
        <div className="sm:col-span-2"><label className="lbl" htmlFor="s">Status</label>
          <select id="s" className="field" value={status} onChange={(e) => setStatus(e.target.value as Status)}>
            {(Object.keys(STATUS_LABEL) as Status[]).map((s) => <option key={s} value={s}>{STATUS_LABEL[s]}</option>)}
          </select></div>
        <div className="sm:col-span-3"><label className="lbl" htmlFor="cu">Capa: link</label>
          <input id="cu" type="url" className="field" placeholder="https://…" value={coverUrl} onChange={(e) => setCoverUrl(e.target.value)} /></div>
        <div className="sm:col-span-3"><label className="lbl" htmlFor="cf">Capa: ou envie uma imagem</label>
          <input id="cf" type="file" accept="image/*" className="field" onChange={(e) => setCoverFile(e.target.files?.[0] ?? null)} /></div>
        <div className="sm:col-span-6"><label className="lbl" htmlFor="pf">PDF do livro (opcional{book?.pdf_path ? "; enviar outro substitui o atual" : ""})</label>
          <input id="pf" type="file" accept="application/pdf" className="field" onChange={(e) => setPdf(e.target.files?.[0] ?? null)} /></div>
      </div>
      {err && <p role="alert" className="mt-3 text-argila font-semibold">{err}</p>}
      <div className="flex gap-2 mt-4">
        <button className="btn" disabled={busy}>{busy ? "Salvando…" : "Salvar"}</button>
        <button type="button" className="btn sec" onClick={onCancel}>Cancelar</button>
      </div>
    </form>
  );
}
