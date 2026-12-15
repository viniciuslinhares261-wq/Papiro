/* Cursos e anotações. No modo demonstração ficam neste navegador; no modo real, nas tabelas do fase7.sql. */
import { sb } from "./supabase";
import { isDemo } from "./demo";
import { ANOTACOES_EXEMPLO, CURSOS_EXEMPLO } from "./cursos-exemplo";

export type CursoStatus = "quero" | "fazendo" | "concluido";
export const CURSO_STATUS: Record<CursoStatus, string> = { quero: "Quero fazer", fazendo: "Fazendo", concluido: "Concluído" };
export type Curso = {
  id: string; title: string; provider: string; url: string; status: CursoStatus;
  lessons_total: number; lessons_done: number; created_at: string;
  cover?: string | null; // imagem no modo demonstração (guardada neste navegador)
  cover_path?: string | null; // imagem no Storage (coluna do fase10.sql)
};
export type Anotacao = { id: string; course_id: string; lesson: string; body: string; created_at: string };
export type NovoCurso = Omit<Curso, "id" | "created_at">;

const KEY = "papiro-cursos";
type Local = { courses: Curso[]; notes: Anotacao[] };
function read(): Local {
  try {
    const v = JSON.parse(localStorage.getItem(KEY) ?? "{}");
    // Primeira visita à demonstração: mostra os cursos de teste (até algo ser salvo).
    if (!v.salvo && !v.courses?.length && !v.notes?.length) return { courses: CURSOS_EXEMPLO, notes: ANOTACOES_EXEMPLO };
    return { courses: v.courses ?? [], notes: v.notes ?? [] };
  } catch {
    return { courses: [], notes: [] };
  }
}
const write = (v: Local) => localStorage.setItem(KEY, JSON.stringify({ ...v, salvo: true }));
const fail = (error: { message: string } | null) => { if (error) throw new Error(`${error.message}. Rode supabase/fase7.sql no Supabase.`); };

export const progresso = (c: Curso) =>
  c.lessons_total ? Math.min(100, Math.round((c.lessons_done / c.lessons_total) * 100)) : c.status === "concluido" ? 100 : 0;

export async function carregarCursos(): Promise<Local> {
  if (isDemo()) return read();
  const [c, n] = await Promise.all([
    sb().from("courses").select("*").order("created_at", { ascending: false }),
    sb().from("course_notes").select("*").order("created_at", { ascending: false }),
  ]);
  fail(c.error); fail(n.error);
  return { courses: (c.data ?? []) as Curso[], notes: (n.data ?? []) as Anotacao[] };
}

export async function salvarCurso(curso: NovoCurso, id?: string): Promise<void> {
  if (isDemo()) {
    const v = read();
    if (id) v.courses = v.courses.map((c) => (c.id === id ? { ...c, ...curso } : c));
    else v.courses.unshift({ ...curso, id: crypto.randomUUID(), created_at: new Date().toISOString() });
    return write(v);
  }
  const { error } = id ? await sb().from("courses").update(curso).eq("id", id) : await sb().from("courses").insert(curso);
  fail(error);
}

export async function excluirCurso(id: string): Promise<void> {
  if (isDemo()) {
    const v = read();
    return write({ courses: v.courses.filter((c) => c.id !== id), notes: v.notes.filter((n) => n.course_id !== id) });
  }
  fail((await sb().from("courses").delete().eq("id", id)).error);
}

export async function salvarAnotacao(data: { course_id: string; lesson: string; body: string }, id?: string): Promise<void> {
  if (isDemo()) {
    const v = read();
    if (id) v.notes = v.notes.map((n) => (n.id === id ? { ...n, ...data } : n));
    else v.notes.unshift({ ...data, id: crypto.randomUUID(), created_at: new Date().toISOString() });
    return write(v);
  }
  const { error } = id ? await sb().from("course_notes").update(data).eq("id", id) : await sb().from("course_notes").insert(data);
  fail(error);
}

export async function excluirAnotacao(id: string): Promise<void> {
  if (isDemo()) {
    const v = read();
    return write({ ...v, notes: v.notes.filter((n) => n.id !== id) });
  }
  fail((await sb().from("course_notes").delete().eq("id", id)).error);
}

/** Guarda (ou, com `data` nulo, remove) a imagem do curso. `data` é uma data URL já reduzida. */
export async function salvarCapaCurso(id: string, data: string | null): Promise<void> {
  if (isDemo()) {
    const v = read();
    v.courses = v.courses.map((c) => (c.id === id ? { ...c, cover: data } : c));
    try { return write(v); } catch { throw new Error("Não há espaço neste navegador para mais uma imagem. Remova alguma capa."); }
  }
  let cover_path: string | null = null;
  if (data) {
    const { data: u } = await sb().auth.getUser();
    cover_path = `${u.user!.id}/curso-${id}-${Date.now()}`;
    const up = await sb().storage.from("covers").upload(cover_path, await (await fetch(data)).blob(), { contentType: "image/jpeg" });
    if (up.error) throw new Error(up.error.message);
  }
  const { error } = await sb().from("courses").update({ cover_path }).eq("id", id);
  if (error) throw new Error(`${error.message}. Rode supabase/fase10.sql no Supabase.`);
}