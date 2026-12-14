"use client";
import { useState } from "react";
import { sb } from "@/lib/supabase";
import { dateStr } from "@/lib/srs";
import type { Book, Note } from "@/lib/models";

export function NoteForm({ books, note, defaultBook, onDone, onCancel }: {
  books: Book[]; note?: Note; defaultBook?: string; onDone: () => void; onCancel: () => void;
}) {
  const [bookId, setBookId] = useState(note?.book_id ?? defaultBook ?? books[0]?.id ?? "");
  const [date, setDate] = useState(note?.note_date ?? dateStr());
  const [chapter, setChapter] = useState(note?.chapter_page ?? "");
  const [body, setBody] = useState(note?.body ?? "");
  const [idea, setIdea] = useState(note?.key_idea ?? "");
  const [q, setQ] = useState(note?.question ?? "");
  const [a, setA] = useState(note?.answer ?? "");
  const [tags, setTags] = useState((note?.tags ?? []).join(", "));
  const [use, setUse] = useState(note?.use_case ?? "");
  const [err, setErr] = useState("");

  async function save(e: React.FormEvent) {
    e.preventDefault();
    const tagList = tags.split(/[,;]/).map((t) => t.trim()).filter(Boolean).slice(0, 3);
    const row = { book_id: bookId, note_date: date, chapter_page: chapter, body, key_idea: idea, question: q, answer: a, tags: tagList, use_case: use };
    const res = note ? await sb().from("notes").update(row).eq("id", note.id) : await sb().from("notes").insert(row);
    if (res.error) setErr(res.error.message);
    else onDone();
  }

  return (
    <form onSubmit={save} className="card" aria-label={note ? "Editar nota" : "Nova nota"}>
      <h2 className="font-serif text-2xl">{note ? "Editar nota" : "Nova nota"}</h2>
      <div className="grid sm:grid-cols-2 gap-3">
        <div><label className="lbl" htmlFor="nb">Livro</label>
          <select id="nb" className="field" required value={bookId} onChange={(e) => setBookId(e.target.value)}>
            {books.map((b) => <option key={b.id} value={b.id}>{b.title}</option>)}
          </select></div>
        <div><label className="lbl" htmlFor="nd">Data</label>
          <input id="nd" type="date" className="field" value={date} onChange={(e) => setDate(e.target.value)} /></div>
      </div>
      <label className="lbl" htmlFor="nc">Capítulo / página</label>
      <input id="nc" className="field" placeholder="Cap. 1 – Nome, p. 45" value={chapter} onChange={(e) => setChapter(e.target.value)} />
      <label className="lbl" htmlFor="nn">Nota (texto original)</label>
      <textarea id="nn" rows={4} className="field" value={body} onChange={(e) => setBody(e.target.value)} />
      <label className="lbl" htmlFor="ni">Ideia-chave (resumo de uma linha)</label>
      <input id="ni" className="field" value={idea} onChange={(e) => setIdea(e.target.value)} />
      <label className="lbl" htmlFor="nq">Pergunta de revisão</label>
      <input id="nq" className="field" value={q} onChange={(e) => setQ(e.target.value)} />
      <label className="lbl" htmlFor="na">Resposta</label>
      <textarea id="na" rows={2} className="field" value={a} onChange={(e) => setA(e.target.value)} />
      <label className="lbl" htmlFor="nt">Tags (1 a 3, separadas por vírgula; a primeira é o tema principal)</label>
      <input id="nt" className="field" value={tags} onChange={(e) => setTags(e.target.value)} />
      <label className="lbl" htmlFor="nu">Onde posso usar isso? (opcional)</label>
      <textarea id="nu" rows={2} className="field" value={use} onChange={(e) => setUse(e.target.value)}
        aria-describedby="nu-dica" />
      <p id="nu-dica" className="text-sm text-tinta-2 mt-1">
        Dica: pense em uma reunião, projeto ou hábito da sua rotina em que esta ideia mudaria o que você faz.
        {!use && " Preencher isso ajuda a fixar a ideia."}
      </p>
      {err && <p role="alert" className="mt-3 text-argila font-semibold">{err}</p>}
      <div className="flex gap-2 mt-4">
        <button className="btn">Salvar nota</button>
        <button type="button" className="btn sec" onClick={onCancel}>Cancelar</button>
      </div>
    </form>
  );
}
