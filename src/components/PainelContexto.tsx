"use client";
/* Painel da direita nas páginas de livro e de curso: grafo local e o que está ligado. */
import Link from "next/link";
import { useEffect, useState } from "react";
import type { Book, Note } from "@/lib/models";
import { carregarExtras, citaTema, type Extras } from "@/lib/repertorio";
import { sb } from "@/lib/supabase";

type Dados = { livros: Book[]; notas: Note[]; extras: Extras };
type No = { nome: string; href: string; tipo: "tema" | "livro" | "curso"; detalhe?: string };
const COR = { tema: "var(--color-junco)", livro: "var(--color-ouro)", curso: "var(--color-faianca)" };

const temasDe = (notas: Note[]) => {
  const total = new Map<string, number>();
  for (const n of notas) for (const t of n.tags) total.set(t, (total.get(t) ?? 0) + 1);
  return [...total.keys()].sort((a, b) => total.get(b)! - total.get(a)!);
};

function relacoes({ livros, notas, extras }: Dados, tipo: "livro" | "cursos", id: string) {
  const temas = temasDe(notas);
  if (tipo === "livro") {
    const livro = livros.find((b) => b.id === id);
    if (!livro) return null;
    const meus = temasDe(notas.filter((n) => n.book_id === id));
    const vizinhos: No[] = livros.filter((b) => b.id !== id).flatMap((b) => {
      const comuns = temasDe(notas.filter((n) => n.book_id === b.id)).filter((t) => meus.includes(t));
      return comuns.length ? [{ nome: b.title, href: `/livro/${b.id}`, tipo: "livro" as const, detalhe: comuns.join(", ") }] : [];
    });
    return {
      nome: livro.title, temas: meus, vizinhos,
      citacoes: extras.citacoes.filter((q) => q.book_id === id).length,
      verbetes: extras.verbetes.filter((v) => v.book_id === id).length,
    };
  }
  const curso = extras.cursos.find((c) => c.id === id);
  if (!curso) return null;
  const texto = `${curso.title} ${extras.anotacoes.filter((a) => a.course_id === id).map((a) => a.body).join(" ")}`;
  const meus = temas.filter((t) => citaTema(texto, t));
  const vizinhos: No[] = livros.flatMap((b) => {
    const comuns = temasDe(notas.filter((n) => n.book_id === b.id)).filter((t) => meus.includes(t));
    return comuns.length ? [{ nome: b.title, href: `/livro/${b.id}`, tipo: "livro" as const, detalhe: comuns.join(", ") }] : [];
  });
  return { nome: curso.title, temas: meus, vizinhos, citacoes: 0, verbetes: 0 };
}

export function PainelContexto({ tipo, id }: { tipo: "livro" | "cursos"; id: string }) {
  const [dados, setDados] = useState<Dados | null>(null);

  useEffect(() => {
    Promise.all([sb().from("books").select("*"), sb().from("notes").select("*"), carregarExtras()])
      .then(([b, n, extras]) => setDados({ livros: (b.data ?? []) as Book[], notas: (n.data ?? []) as Note[], extras }));
  }, [tipo, id]);

  const r = dados && relacoes(dados, tipo, id);
  if (!r) return null;

  const nos: No[] = [
    ...r.temas.slice(0, 5).map((t) => ({ nome: t, href: "/mapa", tipo: "tema" as const })),
    ...r.vizinhos.slice(0, 4),
  ];
  const pos = nos.map((_, i) => {
    const a = (i / nos.length) * 2 * Math.PI - Math.PI / 2;
    return [130 + Math.cos(a) * 80, 120 + Math.sin(a) * 85];
  });
  const curto = (s: string) => (s.length > 16 ? `${s.slice(0, 15)}…` : s);

  return (
    <aside className="obs-dir" aria-label="Ligações desta página">
      <p className="obs-titulo">Grafo local</p>
      <svg viewBox="0 0 260 240" className="w-full" role="img" aria-label={`${r.nome}: ${r.temas.length} temas e ${r.vizinhos.length} livros ligados`}>
        {pos.map(([x, y], i) => <line key={i} x1={130} y1={120} x2={x} y2={y} stroke="var(--borda-campo)" />)}
        {nos.map((n, i) => (
          <Link key={`${n.tipo}-${n.nome}`} href={n.href}>
            <circle cx={pos[i][0]} cy={pos[i][1]} r={7} fill={COR[n.tipo]} />
            <text x={pos[i][0]} y={pos[i][1] + 19} textAnchor="middle" fontSize={11} fill="var(--color-tinta)">{curto(n.nome)}</text>
          </Link>
        ))}
        <circle cx={130} cy={120} r={11} fill={COR[tipo === "livro" ? "livro" : "curso"]} />
        <text x={130} y={145} textAnchor="middle" fontSize={11} fontWeight={700} fill="var(--color-tinta)">{curto(r.nome)}</text>
      </svg>

      <p className="obs-titulo">Livros ligados ({r.vizinhos.length})</p>
      {r.vizinhos.length === 0 && <p className="px-1 text-sm text-tinta-2">Nenhum tema em comum ainda.</p>}
      <ul className="space-y-1.5">
        {r.vizinhos.map((v) => (
          <li key={v.href}>
            <Link href={v.href} className="obs-ref">{v.nome}<small>{v.detalhe}</small></Link>
          </li>
        ))}
      </ul>

      {tipo === "livro" && (
        <>
          <p className="obs-titulo">Deste livro</p>
          <Link href="/citacoes" className="obs-ref">{r.citacoes} {r.citacoes === 1 ? "citação" : "citações"}</Link>
          <Link href="/glossario" className="obs-ref mt-1.5">{r.verbetes} {r.verbetes === 1 ? "verbete" : "verbetes"}</Link>
        </>
      )}
    </aside>
  );
}
