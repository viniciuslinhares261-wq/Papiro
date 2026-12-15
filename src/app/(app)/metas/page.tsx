"use client";
import { useCallback, useEffect, useState } from "react";
import { sb } from "@/lib/supabase";
import { addDays, dateStr } from "@/lib/srs";

type Settings = { books_per_year: number; pages_per_week: number; review_min_per_day: number };
type Day = { day: string; read: boolean; reviewed: boolean };
const DEFAULTS: Settings = { books_per_year: 12, pages_per_week: 100, review_min_per_day: 10 };

function mondayOf(d = new Date()) {
  const x = new Date(d);
  x.setDate(x.getDate() - ((x.getDay() + 6) % 7));
  return dateStr(x);
}

function Bar({ label, value, goal, unit }: { label: string; value: number; goal: number; unit: string }) {
  const pct = goal > 0 ? Math.min(100, Math.round((value / goal) * 100)) : 0;
  return (
    <div className="card kpi">
      <p className="kpi-label">{label}</p>
      <p className="kpi-value">{value}<span className="text-base font-normal text-tinta-2"> / {goal} {unit}</span></p>
      <div className="h-2.5 mt-3 rounded-full bg-papel-2" role="progressbar" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100} aria-label={label}>
        <div className="h-2.5 rounded-full bg-nilo" style={{ width: `${pct}%` }} />
      </div>
      <p className="kpi-note">{goal === 0 ? "Meta desligada" : pct >= 100 ? "Meta atingida 🎉" : `${pct}% da meta`}</p>
    </div>
  );
}

