"use client";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { sb } from "@/lib/supabase";
import { dateStr, nextReview } from "@/lib/srs";
import type { Note } from "@/lib/models";
import { lerJogo, MEDALHAS, nivel, placar, registrar, type Jogo } from "@/lib/jogo";
import { Nivel } from "@/components/Nivel";

type Card = Note & { book_title: string };
type Question = { card: Card; options: string[] };

const shuffle = <T,>(list: T[]) => {
  const a = [...list];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
};
const norm = (s: string) => s.trim().toLowerCase().replace(/[.!?\s]+$/, "");

/** Resposta certa + até 3 respostas de outras notas (de preferência do mesmo livro e de tamanho parecido). */
function buildOptions(card: Card, all: Card[]) {
  const seen = new Set([norm(card.answer)]);
  const others = all.filter((c) => {
    const key = norm(c.answer);
    if (!key || seen.has(key)) return false;
    seen.add(key);
    return true;
  });
  const closest = (list: Card[]) =>
    shuffle([...list].sort((a, b) => Math.abs(a.answer.length - card.answer.length) - Math.abs(b.answer.length - card.answer.length)).slice(0, 8));
  const same = closest(others.filter((c) => c.book_id === card.book_id));
  const rest = closest(others.filter((c) => c.book_id !== card.book_id));
  return shuffle([card.answer, ...[...same, ...rest].slice(0, 3).map((c) => c.answer)]);
}

