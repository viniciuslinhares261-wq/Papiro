"use client";
import { useSearchParams } from "next/navigation";
import { Suspense, useCallback, useEffect, useState } from "react";
import { sb } from "@/lib/supabase";

type Quote = {
  id: string; text: string; page: string; book_id: string; speaker?: string | null; // quem disse, quando não é o autor do livro
  books: { title: string; author: string } | null;
  notes: { tags: string[] } | null;
};

function Citacoes() {
  const params = useSearchParams();
  const [quotes, setQuotes] = useState<Quote[]>([]);
  const [bookId, setBookId] = useState(params.get("livro") ?? "");
  const [theme, setTheme] = useState("");
  const [random, setRandom] = useState<Quote | null>(null);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    const { data } = await sb().from("quotes").select("*,books(title,author),notes(tags)").order("created_at", { ascending: false });
    setQuotes((data as unknown as Quote[]) ?? []);
    setLoading(false);
  }, []);
  useEffect(() => { load(); }, [load]);

  const themeOf = (q: Quote) => q.notes?.tags?.[0] ?? "";
  const bookOpts = [...new Map(quotes.map((q) => [q.book_id, q.books?.title ?? ""])).entries()];
  const themes = [...new Set(quotes.map(themeOf).filter(Boolean))].sort();
  const shown = quotes.filter((q) => (!bookId || q.book_id === bookId) && (!theme || themeOf(q) === theme));

  function sortear() {
    if (!shown.length) return;
    let q = shown[Math.floor(Math.random() * shown.length)];
    if (shown.length > 1) while (q.id === random?.id) q = shown[Math.floor(Math.random() * shown.length)];
    setRandom(q);
  }
  async function del(q: Quote) {
    if (!confirm("Excluir esta citação?")) return;
    await sb().from("quotes").delete().eq("id", q.id);
    if (random?.id === q.id) setRandom(null);
    load();
  }

  const Cite = ({ q }: { q: Quote }) => (
    <figure>
      <blockquote className="font-serif text-xl leading-snug">“{q.text}”</blockquote>
      <figcaption className="text-tinta-2 mt-1">
        {q.speaker ? <><strong>{q.speaker}</strong>, em </> : <>{q.books?.author}{q.books?.author && ", "}</>}<cite>{q.books?.title}</cite>{q.page && `, p. ${q.page}`}
        {themeOf(q) && <> · <span>{themeOf(q)}</span></>}
      </figcaption>
    </figure>
  );

  return (
    <div>
      <h1 className="font-serif text-4xl">Citações favoritas</h1>
      <p className="text-tinta-2 mt-1">Para criar uma, abra uma nota em “Notas”, selecione o trecho e clique em “Citar seleção”.</p>

      <div className="flex flex-wrap gap-3 items-end mt-3">
        <div><label className="lbl !mt-0" htmlFor="cb">Livro</label>
          <select id="cb" className="field" value={bookId} onChange={(e) => setBookId(e.target.value)}>
            <option value="">Todos</option>
            {bookOpts.map(([id, t]) => <option key={id} value={id}>{t}</option>)}
          </select></div>
        <div><label className="lbl !mt-0" htmlFor="ct">Tema</label>
          <select id="ct" className="field" value={theme} onChange={(e) => setTheme(e.target.value)}>
            <option value="">Todos</option>
            {themes.map((t) => <option key={t}>{t}</option>)}
          </select></div>
        <button className="btn" onClick={sortear} disabled={!shown.length}>🎲 Citação aleatória</button>
      </div>

      {random && (
        <section className="card mt-5 !p-6 bg-papel-2" aria-label="Citação aleatória" aria-live="polite">
          <Cite q={random} />
          <div className="flex gap-2 mt-4">
            <button className="btn" onClick={sortear}>Outra</button>
            <button className="btn sec" onClick={() => setRandom(null)}>Fechar</button>
          </div>
        </section>
      )}

      {loading ? <p className="mt-6" role="status">Carregando…</p> : !shown.length ? (
        <p className="mt-6 text-tinta-2">Nenhuma citação encontrada.</p>
      ) : (
        <ul className="mt-6 space-y-4">
          {shown.map((q) => (
            <li key={q.id} className="card">
              <Cite q={q} />
              <button className="btn danger mt-3" onClick={() => del(q)}>Excluir</button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

export default function Page() {
  return <Suspense fallback={<p role="status">Carregando…</p>}><Citacoes /></Suspense>;
}
