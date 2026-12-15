"use client";
import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { findPdf, pdfAddress, removePdf, savePdf } from "@/lib/pdf";
import { isDemo } from "@/lib/demo";
import type { Book } from "@/lib/models";
import { LucioNaLeitura } from "./NotaDeLeitura";

/** Botões para enviar, ler e remover o PDF do livro, com o leitor logo abaixo. */
export function PdfDoLivro({ book, onChange, onNote, leitorEm }: { book: Book; onChange: () => void; onNote: () => void; leitorEm?: HTMLElement | null }) {
  const [name, setName] = useState<string | null | undefined>(undefined); // undefined: ainda procurando
  const [url, setUrl] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const reader = useRef<HTMLElement>(null);
  const [big, setBig] = useState(false); // leitor ocupando a janela inteira
  useEffect(() => { if (!url) setBig(false); }, [url]);
  useEffect(() => {
    if (!big) return;
    document.documentElement.style.overflow = "hidden";
    // Esc dentro do Lúcio só recolhe o chat.
    const esc = (e: KeyboardEvent) => { if (e.key === "Escape" && !(e.target as Element).closest?.(".nota-de-leitura")) setBig(false); };
    window.addEventListener("keydown", esc);
    return () => { document.documentElement.style.overflow = ""; window.removeEventListener("keydown", esc); };
  }, [big]);
  useEffect(() => { if (url) reader.current?.scrollIntoView({ block: "start", behavior: "smooth" }); }, [url]);

  useEffect(() => { findPdf(book).then(setName).catch(() => setName(null)); }, [book]);
  useEffect(() => () => { if (url?.startsWith("blob:")) URL.revokeObjectURL(url); }, [url]);

  async function run(task: () => Promise<void>) {
    setBusy(true); setErr("");
    try { await task(); } catch (e) { setErr(e instanceof Error ? e.message : "Algo deu errado com o PDF."); }
    setBusy(false);
  }
  const send = (file?: File) => file && run(async () => {
    await savePdf(book, file);
    setUrl(null);
    setName(isDemo() ? file.name : "PDF do livro");
    onChange();
  });
  const read = () => run(async () => setUrl(await pdfAddress(book)));
  const remove = () => {
    if (!confirm("Remover o PDF deste livro? O arquivo no seu computador não é apagado.")) return;
    run(async () => { await removePdf(book); setUrl(null); setName(null); onChange(); });
  };

  if (name === undefined) return null;
  const picker = (label: string) => (
    <label className={`btn sec cursor-pointer focus-within:outline-2 ${busy ? "opacity-50" : ""}`}>
      {label}
      <input type="file" accept="application/pdf,.pdf" className="sr-only" disabled={busy}
        onChange={(e) => { const input = e.target; send(input.files?.[0]); input.value = ""; }} />
    </label>
  );

  const leitor = url && (
        <section ref={reader} className="basis-full" aria-label={`Leitor de PDF de ${book.title}`}>
          {/* Expandir só troca as classes: o PDF não recarrega e a conversa continua. */}
          <div className={big ? "fixed inset-0 z-50 flex flex-col bg-papel p-2 sm:p-3" : ""}>
            <div className="flex flex-wrap items-center gap-4 mb-2">
              <button type="button" className="btn sec !min-h-9 !px-3 !py-1 !text-sm" aria-pressed={big} onClick={() => setBig(!big)}>
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <path d={big ? "M4 14h6v6 M20 10h-6V4 M14 10l7-7 M3 21l7-7" : "M15 3h6v6 M9 21H3v-6 M21 3l-7 7 M3 21l7-7"} />
                </svg>
                {big ? "Reduzir" : "Expandir"}
              </button>
              <a href={url} target="_blank" rel="noopener" className="underline">Abrir em outra aba</a>
            </div>
            <div className={big ? "relative flex-1 min-h-0" : "relative"}>
              <iframe src={url} title={`PDF de ${book.title}`} className={`block w-full rounded-lg border border-[#d9cba9] bg-white ${big ? "h-full" : "h-[85vh] min-h-105"}`} />
              <LucioNaLeitura book={book} url={url} onChange={onNote} />
            </div>
          </div>
        </section>
      );

  return (
    <>
      <div className="flex flex-wrap gap-2 sm:ml-auto">
        {name ? (
          <>
            <button type="button" className="btn" disabled={busy} onClick={url ? () => setUrl(null) : read}>{url ? "Fechar PDF" : "Ler PDF"}</button>
            {picker("Trocar PDF")}
            <button type="button" className="btn danger" disabled={busy} onClick={remove}>Remover</button>
          </>
        ) : picker(busy ? "Enviando…" : "Enviar PDF")}
      </div>
      {name && (
        <p className="basis-full text-sm text-tinta-2 break-all">
          {name}{isDemo() && " · guardado só neste navegador"}
        </p>
      )}
      {err && <p role="alert" className="basis-full text-argila font-semibold">{err}</p>}
      {leitorEm ? createPortal(leitor, leitorEm) : leitor}
    </>
  );
}