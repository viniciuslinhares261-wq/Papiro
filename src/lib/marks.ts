/* Marcações e comentários da folha de anotações. Posições contam caracteres do texto da nota;
   start = end = 0 é um comentário sobre a nota inteira (sem marca-texto). */
import { sb } from "./supabase";
import { isDemo } from "./demo";

export type Mark = {
  id: string;
  book_id: string;
  note_id: string;
  start_pos: number;
  end_pos: number;
  color: string;
  comment: string;
};

// No modo demonstração o banco é só leitura, então as marcações ficam neste navegador.
const key = (bookId: string) => `papiro-marcas-${bookId}`;
const local = (bookId: string): Mark[] => {
  try { return JSON.parse(localStorage.getItem(key(bookId)) ?? "[]"); } catch { return []; }
};

export async function loadMarks(bookId: string): Promise<Mark[]> {
  if (isDemo()) return local(bookId);
  const { data, error } = await sb().from("marks").select("*").eq("book_id", bookId).order("created_at");
  if (error) throw error;
  return (data ?? []) as Mark[];
}

export async function saveMark(mark: Mark) {
  if (isDemo()) {
    const list = local(mark.book_id);
    const i = list.findIndex((m) => m.id === mark.id);
    if (i < 0) list.push(mark);
    else list[i] = mark;
    localStorage.setItem(key(mark.book_id), JSON.stringify(list));
    return;
  }
  const { error } = await sb().from("marks").upsert(mark);
  if (error) throw error;
}

export async function deleteMark(mark: Mark) {
  if (isDemo()) {
    localStorage.setItem(key(mark.book_id), JSON.stringify(local(mark.book_id).filter((m) => m.id !== mark.id)));
    return;
  }
  const { error } = await sb().from("marks").delete().eq("id", mark.id);
  if (error) throw error;
}

/** Todas as marcações, de todos os livros (usado pelo preceptor). */
export async function loadAllMarks(bookIds: string[]): Promise<Mark[]> {
  if (isDemo()) return bookIds.flatMap(local);
  const { data, error } = await sb().from("marks").select("*").order("created_at");
  return error ? [] : ((data ?? []) as Mark[]);
}
