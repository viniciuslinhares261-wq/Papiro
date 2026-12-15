/* Explicação de uma página: o texto é lido aqui no navegador e só ele vai para o Claude. */
const KEY = "papiro-explicacoes";
const MAX = 40; // páginas guardadas

/** Texto de uma página do PDF (numeração do leitor, começando em 1). */
export async function textoDaPagina(url: string, page: number): Promise<string> {
  const pdfjs = await import("pdfjs-dist/legacy/build/pdf.mjs");
  pdfjs.GlobalWorkerOptions.workerSrc = new URL("pdfjs-dist/legacy/build/pdf.worker.min.mjs", import.meta.url).toString();
  const task = pdfjs.getDocument({ url });
  try {
    const doc = await task.promise;
    if (page < 1 || page > doc.numPages) throw new Error(`Este PDF vai da página 1 à ${doc.numPages}.`);
    const content = await (await doc.getPage(page)).getTextContent();
    return content.items.map((i) => ("str" in i ? i.str + (i.hasEOL ? "\n" : "") : "")).join("").trim();
  } finally {
    await task.destroy();
  }
}

/** Identifica o texto da página: trocar o PDF não reaproveita uma explicação antiga. */
async function marca(text: string) {
  const bytes = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text));
  return Array.from(new Uint8Array(bytes).slice(0, 12), (b) => b.toString(16).padStart(2, "0")).join("");
}
function guardadas(): [string, string][] {
  try { return JSON.parse(localStorage.getItem(KEY) ?? "[]"); } catch { return []; }
}

/** Explica a página, entregando o texto aos poucos em `show`. */
export async function explicarPagina(book: string, text: string, show: (parcial: string) => void): Promise<void> {
  const id = await marca(text);
  const saved = guardadas().find(([k]) => k === id);
  if (saved) return show(saved[1]); // página já explicada: não paga de novo

  const res = await fetch("/api/explicar", {
    method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ book, text }),
  });
  if (!res.ok || !res.body) {
    const { error } = await res.json().catch(() => ({ error: "" }));
    throw new Error(error === "sem_credencial"
      ? "Li a página, mas para explicar o que o autor quis dizer preciso do Claude conectado."
      : error || "Não consegui explicar essa página.");
  }
  const reader = res.body.getReader();
  const decoder = new TextDecoder();
  let answer = "";
  for (;;) {
    const { done, value } = await reader.read().catch(() => { throw new Error("A explicação foi interrompida. Tente de novo."); });
    if (done) break;
    answer += decoder.decode(value, { stream: true });
    show(answer);
  }
  if (answer) localStorage.setItem(KEY, JSON.stringify([[id, answer], ...guardadas()].slice(0, MAX)));
}