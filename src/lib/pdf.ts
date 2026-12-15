/* PDF do livro. No modo demonstração fica no navegador (IndexedDB); no modo real, no bucket privado "pdfs". */
import { sb, signedUrl } from "./supabase";
import { isDemo } from "./demo";
import type { Book } from "./models";

type Guardado = { bookId: string; name: string; file: Blob };

function db(): Promise<IDBDatabase> {
  return new Promise((ok, bad) => {
    const req = indexedDB.open("papiro-pdfs", 1);
    req.onupgradeneeded = () => req.result.createObjectStore("pdfs", { keyPath: "bookId" });
    req.onsuccess = () => ok(req.result);
    req.onerror = () => bad(req.error);
  });
}
async function store<T>(mode: IDBTransactionMode, run: (s: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  const base = await db();
  return new Promise((ok, bad) => {
    const tx = base.transaction("pdfs", mode);
    const req = run(tx.objectStore("pdfs"));
    tx.oncomplete = () => { base.close(); ok(req.result); };
    tx.onerror = tx.onabort = () => { base.close(); bad(tx.error); };
  });
}
const local = (bookId: string) => store<Guardado | undefined>("readonly", (s) => s.get(bookId) as IDBRequest<Guardado | undefined>);

/** Nome do PDF guardado, ou null se o livro ainda não tem um. */
export async function findPdf(book: Book): Promise<string | null> {
  if (isDemo()) return (await local(book.id))?.name ?? null;
  return book.pdf_path ? "PDF do livro" : null;
}

/** Endereço temporário para ler o PDF. */
export async function pdfAddress(book: Book): Promise<string> {
  if (!isDemo()) {
    const url = await signedUrl("pdfs", book.pdf_path!);
    if (!url) throw new Error("Não consegui abrir o PDF.");
    return url;
  }
  const saved = await local(book.id);
  if (!saved) throw new Error("Não encontrei o PDF neste navegador.");
  return URL.createObjectURL(saved.file);
}

export async function savePdf(book: Book, file: File): Promise<void> {
  // Confere o começo do arquivo: só a extensão não garante que seja um PDF.
  if ((await file.slice(0, 5).text()) !== "%PDF-") throw new Error("Escolha um arquivo PDF.");
  if (isDemo()) {
    const saved: Guardado = { bookId: book.id, name: file.name, file: new Blob([file], { type: "application/pdf" }) };
    await store("readwrite", (s) => s.put(saved)).catch(() => { throw new Error("Não coube no navegador. Libere espaço ou use um arquivo menor."); });
    return;
  }
  const supa = sb();
  const uid = (await supa.auth.getUser()).data.user?.id;
  const path = `${uid}/${book.id}.pdf`;
  const up = await supa.storage.from("pdfs").upload(path, file, { upsert: true, contentType: "application/pdf" });
  if (up.error) throw new Error(up.error.message);
  const { error } = await supa.from("books").update({ pdf_path: path }).eq("id", book.id);
  if (error) throw new Error(error.message);
}

export async function removePdf(book: Book): Promise<void> {
  if (isDemo()) return void (await store("readwrite", (s) => s.delete(book.id)));
  if (book.pdf_path) await sb().storage.from("pdfs").remove([book.pdf_path]);
  const { error } = await sb().from("books").update({ pdf_path: null }).eq("id", book.id);
  if (error) throw new Error(error.message);
}