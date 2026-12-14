"use client";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { sb } from "@/lib/supabase";
import { dateStr } from "@/lib/srs";

type Item = { id: string; title: string; author: string; reason: string; source: string };
type Suggestion = { title: string; noteId: string; from: string };

const CAP = "[A-ZÀ-Ú][\\wÀ-ú'’-]*";
const TITLE_RE = new RegExp(`(?:[Ll]ivro|[Oo]bra|[Ll]eitura de|[Ll]eia)\\s+(?:[“"«]([^”"»\\n]{3,70})[”"»]|(${CAP}(?:\\s+(?:de|da|do|dos|das|e|a|o|${CAP})){0,5}))`, "g");

/** Procura citações a outros livros no texto das notas (ex.: no livro “Antifrágil”). */
function findTitles(text: string) {
  const out: string[] = [];
  for (const m of text.matchAll(TITLE_RE)) {
    const t = (m[1] ?? m[2] ?? "").trim();
    if (t) out.push(t.replace(/\s+(de|da|do|dos|das|e|a|o)$/, ""));
  }
  return out;
}

export default function Proximas() {
  const router = useRouter();
  const [items, setItems] = useState<Item[]>([]);
  const [sugs, setSugs] = useState<Suggestion[]>([]);
  const [f, setF] = useState({ title: "", author: "", reason: "", source: "" });
  const [err, setErr] = useState("");

  const load = useCallback(async () => {
    const supa = sb();
    const [l, b, n] = await Promise.all([
      supa.from("reading_list").select("*").order("created_at", { ascending: false }),
      supa.from("books").select("title"),
      supa.from("notes").select("id,body,key_idea,books(title)"),
    ]);
    const list = (l.data as Item[]) ?? [];
    setItems(list);
    const known = new Set([...(b.data ?? []).map((x) => x.title), ...list.map((x) => x.title)].map((t) => t.toLowerCase()));
    const dismissed: string[] = JSON.parse(localStorage.getItem("papiro-dispensadas") ?? "[]");
    const seen = new Set<string>();
    const out: Suggestion[] = [];
    for (const note of (n.data ?? []) as unknown as { id: string; body: string; key_idea: string; books: { title: string } | null }[]) {
      for (const t of findTitles(`${note.body} ${note.key_idea}`)) {
        const k = t.toLowerCase();
        if (known.has(k) || seen.has(k) || dismissed.includes(k)) continue;
        seen.add(k);
        out.push({ title: t, noteId: note.id, from: note.books?.title ?? "" });
      }
    }
    setSugs(out);
  }, []);
  useEffect(() => { load(); }, [load]);

  async function add(row: Partial<Item> & { title: string; from_note_id?: string }) {
    const { error } = await sb().from("reading_list").insert(row);
    if (error) setErr(error.message); else { setErr(""); load(); }
  }
  async function addForm(e: React.FormEvent) {
    e.preventDefault();
    await add(f);
    setF({ title: "", author: "", reason: "", source: "" });
  }
  function dismiss(t: string) {
    const cur: string[] = JSON.parse(localStorage.getItem("papiro-dispensadas") ?? "[]");
    localStorage.setItem("papiro-dispensadas", JSON.stringify([...cur, t.toLowerCase()]));
    setSugs((s) => s.filter((x) => x.title !== t));
  }
  async function start(i: Item) {
    const supa = sb();
    const { data, error } = await supa.from("books").insert({ title: i.title, author: i.author, status: "lendo", started_on: dateStr() }).select("id").single();
    if (error) { setErr(error.message); return; }
    await supa.from("reading_list").delete().eq("id", i.id);
    router.push(`/livro/${data.id}`);
  }
  async function remove(i: Item) {
    if (!confirm(`Remover “${i.title}” da lista?`)) return;
    await sb().from("reading_list").delete().eq("id", i.id);
    load();
  }

  return (
    <div>
      <h1 className="font-serif text-4xl">Próximas leituras</h1>

      {sugs.length > 0 && (
        <section className="card mt-4 bg-papel-2" aria-label="Sugestões a partir das suas notas">
          <h2 className="font-serif text-2xl">Citados nas suas notas</h2>
          <ul className="mt-2 space-y-2">
            {sugs.map((s) => (
              <li key={s.title} className="flex flex-wrap items-center gap-2 justify-between">
                <span><strong>{s.title}</strong> <span className="text-sm text-tinta-2">citado em notas de {s.from}</span></span>
                <span className="flex gap-2">
                  <button className="btn" onClick={() => add({ title: s.title, source: `Nota do livro ${s.from}`, from_note_id: s.noteId })}>Adicionar à lista</button>
                  <button className="btn sec" onClick={() => dismiss(s.title)}>Dispensar</button>
                </span>
              </li>
            ))}
          </ul>
        </section>
      )}

      <form onSubmit={addForm} className="card mt-4" aria-label="Adicionar livro à lista">
        <h2 className="font-serif text-2xl">Adicionar livro</h2>
        <div className="grid sm:grid-cols-2 gap-3">
          <div><label className="lbl" htmlFor="pt">Título</label><input id="pt" required className="field" value={f.title} onChange={(e) => setF({ ...f, title: e.target.value })} /></div>
          <div><label className="lbl" htmlFor="pa">Autor</label><input id="pa" className="field" value={f.author} onChange={(e) => setF({ ...f, author: e.target.value })} /></div>
          <div><label className="lbl" htmlFor="pr">Motivo</label><input id="pr" className="field" value={f.reason} onChange={(e) => setF({ ...f, reason: e.target.value })} /></div>
          <div><label className="lbl" htmlFor="ps">De onde veio a indicação</label><input id="ps" className="field" value={f.source} onChange={(e) => setF({ ...f, source: e.target.value })} /></div>
        </div>
        <button className="btn mt-4">Adicionar à lista</button>
      </form>
      {err && <p role="alert" className="mt-3 text-argila font-semibold">{err}</p>}

      <ul className="mt-6 space-y-3">
        {items.length === 0 && <li className="text-tinta-2">Sua lista está vazia.</li>}
        {items.map((i) => (
          <li key={i.id} className="card">
            <p className="font-semibold text-xl">{i.title} <span className="font-normal text-tinta-2">{i.author && `· ${i.author}`}</span></p>
            {i.reason && <p>Motivo: {i.reason}</p>}
            {i.source && <p className="text-sm text-tinta-2">Indicação: {i.source}</p>}
            <div className="flex gap-2 mt-3">
              <button className="btn" onClick={() => start(i)}>Começar a ler</button>
              <button className="btn danger" onClick={() => remove(i)}>Remover</button>
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}
