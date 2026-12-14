"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { sb } from "@/lib/supabase";
import { parseCsv, type CsvNote } from "@/lib/csv";
import type { Book } from "@/lib/models";

export default function Importar() {
  const [books, setBooks] = useState<Book[]>([]);
  const [bookId, setBookId] = useState("");
  const [rows, setRows] = useState<CsvNote[]>([]);
  const [missing, setMissing] = useState<string[]>([]);
  const [msg, setMsg] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    sb().from("books").select("*").order("title").then(({ data }) => setBooks((data as Book[]) ?? []));
  }, []);

  async function onFile(f: File | undefined) {
    setMsg("");
    if (!f) return;
    const { rows, missing } = parseCsv(await f.text());
    setRows(rows);
    setMissing(missing);
  }

  const byTitle = new Map(books.map((b) => [b.title.trim().toLowerCase(), b.id]));
  const resolve = (r: CsvNote) => bookId || byTitle.get(r.livro.toLowerCase());
  const ok = rows.filter(resolve);
  const bad = rows.length - ok.length;

  async function importar() {
    setBusy(true);
    const payload = ok.map((r) => ({
      book_id: resolve(r)!, note_date: r.note_date, chapter_page: r.chapter_page, body: r.body, key_idea: r.key_idea,
      question: r.question, answer: r.answer, tags: r.tags, next_review: r.next_review, review_count: r.review_count, use_case: r.use_case,
    }));
    const { error } = await sb().from("notes").insert(payload);
    setBusy(false);
    setMsg(error ? `Erro: ${error.message}` : `${payload.length} notas importadas.`);
    if (!error) setRows([]);
  }

  return (
    <div>
      <Link href="/notas" className="underline">← Notas</Link>
      <h1 className="font-serif text-4xl mt-2">Importar notas (CSV)</h1>
      <p className="text-tinta-2 mt-2">
        Colunas aceitas: Livro, Data, Capítulo/página, Nota, Ideia-chave, Pergunta, Resposta, Tags, Próxima revisão, Nº de revisões, Onde posso usar isso.
        Datas em dd/mm/aaaa ou aaaa-mm-dd. Tags separadas por vírgula ou ponto e vírgula (máximo 3).
      </p>

      <label className="lbl" htmlFor="lv">Importar todas para o livro</label>
      <select id="lv" className="field max-w-sm" value={bookId} onChange={(e) => setBookId(e.target.value)}>
        <option value="">Usar a coluna “Livro” do arquivo</option>
        {books.map((b) => <option key={b.id} value={b.id}>{b.title}</option>)}
      </select>

      <label className="lbl" htmlFor="csv">Arquivo CSV</label>
      <input id="csv" type="file" accept=".csv,text/csv" className="field max-w-sm" onChange={(e) => onFile(e.target.files?.[0])} />

      {missing.length > 0 && <p role="alert" className="mt-3 text-argila font-semibold">Colunas não encontradas: {missing.join(", ")}.</p>}

      {rows.length > 0 && (
        <section className="mt-6" aria-label="Pré-visualização">
          <p><strong>{rows.length}</strong> linhas lidas · <strong>{ok.length}</strong> prontas{bad > 0 && <> · <span className="text-argila font-semibold">{bad} sem livro correspondente (serão ignoradas)</span></>}</p>
          <div className="overflow-x-auto mt-2">
            <table className="w-full text-left text-base">
              <caption className="sr-only">Primeiras linhas do CSV</caption>
              <thead><tr><th>Livro</th><th>Data</th><th>Ideia-chave</th><th>Tags</th></tr></thead>
              <tbody>
                {rows.slice(0, 5).map((r, i) => (
                  <tr key={i} className="border-t border-[#d9cba9]"><td>{r.livro || "—"}</td><td>{r.note_date}</td><td>{r.key_idea}</td><td>{r.tags.join(", ")}</td></tr>
                ))}
              </tbody>
            </table>
          </div>
          <button className="btn mt-4" disabled={busy || !ok.length} onClick={importar}>{busy ? "Importando…" : `Importar ${ok.length} notas`}</button>
        </section>
      )}
      {msg && <p role="status" className="mt-4 font-semibold">{msg}</p>}
    </div>
  );
}
