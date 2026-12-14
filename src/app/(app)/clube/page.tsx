"use client";
import { useEffect, useState } from "react";
import { sb } from "@/lib/supabase";
import { Cover } from "@/components/Cover";
import { Videos } from "@/components/Videos";
import type { Book, Note } from "@/lib/models";

type Item = Note & { books: Book };

export default function Clube() {
  const [items, setItems] = useState<Item[]>([]);
  const [tab, setTab] = useState<"videos" | "notas">("videos");
  const [bookId, setBookId] = useState("");
  const [theme, setTheme] = useState("");
  const [sharing, setSharing] = useState(false);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const supa = sb();
    supa.from("notes").select("*, books(*)").order("note_date", { ascending: false }).order("created_at", { ascending: false })
      .then(({ data }) => { setItems((data as unknown as Item[]) ?? []); setLoading(false); });
    supa.from("user_settings").select("feed_sharing").maybeSingle().then(({ data }) => setSharing(!!data?.feed_sharing));
  }, []);

  const books = [...new Map(items.map((i) => [i.book_id, i.books.title])).entries()];
  const themes = [...new Set(items.map((i) => i.tags[0]).filter(Boolean))].sort();
  const shown = items.filter((i) => (!bookId || i.book_id === bookId) && (!theme || i.tags[0] === theme));

  return (
    <div>
      <h1 className="font-serif text-4xl">Clube do livro</h1>
      <p className="text-tinta-2">Vídeos para conversar sobre cada livro e o feed das suas notas. Privado: só você vê.</p>

      <div className="flex gap-2 mt-3" role="group" aria-label="O que mostrar">
        <button className={`btn ${tab === "videos" ? "" : "sec"}`} aria-pressed={tab === "videos"} onClick={() => setTab("videos")}>Vídeos</button>
        <button className={`btn ${tab === "notas" ? "" : "sec"}`} aria-pressed={tab === "notas"} onClick={() => setTab("notas")}>Minhas notas</button>
      </div>

      {tab === "videos" ? <Videos /> : <>

      <div className="card mt-3 flex flex-wrap items-center gap-3">
        <input id="share" type="checkbox" disabled checked={sharing} className="w-6 h-6" aria-describedby="share-d" />
        <label htmlFor="share" className="font-semibold">Compartilhar o feed com convidados</label>
        <span id="share-d" className="text-sm text-tinta-2">Desligado. Recurso preparado, mas ainda não ativado.</span>
      </div>

      <div className="flex flex-wrap gap-3 mt-3">
        <div><label className="lbl !mt-0" htmlFor="fb">Livro</label>
          <select id="fb" className="field" value={bookId} onChange={(e) => setBookId(e.target.value)}>
            <option value="">Todos</option>{books.map(([id, t]) => <option key={id} value={id}>{t}</option>)}
          </select></div>
        <div><label className="lbl !mt-0" htmlFor="ft">Tema</label>
          <select id="ft" className="field" value={theme} onChange={(e) => setTheme(e.target.value)}>
            <option value="">Todos</option>{themes.map((t) => <option key={t}>{t}</option>)}
          </select></div>
      </div>

      {loading ? <p className="mt-6" role="status">Carregando…</p> : !shown.length ? <p className="mt-6 text-tinta-2">Nenhuma nota no feed.</p> : (
        <ol className="mt-6 space-y-4">
          {shown.map((n) => (
            <li key={n.id} className="card flex gap-4">
              <Cover book={n.books} className="w-20 aspect-[2/3] shrink-0 text-sm" />
              <article className="flex-1">
                <p className="text-sm text-tinta-2">
                  <time dateTime={n.note_date}>{new Date(n.note_date + "T00:00").toLocaleDateString("pt-BR")}</time> · <strong>{n.books.title}</strong>
                  {n.chapter_page && ` · ${n.chapter_page}`}
                </p>
                <p className="font-serif text-xl mt-1">{n.key_idea || n.body.slice(0, 100)}</p>
                {n.tags.length > 0 && (
                  <ul className="flex flex-wrap gap-2 mt-2" aria-label="Tags">
                    {n.tags.map((t, i) => <li key={t} className={`px-2 rounded-full text-sm border ${i === 0 ? "bg-nilo text-white border-nilo" : "border-[#b9a98a]"}`}>{t}</li>)}
                  </ul>
                )}
              </article>
            </li>
          ))}
        </ol>
      )}
      </>}
    </div>
  );
}
