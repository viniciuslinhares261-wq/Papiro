import { json, MODEL_FAST, structured, userClient } from "@/lib/server";

type Out = { termos: { termo: string; definicao: string; notas: number[] }[] };

export async function POST() {
  try {
    const { supabase, user } = await userClient();
    if (!user) return json({ error: "Não autenticado." }, 401);

    const [{ data: notes }, { data: existing }] = await Promise.all([
      supabase.from("notes").select("id,book_id,chapter_page,key_idea,body,question,answer,tags,books(title)").order("created_at", { ascending: false }).limit(150),
      supabase.from("glossary_terms").select("term"),
    ]);
    if (!notes?.length) return json({ criados: 0, aviso: "Você ainda não tem notas." });
    const known = new Set((existing ?? []).map((t) => t.term.toLowerCase()));

    const list = notes.map((n, i) => `[${i + 1}] Livro: ${(n.books as unknown as { title: string } | null)?.title} | ${n.chapter_page}\nIdeia: ${n.key_idea}\nNota: ${n.body.slice(0, 600)}\nResposta: ${n.answer.slice(0, 200)}`).join("\n\n");
    const out = await structured<Out>(
      MODEL_FAST,
      "Você extrai conceitos de notas de leitura em português para montar um glossário pessoal. Só use o que está escrito nas notas: nunca acrescente conhecimento externo. Cada definição deve ter 1 a 3 frases, baseadas nas notas citadas. Ignore termos comuns; escolha conceitos nomeados (ex.: hormese, neomania).",
      `Conceitos já existentes (não repetir): ${[...known].join(", ") || "nenhum"}.\n\nNotas:\n${list}\n\nExtraia até 15 conceitos novos e informe os números das notas de origem.`,
      { properties: { termos: { type: "array", items: { type: "object", properties: { termo: { type: "string" }, definicao: { type: "string" }, notas: { type: "array", items: { type: "integer" } } }, required: ["termo", "definicao", "notas"] } } }, required: ["termos"] }
    );

    let criados = 0;
    for (const t of out.termos ?? []) {
      if (!t.termo || known.has(t.termo.toLowerCase())) continue;
      const src = (t.notas ?? []).map((i) => notes[i - 1]).filter(Boolean);
      if (!src.length) continue;
      const { data: term, error } = await supabase.from("glossary_terms")
        .insert({ term: t.termo.trim(), definition: t.definicao.trim(), book_id: src[0].book_id, chapter: src[0].chapter_page })
        .select("id").single();
      if (error || !term) continue;
      await supabase.from("glossary_term_notes").insert(src.map((n) => ({ term_id: term.id, note_id: n.id })));
      known.add(t.termo.toLowerCase());
      criados++;
    }
    return json({ criados });
  } catch (e) {
    return json({ error: e instanceof Error ? e.message : "Erro inesperado." }, 500);
  }
}
