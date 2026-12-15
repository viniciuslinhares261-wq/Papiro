"use client";
/* Menu flutuante do Repertório: em que "pasta" do caderno cada nó está guardado. */
import Link from "next/link";
import { useEffect, useState } from "react";

export type ItemPasta = { id: string; kind: string; label: string; grupo?: string };

const VERDE = "bg-[#203233] text-[#a5dcd6]";
const AMBAR = "bg-[#372d20] text-[#ecc680]";
const ROSA = "bg-[#382633] text-[#eaaad0]";
const PASTAS = [
  { nome: "A01 Livros", kind: "livro", cor: VERDE },
  { nome: "A02 Temas", kind: "tema", cor: VERDE },
  { nome: "A03 Ideias", kind: "ideia", cor: VERDE },
  { nome: "B01 Cursos", kind: "curso", cor: AMBAR },
  { nome: "B02 Anotações de curso", kind: "anotacao", cor: AMBAR },
  { nome: "C01 Citações", kind: "citacao", cor: ROSA },
  { nome: "C02 Glossário", kind: "verbete", cor: ROSA },
];

const botao = "grid place-items-center w-9 h-9 rounded-md text-[#bdbdbd] hover:bg-white/10 cursor-pointer";
const Icone = ({ d }: { d: string }) => (
  <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={d} /></svg>
);

export function PastasGrafo({ itens, selId, onPick, onHover }: {
  itens: ItemPasta[]; selId: string | null; onPick: (id: string) => void; onHover: (id: string | null) => void;
}) {
  const [visivel, setVisivel] = useState(false);
  const [abertas, setAbertas] = useState<string[]>([]);
  const [ordenado, setOrdenado] = useState(true);

  // Começa aberto no computador; no celular ficaria por cima do grafo.
  useEffect(() => setVisivel(window.matchMedia("(min-width: 768px)").matches), []);
  // Clicar num nó do grafo abre a pasta onde ele está.
  const selKind = itens.find((i) => i.id === selId)?.kind;
  useEffect(() => {
    if (selKind) setAbertas((a) => (a.includes(selKind) ? a : [...a, selKind]));
  }, [selKind, selId]);
  useEffect(() => {
    if (selId) document.querySelector(`[data-pasta-item="${CSS.escape(selId)}"]`)?.scrollIntoView({ block: "nearest" });
  }, [selId, abertas]);

  if (!visivel) {
    return (
      <button type="button" onClick={() => setVisivel(true)} aria-expanded={false}
        className="absolute left-3 top-3 min-h-11 rounded-lg bg-[#202122] border border-white/15 px-3 text-sm font-semibold text-[#d4d4d4] cursor-pointer">Pastas</button>
    );
  }

  const sel = itens.find((i) => i.id === selId);
  const pastaSel = PASTAS.find((p) => p.kind === sel?.kind)?.nome;
  const lista = (kind: string) => {
    const so = itens.filter((i) => i.kind === kind);
    return ordenado ? [...so].sort((a, b) => a.label.localeCompare(b.label, "pt-BR")) : so;
  };

  return (
    <nav aria-label="Pastas do repertório"
      className="absolute left-3 top-3 bottom-18 flex flex-col w-[min(16rem,calc(100%-1.5rem))] rounded-xl bg-[#1a1b1c]/95 border border-white/15 shadow-2xl touch-auto">
      <div className="flex items-center justify-center gap-1 p-1.5 border-b border-white/10">
        <Link href="/notas" className={botao} title="Nova nota" aria-label="Nova nota"><Icone d="M12 20h9 M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z" /></Link>
        <button type="button" className={botao} title={ordenado ? "Ordem do grafo" : "Ordem alfabética"} aria-label="Ordem alfabética" aria-pressed={ordenado} onClick={() => setOrdenado(!ordenado)}><Icone d="M4 6h9 M4 12h7 M4 18h5 M18 4v16 M15 17l3 3 3-3" /></button>
        <button type="button" className={botao} title={abertas.length ? "Recolher pastas" : "Abrir pastas"} aria-label={abertas.length ? "Recolher pastas" : "Abrir pastas"} onClick={() => setAbertas(abertas.length ? [] : PASTAS.map((p) => p.kind))}><Icone d={abertas.length ? "M7 4l5 5 5-5 M7 20l5-5 5 5" : "M7 9l5-5 5 5 M7 15l5 5 5-5"} /></button>
        <button type="button" className={botao} title="Esconder menu" aria-label="Esconder menu" onClick={() => setVisivel(false)}><Icone d="M6 6l12 12 M18 6L6 18" /></button>
      </div>

      <ul className="flex-1 overflow-y-auto p-2 space-y-1">
        {PASTAS.map((p) => {
          const filhos = lista(p.kind);
          if (!filhos.length) return null;
          const aberta = abertas.includes(p.kind);
          const grupos = [...new Set(filhos.map((f) => f.grupo ?? ""))].sort((a, b) => a.localeCompare(b, "pt-BR"));
          return (
            <li key={p.kind}>
              <button type="button" aria-expanded={aberta} onClick={() => setAbertas(aberta ? abertas.filter((k) => k !== p.kind) : [...abertas, p.kind])}
                className={`flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-left text-sm font-medium cursor-pointer ${p.cor}`}>
                <span aria-hidden="true" className={`inline-block transition-transform ${aberta ? "rotate-90" : ""}`}>›</span>
                <span className="flex-1">{p.nome}</span>
                <span className="text-xs opacity-70">{filhos.length}</span>
              </button>
              {aberta && grupos.map((g) => (
                <div key={g} className="ml-3 border-l border-white/10 pl-2">
                  {g && <p className="mt-1 px-1 text-[11px] font-bold uppercase tracking-wide text-[#8f8f8f]">{g}</p>}
                  <ul>
                    {filhos.filter((f) => (f.grupo ?? "") === g).map((f) => (
                      <li key={f.id}>
                        <button type="button" data-pasta-item={f.id} aria-current={f.id === selId || undefined} title={f.label}
                          onClick={() => onPick(f.id)} onPointerEnter={(e) => e.pointerType === "mouse" && onHover(f.id)} onPointerLeave={() => onHover(null)}
                          className={`block w-full truncate rounded px-1.5 py-1 text-left text-[13px] cursor-pointer ${f.id === selId ? "bg-white/20 text-white" : "text-[#d4d4d4] hover:bg-white/10"}`}>
                          {f.label}
                        </button>
                      </li>
                    ))}
                  </ul>
                </div>
              ))}
            </li>
          );
        })}
      </ul>

      {sel && (
        <p role="status" className="border-t border-white/10 px-3 py-2 text-xs text-[#9d9d9d]">
          Guardado em <strong className="text-[#d4d4d4]">{[pastaSel, sel.grupo, sel.label].filter(Boolean).join(" / ")}</strong>
        </p>
      )}
    </nav>
  );
}
