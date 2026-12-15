/* Modo demonstração: sem Supabase configurado, o Papiro lê os dados de exemplo (as notas do seu
   Caderno de Leitura, em /demo-notas.csv), somente para visualização. A exceção são as notas
   entregues ao preceptor, guardadas neste navegador (ver minhas-notas.ts). */
import type { SupabaseClient } from "@supabase/supabase-js";
import { parseCsv } from "./csv";
import { slug } from "./slug";
import { dateStr } from "./srs";
import { VERBETES } from "./demo-verbetes";
import { readMine } from "./minhas-notas";

type Row = Record<string, unknown>;
type Tables = Record<string, Row[]>;

export const isDemo = () => !process.env.NEXT_PUBLIC_SUPABASE_URL;
const READONLY = { message: "Modo demonstração: somente visualização. Conecte o Supabase para salvar." };

let cache: Promise<Tables> | null = null;
function tables(): Promise<Tables> {
  cache ??= (async () => {
    const text = await (await fetch("/demo-notas.csv")).text();
    const { rows } = parseCsv(text);
    // Capas salvas em public/capas (enviadas pela estante ou copiadas à mão com o nome do livro).
    const capas: Record<string, string> = await fetch("/api/capa").then((r) => r.json()).then((j) => j.capas).catch(() => ({}));
    // Um livro para cada valor da coluna "Livro" (aceita "Título" ou "Título (Autor)").
    const titleOf = (livro: string) => livro.replace(/\s*\(.*\)\s*$/, "") || "Antifrágil";
    const INFO: Record<string, { author: string; status: string }> = {
      "Antifrágil": { author: "Nassim Nicholas Taleb", status: "lendo" },
      "Viver com Ousadia": { author: "Luana Marques", status: "lido" },
      "Brevidade Inteligente": { author: "Jim VandeHei, Mike Allen e Roy Schwartz", status: "lido" },
      "Como convencer alguém em 90 segundos": { author: "Nicholas Boothman", status: "lido" },
      "Como falar em público e encantar pessoas": { author: "", status: "lido" },
      "Como fazer amigos e influenciar pessoas": { author: "Dale Carnegie", status: "lido" },
      "Dominando o Ciclo de Mercado": { author: "Howard Marks", status: "lido" },
      "Hábitos Atômicos": { author: "James Clear", status: "lido" },
      "Nação Dopamina": { author: "Anna Lembke", status: "lido" },
      "O Cérebro Intuitivo": { author: "John Bargh", status: "lido" },
      "Análise Técnica - Cripto Station": { author: "Cripto Station", status: "lido" },
      "O Futuro do Dinheiro": { author: "Rudá Pellini", status: "lido" },
      "O Herói e o Fora da Lei": { author: "Margaret Mark e Carol S. Pearson", status: "lido" },
      "Rápido e Devagar": { author: "Daniel Kahneman", status: "lido" },
    };
    const titles = [...new Set(rows.map((r) => titleOf(r.livro)))];
    const bookId = (livro: string) => `demo-livro-${titles.indexOf(titleOf(livro)) + 1}`;
    const books: Row[] = titles.map((title, i) => ({
      id: `demo-livro-${i + 1}`, title, author: INFO[title]?.author ?? "", cover_url: capas[slug(title)] ?? null, cover_path: null,
      total_pages: title === "Antifrágil" ? 616 : null, current_page: 0, started_on: rows.find((r) => titleOf(r.livro) === title)?.note_date ?? null,
      finished_on: null, status: INFO[title]?.status ?? "lido", pdf_path: null,
      created_at: `2026-12-06T12:0${i}:00Z`,
    }));
    // Revisões de exemplo: só o livro em leitura tem cartões pendentes; os outros já foram revisados.
    const emDias = (n: number) => { const d = new Date(); d.setDate(d.getDate() + n); return dateStr(d); };
    const review = (r: (typeof rows)[number], i: number) =>
      titleOf(r.livro) === "Antifrágil"
        ? { next_review: dateStr(), review_count: 0, review_step: 0 }
        : { next_review: emDias(3 + (i % 12)), review_count: 1, review_step: 1 };
    const notes: Row[] = rows.map((r, i) => ({
      id: `demo-nota-${i + 1}`, book_id: bookId(r.livro), note_date: r.note_date, chapter_page: r.chapter_page, body: r.body,
      key_idea: r.key_idea, question: r.question, answer: r.answer, tags: r.tags, ...review(r, i), use_case: r.use_case,
      created_at: `${r.note_date}T12:00:00.${String(i).padStart(4, "0")}Z`,
    }));
    const byIdea = (needle: string) => notes.find((n) => String(n.body).toLowerCase().startsWith(needle));
    // Verbetes montados só com o que as próprias notas dizem.
    const terms = [["Neomania", "neomania:"], ["Mitridatização", "mitridatização:"], ["Hormese", "hormese,"], ["Dependência do domínio", "dependência do domínio:"]]
      .map(([term, start], i) => ({ term, n: byIdea(start), i }))
      .filter((t) => t.n)
      .map((t) => ({
        id: `demo-termo-${t.i}`, term: t.term, definition: String(t.n!.answer), status: "aprovado", book_id: "demo-livro-1",
        chapter: t.n!.chapter_page, created_at: "2026-12-13T12:00:00Z", noteId: t.n!.id as string,
      }));
    VERBETES.forEach(([term, definition, idea], i) => {
      const n = notes.find((x) => String(x.key_idea).includes(idea));
      if (n) terms.push({
        id: `demo-termo-livro-${i}`, term, definition, status: "aprovado", book_id: String(n.book_id),
        chapter: n.chapter_page, created_at: "2026-12-14T12:00:00Z", noteId: n.id as string,
      });
    });
    // Citações identificadas nas notas: [trecho que localiza, quem disse]. Sem nome = frase do próprio livro.
    // O texto sai sempre da nota (o que está entre aspas em volta do trecho).
    const CITADAS: [string, string?][] = [
      ["Um grande homem demonstra", "Thomas Carlyle"],
      ["Não falarei mal de ninguém", "Benjamin Franklin"],
      ["Não se queixe da neve", "Confúcio"],
      ["Trinta anos atrás", "John Wanamaker"],
      ["o desejo de ser importante", "John Dewey"],
      ["a história não se repete", "Atribuída a Mark Twain, sem prova"],
      ["A internet será uma das principais", "Milton Friedman, em 1999"],
      ["Até que um negócio apresente", "Peter Drucker"],
      ["Lincoln falava várias palavras", "Trecho de uma biografia de Abraham Lincoln"],
      ["Plante um pensamento", "Ditado, sem autor na nota"],
      ["os olhos são a janela para a alma", "Ditado popular"],
      ["a sofisticação nasce da fome", "Ditado latino"],
      ["Quando nada parece dar certo", "Sem autor na nota"],
      ["A fragilidade é bastante mensurável"],
      ["o problema não é você"],
      ["Metas são boas para determinar"],
      ["Coerção é fazer com que"],
    ];
    const quotes: Row[] = CITADAS.flatMap(([needle, speaker], i) => {
      const n = notes.find((x) => String(x.body).includes(needle));
      if (!n) return [];
      const quoted = [...String(n.body).matchAll(/[“"]([^“”"]+)[”"]/g)].map((m) => m[1].trim()).find((t) => t.includes(needle));
      return [{
        id: `demo-citacao-${i + 1}`, text: quoted ?? needle[0].toUpperCase() + needle.slice(1), speaker: speaker ?? null,
        page: String(n.chapter_page).match(/\bp\.\s*(\d+)/)?.[1] ?? "", book_id: n.book_id, note_id: n.id,
        created_at: `2026-12-14T12:00:${String(59 - i).padStart(2, "0")}Z`,
      }];
    });
    // Próximas leituras de exemplo: os outros livros do Taleb publicados no Brasil (Objetiva), na ordem da série Incerto.
    const readingList: Row[] = [
      ["Iludidos pelo acaso", "A influência da sorte nos mercados e na vida."],
      ["A lógica do Cisne Negro", "O impacto do altamente improvável."],
      ["A cama de Procusto", "Aforismos filosóficos e práticos."],
      ["Arriscando a própria pele", "Assimetrias ocultas no cotidiano."],
    ].map(([title, reason], i) => ({
      id: `demo-leitura-${i + 1}`, title, author: "Nassim Nicholas Taleb", reason, source: "Do mesmo autor de Antifrágil (editora Objetiva)",
      created_at: `2026-12-14T12:00:0${9 - i}Z`,
    }));
    const days = [...new Set(notes.map((n) => n.note_date as string))].map((day) => ({ user_id: "demo", day, read: true, reviewed: false }));
    return {
      books, notes,
      glossary_terms: terms.map(({ noteId: _n, ...t }) => t),
      glossary_term_notes: terms.map((t) => ({ term_id: t.id, note_id: t.noteId })),
      activity_days: days, reading_log: [], review_log: [], quotes, reading_list: readingList, user_settings: [],
      connections: [], connection_notes: [], drive_exports: [],
    };
  })();
  return cache;
}

// Relações para os "joins" do select (ex.: "*, books(title)").
const REL: Record<string, Record<string, { table: string; local: string; remote: string; many?: boolean }>> = {
  notes: { books: { table: "books", local: "book_id", remote: "id" } },
  quotes: { books: { table: "books", local: "book_id", remote: "id" }, notes: { table: "notes", local: "note_id", remote: "id" } },
  glossary_terms: {
    books: { table: "books", local: "book_id", remote: "id" },
    glossary_term_notes: { table: "glossary_term_notes", local: "id", remote: "term_id", many: true },
  },
  glossary_term_notes: { notes: { table: "notes", local: "note_id", remote: "id" } },
};

type Node = { name: string; sub: string };
/** Separa os embeds de primeiro nível de um select: "*, books(title), x(a, y(b))". */
function embeds(sel: string): Node[] {
  const out: Node[] = [];
  let depth = 0, cur = "";
  const flush = () => {
    const m = cur.trim().match(/^(?:\w+:)?(\w+)(?:![\w]+)?\(([\s\S]*)\)$/);
    if (m) out.push({ name: m[1], sub: m[2] });
    cur = "";
  };
  for (const ch of sel) {
    if (ch === "(") depth++;
    if (ch === ")") depth--;
    if (ch === "," && depth === 0) flush(); else cur += ch;
  }
  flush();
  return out;
}

function attach(db: Tables, table: string, rows: Row[], sel: string): Row[] {
  const nodes = embeds(sel);
  if (!nodes.length) return rows;
  return rows.map((row) => {
    const copy: Row = { ...row };
    for (const n of nodes) {
      const rel = REL[table]?.[n.name];
      if (!rel) continue;
      const found = (db[rel.table] ?? []).filter((r) => r[rel.remote] === row[rel.local]);
      const withSub = attach(db, rel.table, found, n.sub);
      copy[n.name] = rel.many ? withSub : withSub[0] ?? null;
    }
    return copy;
  });
}

class Query implements PromiseLike<{ data: unknown; error: unknown }> {
  private sel = "*";
  private filters: ((r: Row) => boolean)[] = [];
  private orders: { col: string; asc: boolean }[] = [];
  private max = Infinity;
  private write = false;
  private mode: "many" | "single" | "maybe" = "many";
  constructor(private table: string) {}

  select(s = "*") { this.sel = s; return this; }
  insert() { this.write = true; return this; }
  update() { this.write = true; return this; }
  upsert() { this.write = true; return this; }
  delete() { this.write = true; return this; }
  eq(c: string, v: unknown) { this.filters.push((r) => r[c] === v); return this; }
  neq(c: string, v: unknown) { this.filters.push((r) => r[c] !== v); return this; }
  lte(c: string, v: unknown) { this.filters.push((r) => r[c] != null && String(r[c]) <= String(v)); return this; }
  gte(c: string, v: unknown) { this.filters.push((r) => r[c] != null && String(r[c]) >= String(v)); return this; }
  not() { return this; }
  order(col: string, o?: { ascending?: boolean }) { this.orders.push({ col, asc: o?.ascending !== false }); return this; }
  limit(n: number) { this.max = n; return this; }
  single() { this.mode = "single"; return this; }
  maybeSingle() { this.mode = "maybe"; return this; }

  then<A, B>(ok?: ((v: { data: unknown; error: unknown }) => A | PromiseLike<A>) | null, bad?: ((e: unknown) => B | PromiseLike<B>) | null) {
    return this.run().then(ok, bad);
  }
  private async run() {
    if (this.write) return { data: null, error: READONLY };
    const base = await tables();
    const mine = readMine();
    const db: Tables = { ...base, books: [...base.books, ...mine.books], notes: [...base.notes, ...mine.notes] };
    let rows = (db[this.table] ?? []).filter((r) => this.filters.every((f) => f(r)));
    for (const { col, asc } of [...this.orders].reverse()) {
      rows = [...rows].sort((a, b) => (String(a[col] ?? "") < String(b[col] ?? "") ? -1 : String(a[col] ?? "") > String(b[col] ?? "") ? 1 : 0) * (asc ? 1 : -1));
    }
    rows = attach(db, this.table, rows.slice(0, this.max), this.sel);
    if (this.mode === "many") return { data: rows, error: null };
    if (rows[0]) return { data: rows[0], error: null };
    return { data: null, error: this.mode === "single" ? { message: "Nenhum registro encontrado." } : null };
  }
}

export function demoClient(): SupabaseClient {
  const client = {
    from: (t: string) => new Query(t),
    rpc: async () => ({ data: null, error: READONLY }),
    auth: {
      getSession: async () => ({ data: { session: null } }),
      getUser: async () => ({ data: { user: { id: "demo" } } }),
      signOut: async () => ({ error: null }),
      signInWithOAuth: async () => ({ data: null, error: READONLY }),
    },
    storage: {
      from: () => ({
        createSignedUrl: async () => ({ data: null, error: null }),
        upload: async () => ({ data: null, error: READONLY }),
        remove: async () => ({ data: null, error: READONLY }),
      }),
    },
  };
  return client as unknown as SupabaseClient;
}
