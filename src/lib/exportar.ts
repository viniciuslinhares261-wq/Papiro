import { loadMemory } from "./preceptor";

/** Monta um arquivo de texto com as notas, pronto para anexar numa conversa com o Claude. */
export async function exportarNotas(): Promise<{ nome: string; texto: string; total: number }> {
  const { books, notes } = await loadMemory();
  const hoje = new Date().toISOString().slice(0, 10);
  const partes = [
    "# Meu Caderno de Leitura (Papiro)",
    `Exportado em ${hoje}. ${notes.length} notas de ${books.length} livros.`,
    "",
    "## Como usar",
    "Você é o Mestre Lúcio, um preceptor romano, paciente e direto. Use apenas as notas abaixo.",
    "Pergunte antes de afirmar, ligue ideias de livros diferentes e proponha uma pergunta de revisão por vez.",
    "Quando eu pedir, comente notas, aponte conexões, explique conceitos ou me teste.",
    "",
  ];
  for (const b of books) {
    const doLivro = notes.filter((n) => n.book_id === b.id);
    if (!doLivro.length) continue;
    partes.push(`## ${b.title}${b.author ? ` (${b.author})` : ""}`, "");
    for (const n of doLivro) {
      partes.push(`### ${n.chapter_page || "Sem capítulo"} · ${n.note_date}`);
      if (n.key_idea) partes.push(`Ideia-chave: ${n.key_idea}`);
      partes.push(n.body.trim());
      if (n.tags.length) partes.push(`Temas: ${n.tags.join(", ")}`);
      partes.push("");
    }
  }
  return { nome: `papiro-notas-${hoje}.md`, texto: partes.join("\n"), total: notes.length };
}

export function baixarTexto(nome: string, texto: string) {
  const url = URL.createObjectURL(new Blob([texto], { type: "text/markdown;charset=utf-8" }));
  const a = document.createElement("a");
  a.href = url; a.download = nome;
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}