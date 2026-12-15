"use client";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { sb } from "@/lib/supabase";
import { removePdf } from "@/lib/pdf";
import { PdfDoLivro } from "@/components/PdfDoLivro";
import { addDays, dateStr, forecast } from "@/lib/srs";
import { STATUS_LABEL, type Book } from "@/lib/models";
import { BookForm } from "@/components/BookForm";
import { Cover } from "@/components/Cover";
import { CoverPicker } from "@/components/CoverPicker";
import { Folha } from "@/components/Folha";
import { paginaAlcancada, progressoLivro } from "@/lib/progresso";

export default function Livro() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const [book, setBook] = useState<Book | null>(null);
  const [page, setPage] = useState("");
  const [last28, setLast28] = useState(0);
  const [notas, setNotas] = useState<{ chapter_page: string | null }[]>([]);
  const [editing, setEditing] = useState(false);
  const [versao, setVersao] = useState(0); // notas guardadas durante a leitura do PDF
  const [leitorEm, setLeitorEm] = useState<HTMLDivElement | null>(null);
  const [msg, setMsg] = useState("");
  const [tab, setTab] = useState<"folha" | "detalhes">("folha"); // o livro abre direto nas anotações

  const load = useCallback(async () => {
    const supa = sb();
    const { data } = await supa.from("books").select("*").eq("id", id).single();
    setBook(data as Book);
    setPage(String(data?.current_page ?? 0));
    const anotadas = await supa.from("notes").select("chapter_page").eq("book_id", id);
    setNotas(anotadas.data ?? []);
    const { data: log } = await supa.from("reading_log").select("pages").eq("book_id", id).gte("read_on", addDays(-28));
    setLast28((log ?? []).reduce((s, r) => s + r.pages, 0));
  }, [id]);
  useEffect(() => { load(); }, [load, versao]);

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
    await removePdf(book).catch(() => {});
    await sb().from("books").delete().eq("id", book.id);
    router.replace("/estante");
  }

  if (!book) return <p role="status">Carregando…</p>;
  const pagina = paginaAlcancada(book, notas);
  const pct = progressoLivro(book, pagina);
  const remaining = (book.total_pages ?? 0) - pagina;

  if (editing) return <BookForm book={book} onCancel={() => setEditing(false)} onDone={() => { setEditing(false); load(); }} />;

  return (
    <div>
      <Link href="/estante" className="underline">← Estante</Link>
      <div className="mt-3 flex flex-col gap-5 sm:flex-row sm:items-start">
        <div className="w-44 shrink-0">
          <CoverPicker book={book} onChange={load} compact>
            <Cover book={book} className="w-full aspect-[2/3]" />
          </CoverPicker>
        </div>
        <div className="min-w-0 flex-1">
          <h1 className="font-serif text-4xl">{book.title}</h1>
          <p className="text-tinta-2">{book.author} · {STATUS_LABEL[book.status]}{book.started_on && ` · início ${new Date(book.started_on + "T00:00").toLocaleDateString("pt-BR")}`}</p>
          <div className="card mt-3 !p-4">
            <p className="font-semibold">
              {book.total_pages ? `Página ${book.status === "lido" ? book.total_pages : pagina} de ${book.total_pages} · ${pct}%`
                : book.status === "lido" ? "Livro lido · 100%" : "Informe o total de páginas (Detalhes do livro → Editar) para ver o progresso."}
            </p>
            <div className="h-2 mt-2 rounded bg-papel-2" role="progressbar" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100} aria-label="Progresso de leitura">
              <div className="h-2 rounded bg-nilo" style={{ width: `${pct}%` }} />
            </div>
          </div>
          <div className="mt-4 flex flex-wrap items-center gap-2">
            <div role="group" aria-label="O que ver deste livro" className="flex flex-wrap gap-2">
              {([["folha", "Minhas notas"], ["detalhes", "Detalhes do livro"]] as const).map(([value, label]) => (
                <button key={value} aria-pressed={tab === value} className={`btn ${tab === value ? "" : "sec"}`} onClick={() => setTab(value)}>{label}</button>
              ))}
            </div>
            <PdfDoLivro key={book.id} book={book} onChange={load} onNote={() => setVersao((v) => v + 1)} leitorEm={leitorEm} />
          </div>
        </div>
      </div>
      {/* o leitor de PDF abre aqui, na largura toda */}
      <div ref={setLeitorEm} className="mt-3 empty:hidden" />
      {tab === "folha" && <Folha key={book.id} bookId={book.id} title={book.title} versao={versao} />}

      {tab === "detalhes" && (
      <div className="mt-4">
        <div className="flex-1">
          <form onSubmit={saveProgress} className="card">
            <label className="lbl !mt-0" htmlFor="pg">Página atual{book.total_pages ? ` (de ${book.total_pages})` : ""}</label>
            <div className="flex gap-2">
              <input id="pg" type="number" min={0} className="field max-w-40" value={page} onChange={(e) => setPage(e.target.value)} />
              <button className="btn">Salvar</button>
            </div>
            {!!book.total_pages && book.status !== "lido" && <p className="mt-2">Previsão de término: {forecast(remaining, last28)}</p>}
            {msg && <p role="status" className="text-nilo font-semibold">{msg}</p>}
          </form>

          <div className="flex flex-wrap gap-2 mt-4">
            <Link className="btn sec" href={`/notas?livro=${book.id}`}>Notas</Link>
            <Link className="btn sec" href={`/mapa?livro=${book.id}`}>Repertório</Link>
            <Link className="btn sec" href={`/citacoes?livro=${book.id}`}>Citações</Link>
            <button className="btn sec" onClick={() => setEditing(true)}>Editar</button>
            <button className="btn danger" onClick={remove}>Excluir</button>
          </div>
        </div>
      </div>
      )}

    </div>
  );
}
