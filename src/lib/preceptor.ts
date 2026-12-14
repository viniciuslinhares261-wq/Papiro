/* O que o preceptor sabe: monta o "caderno" enviado ao Claude e, sem Claude, responde sozinho no modo simples. */
import { sb } from "./supabase";
import { loadAllMarks, type Mark } from "./marks";
import { STATUS_LABEL, type Book, type Note } from "./models";

type Marked = { mark: Mark; note: Note; book: Book; excerpt: string };
export type Memory = { books: Book[]; notes: Note[]; marked: Marked[]; wishlist: string[] };
export type Intent = "questionar" | "conectar" | "padroes" | "leitura" | "trechos";

export const INTENTS: { id: Intent; label: string; prompt: string }[] = [
  { id: "questionar", label: "Questione-me", prompt: "Faça-me uma pergunta que me obrigue a pensar sobre algo que marquei ou anotei." },
  { id: "conectar", label: "Conecte ideias", prompt: "Conecte duas ideias de livros diferentes do meu caderno." },
  { id: "padroes", label: "O que notou em mim?", prompt: "Que padrões você percebe no que eu marco e anoto?" },
  { id: "leitura", label: "O que ler?", prompt: "Que leitura você me propõe agora, e por quê?" },
  { id: "trechos", label: "Meus trechos", prompt: "Mostre os trechos que marquei." },
];

export async function loadMemory(): Promise<Memory> {
  const supa = sb();
  const [b, n, w] = await Promise.all([
    supa.from("books").select("*").order("title"),
    supa.from("notes").select("*"),
    supa.from("reading_list").select("*"),
  ]);
  const books = (b.data as Book[]) ?? [];
  const notes = (n.data as Note[]) ?? [];
  const marks = await loadAllMarks(books.map((x) => x.id));
  const marked = marks.flatMap((mark) => {
    const note = notes.find((x) => x.id === mark.note_id);
    const book = books.find((x) => x.id === mark.book_id);
    if (!note || !book) return [];
    const text = note.body || note.key_idea;
    return [{ mark, note, book, excerpt: mark.end_pos > mark.start_pos ? text.slice(mark.start_pos, mark.end_pos) : note.key_idea }];
  });
  const wishlist = ((w.data ?? []) as { title?: string; author?: string }[]).map((x) => [x.title, x.author].filter(Boolean).join(" — ")).filter(Boolean);
  return { books, notes, marked, wishlist };
}

/** Temas mais presentes no que a pessoa marcou. */
function topThemes(marked: Marked[]) {
  const count = new Map<string, number>();
  for (const m of marked) for (const tag of m.note.tags) count.set(tag, (count.get(tag) ?? 0) + 1);
  return [...count].sort((a, b) => b[1] - a[1]).slice(0, 5);
}

export function contextOf({ books, notes, marked, wishlist }: Memory) {
  const marks = marked.map((m) => `- [${m.book.title}] “${m.excerpt}” (temas: ${m.note.tags.join(", ")})${m.mark.comment ? ` | comentário: ${m.mark.comment}` : ""}`);
  const themes = topThemes(marked).map(([t, n]) => `${t} (${n})`).join(", ");
  const shelf = books.map((b) => {
    const mine = notes.filter((n) => n.book_id === b.id);
    return `## ${b.title} — ${b.author || "autor não informado"} (${STATUS_LABEL[b.status]})\n${mine.map((n) => `- ${n.key_idea || n.body.slice(0, 200)} [${n.tags.join(", ")}]`).join("\n")}`;
  });
  return [
    `TRECHOS MARCADOS E COMENTADOS\n${marks.join("\n") || "(ainda nenhum)"}`,
    `TEMAS MAIS MARCADOS: ${themes || "(sem marcações)"}`,
    `PRÓXIMAS LEITURAS DA PESSOA\n${wishlist.join("\n") || "(lista vazia)"}`,
    `LIVROS E NOTAS\n${shelf.join("\n\n")}`,
  ].join("\n\n");
}

const pick = <T,>(list: T[]) => list[Math.floor(Math.random() * list.length)];
export type Reply = { text: string; followUp?: string };

