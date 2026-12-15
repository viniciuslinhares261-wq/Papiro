"use client";
import { useEffect, useRef, useState } from "react";
import { contextOf, INTENTS, loadMemory, localReply, localSearch, type Intent } from "@/lib/preceptor";
import { removeNote, saveNote } from "@/lib/minhas-notas";
import type { Book } from "@/lib/models";
import { addImage, deleteImage, loadImages, saveCaption } from "@/lib/imagens";
import { illustrate } from "@/lib/ilustrar";

/** A nota guardada a partir de uma mensagem, para o mestre poder ilustrar. */
export type Guardada = { bookId: string; noteId: string; title: string; body: string };
/** `note` é o texto a guardar quando difere da mensagem; `saved` e `noteId` registram onde foi guardada.
    `img` é a ilustração, mostrada só enquanto a página está aberta. */
export type Msg = { role: "user" | "assistant"; content: string; note?: string; saved?: string; noteId?: string; nota?: Guardada; drawn?: boolean; img?: string };

const plano = (s: string) => s.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").trim();
/** "anota no Antifrágil: texto" (também guarde, salve; o livro é opcional). */
const PEDIDO = /^\s*(?:anota|anote|guarda|guarde|salva|salve)(?:\s+(?:isso|isto|esta nota|essa nota|a nota|uma nota))?(?:\s+(?:em|no|na|do livro|no livro)\s+([^:\n]+?))?\s*:\s*([\s\S]+)$/i;
const KEY = "papiro-preceptor";
const HELLO: Msg = { role: "assistant", content: "Salve! Sou Lúcio, seu preceptor. Guardo os trechos que você marca, faço perguntas, ligo ideias entre seus livros e sugiro leituras. Por onde começamos?" };

/** Retrato original de um preceptor romano: barba grisalha, louros e toga de barra púrpura. */
export function Retrato({ size = 56 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 100 100" aria-hidden="true" className="shrink-0 rounded-full">
      <circle cx="50" cy="50" r="50" fill="#1f5c4a" />
      {/* toga */}
      <path d="M14 100c2-22 16-30 36-30s34 8 36 30z" fill="#f4ecd8" />
      <path d="M62 72c10 4 16 13 17 28H68c0-12-4-22-10-28z" fill="#7a2f4f" />
      <path d="M26 80c10 6 20 14 26 20M38 72c6 8 16 16 20 28" stroke="#cbbd97" strokeWidth="2" fill="none" />
      {/* rosto */}
      <path d="M43 62h14v12l-7 5-7-5z" fill="#c98f6a" />
      <ellipse cx="50" cy="44" rx="20" ry="23" fill="#dba57e" />
      <ellipse cx="29.5" cy="46" rx="3.5" ry="6" fill="#dba57e" />
      <ellipse cx="70.5" cy="46" rx="3.5" ry="6" fill="#dba57e" />
      {/* barba e bigode */}
      <path d="M31 48c0 20 8 30 19 30s19-10 19-30c-3 8-7 10-10 10-3-3-6-3-9-2-3-1-6-1-9 2-3 0-7-2-10-10z" fill="#d9d6cd" />
      <path d="M40 62c3-3 7-4 10-2 3-2 7-1 10 2-3 1-7 2-10 0-3 2-7 1-10 0z" fill="#efece4" />
      <path d="M45 66q5 3 10 0" stroke="#8a5a45" strokeWidth="1.6" fill="none" strokeLinecap="round" />
      {/* olhos, sobrancelhas, nariz */}
      <path d="M37 41q5-4 10-1M53 40q5-3 10 1" stroke="#b9b5aa" strokeWidth="3" fill="none" strokeLinecap="round" />
      <circle cx="42" cy="46" r="2.2" fill="#2b2118" />
      <circle cx="58" cy="46" r="2.2" fill="#2b2118" />
      <path d="M50 45l-3 11q3 2 6 0" stroke="#a96f50" strokeWidth="1.6" fill="none" strokeLinecap="round" />
      {/* cabelo e coroa de louros */}
      <path d="M31 40c-2-6 0-12 4-15M69 40c2-6 0-12-4-15" stroke="#d9d6cd" strokeWidth="6" fill="none" strokeLinecap="round" />
      {[[31, 33, -55], [34, 26, -35], [40, 21, -15], [69, 33, 55], [66, 26, 35], [60, 21, 15]].map(([x, y, a]) => (
        <ellipse key={`${x}-${y}`} cx={x} cy={y} rx="3.2" ry="7" fill="#c9962b" transform={`rotate(${a} ${x} ${y})`} />
      ))}
    </svg>
  );
}

