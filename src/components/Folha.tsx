"use client";
import { useCallback, useEffect, useState } from "react";
import { sb } from "@/lib/supabase";
import { deleteMark, loadMarks, saveMark, type Mark } from "@/lib/marks";
import { addImage, deleteImage, loadImages, saveCaption, type NoteImage } from "@/lib/imagens";
import { NotaImagem } from "./NotaImagem";
import type { Note } from "@/lib/models";

const COLORS = [
  { id: "ouro", name: "Amarelo", hex: "#f6df8d" },
  { id: "junco", name: "Verde", hex: "#cfe3bd" },
  { id: "lazurita", name: "Azul", hex: "#cbd9f5" },
  { id: "argila", name: "Rosa", hex: "#f5cbbd" },
];
const hex = (id: string) => COLORS.find((c) => c.id === id)?.hex ?? COLORS[0].hex;
const textOf = (n: Note) => n.body || n.key_idea;

type Range_ = { noteId: string; start: number; end: number };

/** Trecho selecionado dentro do texto de uma única nota. */
function selectedRange(): Range_ | null {
  const sel = window.getSelection();
  if (!sel || sel.isCollapsed || !sel.rangeCount) return null;
  const range = sel.getRangeAt(0);
  const el = (range.startContainer instanceof Element ? range.startContainer : range.startContainer.parentElement)?.closest<HTMLElement>("[data-note]");
  if (!el || !el.contains(range.endContainer)) return null;
  const before = document.createRange();
  before.selectNodeContents(el);
  before.setEnd(range.startContainer, range.startOffset);
  const start = before.toString().length;
  return { noteId: el.dataset.note!, start, end: start + range.toString().length };
}

/** Texto da nota dividido nos trechos marcados e não marcados. */
function Marked({ text, marks, onOpen }: { text: string; marks: Mark[]; onOpen: (m: Mark) => void }) {
  const spans = marks.filter((m) => m.end_pos > m.start_pos);
  const cuts = [...new Set([0, text.length, ...spans.flatMap((m) => [m.start_pos, Math.min(m.end_pos, text.length)])])].sort((a, b) => a - b);
  return cuts.slice(0, -1).map((from, i) => {
    const to = cuts[i + 1];
    const mark = [...spans].reverse().find((m) => m.start_pos <= from && m.end_pos >= to);
    const piece = text.slice(from, to);
    if (!mark) return <span key={from}>{piece}</span>;
    return (
      <mark key={from} tabIndex={0} role="button" aria-label={`Trecho marcado: ${piece}. Abrir opções`}
        className={`rounded-sm cursor-pointer text-tinta ${mark.comment ? "border-b-2 border-ocre" : ""}`} style={{ backgroundColor: hex(mark.color) }}
        onClick={() => { if (window.getSelection()?.isCollapsed) onOpen(mark); }}
        onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); onOpen(mark); } }}>
        {piece}
      </mark>
    );
  });
}

