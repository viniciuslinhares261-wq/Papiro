import { json, MODEL_FAST, structured, userClient } from "@/lib/server";

type Out = { pares: { livro_a: number; livro_b: number; relacao: "concorda" | "discorda" | "complementa"; resumo: string; notas: number[] }[] };
type N = { id: string; book_id: string; chapter_page: string; key_idea: string; body: string; tags: string[]; books: { title: string; author: string } | null };

export async function POST(req: Request) {
  try {
    const { supabase, user } = await userClient();
    if (!user) return json({ error: "Não autenticado." }, 401);
    const { refazer } = (await req.json().catch(() => ({}))) as { refazer?: boolean };

    const { data } = await supabase.from("notes").select("id,book_id,chapter_page,key_idea,body,tags,books(title,author)");
    const notes = (data as unknown as N[]) ?? [];

    // Temas (qualquer tag) que aparecem em pelo menos 2 livros diferentes.
    const byTag = new Map<string, N[]>();
    for (const n of notes) for (const t of n.tags) byTag.set(t.toLowerCase(), [...(byTag.get(t.toLowerCase()) ?? []), n]);
    const shared = [...byTag.entries()].filter(([, ns]) => new Set(ns.map((n) => n.book_id)).size >= 2).slice(0, 12);

    if (refazer) await supabase.from("connections").delete().not("id", "is", null);
    const { data: have } = await supabase.from("connections").select("theme,book_a,book_b");
    const exists = new Set((have ?? []).map((c) => `${c.theme}|${[c.book_a, c.book_b].sort().join("|")}`));

    let criadas = 0;
    for (const [tag, ns] of shared) {
      const books = [...new Set(ns.map((n) => n.book_id))];
      const pairs = books.flatMap((a, i) => books.slice(i + 1).map((b) => [a, b] as const)).filter(([a, b]) => !exists.has(`${tag}|${[a, b].sort().join("|")}`));
      if (!pairs.length) continue;
      const bookIdx = books.map((id, i) => `Livro ${i + 1} = “${ns.find((n) => n.book_id === id)!.books?.title}”, de ${ns.find((n) => n.book_id === id)!.books?.author || "autor desconhecido"}`).join("\n");
      const list = ns.map((n, i) => `[${i + 1}] Livro ${books.indexOf(n.book_id) + 1} | ${n.chapter_page}\nIdeia: ${n.key_idea}\nNota: ${n.body.slice(0, 500)}`).join("\n\n");
      const want = pairs.map(([a, b]) => `Livro ${books.indexOf(a) + 1} × Livro ${books.indexOf(b) + 1}`).join("; ");

      const out = await structured<Out>(
        MODEL_FAST,
        "Você compara o que diferentes autores dizem sobre um mesmo tema, usando EXCLUSIVAMENTE as notas fornecidas, em português. Para cada par de livros, diga se os autores concordam, discordam ou se complementam, em 1 a 2 frases, e liste as notas que sustentam a conclusão. Não invente posições que não estejam nas notas.",
        `Tema: ${tag}\n${bookIdx}\n\nNotas:\n${list}\n\nPares a analisar: ${want}.`,
        { properties: { pares: { type: "array", items: { type: "object", properties: { livro_a: { type: "integer" }, livro_b: { type: "integer" }, relacao: { type: "string", enum: ["concorda", "discorda", "complementa"] }, resumo: { type: "string" }, notas: { type: "array", items: { type: "integer" } } }, required: ["livro_a", "livro_b", "relacao", "resumo", "notas"] } } }, required: ["pares"] }
      );

      for (const p of out.pares ?? []) {
        const a = books[p.livro_a - 1], b = books[p.livro_b - 1];
        if (!a || !b || a === b || exists.has(`${tag}|${[a, b].sort().join("|")}`)) continue;
        const src = (p.notas ?? []).map((i) => ns[i - 1]).filter((n) => n && (n.book_id === a || n.book_id === b));
        if (!src.length) continue;
        const { data: c, error } = await supabase.from("connections").insert({ theme: tag, book_a: a, book_b: b, relation: p.relacao, summary: p.resumo.trim() }).select("id").single();
        if (error || !c) continue;
        await supabase.from("connection_notes").insert(src.map((n) => ({ connection_id: c.id, note_id: n.id })));
        exists.add(`${tag}|${[a, b].sort().join("|")}`);
        criadas++;
      }
    }
    return json({ criadas, temas: shared.length });
  } catch (e) {
    return json({ error: e instanceof Error ? e.message : "Erro inesperado." }, 500);
  }
}