/** A conversa com o mestre: a mesma na janela flutuante e na página do preceptor. */
export function useChat() {
  const [log, setLog] = useState<Msg[]>([HELLO]);
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const [simple, setSimple] = useState(false); // sem Claude: responde só com o caderno
  const followUp = useRef<string | null>(null);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(KEY) ?? "[]");
      if (saved.length) setLog(saved);
    } catch { /* conversa antiga ilegível: começa de novo */ }
    setReady(true);
  }, []);
  useEffect(() => { if (ready) localStorage.setItem(KEY, JSON.stringify(log.slice(-40).map((m) => ({ ...m, img: undefined })))); }, [log, ready]);

  const say = (content: string, img?: string) => setLog((l) => [...l.slice(0, -1), { role: "assistant", content, img }]);

  async function send(content: string, intent?: Intent, draw?: boolean, about?: string) {
    if (!content.trim() || busy) return;
    const pedido = content.match(PEDIDO);
    const history: Msg[] = [...log, { role: "user", content, note: pedido?.[2].trim() }];
    setLog([...history, { role: "assistant", content: "…" }]);
    setText("");
    setBusy(true);
    try {
      const memory = await loadMemory(); // sempre atual: inclui o que acabou de ser marcado
      if (pedido) {
        const nome = plano(pedido[1] ?? "");
        const book = nome ? memory.books.find((b) => plano(b.title).includes(nome)) : undefined;
        if (!book) {
          say("Em qual livro? Toque em “Guardar como nota”, embaixo da sua mensagem, e escolha.");
          return;
        }
        await keep(history.length - 1, book, pedido[2].trim(), draw);
        return;
      }
      const res = await fetch("/api/preceptor", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ messages: history, context: about ? `${contextOf(memory)}\n\n${about}` : contextOf(memory) }),
      });
      if (res.ok && res.body) {
        setSimple(false);
        const reader = res.body.getReader();
        const decoder = new TextDecoder();
        let answer = "";
        for (;;) {
          const { done, value } = await reader.read();
          if (done) break;
          answer += decoder.decode(value, { stream: true });
          say(answer);
        }
        return;
      }
      const { error } = await res.json().catch(() => ({ error: "Não consegui responder agora." }));
      if (error !== "sem_credencial" && res.status !== 403) { say(error); return; }
      setSimple(true);
      const reply = intent ? localReply(intent, memory)
        : followUp.current ? { text: followUp.current }
        : localSearch(content, memory);
      followUp.current = "followUp" in reply ? reply.followUp ?? null : null;
      say(reply.text);
    } catch {
      say("Perdi o fio da conversa. Verifique se o site continua no ar e tente de novo.");
    } finally {
      setBusy(false);
    }
  }

  /** Guarda como nota a mensagem de posição `i` e avisa na conversa. */
  async function keep(i: number, book: Book, body: string, draw?: boolean, chapter = "") {
    const { noteId } = await saveNote({ bookId: book.id, newTitle: "", newAuthor: "", chapter, body, tags: [] });
    const aviso: Msg = { role: "assistant", content: `Guardei em ${book.title}. Está nas notas desse livro.` };
    setLog((l) => {
      const list = l.map((m, n) => (n === i ? { ...m, saved: book.title, noteId, nota: { bookId: book.id, noteId, title: book.title, body } } : m));
      // o aviso ocupa o lugar do "…" quando ele existe
      return list[list.length - 1]?.content === "…" ? [...list.slice(0, -1), aviso] : [...list, aviso];
    });
    if (draw) await desenhar(i, { bookId: book.id, noteId, title: book.title, body });
  }
  /** Ilustra a nota e mostra o desenho na conversa. */
  async function desenhar(i: number, nota: Guardada) {
    setLog((l) => [...l, { role: "assistant", content: "Estou desenhando…" }]);
    try {
      const { file, byClaude, caption } = await illustrate(nota.title, nota.body, []);
      const image = await addImage(nota.bookId, nota.noteId, file);
      await saveCaption(image, caption);
      setLog((l) => l.map((m, n) => (n === i ? { ...m, drawn: true } : m)));
      say(byClaude ? "Desenhei uma ilustração para a nota." : "Fiz um cartão ilustrado simples para a nota; desenhos próprios, só quando eu estiver ligado ao Claude.", image.url);
    } catch { say("Não consegui desenhar desta vez."); }
  }
  async function ilustrar(i: number) {
    if (busy || !log[i].nota) return;
    setBusy(true);
    await desenhar(i, log[i].nota!);
    setBusy(false);
  }
  async function guardar(i: number, book: Book) {
    try { await keep(i, book, log[i].note ?? log[i].content); }
    catch { setLog((l) => [...l, { role: "assistant", content: "Não consegui guardar a nota." }]); }
  }
  /** Guarda direto como nota de um livro, sem passar pela conversa com o Claude. */
  async function anotar(book: Book, body: string, chapter: string, draw?: boolean) {
    if (!body.trim() || busy) return false;
    const history: Msg[] = [...log, { role: "user", content: chapter ? `${chapter}: ${body}` : body, note: body }];
    setLog(history);
    setBusy(true);
    try { await keep(history.length - 1, book, body, draw, chapter); return true; }
    catch { setLog((l) => [...l, { role: "assistant", content: "Não consegui guardar a nota." }]); return false; }
    finally { setBusy(false); }
  }
  async function desguardar(i: number) {
    try {
      const { nota } = log[i];
      if (nota) for (const image of (await loadImages(nota.bookId)).filter((x) => x.note_id === nota.noteId)) await deleteImage(image);
      await removeNote(log[i].noteId!);
      setLog((l) => [...l.map((m, n) => (n === i ? { ...m, saved: undefined, noteId: undefined, nota: undefined, drawn: undefined } : m)), { role: "assistant", content: "Apaguei essa nota." }]);
    } catch { setLog((l) => [...l, { role: "assistant", content: "Não consegui apagar a nota." }]); }
  }

  const clear = () => { setLog([HELLO]); followUp.current = null; };
  /** Relê a conversa guardada: ela pode ter continuado em outra janela do mestre. */
  const reload = () => {
    try { const saved = JSON.parse(localStorage.getItem(KEY) ?? "[]"); if (saved.length && !busy) setLog(saved); } catch {}
  };
  return { log, setLog, say, send, anotar, reload, clear, guardar, desguardar, ilustrar, text, setText, busy, setBusy, simple, setSimple };
}