export default function Metas() {
  const [s, setS] = useState<Settings>(DEFAULTS);
  const [form, setForm] = useState({ b: "12", p: "100", m: "10" });
  const [books, setBooks] = useState(0);
  const [pages, setPages] = useState(0);
  const [minutes, setMinutes] = useState(0);
  const [days, setDays] = useState<Day[]>([]);
  const [msg, setMsg] = useState("");

  const load = useCallback(async () => {
    const supa = sb();
    const year = new Date().getFullYear();
    const [st, bk, rl, rv, ad] = await Promise.all([
      supa.from("user_settings").select("*").maybeSingle(),
      supa.from("books").select("id").eq("status", "lido").gte("finished_on", `${year}-01-01`).lte("finished_on", `${year}-12-31`),
      supa.from("reading_log").select("pages").gte("read_on", mondayOf()),
      supa.from("review_log").select("seconds").gte("reviewed_at", new Date(`${dateStr()}T00:00:00`).toISOString()),
      supa.from("activity_days").select("day,read,reviewed").gte("day", addDays(-400)),
    ]);
    const cfg = (st.data as Settings | null) ?? DEFAULTS;
    setS(cfg);
    setForm({ b: String(cfg.books_per_year), p: String(cfg.pages_per_week), m: String(cfg.review_min_per_day) });
    setBooks(bk.data?.length ?? 0);
    setPages((rl.data ?? []).reduce((t, r) => t + r.pages, 0));
    setMinutes(Math.round((rv.data ?? []).reduce((t, r) => t + r.seconds, 0) / 60));
    setDays((ad.data as Day[]) ?? []);
  }, []);
  useEffect(() => { load(); }, [load]);

  async function save(e: React.FormEvent) {
    e.preventDefault();
    const { data: u } = await sb().auth.getUser();
    const { error } = await sb().from("user_settings").upsert({
      user_id: u.user!.id,
      books_per_year: Math.max(0, +form.b || 0), pages_per_week: Math.max(0, +form.p || 0), review_min_per_day: Math.max(0, +form.m || 0),
    });
    setMsg(error ? `Erro: ${error.message}` : "Metas salvas.");
    load();
  }

  const active = new Map(days.filter((d) => d.read || d.reviewed).map((d) => [d.day, d]));
  // Sequência: dias seguidos até hoje (se hoje ainda não teve atividade, conta a partir de ontem).
  let streak = 0;
  for (let i = active.has(dateStr()) ? 0 : 1; active.has(addDays(-i)); i++) streak++;

  // Calendário: 12 semanas, colunas de segunda a domingo.
  const start = new Date(mondayOf() + "T00:00");
  start.setDate(start.getDate() - 7 * 11);
  const weeks = Array.from({ length: 12 }, (_, w) =>
    Array.from({ length: 7 }, (_, d) => { const x = new Date(start); x.setDate(x.getDate() + w * 7 + d); return dateStr(x); }));
  const kind = (day: string) => { const a = active.get(day); return !a ? "" : a.read && a.reviewed ? "ambos" : a.read ? "leitura" : "revisão"; };
  const bg: Record<string, string> = { "": "var(--cal-vazio)", leitura: "var(--cal-leitura)", revisão: "var(--cal-revisao)", ambos: "var(--cal-ambos)" };
  const today = dateStr();

  return (
    <div>
      <h1 className="font-serif text-4xl">Metas e sequência</h1>

      <section className="grid sm:grid-cols-3 gap-4 mt-4" aria-label="Andamento das metas">
        <Bar label="Livros neste ano" value={books} goal={s.books_per_year} unit="livros" />
        <Bar label="Páginas nesta semana" value={pages} goal={s.pages_per_week} unit="páginas" />
        <Bar label="Revisão hoje" value={minutes} goal={s.review_min_per_day} unit="min" />
      </section>

      <section className="card mt-6" aria-label="Sequência de dias">
        <p className="text-5xl font-serif">🔥 {streak} <span className="text-xl">{streak === 1 ? "dia seguido" : "dias seguidos"}</span></p>
        <p className="text-tinta-2">Conta cada dia com leitura (página atualizada) ou revisão de cartões.</p>
        <div className="overflow-x-auto mt-4">
          <div className="flex gap-1" role="img" aria-label={`Calendário de atividade das últimas 12 semanas. ${active.size} dias ativos registrados.`}>
            {weeks.map((w, i) => (
              <div key={i} className="flex flex-col gap-1">
                {w.map((day) => (
                  <div key={day} title={`${new Date(day + "T00:00").toLocaleDateString("pt-BR")}: ${kind(day) || "sem atividade"}`}
                    style={{ background: bg[kind(day)], outline: day === today ? "2px solid #a8482a" : undefined, opacity: day > today ? 0.3 : 1 }}
                    className="w-5 h-5 rounded-sm" />
                ))}
              </div>
            ))}
          </div>
        </div>
        <ul className="flex flex-wrap gap-4 mt-3 text-sm">
          {Object.entries(bg).map(([k, c]) => <li key={k} className="flex items-center gap-1"><span style={{ background: c }} className="inline-block w-4 h-4 rounded-sm" />{k || "sem atividade"}</li>)}
        </ul>
      </section>

      <form onSubmit={save} className="card mt-6" aria-label="Configurar metas">
        <h2 className="font-serif text-2xl">Configurar metas</h2>
        <p className="text-sm text-tinta-2">Use 0 para desligar uma meta.</p>
        <div className="grid sm:grid-cols-3 gap-3">
          <div><label className="lbl" htmlFor="gb">Livros por ano</label><input id="gb" type="number" min={0} className="field" value={form.b} onChange={(e) => setForm({ ...form, b: e.target.value })} /></div>
          <div><label className="lbl" htmlFor="gp">Páginas por semana</label><input id="gp" type="number" min={0} className="field" value={form.p} onChange={(e) => setForm({ ...form, p: e.target.value })} /></div>
          <div><label className="lbl" htmlFor="gm">Minutos de revisão por dia</label><input id="gm" type="number" min={0} className="field" value={form.m} onChange={(e) => setForm({ ...form, m: e.target.value })} /></div>
        </div>
        <button className="btn mt-4">Salvar metas</button>
        {msg && <p role="status" className="mt-2 font-semibold">{msg}</p>}
      </form>
    </div>
  );
}
