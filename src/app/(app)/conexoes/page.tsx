"use client";
import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";
import { sb } from "@/lib/supabase";

type Rel = "concorda" | "discorda" | "complementa";
type Conn = {
  id: string; theme: string; relation: Rel; summary: string; book_a: string; book_b: string;
  a: { title: string; author: string }; b: { title: string; author: string };
  connection_notes: { note_id: string; notes: { key_idea: string; chapter_page: string; book_id: string; books: { title: string } | null } | null }[];
};
const REL: Record<Rel, { label: string; color: string; dash?: string }> = {
  concorda: { label: "Concordam", color: "var(--color-nilo)" },
  discorda: { label: "Discordam", color: "var(--color-argila)", dash: "8 5" },
  complementa: { label: "Se complementam", color: "var(--color-lazurita)", dash: "2 5" },
};

function Grafo({ conns }: { conns: Conn[] }) {
  const g = useMemo(() => {
    const authors = [...new Set(conns.flatMap((c) => [c.a.author || c.a.title, c.b.author || c.b.title]))];
    const themes = [...new Set(conns.map((c) => c.theme))];
    const W = 760, cx = W / 2;
    const pos = (list: string[], r: number) => new Map(list.map((n, i) => {
      const a = (2 * Math.PI * i) / list.length - Math.PI / 2;
      return [n, { x: cx + r * Math.cos(a), y: cx + r * Math.sin(a), a }];
    }));
    return { W, aPos: pos(authors, 300), tPos: pos(themes, 120) };
  }, [conns]);
  const name = (c: Conn, s: "a" | "b") => c[s].author || c[s].title;

  return (
    <svg viewBox={`0 0 ${g.W} ${g.W}`} className="w-full max-w-3xl mx-auto" role="img"
      aria-label="Grafo: autores nas bordas, temas no centro; linhas entre autores indicam se concordam, discordam ou se complementam. O mesmo conteúdo está na lista abaixo.">
      {conns.map((c) => {
        const a = g.aPos.get(name(c, "a"))!, b = g.aPos.get(name(c, "b"))!, t = g.tPos.get(c.theme)!;
        return (
          <g key={c.id}>
            <line x1={a.x} y1={a.y} x2={t.x} y2={t.y} stroke="#b9a98a" strokeWidth={1} />
            <line x1={b.x} y1={b.y} x2={t.x} y2={t.y} stroke="#b9a98a" strokeWidth={1} />
            <line x1={a.x} y1={a.y} x2={b.x} y2={b.y} stroke={REL[c.relation].color} strokeWidth={3} strokeDasharray={REL[c.relation].dash} />
          </g>
        );
      })}
      {[...g.tPos].map(([t, p]) => (
        <g key={t}><rect x={p.x - 45} y={p.y - 14} width={90} height={28} rx={14} fill="var(--color-papel-2)" stroke="var(--color-ocre)" strokeWidth={2} />
          <text x={p.x} y={p.y} textAnchor="middle" dominantBaseline="middle" fontSize={13} fill="var(--color-tinta)">{t.length > 12 ? t.slice(0, 11) + "…" : t}</text></g>
      ))}
      {[...g.aPos].map(([n, p]) => {
        const right = Math.cos(p.a) >= 0;
        return (
          <g key={n}><circle cx={p.x} cy={p.y} r={9} fill="var(--color-tinta)" />
            <text x={p.x + (right ? 14 : -14)} y={p.y} textAnchor={right ? "start" : "end"} dominantBaseline="middle" fontSize={14} fill="var(--color-tinta)">{n.length > 22 ? n.slice(0, 21) + "…" : n}</text></g>
        );
      })}
    </svg>
  );
}

export default function Conexoes() {
  const [conns, setConns] = useState<Conn[]>([]);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState("");
  const [theme, setTheme] = useState("");

  const load = useCallback(async () => {
    const { data } = await sb().from("connections")
      .select("*, a:books!connections_book_a_fkey(title,author), b:books!connections_book_b_fkey(title,author), connection_notes(note_id, notes(key_idea,chapter_page,book_id,books(title)))")
      .order("theme");
    setConns((data as unknown as Conn[]) ?? []);
  }, []);
  useEffect(() => { load(); }, [load]);

  async function gerar(refazer: boolean) {
    if (refazer && !confirm("Recalcular apaga as conexões atuais e gera tudo de novo. Continuar?")) return;
    setBusy(true); setMsg("");
    const r = await fetch("/api/conexoes/gerar", { method: "POST", body: JSON.stringify({ refazer }) });
    const j = await r.json();
    setBusy(false);
    setMsg(!r.ok ? `Erro: ${j.error}` : `${j.criadas} novas conexões em ${j.temas} temas compartilhados entre livros.`);
    load();
  }

  const themes = [...new Set(conns.map((c) => c.theme))].sort();
  const shown = conns.filter((c) => !theme || c.theme === theme);

  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="font-serif text-4xl">Conexões entre autores</h1>
        <div className="flex gap-2">
          <button className="btn" onClick={() => gerar(false)} disabled={busy}>{busy ? "Analisando…" : "Atualizar conexões"}</button>
          <button className="btn sec" onClick={() => gerar(true)} disabled={busy}>Recalcular tudo</button>
        </div>
      </div>
      <p className="text-tinta-2">Ideias de livros diferentes que compartilham uma tag. A análise usa só as suas notas; rode “Atualizar” depois de importar notas de um livro novo.</p>
      {msg && <p role="status" className="mt-2 font-semibold">{msg}</p>}

      {conns.length === 0 ? <p className="mt-6">Ainda não há conexões. Elas surgem quando dois livros têm notas com a mesma tag.</p> : (
        <>
          <section className="card mt-4" aria-label="Grafo de conexões">
            <Grafo conns={shown} />
            <ul className="flex flex-wrap gap-4 justify-center text-sm mt-2">
              {(Object.keys(REL) as Rel[]).map((k) => (
                <li key={k} className="flex items-center gap-2">
                  <svg width="40" height="8" aria-hidden="true"><line x1="0" y1="4" x2="40" y2="4" stroke={REL[k].color} strokeWidth="3" strokeDasharray={REL[k].dash} /></svg>{REL[k].label}
                </li>
              ))}
            </ul>
          </section>

          <div className="mt-6"><label className="lbl !mt-0" htmlFor="ctema">Filtrar por tema</label>
            <select id="ctema" className="field max-w-xs" value={theme} onChange={(e) => setTheme(e.target.value)}>
              <option value="">Todos</option>{themes.map((t) => <option key={t}>{t}</option>)}</select></div>

          <ul className="mt-4 space-y-3">
            {shown.map((c) => (
              <li key={c.id} className="card">
                <p className="text-sm uppercase tracking-wide font-bold text-nilo">{c.theme}</p>
                <p className="font-semibold text-lg">{c.a.author || c.a.title} <span aria-hidden="true">↔</span><span className="sr-only">e</span> {c.b.author || c.b.title} — {REL[c.relation].label}</p>
                <p className="text-sm text-tinta-2">“{c.a.title}” e “{c.b.title}”</p>
                <p className="mt-1">{c.summary}</p>
                <p className="text-sm mt-2">Notas de origem:{" "}
                  {c.connection_notes.map((n, i) => (
                    <span key={n.note_id}>{i > 0 && " · "}<Link className="underline" href={`/notas?livro=${n.notes?.book_id}#n-${n.note_id}`}>{n.notes?.books?.title}, {n.notes?.chapter_page || n.notes?.key_idea}</Link></span>
                  ))}
                </p>
              </li>
            ))}
          </ul>
        </>
      )}
    </div>
  );
}
