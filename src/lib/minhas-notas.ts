/* Notas entregues ao preceptor. No modo demonstração ficam só neste navegador;
   com o Supabase, vão para as tabelas "books" e "notes". */
import { sb } from "./supabase";
import { dateStr } from "./srs";

const KEY = "papiro-notas-novas";
type Row = Record<string, unknown> & { id: string };
export type Mine = { books: Row[]; notes: Row[] };

const demo = () => !process.env.NEXT_PUBLIC_SUPABASE_URL;

export function readMine(): Mine {
  try {
    const v = JSON.parse(localStorage.getItem(KEY) ?? "{}");
    return { books: v.books ?? [], notes: v.notes ?? [] };
  } catch {
    return { books: [], notes: [] };
  }
}
const writeMine = (m: Mine) => localStorage.setItem(KEY, JSON.stringify(m));

export type NewNote = { bookId: string; newTitle: string; newAuthor: string; chapter: string; body: string; tags: string[] };
export type Saved = { noteId: string; bookId: string };

/** Primeira frase da nota, para servir de ideia-chave. */
const keyIdea = (body: string) => {
  const first = body.split(/(?<=[.!?])\s|\n/)[0].trim();
  return first.length > 160 ? `${first.slice(0, 157).trimEnd()}…` : first;
};

export async function saveNote(n: NewNote): Promise<Saved> {
  const today = dateStr();
  const note = {
    note_date: today, chapter_page: n.chapter, body: n.body, key_idea: keyIdea(n.body), question: "", answer: "",
    tags: n.tags, next_review: today, review_count: 0, review_step: 0, use_case: "",
  };
  if (demo()) {
    const mine = readMine();
    const now = new Date().toISOString();
    let bookId = n.bookId;
    if (!bookId) {
      bookId = `meu-livro-${Date.now()}`;
      mine.books.push({
        id: bookId, title: n.newTitle, author: n.newAuthor, cover_url: null, cover_path: null, total_pages: null,
        current_page: 0, started_on: today, finished_on: null, status: "lendo", pdf_path: null, created_at: now,
      });
    }
    const noteId = `minha-nota-${Date.now()}`;
    mine.notes.push({ id: noteId, book_id: bookId, ...note, created_at: now });
    writeMine(mine);
    return { noteId, bookId };
  }
  const supa = sb();
  let bookId = n.bookId;
  if (!bookId) {
    const { data, error } = await supa.from("books").insert({ title: n.newTitle, author: n.newAuthor, status: "lendo", started_on: today }).select("id").single();
    if (error) throw new Error(error.message);
    bookId = data.id;
  }
  const { data, error } = await supa.from("notes").insert({ book_id: bookId, ...note }).select("id").single();
  if (error) throw new Error(error.message);
  return { noteId: data.id, bookId };
}

export async function removeNote(noteId: string) {
  if (demo()) {
    const mine = readMine();
    const notes = mine.notes.filter((n) => n.id !== noteId);
    writeMine({ notes, books: mine.books.filter((b) => notes.some((n) => n.book_id === b.id)) });
    return;
  }
  const { error } = await sb().from("notes").delete().eq("id", noteId);
  if (error) throw new Error(error.message);
}
