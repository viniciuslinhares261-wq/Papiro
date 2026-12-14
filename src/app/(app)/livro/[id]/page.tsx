"use client";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { sb, signedUrl } from "@/lib/supabase";
import { addDays, dateStr, forecast } from "@/lib/srs";
import { STATUS_LABEL, type Book } from "@/lib/models";
import { BookForm } from "@/components/BookForm";
import { Cover } from "@/components/Cover";
import { CoverPicker } from "@/components/CoverPicker";
import { Folha } from "@/components/Folha";

export default function Livro() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const [book, setBook] = useState<Book | null>(null);
  const [page, setPage] = useState("");
  const [last28, setLast28] = useState(0);
  const [pdfUrl, setPdfUrl] = useState<string | null>(null);
  const [reading, setReading] = useState(false);
  const [editing, setEditing] = useState(false);
  const [msg, setMsg] = useState("");
  const [tab, setTab] = useState<"folha" | "detalhes">("folha"); // o livro abre direto nas anotações

  const load = useCallback(async () => {
    const supa = sb();
    const { data } = await supa.from("books").select("*").eq("id", id).single();
    setBook(data as Book);
    setPage(String(data?.current_page ?? 0));
    const { data: log } = await supa.from("reading_log").select("pages").eq("book_id", id).gte("read_on", addDays(-28));
    setLast28((log ?? []).reduce((s, r) => s + r.pages, 0));
  }, [id]);
  useEffect(() => { load(); }, [load]);

  async function openPdf() {
    if (!book?.pdf_path) return;
    setPdfUrl(await signedUrl("pdfs", book.pdf_path));
    setReading(true);
  }

  async function saveProgress(e: React.FormEvent) {
    e.preventDefault();
    if (!book) return;
    const supa = sb();
    let n = Math.max(0, Number(page) || 0);
    if (book.total_pages) n = Math.min(n, book.total_pages);
    const delta = n - book.current_page;
    const patch: Partial<Book> = { current_page: n };
    if (book.total_pages && n >= book.total_pages) {
      patch.status = "lido";
      if (!book.finished_on) patch.finished_on = dateStr();
    }
    else if (n > 0 && book.status === "quero_ler") patch.status = "lendo";
    await supa.from("books").update(patch).eq("id", book.id);
    if (delta > 0) {
      await supa.from("reading_log").insert({ book_id: book.id, pages: delta });
      await supa.from("activity_days").upsert({ day: dateStr(), read: true }, { onConflict: "user_id,day" });
    }
    setMsg("Progresso salvo.");
    load();
  }

  async function remove() {
    if (!book || !confirm(`Excluir “${book.title}” e todas as suas notas? Isso não pode ser desfeito.`)) return;
    if (book.pdf_path) await sb().storage.from("pdfs").remove([book.pdf_path]);
    await sb().from("books").delete().eq("id", book.id);
    router.replace("/estante");
  }

  if (!book) return <p role="status">Carregando…</p>;
  const pct = book.total_pages ? Math.min(100, Math.round((book.current_page / book.total_pages) * 100)) : 0;
  const remaining = (book.total_pages ?? 0) - book.current_page;

  if (editing) return <BookForm book={book} onCancel={() => setEditing(false)} onDone={() => { setEditing(false); load(); }} />;

  return (
    <div>
      <Link href="/estante" className="underline">← Estante</Link>
      <div className="mt-3 flex items-end gap-4">
        <Cover book={book} className="w-16 shrink-0 aspect-[2/3]" />
        <div>
          <h1 className="font-serif text-4xl">{book.title}</h1>
          <p className="text-tinta-2">{book.author} · {STATUS_LABEL[book.status]}{book.started_on && ` · início ${new Date(book.started_on + "T00:00").toLocaleDateString("pt-BR")}`}</p>
        </div>
      </div>

      <div role="group" aria-label="O que ver deste livro" className="mt-4 flex gap-2">
        {([["folha", "Minhas notas"], ["detalhes", "Detalhes do livro"]] as const).map(([value, label]) => (
          <button key={value} aria-pressed={tab === value} className={`btn ${tab === value ? "" : "sec"}`} onClick={() => setTab(value)}>{label}</button>
        ))}
      </div>

      {tab === "folha" && <Folha key={book.id} bookId={book.id} title={book.title} />}

      {tab === "detalhes" && (
      <div className="mt-4 flex flex-col sm:flex-row gap-5">
        <div className="w-40 shrink-0 space-y-2">
          <Cover book={book} className="w-40 aspect-[2/3]" />
          <CoverPicker book={book} onChange={load} />
        </div>
        <div className="flex-1">
          <form onSubmit={saveProgress} className="card">
            <label className="lbl !mt-0" htmlFor="pg">Página atual{book.total_pages ? ` (de ${book.total_pages})` : ""}</label>
            <div className="flex gap-2">
              <input id="pg" type="number" min={0} className="field max-w-40" value={page} onChange={(e) => setPage(e.target.value)} />
              <button className="btn">Salvar</button>
            </div>
            {book.total_pages && (
              <>
                <div className="h-3 mt-3 rounded bg-papel-2" role="progressbar" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100} aria-label="Progresso de leitura">
                  <div className="h-3 rounded bg-nilo" style={{ width: `${pct}%` }} />
                </div>
                <p className="mt-1">{pct}% lido · previsão de término: {forecast(remaining, last28)}</p>
              </>
            )}
            {msg && <p role="status" className="text-nilo font-semibold">{msg}</p>}
          </form>

          <div className="flex flex-wrap gap-2 mt-4">
            {book.pdf_path ? (
              <button className="btn" onClick={openPdf}>Ler PDF</button>
            ) : (
              <button className="btn" onClick={() => setEditing(true)}>Adicionar PDF</button>
            )}
            {book.pdf_path && <button className="btn sec" onClick={() => setEditing(true)}>Trocar PDF</button>}
            <Link className="btn sec" href={`/notas?livro=${book.id}`}>Notas</Link>
            <Link className="btn sec" href={`/mapa?livro=${book.id}`}>Repertório</Link>
            <Link className="btn sec" href={`/citacoes?livro=${book.id}`}>Citações</Link>
            <button className="btn sec" onClick={() => setEditing(true)}>Editar</button>
            <button className="btn danger" onClick={remove}>Excluir</button>
          </div>
        </div>
      </div>
      )}

      {reading && pdfUrl && (
        <section className="mt-6" aria-label={`Leitor de PDF de ${book.title}`}>
          <div className="flex justify-between items-center mb-2">
            <h2 className="font-serif text-2xl">Leitor</h2>
            <button className="btn sec" onClick={() => setReading(false)}>Fechar leitor</button>
          </div>
          <iframe src={pdfUrl} title={`PDF de ${book.title}`} className="w-full h-[75vh] rounded-lg border border-[#d9cba9] bg-white" />
        </section>
      )}
    </div>
  );
}