export function Folha({ bookId, title }: { bookId: string; title: string }) {
  const [notes, setNotes] = useState<Note[] | null>(null);
  const [marks, setMarks] = useState<Mark[]>([]);
  const [selection, setSelection] = useState<Range_ | null>(null);
  const [open, setOpen] = useState<Mark | null>(null); // marcação em edição (nova ou existente)
  const [draft, setDraft] = useState("");
  const [err, setErr] = useState("");
  const [images, setImages] = useState<NoteImage[]>([]);

  useEffect(() => {
    sb().from("notes").select("*").eq("book_id", bookId).order("note_date").order("created_at")
      .then(({ data, error }) => {
        if (error) setErr(error.message);
        setNotes((data as Note[]) ?? []);
      });
    loadMarks(bookId).then(setMarks).catch(() => setErr("Não foi possível carregar as marcações. Rode supabase/fase4.sql no Supabase."));
    loadImages(bookId).then(setImages).catch(() => setErr("Não foi possível carregar as imagens. Rode supabase/fase6.sql no Supabase."));
  }, [bookId]);

  useEffect(() => {
    const onSelect = () => setSelection(selectedRange());
    document.addEventListener("selectionchange", onSelect);
    return () => document.removeEventListener("selectionchange", onSelect);
  }, []);

  const persist = useCallback(async (mark: Mark) => {
    try {
      await saveMark(mark);
      setMarks((list) => (list.some((m) => m.id === mark.id) ? list.map((m) => (m.id === mark.id ? mark : m)) : [...list, mark]));
      setErr("");
    } catch { setErr("Não foi possível salvar a marcação."); }
  }, []);

  async function remove(mark: Mark) {
    try {
      await deleteMark(mark);
      setMarks((list) => list.filter((m) => m.id !== mark.id));
      setOpen(null);
    } catch { setErr("Não foi possível remover."); }
  }

  async function attach(noteId: string, files: FileList | null) {
    for (const file of Array.from(files ?? [])) {
      try {
        const image = await addImage(bookId, noteId, file);
        setImages((list) => [...list, image]);
        setErr("");
      } catch (e) { setErr(e instanceof Error ? e.message : "Não foi possível salvar a imagem."); }
    }
  }
  async function caption(image: NoteImage, text: string) {
    try {
      await saveCaption(image, text);
      setImages((list) => list.map((i) => (i.id === image.id ? { ...i, caption: text } : i)));
    } catch { setErr("Não foi possível salvar a legenda."); }
  }
  async function removeImage(image: NoteImage) {
    if (!confirm("Remover esta imagem da nota?")) return;
    try {
      await deleteImage(image);
      setImages((list) => list.filter((i) => i.id !== image.id));
    } catch { setErr("Não foi possível remover a imagem."); }
  }

  const create = (r: Range_, color: string): Mark => ({
    id: crypto.randomUUID(), book_id: bookId, note_id: r.noteId, start_pos: r.start, end_pos: r.end, color, comment: "",
  });
  const edit = (mark: Mark) => { setOpen(mark); setDraft(mark.comment); };
  const clearSelection = () => { window.getSelection()?.removeAllRanges(); setSelection(null); };

  if (!notes) return <p role="status" className="mt-4">Carregando suas notas…</p>;
  if (!notes.length) return <p className="mt-4 text-tinta-2">Você ainda não tem notas deste livro.</p>;

  const count = marks.filter((m) => m.end_pos > m.start_pos).length;
  const comments = marks.filter((m) => m.comment).length;
  const side = comments > 0 || !!open; // a margem só existe quando há comentário ou um sendo escrito

  return (
    <section className="mt-4 w-full" aria-label={`Folha de anotações de ${title}`}>
      <p className="text-sm text-tinta-2">
        Selecione um trecho para marcar ou comentar; arraste uma imagem até a nota para ilustrá-la. {notes.length} notas · {count} {count === 1 ? "marcação" : "marcações"} · {comments} {comments === 1 ? "comentário" : "comentários"}
      </p>
      {err && <p role="alert" className="text-argila font-semibold mt-1">{err}</p>}

      <article className="@container mt-3">
        {notes.map((n, i) => {
          const mine = marks.filter((m) => m.note_id === n.id);
          const shownComments = mine.filter((m) => m.comment && m.id !== open?.id);
          const heading = n.chapter_page && n.chapter_page !== notes[i - 1]?.chapter_page;
          return (
            <div key={n.id} className={`group ${side ? "@2xl:grid @2xl:grid-cols-[minmax(0,1fr)_clamp(15rem,22vw,22rem)] @2xl:gap-x-4" : ""}`}>
              <div onDragOver={(e) => e.dataTransfer.types.includes("Files") && e.preventDefault()}
                onDrop={(e) => { if (e.dataTransfer.files.length) { e.preventDefault(); attach(n.id, e.dataTransfer.files); } }}
                className={`min-w-0 bg-[#fffdf7] border-x border-[#e6dcc0] px-5 sm:px-10 ${i === 0 ? "border-t rounded-t-md pt-6 sm:pt-10" : ""} ${i === notes.length - 1 ? "border-b rounded-b-md pb-6 sm:pb-10" : ""}`}>
              {heading && <h2 className={`font-serif text-xl font-bold text-nilo mb-2 ${i === 0 ? "" : "pt-7"}`}>{n.chapter_page}</h2>}
              <p data-note={n.id} className="font-serif text-lg leading-8 whitespace-pre-wrap">
                <Marked text={textOf(n)} marks={mine} onOpen={edit} />
              </p>
              {images.filter((im) => im.note_id === n.id).map((im) => (
                <NotaImagem key={im.id} image={im} onCaption={(c) => caption(im, c)} onRemove={() => removeImage(im)} />
              ))}
              <div className="flex flex-wrap gap-4 mb-2 opacity-60 group-hover:opacity-100 focus-within:opacity-100">
                <button className="text-sm underline text-tinta-2 min-h-8" onClick={() => edit(create({ noteId: n.id, start: 0, end: 0 }, ""))}>
                  Comentar esta nota
                </button>
                <label className="text-sm underline text-tinta-2 min-h-8 flex items-center cursor-pointer focus-within:outline-2">
                  Adicionar imagem
                  <input type="file" accept="image/*" multiple className="sr-only" data-image-for={n.id}
                    onChange={(e) => { attach(n.id, e.target.files).then(() => { e.target.value = ""; }); }} />
                </label>
              </div>
              </div>

              <div className={`self-start ${i === 0 ? "@2xl:pt-10" : heading ? "@2xl:pt-7" : "@2xl:pt-1"}`}>
              {shownComments.map((m) => (
                <aside key={m.id} className="mb-3 border-l-4 border-ocre bg-papel-2 rounded-r px-3 py-2 text-base">
                  {m.end_pos > m.start_pos && <p className="text-sm text-tinta-2 italic">“{textOf(n).slice(m.start_pos, m.end_pos)}”</p>}
                  <p className="whitespace-pre-wrap">{m.comment}</p>
                  <button className="text-sm underline min-h-8 mr-4" onClick={() => edit(m)}>Editar</button>
                </aside>
              ))}

              {open?.note_id === n.id && (
                <form className="mb-4 card !p-3" onSubmit={async (e) => {
                  e.preventDefault();
                  // Comentário solto e vazio não vira marcação.
                  if (open.end_pos > open.start_pos || draft.trim()) await persist({ ...open, comment: draft.trim() });
                  setOpen(null);
                }}>
                  {open.end_pos > open.start_pos && (
                    <>
                      <p className="text-sm text-tinta-2 italic">“{textOf(n).slice(open.start_pos, open.end_pos)}”</p>
                      <div role="group" aria-label="Cor do marca-texto" className="flex gap-2 my-2">
                        {COLORS.map((c) => (
                          <button key={c.id} type="button" aria-label={c.name} aria-pressed={open.color === c.id}
                            className={`size-11 rounded-full border-2 ${open.color === c.id ? "border-tinta" : "border-transparent"}`} style={{ backgroundColor: c.hex }}
                            onClick={() => setOpen({ ...open, color: c.id })} />
                        ))}
                      </div>
                    </>
                  )}
                  <label className="lbl !mt-0" htmlFor="comentario">Comentário</label>
                  <textarea id="comentario" className="field w-full" rows={3} autoFocus value={draft} onChange={(e) => setDraft(e.target.value)} />
                  <div className="flex flex-wrap gap-2 mt-2">
                    <button className="btn">Salvar</button>
                    <button type="button" className="btn sec" onClick={() => setOpen(null)}>Cancelar</button>
                    {marks.some((m) => m.id === open.id) && (
                      <button type="button" className="btn danger" onClick={() => remove(open)}>Remover</button>
                    )}
                  </div>
                </form>
              )}
              </div>
            </div>
          );
        })}
      </article>

      {selection && !open && (
        <div role="toolbar" aria-label="Marcar o trecho selecionado" onPointerDown={(e) => e.preventDefault()}
          className="fixed z-20 bottom-4 left-1/2 -translate-x-1/2 flex items-center gap-2 rounded-full bg-tinta px-3 py-2 shadow-lg max-w-[95vw]">
          {COLORS.map((c) => (
            <button key={c.id} aria-label={`Marcar em ${c.name.toLowerCase()}`} title={c.name} className="size-10 rounded-full border-2 border-white/70"
              style={{ backgroundColor: c.hex }} onClick={() => { persist(create(selection, c.id)); clearSelection(); }} />
          ))}
          <button className="btn sec !rounded-full" onClick={() => { edit(create(selection, "ouro")); clearSelection(); }}>Comentar</button>
        </div>
      )}
    </section>
  );
}
