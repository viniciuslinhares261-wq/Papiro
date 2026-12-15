import { diasSeguidos, MEDALHAS, nivel, type Jogo, type Medalha } from "@/lib/jogo";

/** Faixa com nível, pontos, dias seguidos e medalhas. */
export function Nivel({ jogo }: { jogo: Jogo }) {
  const n = nivel(jogo.pontos);
  const dias = diasSeguidos(jogo.dias);
  return (
    <section className="card !p-4 text-[15px]" aria-label="Sua pontuação">
      <div className="flex flex-wrap items-baseline justify-between gap-x-4">
        <p className="font-serif text-lg font-bold">Nível {n.numero} · {n.nome}</p>
        <p><strong>{jogo.pontos}</strong> pontos · <strong>{dias}</strong> {dias === 1 ? "dia seguido" : "dias seguidos"}</p>
      </div>
      <div className="h-2 mt-2 rounded-full bg-papel-2" role="progressbar" aria-valuenow={n.pct} aria-valuemin={0} aria-valuemax={100} aria-label="Progresso até o próximo nível">
        <div className="h-full rounded-full bg-ouro" style={{ width: `${n.pct}%` }} />
      </div>
      <p className="mt-1 text-sm text-tinta-2">
        {n.proximo ? `Faltam ${n.proximo[0] - jogo.pontos} pontos para ${n.proximo[1]}.` : "Você chegou ao nível máximo."}
      </p>
      <ul className="mt-2 flex flex-wrap gap-1.5" aria-label="Medalhas">
        {(Object.keys(MEDALHAS) as Medalha[]).map((m) => {
          const tem = jogo.medalhas.includes(m);
          return (
            <li key={m} className={`rounded-full border px-2.5 py-0.5 text-sm ${tem ? "border-ouro bg-[#f6e7bd] font-semibold" : "border-dashed border-[#cbbd97] text-tinta-2"}`}>
              {tem ? "★" : "☆"} {MEDALHAS[m]}<span className="sr-only">{tem ? " (conquistada)" : " (por conquistar)"}</span>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
