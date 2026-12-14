import type { Book, Note } from "./models";

const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
const para = (s: string) => esc(s).replace(/\n/g, "<br>");

/** "Cap. 1 – Nome, p. 45" → "Cap. 1 – Nome". */
export const chapterOf = (n: Note) => n.chapter_page.replace(/,?\s*p\.?\s*\d+.*$/i, "").trim() || "Sem capítulo";
const themeOf = (n: Note) => n.tags[0] ?? "Sem tema";

type Tree = { chapter: string; themes: { theme: string; notes: Note[] }[] }[];

/** Livro → Capítulo → Tema → Ideia-chave. */
function tree(notes: Note[]): Tree {
  const chapters = [...new Set(notes.map(chapterOf))].sort((a, b) => a.localeCompare(b, "pt", { numeric: true }));
  return chapters.map((chapter) => {
    const inCh = notes.filter((n) => chapterOf(n) === chapter);
    const themes = [...new Set(inCh.map(themeOf))].sort();
    return { chapter, themes: themes.map((theme) => ({ theme, notes: inCh.filter((n) => themeOf(n) === theme) })) };
  });
}

type Section = { book: Book; notes: Note[] };

export function toMarkdown(sections: Section[], title: string) {
  const L: string[] = [`# ${title}`, ""];
  for (const { book, notes } of sections) {
    L.push(`## ${book.title}${book.author ? ` — ${book.author}` : ""}`, "");
    for (const c of tree(notes)) {
      L.push(`### ${c.chapter}`, "");
      for (const t of c.themes) {
        L.push(`#### Tema: ${t.theme}`, "");
        for (const n of t.notes) {
          L.push(`##### ${n.key_idea || "(sem ideia-chave)"}`, "");
          if (n.body) L.push(n.body, "");
          if (n.chapter_page) L.push(`- **Onde:** ${n.chapter_page}`);
          if (n.question) L.push(`- **Pergunta:** ${n.question}`);
          if (n.answer) L.push(`- **Resposta:** ${n.answer}`);
          if (n.use_case) L.push(`- **Onde posso usar isso:** ${n.use_case}`);
          if (n.tags.length) L.push(`- **Tags:** ${n.tags.join(", ")}`);
          L.push("");
        }
      }
    }
  }
  return L.join("\n");
}

export function toHtml(sections: Section[], title: string) {
  const H: string[] = [`<h1>${esc(title)}</h1>`];
  for (const { book, notes } of sections) {
    H.push(`<h2>${esc(book.title)}${book.author ? ` — ${esc(book.author)}` : ""}</h2>`);
    for (const c of tree(notes)) {
      H.push(`<h3>${esc(c.chapter)}</h3>`);
      for (const t of c.themes) {
        H.push(`<h4>Tema: ${esc(t.theme)}</h4>`);
        for (const n of t.notes) {
          H.push(`<h5>${esc(n.key_idea || "(sem ideia-chave)")}</h5>`);
          if (n.body) H.push(`<p>${para(n.body)}</p>`);
          const li = [
            n.chapter_page && `<b>Onde:</b> ${esc(n.chapter_page)}`,
            n.question && `<b>Pergunta:</b> ${esc(n.question)}`,
            n.answer && `<b>Resposta:</b> ${para(n.answer)}`,
            n.use_case && `<b>Onde posso usar isso:</b> ${para(n.use_case)}`,
            n.tags.length && `<b>Tags:</b> ${esc(n.tags.join(", "))}`,
          ].filter(Boolean);
          H.push(`<ul>${li.map((x) => `<li>${x}</li>`).join("")}</ul>`);
        }
      }
    }
  }
  return `<!DOCTYPE html><html lang="pt-BR"><head><meta charset="utf-8"><title>${esc(title)}</title></head><body>${H.join("\n")}</body></html>`;
}

export function download(name: string, content: string, type: string) {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([content], { type }));
  a.download = name;
  a.click();
  URL.revokeObjectURL(a.href);
}

/** PDF: abre uma página pronta para impressão; em "Destino", escolha "Salvar como PDF". */
export function printPdf(html: string) {
  const w = window.open("", "_blank");
  if (!w) return false;
  w.document.write(html.replace("</head>", "<style>body{font:12pt Georgia,serif;max-width:800px;margin:2rem auto}h5{margin-bottom:.2rem}</style></head>"));
  w.document.close();
  w.focus();
  setTimeout(() => w.print(), 400);
  return true;
}

const DOC_MIME = "application/vnd.google-apps.document";

/** Cria (ou atualiza, se docId existir) um Google Doc a partir de HTML. Devolve o id do documento. */
export async function pushToGoogleDoc(token: string, name: string, html: string, docId?: string): Promise<string> {
  const auth = { Authorization: `Bearer ${token}` };
  if (docId) {
    const r = await fetch(`https://www.googleapis.com/upload/drive/v3/files/${docId}?uploadType=media`, {
      method: "PATCH", headers: { ...auth, "Content-Type": "text/html; charset=UTF-8" }, body: html,
    });
    if (r.ok) return docId;
    if (r.status === 401) throw new Error("TOKEN");
    if (r.status !== 404) throw new Error(`Google Drive: erro ${r.status} ao atualizar.`);
  }
  const boundary = "papiro" + Date.now();
  const body = `--${boundary}\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n${JSON.stringify({ name, mimeType: DOC_MIME })}\r\n--${boundary}\r\nContent-Type: text/html; charset=UTF-8\r\n\r\n${html}\r\n--${boundary}--`;
  const r = await fetch("https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart", {
    method: "POST", headers: { ...auth, "Content-Type": `multipart/related; boundary=${boundary}` }, body,
  });
  if (r.status === 401) throw new Error("TOKEN");
  if (!r.ok) throw new Error(`Google Drive: erro ${r.status} ao criar o documento.`);
  return (await r.json()).id as string;
}
