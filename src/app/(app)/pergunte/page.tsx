"use client";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";

type Source = { n: number; id: string; book_id: string; book: string; chapter: string; idea: string };
type Msg = { role: "user" | "bot"; text: string; sources?: Source[]; error?: boolean };

export default function Pergunte() {
  const [msgs, setMsgs] = useState<Msg[]>([]);
  const [q, setQ] = useState("");
  const [busy, setBusy] = useState(false);
  const end = useRef<HTMLDivElement>(null);
  useEffect(() => end.current?.scrollIntoView({ behavior: "smooth" }), [msgs]);

  async function send(e: React.FormEvent) {
    e.preventDefault();
    const question = q.trim();
    if (!question || busy) return;
    setQ(""); setBusy(true);
    setMsgs((m) => [...m, { role: "user", text: question }]);
    try {
      const r = await fetch("/api/chat", { method: "POST", body: JSON.stringify({ question }) });
      const j = await r.json();
      setMsgs((m) => [...m, r.ok ? { role: "bot", text: j.answer, sources: j.sources } : { role: "bot", text: `Erro: ${j.error}`, error: true }]);
    } catch {
      setMsgs((m) => [...m, { role: "bot", text: "Erro de conexão. Tente de novo.", error: true }]);
    }
    setBusy(false);
  }

  return (
    <div className="max-w-3xl">
      <h1 className="font-serif text-4xl">Pergunte às suas notas</h1>
      <p className="text-tinta-2">As respostas usam somente as suas notas e citam o livro e o capítulo. Se não houver nota sobre o assunto, o chat avisa.</p>

      <div className="mt-4 space-y-3" aria-live="polite">
        {msgs.length === 0 && <p className="text-tinta-2">Exemplo: “O que meus livros dizem sobre risco?”</p>}
        {msgs.map((m, i) => (
          <div key={i} className={`card ${m.role === "user" ? "ml-10 bg-papel-2" : "mr-10"} ${m.error ? "border-argila" : ""}`}>
            <p className="text-sm font-semibold text-tinta-2">{m.role === "user" ? "Você" : "Papiro"}</p>
            <p className="whitespace-pre-wrap">{m.text}</p>
            {m.sources && m.sources.length > 0 && (
              <div className="mt-3 border-t border-[#d9cba9] pt-2">
                <p className="text-sm font-semibold">Notas usadas</p>
                <ul className="text-sm space-y-1">
                  {m.sources.map((s) => (
                    <li key={s.id}>[{s.n}] <Link className="underline" href={`/notas?livro=${s.book_id}#n-${s.id}`}>{s.book}{s.chapter && `, ${s.chapter}`}</Link>: {s.idea}</li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        ))}
        {busy && <p role="status" className="text-tinta-2">Consultando suas notas…</p>}
        <div ref={end} />
      </div>

      <form onSubmit={send} className="flex gap-2 mt-4 sticky bottom-2">
        <label htmlFor="pq" className="sr-only">Sua pergunta</label>
        <input id="pq" className="field" placeholder="Pergunte algo sobre suas notas" value={q} onChange={(e) => setQ(e.target.value)} />
        <button className="btn" disabled={busy || !q.trim()}>Enviar</button>
      </form>
    </div>
  );
}
