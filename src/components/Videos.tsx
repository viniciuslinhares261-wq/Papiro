"use client";
import { useCallback, useEffect, useState } from "react";
import { sb } from "@/lib/supabase";
import { addVideo, deleteVideo, loadVideos, youtubeId, type Video } from "@/lib/videos";
import type { Book } from "@/lib/models";

/** Mostra a miniatura e só carrega o player do YouTube quando a pessoa clica. */
function Player({ video }: { video: Video }) {
  const [playing, setPlaying] = useState(false);
  if (playing) {
    return (
      <iframe className="w-full aspect-video" title={video.title} allowFullScreen
        allow="autoplay; encrypted-media; picture-in-picture" referrerPolicy="strict-origin-when-cross-origin"
        src={`https://www.youtube-nocookie.com/embed/${video.youtube_id}?autoplay=1`} />
    );
  }
  return (
    <button className="relative block w-full aspect-video cursor-pointer bg-nilo-3" onClick={() => setPlaying(true)} aria-label={`Assistir: ${video.title}`}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={`https://i.ytimg.com/vi/${video.youtube_id}/hqdefault.jpg`} alt="" loading="lazy" className="w-full h-full object-cover" />
      <span aria-hidden="true" className="absolute inset-0 m-auto w-10 h-10 rounded-full bg-argila text-white text-base flex items-center justify-center shadow-lg">▶</span>
    </button>
  );
}

export function Videos() {
  const [books, setBooks] = useState<Book[]>([]);
  const [videos, setVideos] = useState<Video[]>([]);
  const [bookId, setBookId] = useState("");
  const [target, setTarget] = useState("");
  const [link, setLink] = useState("");
  const [title, setTitle] = useState("");
  const [msg, setMsg] = useState("");
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    const { data } = await sb().from("books").select("*").order("title");
    const list = (data as Book[]) ?? [];
    setBooks(list);
    try {
      setVideos(await loadVideos(list));
    } catch {
      setMsg("Não consegui carregar os vídeos. Confira se o supabase/fase5.sql já foi executado.");
    }
    setLoading(false);
  }, []);
  useEffect(() => { load(); }, [load]);

  async function add(e: React.FormEvent) {
    e.preventDefault();
    const youtube_id = youtubeId(link);
    const book = books.find((b) => b.id === (target || bookId));
    if (!book) return setMsg("Escolha o livro do vídeo.");
    if (!youtube_id) return setMsg("Cole um link de vídeo do YouTube.");
    try {
      await addVideo({ book_id: book.id, youtube_id, title: title.trim() || `Vídeo sobre ${book.title}` });
      setLink(""); setTitle(""); setBookId(book.id); setMsg("Vídeo adicionado.");
      load();
    } catch {
      setMsg("Não foi possível salvar o vídeo.");
    }
  }

  async function remove(v: Video) {
    if (!confirm(`Remover o vídeo “${v.title}”?`)) return;
    try { await deleteVideo(v.id); load(); } catch { setMsg("Não foi possível remover o vídeo."); }
  }

  const groups = books
    .filter((b) => !bookId || b.id === bookId)
    .map((b) => ({ book: b, list: videos.filter((v) => v.book_id === b.id) }))
    .filter((g) => g.list.length);

  return (
    <div>
      <div className="max-w-sm mt-4">
        <label className="lbl !mt-0" htmlFor="vl">Livro</label>
        <select id="vl" className="field" value={bookId} onChange={(e) => { setBookId(e.target.value); setTarget(""); setMsg(""); }}>
          <option value="">Todos</option>
          {books.map((b) => <option key={b.id} value={b.id}>{b.title}</option>)}
        </select>
      </div>

      {loading ? <p className="mt-6" role="status">Carregando…</p> : !groups.length ? (
        <p className="mt-6 text-tinta-2">Nenhum vídeo ainda. Adicione o primeiro abaixo.</p>
      ) : groups.map(({ book, list }) => (
        <section key={book.id} className="mt-6" aria-label={`Vídeos sobre ${book.title}`}>
          <h2 className="font-serif text-2xl">{book.title}</h2>
          <ul className="mt-2 grid gap-3 grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 max-w-4xl">
            {list.map((v) => (
              <li key={v.id} className="card !p-0 overflow-hidden">
                <Player video={v} />
                <div className="p-2">
                  <p className="text-sm font-semibold leading-snug line-clamp-2">{v.title}</p>
                  {v.channel && <p className="text-xs text-tinta-2 mt-0.5">{v.channel}</p>}
                  {v.example
                    ? <p className="text-xs text-tinta-2 mt-1">Exemplo</p>
                    : <button className="btn danger mt-2" onClick={() => remove(v)}>Remover</button>}
                </div>
              </li>
            ))}
          </ul>
        </section>
      ))}

      <form onSubmit={add} className="card mt-6" aria-label="Adicionar vídeo">
        <h2 className="font-serif text-2xl">Adicionar vídeo</h2>
        <label className="lbl" htmlFor="vb">Livro</label>
        <select id="vb" className="field" value={target || bookId} onChange={(e) => setTarget(e.target.value)}>
          <option value="">Escolha um livro</option>
          {books.map((b) => <option key={b.id} value={b.id}>{b.title}</option>)}
        </select>
        <label className="lbl" htmlFor="vu">Link do YouTube</label>
        <input id="vu" className="field" inputMode="url" placeholder="https://www.youtube.com/watch?v=…" value={link} onChange={(e) => setLink(e.target.value)} />
        <label className="lbl" htmlFor="vt">Título (opcional)</label>
        <input id="vt" className="field" value={title} onChange={(e) => setTitle(e.target.value)} />
        <button className="btn mt-3">Adicionar</button>
        {msg && <p role="status" className="mt-2 font-semibold">{msg}</p>}
      </form>
    </div>
  );
}
