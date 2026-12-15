/* O que entra no Repertório além dos livros: cursos, citações e verbetes. */
import { carregarCursos, type Anotacao, type Curso } from "./cursos";
import { sb } from "./supabase";

export type Citacao = { id: string; text: string; speaker: string | null; book_id: string; note_id: string | null };
export type Verbete = { id: string; term: string; definition: string; status: string; book_id: string; glossary_term_notes?: { note_id: string }[] };
export type Extras = { cursos: Curso[]; anotacoes: Anotacao[]; citacoes: Citacao[]; verbetes: Verbete[] };
export const SEM_EXTRAS: Extras = { cursos: [], anotacoes: [], citacoes: [], verbetes: [] };

export async function carregarExtras(): Promise<Extras> {
  const [c, q, v] = await Promise.all([
    carregarCursos().catch(() => ({ courses: [], notes: [] })),
    sb().from("quotes").select("*"),
    sb().from("glossary_terms").select("*,glossary_term_notes(note_id)"),
  ]);
  return {
    cursos: c.courses, anotacoes: c.notes,
    citacoes: (q.data ?? []) as Citacao[],
    verbetes: ((v.data ?? []) as Verbete[]).filter((x) => x.status === "aprovado"),
  };
}

const simples = (s: string) => ` ${s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim()} `;

/** Um curso se liga a um tema quando a palavra do tema aparece no nome ou nas anotações dele. */
export function citaTema(texto: string, tema: string) {
  const t = simples(tema);
  return t.trim().length >= 4 && t.trim() !== "sem tema" && simples(texto).includes(t);
}