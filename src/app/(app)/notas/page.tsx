"use client";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Suspense, useCallback, useEffect, useState } from "react";
import { sb } from "@/lib/supabase";
import type { Book, Note } from "@/lib/models";
import { NoteForm } from "@/components/NoteForm";
import { BotaoFixar } from "@/components/BotaoFixar";
import { ordenar } from "@/lib/fixar";

function Notas() {
  const params = useSearchParams();
  const [books, setBooks] = useState<Book[]>([]);
  const [notes, setNotes] = useState<Note[]>([]);
  const [bookId, setBookId] = useState(params.get("livro") ?? "");
  const [form, setForm] = useState<{ note?: Note } | null>(null);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    const supa = sb();
    const [b, n] = await Promise.all([
      supa.from("books").select("*"),
      supa.from("notes").select("*").order("seq"), // ordem do cadastro
    ]);
    setBooks(ordenar((b.data as Book[]) ?? []));
    setNotes((n.data as Note[]) ?? []);
    setLoading(false);
  }, []);
  useEffect(() => { load(); }, [load]);
  // Link direto para uma nota (#n-ID): abre e rola até ela.
  useEffect(() => {
    if (!notes.length || !location.hash) return;
    const el = document.getElementById(location.hash.slice(1));
    el?.querySelector("details")?.setAttribute("open", "");
    el?.scrollIntoView({ block: "center" });
  }, [notes]);

  async function del(n: Note) {
    if (!confirm("Excluir esta nota? Isso não pode ser desfeito.")) return;
    await sb().from("notes").delete().eq("id", n.id);
    load();
  }

  const [flash, setFlash] = useState("");
  async function quote(n: Note) {
    const text = (window.getSelection()?.toString() ?? "").trim();
    if (!text) { setFlash("Selecione com o mouse (ou o dedo) um trecho da nota e clique de novo em “Citar seleção”."); return; }
    if (text.length > 400) { setFlash("Escolha um trecho curto (até 400 caracteres)."); return; }
    const page = n.chapter_page.match(/p\.?\s*(\d+)/i)?.[1] ?? "";
    const { error } = await sb().from("quotes").insert({ book_id: n.book_id, note_id: n.id, text, page });
    setFlash(error ? `Erro: ${error.message}` : "Citação salva em “Citações”.");
  }

  const shownBooks =books.filter((b) => !bookId || b.id === bookId);

  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="font-serif text-4xl">Notas</h1>
        <div className="flex flex-wrap gap-2">
          <Link href="/exportar" className="btn sec">Exportar / NotebookLM</Link>
          <Link href="/notas/importar" className="btn sec">Importar CSV</Link>
          <button className="btn" disabled={!books.length} onClick={() => setForm({})}>+ Nova nota</button>
        </div>
      </div>
      {!loading && !books.length && <p className="mt-4">Cadastre um livro na <Link className="underline" href="/estante">estante</Link> para começar a anotar.</p>}

      {form && (
        <div className="mt-4">
          <NoteForm books={books} note={form.note} defaultBook={bookId} onCancel={() => setForm(null)} onDone={() => { setForm(null); load(); }} />
        </div>
      )}

      {flash && <p role="status" className="mt-3 font-semibold text-nilo">{flash}</p>}
      <label className="lbl" htmlFor="fb">Filtrar por livro</label>
      <select id="fb" className="field max-w-sm" value={bookId} onChange={(e) => setBookId(e.target.value)}>
        <option value="">Todos os livros</option>
        {books.map((b) => <option key={b.id} value={b.id}>{b.title}</option>)}
      </select>

      {shownBooks.map((b) => {
        const bn = notes.filter((n) => n.book_id === b.id);
        if (!bn.length) return null;
        const themes = [...new Set(bn.map((n) => n.tags[0] ?? "Sem tema"))]; // na ordem em que aparecem
        return (
          <section key={b.id} className="mt-8" aria-labelledby={`b-${b.id}`}>
            <h2 id={`b-${b.id}`} className="font-serif text-3xl flex items-center gap-2">{b.title} <BotaoFixar book={b} onChange={load} /></h2>
            {themes.map((t) => (
              <div key={t} className="mt-4">
                <h3 className="font-bold text-nilo uppercase tracking-wide text-sm">{t}</h3>
                <ul className="mt-2 space-y-2">
                  {bn.filter((n) => (n.tags[0] ?? "Sem tema") === t).map((n) => (
                    <li key={n.id} id={`n-${n.id}`}>
                      <details className="card">
                        <summary className="cursor-pointer font-semibold">{n.key_idea || n.body.slice(0, 80) || "(sem ideia-chave)"}</summary>
                        <dl className="mt-3 space-y-2">
                          <div><dt className="font-semibold">Onde</dt><dd>{n.chapter_page || "—"} · {new Date(n.note_date + "T00:00").toLocaleDateString("pt-BR")}</dd></div>
                          <div><dt className="font-semibold">Nota</dt><dd className="whitespace-pre-wrap">{n.body}</dd></div>
                          {n.question && <div><dt className="font-semibold">Pergunta</dt><dd>{n.question}</dd></div>}
                          {n.answer && <div><dt className="font-semibold">Resposta</dt><dd>{n.answer}</dd></div>}
                          {n.use_case && <div><dt className="font-semibold">Onde posso usar isso?</dt><dd>{n.use_case}</dd></div>}
                          <div><dt className="font-semibold">Tags</dt><dd>{n.tags.join(", ") || "—"}</dd></div>
                          <div><dt className="font-semibold">Revisão</dt><dd>Próxima em {new Date(n.next_review + "T00:00").toLocaleDateString("pt-BR")} · {n.review_count} revisões</dd></div>
                        </dl>
                        <div className="flex gap-2 mt-3">
                          <button className="btn sec" onMouseDown={(e) => e.preventDefault()} onClick={() => quote(n)}>Citar seleção</button>
                          <button className="btn sec" onClick={() => setForm({ note: n })}>Editar</button>
                          <button className="btn danger" onClick={() => del(n)}>Excluir</button>
                        </div>
                      </details>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </section>
        );
      })}
    </div>
  );
}

export default function Page() {
  return <Suspense fallback={<p role="status">Carregando…</p>}><Notas /></Suspense>;
}
