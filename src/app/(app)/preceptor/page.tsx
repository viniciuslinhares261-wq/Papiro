"use client";
import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { Balao, Retrato, useChat, type Msg } from "@/components/Preceptor";
import { contextOf, INTENTS, loadMemory, type Memory } from "@/lib/preceptor";
import { removeNote, saveNote, type Saved } from "@/lib/minhas-notas";
import { addImage, deleteImage, loadImages, saveCaption } from "@/lib/imagens";
import { illustrate } from "@/lib/ilustrar";
import { baixarTexto, exportarNotas } from "@/lib/exportar";
import type { Book, Note } from "@/lib/models";

const NOVO = "__novo";

/** Uma nota de outro livro que conversa com a recém-anotada (mesmo tema ou palavras em comum). */
function parecida(memory: Memory, saved: Saved, body: string, tags: string[]) {
  const words = [...new Set(body.toLowerCase().match(/[\p{L}]{6,}/gu) ?? [])];
  const score = (n: Note) =>
    n.tags.filter((t) => tags.includes(t)).length * 3 + words.filter((w) => `${n.key_idea} ${n.body}`.toLowerCase().includes(w)).length;
  return memory.notes
    .filter((n) => n.book_id !== saved.bookId)
    .map((n) => ({ n, s: score(n) }))
    .filter((x) => x.s >= 2)
    .sort((a, b) => b.s - a.s)[0]?.n;
}