export default function Revisao() {
  const [cards, setCards] = useState<Card[] | null>(null);
  const [err, setErr] = useState("");
  const [bookId, setBookId] = useState("todos");
  const [onlyDue, setOnlyDue] = useState(true);
  const [size, setSize] = useState(10);
  const [quiz, setQuiz] = useState<Question[] | null>(null);
  const [i, setI] = useState(0);
  const [picks, setPicks] = useState<string[]>([]);
  const [jogo, setJogo] = useState<Jogo | null>(null);
  const [resumo, setResumo] = useState<ReturnType<typeof registrar> | null>(null);
  const startedAt = useRef(Date.now());
  useEffect(() => setJogo(lerJogo()), []);
  const nextBtn = useRef<HTMLButtonElement>(null);
  const questionRef = useRef<HTMLHeadingElement>(null);

  useEffect(() => {
    sb().from("notes").select("*, books(title)").neq("question", "").order("next_review")
      .then(({ data, error }) => {
        if (error) setErr(error.message);
        setCards((data ?? [])
          .map((n: Note & { books: { title: string } | null }) => ({ ...n, book_title: n.books?.title ?? "" }))
          .filter((n: Card) => n.answer?.trim()));
      });
  }, []);

  const picked = picks[i];
  useEffect(() => { if (picked !== undefined) nextBtn.current?.focus(); }, [picked]);
  useEffect(() => { if (quiz) questionRef.current?.focus(); }, [quiz, i]);

  if (err) return <p role="alert" className="text-argila font-semibold">{err}</p>;
  if (!cards) return <p role="status">Carregando…</p>;

  const today = dateStr();
  // Livros com revisão pendente vêm primeiro; o resto, em ordem alfabética.
  const pendente = (id: string) => (cards.some((c) => c.book_id === id && c.next_review <= today) ? 1 : 0);
  const books = [...new Map(cards.map((c) => [c.book_id, c.book_title])).entries()]
    .sort((a, b) => pendente(b[0]) - pendente(a[0]) || a[1].localeCompare(b[1], "pt-BR"));
  const inBook = cards.filter((c) => bookId === "todos" || c.book_id === bookId);
  const due = inBook.filter((c) => c.next_review <= today);
  const pool = onlyDue ? due : inBook;

  function start(list: Card[] = pool) {
    let chosen = shuffle(list);
    if (onlyDue) chosen = chosen.sort((a, b) => a.next_review.localeCompare(b.next_review)); // mais atrasadas primeiro
    setQuiz(chosen.slice(0, size).map((card) => ({ card, options: buildOptions(card, cards!) })));
    setI(0);
    setPicks([]);
    setResumo(null);
    startedAt.current = Date.now();
  }

  async function choose(q: Question, option: string) {
    if (picks[i] !== undefined) return;
    setPicks((p) => [...p, option]);
    // Última resposta: fecha a revisão e soma os pontos.
    if (quiz && i === quiz.length - 1) {
      const acertos = quiz.map((item, n) => (n === i ? option : picks[n]) === item.card.answer);
      const livros = new Set(quiz.map((item) => item.card.book_id));
      const r = registrar(acertos, livros.size === 1 ? q.card.book_id : "");
      setResumo(r);
      setJogo(r.jogo);
    }
    if (!process.env.NEXT_PUBLIC_SUPABASE_URL) return; // demonstração: não grava nada

    const right = option === q.card.answer;
    const supa = sb();
    // Cartão ainda não vencido é só treino: acertar não adianta o calendário, errar traz de volta amanhã.
    if (q.card.next_review <= today || !right) {
      const upd = nextReview(q.card.review_step, q.card.review_count, right ? "acertei" : "errei");
      const res = await supa.from("notes").update(upd).eq("id", q.card.id);
      if (res.error) { setErr(res.error.message); return; }
      setCards((list) => list!.map((c) => (c.id === q.card.id ? { ...c, ...upd } : c)));
    }
    const seconds = Math.min(600, Math.round((Date.now() - startedAt.current) / 1000));
    startedAt.current = Date.now();
    await supa.from("review_log").insert({ note_id: q.card.id, result: right ? "acertei" : "errei", seconds });
    await supa.from("activity_days").upsert({ day: dateStr(), reviewed: true }, { onConflict: "user_id,day" });
  }

  const title = <h1 className="font-serif text-4xl">Revisão</h1>;

  // 1) Escolha do livro
  if (!quiz) {
    return (
      <div>
        {title}
        <div className="mt-4">
          <label htmlFor="livro" className="block font-semibold mb-1">Filtrar por livro</label>
          <select id="livro" className="field !min-h-10 !py-1.5 max-w-md" value={bookId} onChange={(e) => setBookId(e.target.value)}>
            <option value="todos">Todos os livros ({cards.length})</option>
            {books.map(([id, name]) => (
              <option key={id} value={id}>{name} ({cards.filter((c) => c.book_id === id).length})</option>
            ))}
          </select>
        </div>
        {jogo && <div className="mt-4"><Nivel jogo={jogo} /></div>}
        <div className="mt-4 flex flex-col lg:flex-row lg:items-start gap-4">
        <section className="card !p-4 w-full max-w-md lg:w-80 lg:shrink-0 space-y-2 text-[15px]" aria-label="Montar a revisão">
          <h2 className="font-serif !text-lg leading-snug">{bookId === "todos" ? "Todos os livros" : books.find(([id]) => id === bookId)?.[1]}</h2>
          <fieldset>
            <legend className="font-semibold mb-1">Quais perguntas?</legend>
            <label className="flex items-center gap-2 min-h-9">
              <input type="radio" name="quais" checked={onlyDue} onChange={() => setOnlyDue(true)} />
              Só as vencidas até hoje ({due.length})
            </label>
            <label className="flex items-center gap-2 min-h-9">
              <input type="radio" name="quais" checked={!onlyDue} onChange={() => setOnlyDue(false)} />
              Todas ({inBook.length})
            </label>
          </fieldset>
          <div>
            <label htmlFor="qtd" className="block font-semibold mb-1">Quantas por vez?</label>
            <select id="qtd" className="field !w-auto !min-h-10 !py-1.5" value={size} onChange={(e) => setSize(Number(e.target.value))}>
              {[5, 10, 20].map((n) => <option key={n} value={n}>{n} perguntas</option>)}
            </select>
          </div>
          <button className="btn w-full !min-h-10 !py-1.5" onClick={() => start()} disabled={pool.length === 0}>Começar revisão</button>
          {pool.length === 0 && (
            <p className="text-tinta-2" role="status">
              {inBook.length === 0 ? "Ainda não há perguntas para revisar." : "Nada vencido hoje aqui. Escolha “Todas” para treinar."}
            </p>
          )}
        </section>

        {/* um cartão para cada um dos outros livros */}
        <ul className="flex-1 min-w-0 grid gap-3 grid-cols-[repeat(auto-fill,minmax(12rem,1fr))]" aria-label="Cartões de revisão dos outros livros">
          {books.filter(([id]) => id !== bookId).map(([id, name]) => {
            const mine = cards.filter((c) => c.book_id === id);
            const late = mine.filter((c) => c.next_review <= today);
            const list = onlyDue ? late : mine;
            return (
              <li key={id} className="card !p-3 flex flex-col gap-1.5 text-[15px]">
                <h2 className="font-serif !text-base leading-snug line-clamp-2 min-h-11" title={name}>{name}</h2>
                <p className="text-sm text-tinta-2">{mine.length} {mine.length === 1 ? "pergunta" : "perguntas"} · {late.length} {late.length === 1 ? "vencida" : "vencidas"}</p>
                <button className="btn sec !min-h-9 !py-1 !text-sm mt-auto" disabled={!list.length} onClick={() => start(list)}>
                  {list.length ? "Revisar" : "Em dia"}<span className="sr-only"> {name}</span>
                </button>
                {jogo?.recordes[id] !== undefined && <p className="text-sm text-center text-nilo">★ Recorde: {jogo.recordes[id].toLocaleString("pt-BR")}</p>}
              </li>
            );
          })}
        </ul>
        </div>
      </div>
    );
  }

  // 3) Nota final
  const q = quiz[i];
  if (!q) {
    const hits = quiz.filter((item, n) => picks[n] === item.card.answer).length;
    const grade = ((hits / quiz.length) * 10).toLocaleString("pt-BR", { maximumFractionDigits: 1 });
    const missed = quiz.filter((item, n) => picks[n] !== item.card.answer);
    return (
      <div>
        {title}
        <section className="card !p-4 mt-4 max-w-md text-center" aria-label="Resultado da revisão">
          <h2 ref={questionRef} tabIndex={-1} className="font-serif text-2xl">Sua nota</h2>
          <p className="text-6xl font-bold text-nilo mt-2">{grade}</p>
          <p className="text-tinta-2 mt-1">{hits} de {quiz.length} {quiz.length === 1 ? "pergunta certa" : "perguntas certas"}</p>
          {resumo && (
            <div className="mt-3 space-y-1" role="status">
              <p className="text-2xl font-bold text-nilo">+{resumo.ganhos} pontos</p>
              {resumo.melhor >= 3 && <p>Maior sequência: {resumo.melhor} acertos seguidos</p>}
              {resumo.recorde && <p>★ Novo recorde neste livro</p>}
              {resumo.subiu && <p className="font-semibold">Você subiu para {nivel(resumo.jogo.pontos).nome}!</p>}
              {resumo.novas.map((m) => <p key={m} className="font-semibold">Medalha conquistada: {MEDALHAS[m]}</p>)}
            </div>
          )}
        </section>
        {jogo && <div className="mt-4 max-w-md"><Nivel jogo={jogo} /></div>}
        {missed.length > 0 && (
          <section className="mt-4 max-w-md" aria-label="Perguntas para estudar de novo">
            <h2 className="font-serif text-2xl">Para estudar de novo</h2>
            <ul className="mt-2 space-y-3">
              {missed.map(({ card }) => (
                <li key={card.id} className="card">
                  <p className="text-sm text-tinta-2">{card.book_title}{card.chapter_page && ` · ${card.chapter_page}`}</p>
                  <p className="font-semibold mt-1">{card.question}</p>
                  <p className="mt-1 whitespace-pre-wrap">{card.answer}</p>
                </li>
              ))}
            </ul>
          </section>
        )}
        <div className="mt-4 flex flex-wrap gap-2">
          <button className="btn" onClick={() => setQuiz(null)}>Nova revisão</button>
          <Link className="btn sec" href="/estante">Voltar à estante</Link>
        </div>
      </div>
    );
  }

  // 2) Pergunta de múltipla escolha
  const answered = picked !== undefined;
  const agora = placar(picks.map((p, n) => p === quiz[n].card.answer));
  const right = picked === q.card.answer;
  return (
    <div>
      {title}
      <div className="max-w-md text-[15px]">
        <p className="text-tinta-2 mt-1" role="status">Pergunta {i + 1} de {quiz.length} · {agora.pontos} pontos{agora.seguidos >= 2 ? ` · ${agora.seguidos} seguidos 🔥` : ""}</p>
        <div className="card !p-3 mt-3">
          <p className="text-sm text-tinta-2">{q.card.book_title}{q.card.chapter_page && ` · ${q.card.chapter_page}`}</p>
          <h2 ref={questionRef} tabIndex={-1} className="font-serif !text-lg mt-1 outline-none">{q.card.question}</h2>
        </div>
        <ul className="mt-3 space-y-2">
          {q.options.map((option, n) => {
            const isRight = answered && option === q.card.answer;
            const isWrong = answered && option === picked && !right;
            return (
              <li key={option}>
                <button
                  className={`w-full min-h-10 text-left flex gap-3 rounded-lg border-2 px-3 py-2 ${isRight ? "border-junco bg-[#d3ead9]" : isWrong ? "border-argila bg-[#f6d9d0]" : "border-[#e6dcc0] bg-white"} ${answered ? "cursor-default" : "cursor-pointer hover:border-nilo"}`}
                  onClick={() => choose(q, option)}
                  aria-disabled={answered}
                >
                  <strong aria-hidden="true">{"ABCD"[n]}</strong>
                  <span className="flex-1">{option}</span>
                  {isRight && <strong>✓ Certa</strong>}
                  {isWrong && <strong>✗ Sua escolha</strong>}
                </button>
              </li>
            );
          })}
        </ul>
        {answered && (
          <div className="mt-3" aria-live="polite">
            <p className="font-semibold">{right ? "Você acertou!" : "Não foi dessa vez."}</p>
            {q.card.body && <p className="mt-1 text-tinta-2 whitespace-pre-wrap">Sua anotação: {q.card.body}</p>}
            <button ref={nextBtn} className="btn w-full mt-3" onClick={() => setI((n) => n + 1)}>
              {i + 1 < quiz.length ? "Próxima pergunta" : "Ver minha nota"}
            </button>
          </div>
        )}
        <button className="btn sec mt-4" onClick={() => setQuiz(null)}>Encerrar e trocar de livro</button>
      </div>
    </div>
  );
}
