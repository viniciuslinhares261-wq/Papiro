import Papa from "papaparse";
import { dateStr } from "./srs";

export type CsvNote = {
  livro: string; note_date: string; chapter_page: string; body: string; key_idea: string;
  question: string; answer: string; tags: string[]; next_review: string; review_count: number; use_case: string;
};

const norm = (s: string) =>
  s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();

// Cabeçalhos aceitos (sem acento, minúsculos) para cada campo.
const ALIASES: Record<keyof CsvNote, string[]> = {
  livro: ["livro", "titulo", "book"],
  note_date: ["data", "date"],
  chapter_page: ["capitulo pagina", "capitulo / pagina", "capitulo", "pagina"],
  body: ["nota", "nota texto original", "texto"],
  key_idea: ["ideia chave", "ideia"],
  question: ["pergunta", "pergunta de revisao", "pergunta de revisao e resposta"],
  answer: ["resposta"],
  tags: ["tags", "tag"],
  next_review: ["proxima revisao", "proxima"],
  review_count: ["numero de revisoes", "n de revisoes", "revisoes", "n revisoes"],
  use_case: ["onde posso usar isso", "aplicacao", "aplicacao na vida real", "onde usar"],
};

/** Converte "dd/mm/aaaa" ou "aaaa-mm-dd" em "aaaa-mm-dd"; vazio se inválido. */
export function parseDate(v: string): string {
  const s = (v ?? "").trim();
  let m = s.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (m) return `${m[1]}-${m[2]}-${m[3]}`;
  m = s.match(/^(\d{1,2})\/(\d{1,2})\/(\d{2,4})/);
  if (m) {
    const y = m[3].length === 2 ? `20${m[3]}` : m[3];
    return `${y}-${m[2].padStart(2, "0")}-${m[1].padStart(2, "0")}`;
  }
  return "";
}

export function parseCsv(text: string): { rows: CsvNote[]; missing: string[] } {
  const res = Papa.parse<Record<string, string>>(text, { header: true, skipEmptyLines: true, transformHeader: norm });
  const headers = res.meta.fields ?? [];
  const pick = (k: keyof CsvNote) => headers.find((h) => ALIASES[k].includes(h));
  const col = Object.fromEntries((Object.keys(ALIASES) as (keyof CsvNote)[]).map((k) => [k, pick(k)])) as Record<keyof CsvNote, string | undefined>;
  const missing = (["body", "key_idea"] as const).filter((k) => !col[k]).map((k) => ALIASES[k][0]);

  const rows = res.data.map((r) => {
    const g = (k: keyof CsvNote) => (col[k] ? (r[col[k]!] ?? "").trim() : "");
    return {
      livro: g("livro"),
      note_date: parseDate(g("note_date")) || dateStr(),
      chapter_page: g("chapter_page"),
      body: g("body"),
      key_idea: g("key_idea"),
      question: g("question"),
      answer: g("answer"),
      tags: g("tags").split(/[,;|]/).map((t) => t.trim()).filter(Boolean).slice(0, 3),
      next_review: parseDate(g("next_review")) || dateStr(),
      review_count: parseInt(g("review_count")) || 0,
      use_case: g("use_case"),
    };
  });
  return { rows, missing };
}