export default function PaginaPreceptor() {
  const { log, setLog, say, send, clear, guardar, desguardar, ilustrar, busy, setBusy, simple, setSimple } = useChat();
  const [extra, setExtra] = useState(false); // página e temas, opcionais
  const [books, setBooks] = useState<Book[]>([]);
  const [bookId, setBookId] = useState("");
  const [novo, setNovo] = useState({ title: "", author: "" });
  const [chapter, setChapter] = useState("");
  const [body, setBody] = useState("");
  const [tags, setTags] = useState("");
  const [fotos, setFotos] = useState<File[]>([]);
  const [desenhar, setDesenhar] = useState(false); // pedir ao mestre uma ilustração da nota
  const [desenho, setDesenho] = useState("");
  const [last, setLast] = useState<Saved | null>(null);
  const [below, setBelow] = useState(false); // há conversa abaixo do que se vê
  const [baixado, setBaixado] = useState("");
  const stick = useRef(true);

  const loadBooks = useCallback(async () => setBooks((await loadMemory()).books), []);
  useEffect(() => { loadBooks(); }, [loadBooks]);
  // A página inteira rola; acompanha a resposta enquanto a pessoa estiver no fim.
  const toBottom = useCallback(() => window.scrollTo({ top: document.documentElement.scrollHeight }), []);
  useEffect(() => {
    const check = () => {
      const far = document.documentElement.scrollHeight - window.innerHeight - window.scrollY > 80;
      stick.current = !far;
      setBelow(far);
    };
    window.addEventListener("scroll", check, { passive: true });
    window.addEventListener("resize", check);
    return () => { window.removeEventListener("scroll", check); window.removeEventListener("resize", check); };
  }, []);
  useEffect(() => { stick.current = true; }, [log.length]);
  useEffect(() => { if (stick.current) toBottom(); }, [log, last, busy, toBottom]);

  // Com um livro escolhido, o texto é guardado como nota; sem livro, é conversa.
  const anotando = !!bookId;
  const ready = !!body.trim() && (bookId !== NOVO || !!novo.title.trim());

  async function entregar(e: React.FormEvent) {
    e.preventDefault();
    if (!ready || busy) return;
    if (!anotando) {
      const pergunta = body.trim();
      setBody(""); setLast(null);
      await send(pergunta, undefined, desenhar);
      setDesenhar(false);
      return;
    }
    setBusy(true);
    const clean = body.trim();
    const list = tags.split(",").map((t) => t.trim().toLowerCase()).filter(Boolean).slice(0, 3);
    const title = bookId === NOVO ? novo.title.trim() : books.find((b) => b.id === bookId)?.title ?? "";
    const mine: Msg = { role: "user", content: `Nota de ${title}${chapter.trim() ? ` (${chapter.trim()})` : ""}:\n${clean}` };
    const history = [...log, mine];
    setLog([...history, { role: "assistant", content: "…" }]);
    try {
      const saved = await saveNote({
        bookId: bookId === NOVO ? "" : bookId, newTitle: novo.title.trim(), newAuthor: novo.author.trim(),
        chapter: chapter.trim(), body: clean, tags: list,
      });
      setLast(saved);
      const nota = { bookId: saved.bookId, noteId: saved.noteId, title, body: clean };
      setLog((l) => l.map((m, n) => (n === history.length - 1 ? { ...m, saved: title, nota } : m)));
      let falhas = 0;
      for (const foto of fotos) await addImage(saved.bookId, saved.noteId, foto).catch(() => { falhas++; });
      const ilustra = fotos.length - falhas;
      setFotos([]);
      setDesenho("");
      let desenhou = "";
      if (desenhar) {
        say("Guardei a nota. Agora estou desenhando…");
        try {
          const { file, byClaude, caption } = await illustrate(title, clean, list);
          const image = await addImage(saved.bookId, saved.noteId, file);
          await saveCaption(image, caption);
          setDesenho(image.url);
          setLog((l) => l.map((m, n) => (n === history.length - 1 ? { ...m, drawn: true } : m)));
          desenhou = byClaude ? " Desenhei uma ilustração para ela."
            : " Fiz um cartão ilustrado simples; desenhos próprios, só quando eu estiver ligado ao Claude.";
        } catch { desenhou = " Não consegui desenhar desta vez."; }
        setDesenhar(false);
      }
      setBody(""); setChapter(""); setTags(""); setNovo({ title: "", author: "" }); setBookId(""); setExtra(false);
      const memory = await loadMemory();
      setBooks(memory.books);
      const total = memory.notes.filter((n) => n.book_id === saved.bookId).length;
      const guardado = `Guardei em ${title}. São ${total} ${total === 1 ? "nota" : "notas"} desse livro no seu caderno.`
        + (ilustra ? ` A nota ficou com ${ilustra} ${ilustra === 1 ? "imagem" : "imagens"}.` : "")
        + desenhou
        + (falhas ? " Não consegui abrir uma das imagens; use JPG, PNG ou WebP." : "");
      say(guardado);

      // Com o Claude, o mestre comenta a nota; sem ele, liga a outra nota do caderno.
      const res = await fetch("/api/preceptor", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          messages: [...history.slice(0, -1), { role: "user", content: `Acabei de anotar isto, e já está guardado. Comente, ligue a outra ideia do caderno e faça uma pergunta.\n\n${mine.content}` }],
          context: contextOf(memory),
        }),
      }).catch(() => null);
      if (res?.ok && res.body) {
        setSimple(false);
        const reader = res.body.getReader();
        const decoder = new TextDecoder();
        let answer = `${guardado}\n\n`;
        for (;;) {
          const { done, value } = await reader.read();
          if (done) break;
          answer += decoder.decode(value, { stream: true });
          say(answer);
        }
        return;
      }
      setSimple(true);
      const other = parecida(memory, saved, clean, list);
      const from = memory.books.find((b) => b.id === other?.book_id)?.title;
      say(other
        ? `${guardado}\n\nIsso me lembra o que você anotou em ${from}: “${other.key_idea || other.body}”\n\nAs duas ideias concordam ou se contradizem?`
        : `${guardado}\n\nCom suas palavras, onde você usaria essa ideia esta semana?`);
    } catch (err) {
      say(`Não consegui guardar a nota${err instanceof Error ? `: ${err.message}` : "."} O texto continua na caixa abaixo.`);
    } finally {
      setBusy(false);
    }
  }

  async function baixar() {
    try {
      const { nome, texto, total } = await exportarNotas();
      baixarTexto(nome, texto);
      setBaixado(`${total} notas baixadas em ${nome}. Anexe o arquivo numa conversa do Claude.`);
    } catch { setBaixado("Não consegui montar o arquivo de notas."); }
  }

  async function desfazer() {
    if (!last) return;
    try {
      for (const image of (await loadImages(last.bookId)).filter((i) => i.note_id === last.noteId)) await deleteImage(image);
      await removeNote(last.noteId);
      setLog((l) => l.map((m) => (m.nota?.noteId === last.noteId ? { ...m, saved: undefined, nota: undefined, drawn: undefined } : m)));
      setLast(null);
      setDesenho("");
      setBookId("");
      await loadBooks();
      setLog((l) => [...l, { role: "assistant", content: "Apaguei a última nota que você me entregou." }]);
    } catch {
      setLog((l) => [...l, { role: "assistant", content: "Não consegui apagar a nota." }]);
    }
  }

  const campo = "field !min-h-11 !py-2";

  return (
    <div className="pagina-preceptor mx-auto w-full max-w-4xl flex flex-col min-h-[calc(100dvh-6.5rem)] md:min-h-[calc(100dvh-4rem)]">
      <header className="sticky top-0 z-10 -mt-4 md:-mt-8 flex items-center gap-3 bg-papel py-3 border-b border-[#e6dcc0]">
        <Retrato size={44} />
        <div className="flex-1 min-w-0">
          <h1 className="font-serif !text-2xl !mb-0 !pb-0 leading-tight after:!hidden">Mestre Lúcio</h1>
          <p className="text-sm text-tinta-2">{simple ? "Modo simples: ainda sem o Claude" : "Seu preceptor"}</p>
        </div>
        <button className="min-h-11 px-2 text-sm text-tinta-2 underline" onClick={baixar}>Baixar notas</button>
        <button className="min-h-11 px-2 text-sm text-tinta-2 underline" onClick={() => { clear(); setLast(null); setDesenho(""); }}>Limpar</button>
      </header>

      <div className="flex-1 py-4 space-y-3" role="log" aria-live="polite">
        {log.map((m, i) => <Balao key={i} m={m} onSave={(b) => guardar(i, b)} onUndo={() => desguardar(i)} onDraw={() => ilustrar(i)} />)}
        {baixado && <p role="status" className="text-sm text-tinta-2">{baixado}</p>}
        {desenho && last && (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={desenho} alt="Ilustração criada para a última nota" className="w-full max-w-md rounded-md border border-[#e6dcc0]" />
        )}
        {last && !busy && (
          <p className="flex flex-wrap gap-4 text-sm">
            <Link href={`/livro/${last.bookId}`} className="underline font-semibold text-nilo">Ver nas notas do livro</Link>
            <button className="underline text-tinta-2" onClick={desfazer}>Desfazer</button>
          </p>
        )}
      </div>

      {/* caixa flutuante: a conversa passa por baixo dela */}
      <div className="sticky bottom-0 z-10 -mb-4 md:-mb-8 bg-gradient-to-t from-papel from-80% to-transparent pt-6 pb-2">
        {below && (
          <button type="button" onClick={toBottom} aria-label="Ir para o fim da conversa"
            className="absolute left-1/2 -top-6 -translate-x-1/2 size-11 rounded-full border border-[#d8ccaa] bg-white text-xl text-nilo shadow-md cursor-pointer">
            ↓
          </button>
        )}
      <form onSubmit={entregar} className="rounded-xl border border-[#d8ccaa] bg-white p-2 shadow-lg focus-within:border-nilo focus-within:ring-2 focus-within:ring-nilo/30">
        <label className="sr-only" htmlFor="pn">{anotando ? "Sua nota" : "Sua mensagem ao preceptor"}</label>
        <textarea id="pn" rows={1} value={body} onChange={(e) => setBody(e.target.value)}
          onKeyDown={(e) => { if (!anotando && e.key === "Enter" && !e.shiftKey) { e.preventDefault(); e.currentTarget.form?.requestSubmit(); } }}
          placeholder={anotando ? "Escreva ou cole sua nota…" : desenhar ? "Escolha o livro, ou escreva “anota no Antifrágil: …”" : "Converse com o mestre, ou escolha um livro para anotar…"}
          className="w-full resize-none field-sizing-content min-h-10 max-h-48 bg-transparent px-3 py-2 !outline-none" />

        {anotando && (extra || bookId === NOVO) && (
          <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4 pb-2">
            {bookId === NOVO && (
              <>
                <input className={campo} aria-label="Título do livro" placeholder="Título do livro" value={novo.title} onChange={(e) => setNovo({ ...novo, title: e.target.value })} />
                <input className={campo} aria-label="Autor" placeholder="Autor (opcional)" value={novo.author} onChange={(e) => setNovo({ ...novo, author: e.target.value })} />
              </>
            )}
            {extra && (
              <>
                <input className={campo} aria-label="Capítulo ou página" placeholder="Capítulo / página" value={chapter} onChange={(e) => setChapter(e.target.value)} />
                <input className={campo} aria-label="Temas" placeholder="Temas, separados por vírgula" value={tags} onChange={(e) => setTags(e.target.value)} />
              </>
            )}
          </div>
        )}

        {anotando && fotos.length > 0 && (
          <ul className="flex flex-wrap gap-2 px-2 pb-2" aria-label="Imagens da nota">
            {fotos.map((f, n) => (
              <li key={n} className="flex items-center gap-1 rounded-full bg-papel-2 pl-3 text-sm">
                <span className="max-w-40 truncate">{f.name}</span>
                <button type="button" className="min-h-8 min-w-8" aria-label={`Tirar ${f.name}`} onClick={() => setFotos(fotos.filter((_, x) => x !== n))}>✕</button>
              </li>
            ))}
          </ul>
        )}

        <div className="flex flex-wrap items-center gap-2">
          <label className="sr-only" htmlFor="pl">Livro da nota</label>
          <select id="pl" value={bookId} onChange={(e) => setBookId(e.target.value)}
            className="min-h-9 w-40 truncate rounded-lg border border-[#d8ccaa] bg-papel px-2 text-sm font-semibold text-nilo">
            <option value="">Só conversar</option>
            <optgroup label="Anotar em">
              {books.map((b) => <option key={b.id} value={b.id}>{b.title}</option>)}
            </optgroup>
            <option value={NOVO}>+ Outro livro…</option>
          </select>
          {anotando && (
            <button type="button" aria-expanded={extra} onClick={() => setExtra(!extra)} className="min-h-11 px-2 text-sm text-tinta-2 underline">
              {extra ? "Ocultar página e temas" : "+ página e temas"}
            </button>
          )}
          {anotando && (
            <label className="min-h-11 flex items-center px-2 text-sm text-tinta-2 underline cursor-pointer focus-within:outline-2">
              + imagem
              <input type="file" accept="image/*" multiple className="sr-only"
                onChange={(e) => { setFotos([...fotos, ...Array.from(e.target.files ?? [])]); e.target.value = ""; }} />
            </label>
          )}
          <button type="button" aria-pressed={desenhar} onClick={() => setDesenhar(!desenhar)}
            className={`min-h-9 rounded-lg border px-3 text-sm font-semibold ${desenhar ? "border-nilo bg-nilo text-white" : "border-[#d8ccaa] bg-white text-nilo"}`}>
            {desenhar ? "✓ " : "✦ "}Lúcio ilustra
          </button>
          <button className="btn ml-auto !min-h-9 !px-3 !py-1 !text-sm" disabled={busy || !ready}>{anotando ? "Entregar" : "Enviar"}</button>
        </div>
      </form>

      <div className="flex flex-wrap justify-center gap-2 mt-2">
        {INTENTS.map((i) => (
          <button key={i.id} disabled={busy} onClick={() => { setLast(null); send(i.prompt, i.id); }}
            className="min-h-9 rounded-full border border-[#d8ccaa] bg-white px-3 text-sm font-semibold text-nilo hover:border-nilo disabled:opacity-50">
            {i.label}
          </button>
        ))}
      </div>
      {!process.env.NEXT_PUBLIC_SUPABASE_URL && (
        <p className="mt-1 text-center text-xs text-tinta-2">As notas entregues aqui ficam salvas só neste navegador.</p>
      )}
      </div>
    </div>
  );
}
