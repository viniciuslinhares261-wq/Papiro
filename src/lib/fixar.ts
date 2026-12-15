/* Livros fixados: ficam no topo, e o resto em ordem alfabética.
   No modo demonstração a escolha fica neste navegador; com Supabase, na coluna books.pinned. */
import { sb } from "./supabase";
import { isDemo } from "./demo";
import type { Book } from "./models";

const KEY = "papiro-fixados";
const lerLocal = (): string[] => {
  try { return JSON.parse(localStorage.getItem(KEY) ?? "[]"); } catch { return []; }
};

/** Livros com o campo `pinned` preenchido, fixados primeiro e depois por título (A–Z). */
export function ordenar(books: Book[]): Book[] {
  const locais = isDemo() ? new Set(lerLocal()) : null;
  return books
    .map((b) => ({ ...b, pinned: locais ? locais.has(b.id) : !!b.pinned }))
    .sort((a, b) => Number(b.pinned) - Number(a.pinned) || a.title.localeCompare(b.title, "pt-BR", { sensitivity: "base" }));
}

export async function alternarFixo(book: Book): Promise<void> {
  if (isDemo()) {
    const ids = new Set(lerLocal());
    if (ids.has(book.id)) ids.delete(book.id); else ids.add(book.id);
    localStorage.setItem(KEY, JSON.stringify([...ids]));
    return;
  }
  const { error } = await sb().from("books").update({ pinned: !book.pinned }).eq("id", book.id);
  if (error) throw new Error(`${error.message}. Rode supabase/fase9.sql no Supabase.`);
}