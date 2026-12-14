"use client";
import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { sb } from "@/lib/supabase";

type Term = {
  id: string; term: string; definition: string; status: "pendente" | "aprovado" | "descartado"; book_id: string | null; chapter: string;
  books: { title: string } | null;
  glossary_term_notes: { note_id: string; notes: { key_idea: string; chapter_page: string; book_id: string } | null }[];
};

export default function Glossario() {
  const [terms, setTerms] = useState<Term[]>([]);
  const [editing, setEditing] = useState<{ id: string; term: string; definition: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState("");
  const [q, setQ] = useState("");
  const [bookId, setBookId] = useState("");
  const [books, setBooks] = useState<{ id: string; title: string }[]>([]);

  const load = useCallback(async () => {
    const { data } = await sb().from("glossary_terms")
      .select("*, books(title), glossary_term_notes(note_id, notes(key_idea,chapter_page,book_id))")
      .neq("status", "descartado").order("term");
    setTerms((data as unknown as Term[]) ?? []);
  }, []);
  useEffect(() => { load(); }, [load]);
  useEffect(() => {
    sb().from("books").select("id,title").order("title").then(({ data }) => setBooks((data as { id: string; title: string }[]) ?? []));
  }, []);

  async function gerar() {
    setBusy(true); setMsg("");
    const r = await fetch("/api/glossario/gerar", { method: "POST" });
    const j = await r.json();
    setBusy(false);
    setMsg(!r.ok ? `Erro: ${j.error}` : j.aviso ?? `${j.criados} novos verbetes sugeridos.`);
    load();
  }
  async function setStatus(id: string, status: Term["status"]) {
    await sb().from("glossary_terms").update({ status }).eq("id", id);
    load();
  }
  async function saveEdit(e: React.FormEvent) {
    e.preventDefault();
    if (!editing) return;
    await sb().from("glossary_terms").update({ term: editing.term, definition: editing.definition }).eq("id", editing.id);
    setEditing(null); load();
  }

  // Um verbete pertence ao livro dele e aos livros das notas de origem.
  const booksOf = (t: Term) => [t.book_id, ...t.glossary_term_notes.map((g) => g.notes?.book_id)];
  const bookOpts = books.filter((b) => terms.some((t) => booksOf(t).includes(b.id)));
  const shown = terms.filter((t) => !bookId || booksOf(t).includes(bookId));
  const pend = shown.filter((t) => t.status === "pendente");
  const ok = shown.filter((t) => t.status === "aprovado" && t.term.toLowerCase().includes(q.toLowerCase()));

  const Sources = ({ t }: { t: Term }) => (
    <p className="text-sm text-tinta-2 mt-2">
      {t.books?.title}{t.chapter && ` · ${t.chapter}`} · Notas de origem:{" "}
      {t.glossary_term_notes.map((g, i) => (
        <span key={g.note_id}>{i > 0 && ", "}<Link className="underline" href={`/notas?livro=${g.notes?.book_id ?? t.book_id}#n-${g.note_id}`}>{g.notes?.key_idea?.slice(0, 40) || "nota"}</Link></span>
      ))}
    </p>
  );

  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="font-serif text-4xl">Glossário</h1>
        <button className="btn" onClick={gerar} disabled={busy}>{busy ? "Analisando suas notas…" : "Buscar novos conceitos"}</button>
      </div>
      <p className="text-tinta-2">As definições são montadas só com o que está nas suas notas. Sugestões ficam pendentes até você aprovar, editar ou descartar.</p>
      {msg && <p role="status" className="mt-2 font-semibold">{msg}</p>}

      {editing && (
        <form onSubmit={saveEdit} className="card mt-4" aria-label="Editar verbete">
          <label className="lbl !mt-0" htmlFor="et">Termo</label>
          <input id="et" className="field" value={editing.term} onChange={(e) => setEditing({ ...editing, term: e.target.value })} />
          <label className="lbl" htmlFor="ed">Definição</label>
          <textarea id="ed" rows={3} className="field" value={editing.definition} onChange={(e) => setEditing({ ...editing, definition: e.target.value })} />
          <div className="flex gap-2 mt-3"><button className="btn">Salvar</button><button type="button" className="btn sec" onClick={() => setEditing(null)}>Cancelar</button></div>
        </form>
      )}

      <div className="mt-4 max-w-sm">
        <label className="lbl !mt-0" htmlFor="gl">Livro</label>
        <select id="gl" className="field" value={bookId} onChange={(e) => setBookId(e.target.value)}>
          <option value="">Todos os livros</option>
          {bookOpts.map((b) => <option key={b.id} value={b.id}>{b.title}</option>)}
        </select>
      </div>

      {pend.length > 0 && (
        <section className="mt-6" aria-label="Verbetes pendentes">
          <h2 className="font-serif text-2xl">Pendentes ({pend.length})</h2>
          <ul className="mt-2 space-y-3">
            {pend.map((t) => (
              <li key={t.id} className="card bg-papel-2">
                <p className="font-semibold text-xl">{t.term}</p><p>{t.definition}</p><Sources t={t} />
                <div className="flex flex-wrap gap-2 mt-3">
                  <button className="btn" onClick={() => setStatus(t.id, "aprovado")}>Aprovar</button>
                  <button className="btn sec" onClick={() => setEditing({ id: t.id, term: t.term, definition: t.definition })}>Editar</button>
                  <button className="btn danger" onClick={() => setStatus(t.id, "descartado")}>Descartar</button>
                </div>
              </li>
            ))}
          </ul>
        </section>
      )}

      <section className="mt-8" aria-label="Verbetes aprovados">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <h2 className="font-serif text-2xl">Verbetes</h2>
          <div><label className="sr-only" htmlFor="gq">Buscar verbete</label><input id="gq" type="search" placeholder="Buscar verbete" className="field" value={q} onChange={(e) => setQ(e.target.value)} /></div>
        </div>
        {ok.length === 0 ? <p className="mt-2 text-tinta-2">{q || bookId ? "Nenhum verbete encontrado com esse filtro." : "Nenhum verbete aprovado ainda."}</p> : (
          <dl className="mt-2 space-y-3">
            {ok.map((t) => (
              <div key={t.id} className="card">
                <dt className="font-serif text-2xl">{t.term}</dt>
                <dd>{t.definition}<Sources t={t} />
                  <span className="flex gap-2 mt-2">
                    <button className="btn sec" onClick={() => setEditing({ id: t.id, term: t.term, definition: t.definition })}>Editar</button>
                    <button className="btn danger" onClick={() => setStatus(t.id, "descartado")}>Remover</button>
                  </span>
                </dd>
              </div>
            ))}
          </dl>
        )}
      </section>
    </div>
  );
}
