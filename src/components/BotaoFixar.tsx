"use client";
import { alternarFixo } from "@/lib/fixar";
import type { Book } from "@/lib/models";

/** Botão de alfinete: fixa ou desafixa o livro no topo das listas. */
export function BotaoFixar({ book, onChange, className = "" }: { book: Book; onChange: () => void; className?: string }) {
  const fixado = !!book.pinned;
  return (
    <button type="button" aria-pressed={fixado} aria-label={`${fixado ? "Desafixar" : "Fixar"} ${book.title}`}
      title={fixado ? "Desafixar" : "Fixar no topo"}
      onClick={async (e) => { e.preventDefault(); e.stopPropagation(); try { await alternarFixo(book); } catch (x) { alert(x instanceof Error ? x.message : "Não consegui fixar."); } onChange(); }}
      className={`inline-grid size-6 shrink-0 place-items-center rounded-full border cursor-pointer ${fixado ? "border-nilo bg-nilo text-white" : "border-[#d8ccaa] bg-transparent text-tinta-2 hover:text-nilo"} ${className}`}>
      <svg viewBox="0 0 24 24" width="12" height="12" fill={fixado ? "currentColor" : "none"} stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="M12 17v5M9 3h6l-1 6 3 3v2H7v-2l3-3z" />
      </svg>
    </button>
  );
}