/** Embaixo de cada mensagem da pessoa: guardar como nota de um livro. */
function Guardar({ m, onSave, onUndo, onDraw }: { m: Msg; onSave: (b: Book) => void; onUndo: () => void; onDraw: () => void }) {
  const [books, setBooks] = useState<Book[] | null>(null);
  const link = "min-h-8 px-1 text-sm underline text-tinta-2";
  if (m.saved) {
    return (
      <p className="text-right text-sm text-nilo">
        ✓ Guardada em {m.saved}{m.nota && !m.drawn && <button type="button" className="ml-2 min-h-8 px-1 text-sm font-semibold underline text-nilo" onClick={onDraw}>✦ Lúcio ilustra</button>}{m.noteId && <button type="button" className={`${link} ml-2`} onClick={onUndo}>Desfazer</button>}
      </p>
    );
  }
  if (!m.note && (m.content.trim().length < 20 || INTENTS.some((i) => i.prompt === m.content))) return null;
  return (
    <p className="text-right">
      {books ? (
        <select autoFocus aria-label="Guardar no livro" defaultValue="" className="min-h-9 max-w-full rounded-lg border border-[#d8ccaa] bg-white px-2 text-sm"
          onChange={(e) => { const b = books.find((x) => x.id === e.target.value); setBooks(null); if (b) onSave(b); }}>
          <option value="">Em qual livro?</option>
          {books.map((b) => <option key={b.id} value={b.id}>{b.title}</option>)}
        </select>
      ) : (
        <button type="button" className={link} onClick={async () => setBooks((await loadMemory()).books)}>Guardar como nota</button>
      )}
    </p>
  );
}