/** Respostas do modo simples, montadas só com o caderno. */
export function localReply(intent: Intent, { books, notes, marked, wishlist }: Memory): Reply {
  const titleOf = (id: string) => books.find((b) => b.id === id)?.title ?? "";
  if (!notes.length) return { text: "Seu caderno ainda está em branco. Anote algo de um livro e voltamos a conversar." };

  if (intent === "questionar") {
    const m = marked.length ? pick(marked) : null;
    const note = m?.note ?? pick(notes.filter((n) => n.question) || notes);
    const lead = m ? `Você marcou em ${m.book.title}: “${m.excerpt}”.` : `De ${titleOf(note.book_id)}:`;
    return {
      text: `${lead}\n\n${note.question || "Com suas palavras, por que isso importa para você?"}`,
      followUp: `Compare com o que você anotou:\n\n${note.answer || note.key_idea || note.body}\n\nE onde você usaria isso esta semana?`,
    };
  }
  if (intent === "conectar") {
    const liked = new Set(topThemes(marked).map(([t]) => t));
    const byTag = new Map<string, Note[]>();
    for (const n of notes) for (const tag of n.tags) byTag.set(tag, [...(byTag.get(tag) ?? []), n]);
    const bridges = [...byTag].filter(([, list]) => new Set(list.map((n) => n.book_id)).size > 1);
    const preferred = bridges.filter(([t]) => liked.has(t));
    if (!bridges.length) return { text: "Ainda não vejo um tema comum a dois livros. Use as mesmas palavras nas tags e as pontes aparecem." };
    const [tag, list] = pick(preferred.length ? preferred : bridges);
    const first = pick(list);
    const second = pick(list.filter((n) => n.book_id !== first.book_id));
    return { text: `O tema “${tag}” liga dois de seus livros.\n\n${titleOf(first.book_id)}: ${first.key_idea || first.body}\n\n${titleOf(second.book_id)}: ${second.key_idea || second.body}\n\nEles concordam, completam-se ou se contradizem? Por quê?` };
  }
  if (intent === "padroes") {
    if (!marked.length) return { text: "Ainda não vi você marcar nada. Abra um livro, em Minhas notas selecione um trecho e use o marca-texto. É assim que aprendo o que lhe chama a atenção." };
    const perBook = new Map<string, number>();
    for (const m of marked) perBook.set(m.book.title, (perBook.get(m.book.title) ?? 0) + 1);
    const [book] = [...perBook].sort((a, b) => b[1] - a[1])[0];
    return { text: `Você fez ${marked.length} ${marked.length === 1 ? "marcação" : "marcações"}, e ${marked.filter((m) => m.mark.comment).length} com comentário. O livro que mais o fez parar foi ${book}.\n\nTemas que voltam: ${topThemes(marked).map(([t, n]) => `${t} (${n})`).join(", ")}.` };
  }
  if (intent === "leitura") {
    if (wishlist.length) return { text: `Da sua própria lista, eu começaria por: ${pick(wishlist)}.\n\nQue pergunta você quer que esse livro responda?` };
    const theme = topThemes(marked)[0]?.[0];
    const again = theme ? notes.find((n) => n.tags.includes(theme)) : pick(notes);
    return { text: `Sua lista de próximas leituras está vazia. Por ora, releia o que anotou em ${titleOf(again!.book_id)}${theme ? `, pelo tema “${theme}”` : ""}.\n\nPara eu indicar livros novos, preciso estar ligado ao Claude.` };
  }
  return marked.length
    ? { text: marked.slice(-6).reverse().map((m) => `${m.book.title}: “${m.excerpt}”${m.mark.comment ? `\n(você comentou: ${m.mark.comment})` : ""}`).join("\n\n") }
    : { text: "Ainda não há trechos marcados. Abra um livro e marque o que quiser que eu guarde." };
}

/** Pergunta livre no modo simples: procura nas notas as palavras escritas. */
export function localSearch(question: string, { books, notes }: Memory): Reply {
  const words = question.toLowerCase().match(/[\p{L}]{4,}/gu) ?? [];
  const hits = notes
    .map((n) => ({ n, score: words.filter((w) => `${n.key_idea} ${n.body} ${n.tags.join(" ")}`.toLowerCase().includes(w)).length }))
    .filter((h) => h.score > 0)
    .sort((a, b) => b.score - a.score)
    .slice(0, 3);
  if (!hits.length) return { text: "No modo simples eu só procuro palavras nas suas notas, e não achei essas. Experimente um dos botões abaixo." };
  return { text: `Encontrei isto no seu caderno:\n\n${hits.map(({ n }) => `${books.find((b) => b.id === n.book_id)?.title}: ${n.key_idea || n.body}`).join("\n\n")}\n\nQual dessas ideias responde melhor à sua pergunta?` };
}
