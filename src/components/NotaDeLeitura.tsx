"use client";
import { useEffect, useRef, useState } from "react";
import { Balao, Retrato, useChat } from "./Preceptor";
import { isDemo } from "@/lib/demo";
import { explicarPagina, textoDaPagina } from "@/lib/explicar";
import type { Book } from "@/lib/models";

/** Lúcio suspenso sobre o leitor: responde perguntas, guarda notas e explica páginas deste livro. */
export function LucioNaLeitura({ book, url, onChange }: { book: Book; url: string; onChange: () => void }) {
  const { log, send, anotar, guardar, desguardar, ilustrar, busy, simple } = useChat();
  const [open, setOpen] = useState(() => window.innerWidth >= 768); // no celular começa recolhido
  const [mode, setMode] = useState<"perguntar" | "anotar" | "explicar">("perguntar");
  const [explained, setExplained] = useState<{ page: number; text: string } | null>(null);
  const [looking, setLooking] = useState(false);
  const [warn, setWarn] = useState("");
  const [body, setBody] = useState("");
  const [page, setPage] = useState("");
  const [draw, setDraw] = useState(false);
  const list = useRef<HTMLDivElement>(null);
  useEffect(() => { list.current?.scrollTo({ top: list.current.scrollHeight }); }, [log, open]);

  const note = mode === "anotar";
  const where = /^\d+$/.test(page.trim()) ? `p. ${page.trim()}` : page.trim();

  async function lookUp() {
    const n = Number(page.trim());
    if (!Number.isInteger(n) || n < 1) { setWarn("Informe o número da página que o leitor mostra."); return; }
    setLooking(true); setWarn(""); setExplained(null);
    try {
      const text = await textoDaPagina(url, n);
      if (!text) throw new Error("Essa página não tem texto para ler. PDF escaneado é só imagem.");
      await explicarPagina(book.title, text, (answer) => setExplained({ page: n, text: answer }));
    } catch (e) {
      setWarn(e instanceof Error ? e.message : "Não consegui ler essa página.");
    }
    setLooking(false);
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (mode === "explicar") { if (!looking) await lookUp(); return; }
    const text = body.trim();
    if (!text || busy) return;
    setBody("");
    if (note) {
      if (await anotar(book, text, where, draw)) setDraw(false);
      else setBody(text);
    } else {
      await send(text, undefined, false, `Agora a pessoa está lendo o PDF de “${book.title}”${book.author ? `, de ${book.author}` : ""}${where ? `, em ${where}` : ""}. Você não enxerga o PDF: se precisar do trecho, peça que o cole.`);
    }
    onChange();
  }

  if (!open) {
    return (
      <button type="button" onClick={() => setOpen(true)} aria-label="Abrir o preceptor Lúcio"
        className="nota-de-leitura absolute z-10 bottom-3 right-5 rounded-full border-4 border-ouro shadow-xl cursor-pointer bg-nilo">
        <Retrato size={56} />
      </button>
    );
  }

  return (
    <section aria-label="Preceptor Lúcio durante a leitura" onKeyDown={(e) => e.key === "Escape" && setOpen(false)}
      className="nota-de-leitura absolute z-10 bottom-3 right-5 flex flex-col w-[min(22rem,calc(100%-2.5rem))] h-[min(32rem,calc(100%-1.5rem))] rounded-2xl border-2 border-ouro bg-papel shadow-2xl overflow-hidden">
      <header className="flex items-center gap-2 bg-nilo-2 text-papel px-3 py-2">
        <Retrato size={36} />
        <div className="flex-1 min-w-0">
          <p className="font-serif leading-tight">Mestre Lúcio</p>
          <p className="text-xs text-papel/75">{simple ? "Modo simples: ainda sem o Claude" : "Lendo com você"}</p>
        </div>
        <button type="button" className="min-h-9 min-w-9 text-xl cursor-pointer" onClick={() => setOpen(false)} aria-label="Recolher o preceptor">–</button>
      </header>

      <div role="group" aria-label="O que o Lúcio faz" className="flex gap-1 px-2 pt-2">
        {([["perguntar", "Perguntar"], ["anotar", "Guardar nota"], ["explicar", "Explicar"]] as const).map(([value, label]) => (
          <button key={value} type="button" aria-pressed={mode === value} onClick={() => setMode(value)}
            className={`min-h-8 whitespace-nowrap rounded-full border px-3 text-sm font-semibold cursor-pointer ${mode === value ? "border-nilo bg-nilo text-white" : "border-[#d8ccaa] text-nilo"}`}>
            {label}
          </button>
        ))}
      </div>

      {mode === "explicar" ? (
        <div role="status" className="flex-1 min-h-0 overflow-y-auto px-3 py-2">
          {looking && !explained && <p className="text-sm text-tinta-2">Lendo a página…</p>}
          {warn && <p className="text-sm text-argila font-semibold">{warn}</p>}
          {!looking && !warn && !explained && <p className="text-sm text-tinta-2">Informe a página e eu explico, com palavras simples, o que o autor quis dizer.</p>}
          {explained && (
            <>
              <p className="text-xs uppercase tracking-widest text-tinta-2">Página {explained.page}</p>
              <p className="mt-1 whitespace-pre-wrap font-serif text-[15px] leading-relaxed">{explained.text}</p>
            </>
          )}
        </div>
      ) : (
        <div ref={list} role="log" aria-live="polite" className="flex-1 min-h-0 overflow-y-auto p-3 space-y-2 text-[15px]">
          {log.map((m, i) => (
            <Balao key={i} m={m} onSave={async (b) => { await guardar(i, b); onChange(); }}
              onUndo={async () => { await desguardar(i); onChange(); }} onDraw={async () => { await ilustrar(i); onChange(); }} />
          ))}
        </div>
      )}

      <form onSubmit={submit} className="border-t border-[#e6dcc0] p-2">
        {mode !== "explicar" && (
          <>
            <label className="sr-only" htmlFor="nl">{note ? "Sua nota" : "Sua pergunta"}</label>
            <textarea id="nl" rows={2} value={body} onChange={(e) => setBody(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter" && (note ? e.ctrlKey || e.metaKey : !e.shiftKey)) { e.preventDefault(); e.currentTarget.form?.requestSubmit(); }
              }}
              placeholder={note ? "Cole o trecho ou escreva a nota…" : "Pergunte ao mestre… (cole o trecho, se for sobre ele)"}
              className="w-full resize-none field-sizing-content min-h-14 max-h-32 rounded-lg border border-[#d8ccaa] bg-white px-3 py-2" />
          </>
        )}
        <div className="flex items-center gap-2 mt-2">
          <input aria-label="Página em que você está" placeholder="Página" value={page} onChange={(e) => setPage(e.target.value)}
            inputMode="numeric" className="min-h-9 w-20 min-w-0 rounded-lg border border-[#d8ccaa] bg-transparent px-2 text-sm" />
          {note && (
            <button type="button" aria-pressed={draw} onClick={() => setDraw(!draw)}
              className={`min-h-9 whitespace-nowrap rounded-lg border px-2 text-sm font-semibold cursor-pointer ${draw ? "border-nilo bg-nilo text-white" : "border-[#d8ccaa] text-nilo"}`}>
              {draw ? "✓ " : "✦ "}Ilustrar
            </button>
          )}
          <button className="btn ml-auto !min-h-9 !px-3 !py-1 !text-sm" disabled={mode === "explicar" ? looking || !page.trim() : busy || !body.trim()}>
            {mode === "explicar" ? "Explicar página" : note ? "Guardar" : "Perguntar"}
          </button>
        </div>
        {isDemo() && note && <p className="mt-1 text-xs text-tinta-2">As notas ficam salvas só neste navegador.</p>}
      </form>
    </section>
  );
}