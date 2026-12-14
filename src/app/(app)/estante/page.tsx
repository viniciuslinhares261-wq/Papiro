"use client";
import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { sb } from "@/lib/supabase";
import { STATUS_LABEL, type Book, type Status } from "@/lib/models";
import { BookForm } from "@/components/BookForm";
import { Cover } from "@/components/Cover";
import { CoverPicker } from "@/components/CoverPicker";
import { ShelfDecor } from "@/components/ShelfDecor";

export default function Estante() {
  const [books, setBooks] = useState<Book[]>([]);
  const [filter, setFilter] = useState<Status | "todos">("todos");
  const [q, setQ] = useState("");
  const [adding, setAdding] = useState(false);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    const { data } = await sb().from("books").select("*").order("created_at", { ascending: false });
    setBooks((data as Book[]) ?? []);
    setLoading(false);
  }, []);
  useEffect(() => { load(); }, [load]);

  // Quantos livros cabem por prateleira, para saber quantos lugares sobram para a decoração.
  const [cols, setCols] = useState(0);
  const shelfRef = useCallback((ul: HTMLUListElement | null) => {
    if (!ul) return;
    const count = () => setCols(getComputedStyle(ul).gridTemplateColumns.split(" ").length);
    count();
    const watch = new ResizeObserver(count);
    watch.observe(ul);
    return () => watch.disconnect();
  }, []);

  const shown = books.filter(
    (b) => (filter === "todos" || b.status === filter) &&
      `${b.title} ${b.author}`.toLowerCase().includes(q.toLowerCase())
  );

  // Cada prateleira reserva um lugar para um enfeite, alternando o lado e o objeto.
  // Em telas estreitas (2 colunas) os enfeites só entram onde sobrar lugar.
  const slots: (Book | number)[] = [];
  const per = cols >= 3 ? cols - 1 : cols;
  let piece = 0;
  for (let r = 0; per > 0 && r * per < shown.length; r++) {
    const row: (Book | number)[] = shown.slice(r * per, (r + 1) * per);
    if (per < cols) {
      if (r % 2) row.unshift(piece++);
      else row.push(piece++);
    }
    while (row.length < cols) row.push(piece++);
    slots.push(...row);
  }
  if (!per) slots.push(...shown);

  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="font-serif text-4xl">Estante</h1>
        <button className="btn" onClick={() => setAdding(true)}>+ Novo livro</button>
      </div>

      {adding && (
        <div className="mt-4">
          <BookForm onCancel={() => setAdding(false)} onDone={() => { setAdding(false); load(); }} />
        </div>
      )}

      <div className="mt-4 flex flex-wrap gap-2 items-center">
        <label htmlFor="busca" className="sr-only">Buscar por título ou autor</label>
        <input id="busca" type="search" className="field max-w-xs" placeholder="Buscar título ou autor" value={q} onChange={(e) => setQ(e.target.value)} />
        <div role="group" aria-label="Filtrar por status" className="flex flex-wrap gap-2">
          {(["todos", "quero_ler", "lendo", "lido"] as const).map((s) => (
            <button key={s} aria-pressed={filter === s} onClick={() => setFilter(s)} className={`btn ${filter === s ? "" : "sec"}`}>
              {s === "todos" ? "Todos" : STATUS_LABEL[s]}
            </button>
          ))}
        </div>
      </div>

      {loading ? <p className="mt-6" role="status">Carregando…</p> : shown.length === 0 ? (
        <p className="mt-6 text-tinta-2">Nenhum livro aqui ainda. Cadastre o primeiro em “Novo livro”.</p>
      ) : (
        // Estante: cada linha tem altura fixa (ver .bookcase no globals.css),
        // para a prateleira desenhada no fundo ficar sempre sob os livros.
        <div className="bookcase mt-6">
          <ul ref={shelfRef}>
            {slots.map((b) => {
              if (typeof b === "number") return <ShelfDecor key={"enfeite-" + b} index={b} />;
              const pct = b.total_pages ? Math.min(100, Math.round((b.current_page / b.total_pages) * 100)) : b.status === "lido" ? 100 : 0;
              return (
                <li key={b.id}>
                  <CoverPicker book={b} onChange={load} compact>
                    <Link href={`/livro/${b.id}`} className="block h-full" aria-label={`Abrir ${b.title}`}>
                      <Cover book={b} className="w-full h-full" />
                    </Link>
                  </CoverPicker>
                  <div className="shelf-label">
                    <p className="truncate font-semibold" title={b.title}>{b.title}</p>
                    <p className="truncate text-tinta-2" title={b.author}>{b.author || "Autor não informado"}</p>
                    {/* Progresso só onde há o que acompanhar. */}
                    {b.status === "lendo" ? (
                      <div className="h-1 mt-1.5 rounded bg-papel-2" role="progressbar" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100} aria-label={`Progresso de ${b.title}: ${pct}%`}>
                        <div className="h-full rounded bg-nilo" style={{ width: `${pct}%` }} />
                      </div>
                    ) : null}
                    <p className="text-tinta-2">{b.status === "lendo" ? `Lendo · ${pct}%` : STATUS_LABEL[b.status]}</p>
                  </div>
                </li>
              );
            })}
          </ul>
        </div>
      )}
    </div>
  );
}
