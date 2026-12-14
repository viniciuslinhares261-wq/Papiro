import type { Result } from "./models";

export const INTERVALS = [1, 3, 7, 14, 30, 60, 120];

/** Data local no formato AAAA-MM-DD. */
export function dateStr(d = new Date()) {
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${d.getFullYear()}-${m}-${day}`;
}

export function addDays(days: number, from = new Date()) {
  const d = new Date(from);
  d.setDate(d.getDate() + days);
  return dateStr(d);
}

/**
 * Regras: acertei sobe um degrau (1,3,7,14,30,60,120);
 * em parte volta em 2 dias e mantém o degrau; errei volta amanhã e zera.
 */
export function nextReview(step: number, count: number, result: Result) {
  if (result === "acertei") {
    return {
      next_review: addDays(INTERVALS[Math.min(step, INTERVALS.length - 1)]),
      review_step: Math.min(step + 1, INTERVALS.length - 1),
      review_count: count + 1,
    };
  }
  if (result === "em_parte") {
    return { next_review: addDays(2), review_step: step, review_count: count + 1 };
  }
  return { next_review: addDays(1), review_step: 0, review_count: 0 };
}

/** Previsão de término pelo ritmo (páginas/dia) das últimas 4 semanas. */
export function forecast(remaining: number, pagesLast28: number) {
  if (remaining <= 0) return "Livro concluído";
  if (pagesLast28 <= 0) return "Sem ritmo ainda: registre sua página atual";
  const perDay = pagesLast28 / 28;
  const days = Math.ceil(remaining / perDay);
  const d = new Date();
  d.setDate(d.getDate() + days);
  return `${d.toLocaleDateString("pt-BR")} (${days} dias, ~${Math.round(perDay * 7)} pág./semana)`;
}
