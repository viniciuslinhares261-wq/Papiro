/* Cursos de teste do modo demonstração. Nunca vão para o banco. */
import type { Anotacao, Curso, CursoStatus } from "./cursos";

const curso = (n: number, title: string, provider: string, status: CursoStatus, lessons_total: number, lessons_done: number): Curso =>
  ({ id: `exemplo-curso-${n}`, title, provider, url: "https://example.com/", status, lessons_total, lessons_done, created_at: `2026-12-${String(15 - n).padStart(2, "0")}T12:00:00Z` });

export const CURSOS_EXEMPLO: Curso[] = [
  curso(1, "Marketing Digital na Prática", "Curso de teste", "fazendo", 24, 9),
  curso(2, "Excel para Análise de Dados", "Curso de teste", "fazendo", 18, 14),
  curso(3, "Oratória e Apresentações", "Curso de teste", "concluido", 12, 12),
  curso(4, "Fundamentos de Design", "Curso de teste", "quero", 30, 0),
  curso(5, "Finanças Pessoais", "Curso de teste", "concluido", 10, 10),
  curso(6, "Inteligência Artificial no Dia a Dia", "Curso de teste", "fazendo", 16, 3),
  curso(7, "Fotografia com Celular", "Curso de teste", "quero", 8, 0),
];

export const ANOTACOES_EXEMPLO: Anotacao[] = [
  { id: "exemplo-anot-1", course_id: "exemplo-curso-1", lesson: "Aula 3", body: "Anotação de teste: definir o público antes de escolher o canal.", created_at: "2026-12-14T12:00:00Z" },
  { id: "exemplo-anot-2", course_id: "exemplo-curso-2", lesson: "Aula 7", body: "Anotação de teste: tabela dinâmica resume muitos dados sem fórmula.", created_at: "2026-12-13T12:00:00Z" },
];