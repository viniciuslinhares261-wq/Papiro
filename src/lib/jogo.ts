/* Gamificação da revisão: pontos, sequência, níveis e medalhas. Fica salvo neste navegador. */
import { dateStr } from "./srs";

const KEY = "papiro-jogo";

export const NIVEIS: [number, string][] = [[0, "Discípulo"], [200, "Leitor"], [500, "Escriba"], [1000, "Orador"], [2000, "Filósofo"], [4000, "Sábio"]];

export const MEDALHAS = {
  estreia: "Primeira revisão",
  perfeito: "Sem nenhum erro",
  sequencia: "5 acertos seguidos",
  constancia: "3 dias seguidos",
  milhar: "1.000 pontos",
};
export type Medalha = keyof typeof MEDALHAS;

export type Jogo = { pontos: number; dias: string[]; medalhas: Medalha[]; recordes: Record<string, number>; exemplo?: boolean };
const VAZIO: Jogo = { pontos: 0, dias: [], medalhas: [], recordes: {} };

/** Modo demonstração: ponto de partida de quem já revisou os 13 livros lidos (193 perguntas × 10 pontos). */
function partida(salvo: Jogo): Jogo {
  if (process.env.NEXT_PUBLIC_SUPABASE_URL || salvo.exemplo) return salvo;
  const anteriores = [3, 2, 1].map((n) => { const d = new Date(); d.setDate(d.getDate() - n); return dateStr(d); });
  return {
    ...salvo,
    pontos: salvo.pontos + 1930,
    dias: [...new Set([...anteriores, ...salvo.dias])],
    medalhas: [...new Set<Medalha>(["estreia", "sequencia", "constancia", "milhar", ...salvo.medalhas])],
    exemplo: true,
  };
}

export function lerJogo(): Jogo {
  try {
    return partida({ ...VAZIO, ...JSON.parse(localStorage.getItem(KEY) ?? "{}") });
  } catch {
    return partida(VAZIO);
  }
}
/** 10 pontos por acerto e mais 5 a partir do 3º acerto seguido. */
export function placar(acertos: boolean[]) {
  let pontos = 0, seguidos = 0, melhor = 0;
  for (const certo of acertos) {
    seguidos = certo ? seguidos + 1 : 0;
    if (certo) pontos += seguidos >= 3 ? 15 : 10;
    melhor = Math.max(melhor, seguidos);
  }
  return { pontos, seguidos, melhor };
}

export function nivel(pontos: number) {
  const i = NIVEIS.filter(([min]) => pontos >= min).length - 1;
  const [base, nome] = NIVEIS[i];
  const proximo = NIVEIS[i + 1];
  return { numero: i + 1, nome, proximo, pct: proximo ? Math.round(((pontos - base) / (proximo[0] - base)) * 100) : 100 };
}

/** Dias seguidos com revisão, contando até hoje (ou até ontem, se hoje ainda não revisou). */
export function diasSeguidos(dias: string[]) {
  const feitos = new Set(dias);
  const dia = new Date();
  if (!feitos.has(dateStr(dia))) dia.setDate(dia.getDate() - 1);
  let n = 0;
  while (feitos.has(dateStr(dia))) { n++; dia.setDate(dia.getDate() - 1); }
  return n;
}

/** Soma uma revisão terminada. `livro` é vazio quando a revisão mistura livros. */
export function registrar(acertos: boolean[], livro: string) {
  const antes = lerJogo();
  const { pontos, melhor } = placar(acertos);
  const nota = Math.round((acertos.filter(Boolean).length / acertos.length) * 100) / 10;
  const dias = [...new Set([...antes.dias, dateStr()])].slice(-60);
  const total = antes.pontos + pontos;
  const ganhou: [Medalha, boolean][] = [
    ["estreia", true], ["perfeito", acertos.length >= 5 && acertos.every(Boolean)], ["sequencia", melhor >= 5],
    ["constancia", diasSeguidos(dias) >= 3], ["milhar", total >= 1000],
  ];
  const novas = ganhou.filter(([m, ok]) => ok && !antes.medalhas.includes(m)).map(([m]) => m);
  const recorde = !!livro && nota > (antes.recordes[livro] ?? -1);
  const jogo: Jogo = {
    pontos: total, dias, medalhas: [...antes.medalhas, ...novas], exemplo: antes.exemplo,
    recordes: recorde ? { ...antes.recordes, [livro]: nota } : antes.recordes,
  };
  localStorage.setItem(KEY, JSON.stringify(jogo));
  return { jogo, ganhos: pontos, melhor, novas, recorde, subiu: nivel(total).numero > nivel(antes.pontos).numero };
}