export function Balao({ m, onSave, onUndo, onDraw }: { m: Msg; onSave?: (b: Book) => void; onUndo?: () => void; onDraw?: () => void }) {
  if (m.role === "user" && onSave && onUndo && onDraw) {
    return <div className="space-y-1"><Balao m={m} /><Guardar m={m} onSave={onSave} onUndo={onUndo} onDraw={onDraw} /></div>;
  }
  if (m.img) {
    return (
      <div className="space-y-2">
        <Balao m={{ ...m, img: undefined }} />
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={m.img} alt="Ilustração criada para a nota" className="w-full max-w-md rounded-md border border-[#e6dcc0]" />
      </div>
    );
  }
  return (
    <p className={`whitespace-pre-wrap rounded-2xl px-3 py-2 max-w-[90%] ${m.role === "user" ? "ml-auto bg-nilo text-white rounded-br-sm" : "bg-white border border-[#e6dcc0] font-serif rounded-bl-sm"}`}>
      {m.content}
    </p>
  );
}

export function Preceptor() {
  const [open, setOpen] = useState(false);
  const { log, send, reload, clear, guardar, desguardar, ilustrar, text, setText, busy, simple } = useChat();
  const end = useRef<HTMLDivElement>(null);
  useEffect(() => { end.current?.scrollIntoView({ block: "end" }); }, [log, open]);

  if (!open) {
    return (
      <button onClick={() => { reload(); setOpen(true); }} aria-label="Conversar com o preceptor Lúcio"
        className="preceptor-flutuante fixed z-30 bottom-4 right-4 rounded-full border-4 border-ouro shadow-xl cursor-pointer bg-nilo">
        <Retrato size={60} />
      </button>
    );
  }

  return (
    <section aria-label="Preceptor Lúcio" onKeyDown={(e) => e.key === "Escape" && setOpen(false)}
      className="fixed z-30 bottom-3 right-3 flex flex-col w-[min(25rem,calc(100vw-1.5rem))] h-[min(36rem,calc(100vh-1.5rem))] rounded-2xl border-2 border-ouro bg-papel shadow-2xl overflow-hidden">
      <header className="flex items-center gap-3 bg-nilo-2 text-papel px-3 py-2">
        <Retrato size={44} />
        <div className="flex-1 min-w-0">
          <p className="font-serif text-lg leading-tight">Mestre Lúcio</p>
          <p className="text-xs text-papel/75">{simple ? "Modo simples: ainda sem o Claude" : "Seu preceptor"}</p>
        </div>
        <button className="min-h-11 px-2 text-sm underline" onClick={clear}>Limpar</button>
        <button className="min-h-11 min-w-11 text-xl" onClick={() => setOpen(false)} aria-label="Fechar o preceptor">✕</button>
      </header>

      <div className="flex-1 overflow-y-auto p-3 space-y-3" role="log" aria-live="polite">
        {log.map((m, i) => <Balao key={i} m={m} onSave={(b) => guardar(i, b)} onUndo={() => desguardar(i)} onDraw={() => ilustrar(i)} />)}
        <div ref={end} />
      </div>

      <div className="flex flex-wrap gap-1.5 px-3 pb-2">
        {INTENTS.map((i) => (
          <button key={i.id} disabled={busy} onClick={() => send(i.prompt, i.id)}
            className="shrink-0 min-h-10 rounded-full border border-nilo text-nilo bg-white px-3 text-sm font-semibold disabled:opacity-50">
            {i.label}
          </button>
        ))}
      </div>
      <form className="flex gap-2 border-t border-[#e6dcc0] p-3" onSubmit={(e) => { e.preventDefault(); send(text); }}>
        <label htmlFor="preceptor-msg" className="sr-only">Sua mensagem ao preceptor</label>
        <input id="preceptor-msg" className="field" autoFocus autoComplete="off" placeholder="Escreva ao mestre…" value={text} onChange={(e) => setText(e.target.value)} />
        <button className="btn" disabled={busy || !text.trim()}>Enviar</button>
      </form>
    </section>
  );
}
