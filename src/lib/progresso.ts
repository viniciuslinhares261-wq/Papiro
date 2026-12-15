/* O progresso acompanha as notas: a maior página (livro) ou aula (curso) anotada,
   seja pelo site ou pela skill, vale se for além do que foi marcado à mão. Nada é gravado. */
import type { Book } from "./models";
import type { Curso } from "./cursos";

const maior = (textos: (string | null | undefined)[], re: RegExp) =>
  textos.reduce((m, t) => Math.max(m, Number(t?.match(re)?.[1] ?? 0)), 0);

/** Página mais avançada do livro: "p. 45", "pág. 45" ou "página 45" nas notas, ou a página atual. */
export const paginaAlcancada = (book: Book, notas: { chapter_page: string | null }[]) =>
  Math.max(book.current_page || 0, Math.min(maior(notas.map((n) => n.chapter_page), /\bp(?:\.|[aá]g(?:ina)?\.?)\s*(\d+)/i), book.total_pages || Infinity));

export const progressoLivro = (book: Book, pagina: number) =>
  book.status === "lido" ? 100 : book.total_pages ? Math.min(100, Math.round((pagina / book.total_pages) * 100)) : 0;

/** Aulas feitas: o número em "Aula 7" nas anotações, ou as marcadas no botão. */
export const aulasAlcancadas = (curso: Curso, notas: { lesson: string }[]) =>
  Math.max(curso.lessons_done, Math.min(maior(notas.map((n) => n.lesson), /\baulas?\s*(\d+)/i), curso.lessons_total || 0));