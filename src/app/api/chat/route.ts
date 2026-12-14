import { claude, json, MODEL_CHAT, userClient } from "@/lib/server";

const STOP = new Set("meus minhas meu minha livros livro notas nota dizem diz falam fala sobre qual quais como porque porquê quando onde quem qual esse essa isso este esta isto para pelo pela pelos pelas entre mais menos muito pouco tudo todos todas sobre ainda também então você voce seus suas dele dela eles elas fazer faz posso pode podem tenho tem temos aquilo".split(" "));

/** Palavras úteis da pergunta, ligadas por OR para a busca de texto do Postgres. */
function keywords(q: string) {
  const words = q.toLowerCase().normalize("NFC").match(/[\p{L}\p{N}]{4,}/gu) ?? [];
  return [...new Set(words.filter((w) => !STOP.has(w)))].slice(0, 8);
}

type Hit = { id: string; book_id: string; book_title: string; author: string; chapter_page: string; key_idea: string; body: string; question: string; answer: string; use_case: string };

export async function POST(req: Request) {
  try {
    const { supabase, user } = await userClient();
    if (!user) return json({ error: "Não autenticado." }, 401);
    const { question } = (await req.json()) as { question?: string };
    if (!question?.trim()) return json({ error: "Escreva uma pergunta." }, 400);

    const words = keywords(question);
    const NONE = { answer: "Não encontrei nenhuma nota sua sobre esse assunto.", sources: [] };
    if (!words.length) return json(NONE);

    const { data, error } = await supabase.rpc("search_notes", { p_query: words.join(" | "), p_limit: 12 });
    if (error) return json({ error: error.message }, 500);
    const hits = (data ?? []) as Hit[];
    if (!hits.length) return json(NONE);

    const context = hits.map((h, i) =>
      `[${i + 1}] Livro: ${h.book_title} (${h.author}) | ${h.chapter_page}\nIdeia-chave: ${h.key_idea}\nNota: ${h.body}\n${h.answer ? `Resposta de revisão: ${h.answer}\n` : ""}${h.use_case ? `Aplicação: ${h.use_case}\n` : ""}`).join("\n");

    const res = await claude().messages.create({
      model: MODEL_CHAT, max_tokens: 900,
      system: "Você responde perguntas em português usando SOMENTE as notas fornecidas pelo usuário. Regras: (1) nunca use conhecimento externo nem complete lacunas; (2) cite cada afirmação com o número da nota entre colchetes, ex.: [2]; (3) se as notas não responderem à pergunta, responda exatamente: SEM_NOTAS; (4) se as notas cobrirem só parte, diga o que há e o que falta; (5) seja objetivo.",
      messages: [{ role: "user", content: `Notas do usuário:\n${context}\n\nPergunta: ${question}` }],
    });
    const text = res.content.map((b) => (b.type === "text" ? b.text : "")).join("").trim();
    if (!text || text.includes("SEM_NOTAS")) return json(NONE);

    const cited = [...new Set([...text.matchAll(/\[(\d+)\]/g)].map((m) => +m[1]))].filter((i) => hits[i - 1]);
    const sources = cited.map((i) => ({ n: i, id: hits[i - 1].id, book_id: hits[i - 1].book_id, book: hits[i - 1].book_title, chapter: hits[i - 1].chapter_page, idea: hits[i - 1].key_idea }));
    return json({ answer: text, sources });
  } catch (e) {
    return json({ error: e instanceof Error ? e.message : "Erro inesperado." }, 500);
  }
}
