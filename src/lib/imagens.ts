/* Imagens das notas. No modo demonstração ficam no navegador (IndexedDB); no modo real, no bucket privado "notas". */
import { sb } from "./supabase";
import { isDemo } from "./demo";

export type NoteImage = { id: string; book_id: string; note_id: string; caption: string; url: string; path?: string; created_at: string; example?: boolean };

/** Ilustrações originais do modo demonstração (public/ilustracoes); `idea` localiza a nota pela ideia-chave. */
const EXAMPLES = [
  { idea: "funcionam como uma balança", file: "balanca", caption: "Prazer e sofrimento como os dois pratos de uma balança." },
  { idea: "Chocolate +55%", file: "dopamina", caption: "Quanto cada estímulo eleva a dopamina, segundo a nota." },
  { idea: "Dados, objetivos, problemas", file: "passos-dopamine", caption: "Os oito passos do acrônimo DOPAMINE." },
  { idea: "Crianças esperam mais", file: "marshmallow", caption: "O experimento do marshmallow." },
  { idea: "A lei seca reduziu", file: "lei-seca", caption: "O que a lei seca mostrou sobre o acesso." },
  { idea: "Fugimos da dor", file: "fugir-da-dor", caption: "A fuga do sofrimento em números." },
  { idea: "mais a ver com querer", file: "querer-gostar", caption: "Dopamina: querer mais do que gostar." },
  { idea: "Um mês é o mínimo", file: "um-mes", caption: "Um mês de abstinência: piora antes de melhorar." },
  { idea: "Observar o que o cérebro faz", file: "mindfulness", caption: "Mindfulness: observar sem julgar." },
  { idea: "Verdade gera mentalidade", file: "fartura-escassez", caption: "Mentalidade de fartura e de escassez." },
];

/** Reduz a imagem (lado maior até 1400 px) para não pesar a folha. Fundo branco para PNG transparente. */
async function shrink(file: File): Promise<HTMLCanvasElement> {
  const bmp = await createImageBitmap(file);
  const k = Math.min(1, 1400 / Math.max(bmp.width, bmp.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(bmp.width * k);
  canvas.height = Math.round(bmp.height * k);
  const g = canvas.getContext("2d")!;
  g.fillStyle = "#fff";
  g.fillRect(0, 0, canvas.width, canvas.height);
  g.drawImage(bmp, 0, 0, canvas.width, canvas.height);
  return canvas;
}

function db(): Promise<IDBDatabase> {
  return new Promise((ok, bad) => {
    const req = indexedDB.open("papiro-imagens", 1);
    req.onupgradeneeded = () => req.result.createObjectStore("imagens", { keyPath: "id" });
    req.onsuccess = () => ok(req.result);
    req.onerror = () => bad(req.error);
  });
}
async function store<T>(mode: IDBTransactionMode, run: (s: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  const base = await db();
  return new Promise((ok, bad) => {
    const tx = base.transaction("imagens", mode);
    const req = run(tx.objectStore("imagens"));
    tx.oncomplete = () => { base.close(); ok(req.result); };
    tx.onerror = tx.onabort = () => { base.close(); bad(tx.error); };
  });
}

export async function loadImages(bookId: string): Promise<NoteImage[]> {
  if (isDemo()) {
    const all = await store<NoteImage[]>("readonly", (s) => s.getAll() as IDBRequest<NoteImage[]>);
    const { data } = await sb().from("notes").select("id,key_idea").eq("book_id", bookId);
    const notes = (data ?? []) as { id: string; key_idea: string }[];
    const examples = EXAMPLES.flatMap((x) => {
      const note = notes.find((n) => n.key_idea.includes(x.idea));
      return note ? [{ id: `exemplo-${x.file}`, book_id: bookId, note_id: note.id, caption: x.caption, url: `/ilustracoes/${x.file}.svg`, created_at: "", example: true }] : [];
    });
    return [...examples, ...all.filter((i) => i.book_id === bookId).sort((a, b) => a.created_at.localeCompare(b.created_at))];
  }
  const supa = sb();
  const { data, error } = await supa.from("note_images").select("*").eq("book_id", bookId).order("created_at");
  if (error) throw error;
  return Promise.all(((data ?? []) as NoteImage[]).map(async (i) => {
    const signed = await supa.storage.from("notas").createSignedUrl(i.path!, 3600);
    return { ...i, url: signed.data?.signedUrl ?? "" };
  }));
}

export async function addImage(bookId: string, noteId: string, file: File): Promise<NoteImage> {
  if (!file.type.startsWith("image/")) throw new Error("Escolha um arquivo de imagem.");
  const canvas = await shrink(file).catch(() => { throw new Error("Não consegui abrir essa imagem. Use JPG, PNG ou WebP."); });
  const base = { id: crypto.randomUUID(), book_id: bookId, note_id: noteId, caption: "", created_at: new Date().toISOString() };
  if (isDemo()) {
    const image = { ...base, url: canvas.toDataURL("image/jpeg", 0.85) };
    await store("readwrite", (s) => s.put(image));
    return image;
  }
  const supa = sb();
  const uid = (await supa.auth.getUser()).data.user?.id;
  const path = `${uid}/${bookId}/${base.id}.jpg`;
  const blob = await new Promise<Blob>((ok, bad) => canvas.toBlob((b) => (b ? ok(b) : bad(new Error("Falha ao converter a imagem."))), "image/jpeg", 0.85));
  const up = await supa.storage.from("notas").upload(path, blob, { contentType: "image/jpeg" });
  if (up.error) throw up.error;
  const { error } = await supa.from("note_images").insert({ ...base, path });
  if (error) throw error;
  return { ...base, path, url: canvas.toDataURL("image/jpeg", 0.85) };
}

export async function saveCaption(image: NoteImage, caption: string) {
  if (isDemo()) return void (await store("readwrite", (s) => s.put({ ...image, caption })));
  const { error } = await sb().from("note_images").update({ caption }).eq("id", image.id);
  if (error) throw error;
}

export async function deleteImage(image: NoteImage) {
  if (isDemo()) return void (await store("readwrite", (s) => s.delete(image.id)));
  if (image.path) await sb().storage.from("notas").remove([image.path]);
  const { error } = await sb().from("note_images").delete().eq("id", image.id);
  if (error) throw error;
}
