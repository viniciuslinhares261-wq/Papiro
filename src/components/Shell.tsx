"use client";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { sb } from "@/lib/supabase";
import { dateStr } from "@/lib/srs";
import { Logo } from "./Logo";
import { Preceptor } from "./Preceptor";
import { BotaoTema } from "./Tema";

const ICONS: Record<string, string> = {
  preceptor: "M22 10 12 5 2 10l10 5 10-5z M6 12v5c3 2.5 9 2.5 12 0v-5",
  estante: "M16 6l4 14 M12 6v14 M8 8v12 M4 4v16",
  notas: "M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z M14 3v5h5 M9 13h6 M9 17h6",
  revisao: "M21 12a9 9 0 0 0-9-9 9.75 9.75 0 0 0-6.74 2.74L3 8 M3 3v5h5 M3 12a9 9 0 0 0 9 9 9.75 9.75 0 0 0 6.74-2.74L21 16 M16 16h5v5",
  mapa: "M18 8a3 3 0 1 0 0-6 3 3 0 0 0 0 6z M6 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6z M18 22a3 3 0 1 0 0-6 3 3 0 0 0 0 6z M8.6 13.5l6.8 4 M15.4 6.5l-6.8 4",
  citacoes: "M3 21c3 0 7-1 7-8V5c0-1.25-.76-2-2-2H4c-1.25 0-2 .75-2 2v6c0 1.25.75 2 2 2h4 M15 21c3 0 7-1 7-8V5c0-1.25-.76-2-2-2h-4c-1.25 0-2 .75-2 2v6c0 1.25.75 2 2 2h4",
  glossario: "M2 3h6a4 4 0 0 1 4 4v14a3 3 0 0 0-3-3H2z M22 3h-6a4 4 0 0 0-4 4v14a3 3 0 0 1 3-3h7z",
  clube: "M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2 M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8z M22 21v-2a4 4 0 0 0-3-3.87 M16 3.13a4 4 0 0 1 0 7.75",
  conexoes: "M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71 M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71",
  pergunte: "M7.9 20A9 9 0 1 0 4 16.1L2 22z",
  proximas: "m19 21-7-4-7 4V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2z",
  hub: "M22 10 12 5 2 10l10 5 10-5z M6 12v5c3 2.5 9 2.5 12 0v-5 M22 10v6",
  anotacoes: "M12 20h9 M16.5 3.5a2.12 2.12 0 0 1 3 3L7 19l-4 1 1-4z",
  metas: "M12 22a10 10 0 1 0 0-20 10 10 0 0 0 0 20z M12 18a6 6 0 1 0 0-12 6 6 0 0 0 0 12z M12 14a2 2 0 1 0 0-4 2 2 0 0 0 0 4z",
};

type Item = { label: string; href: string; icon: keyof typeof ICONS };
// `color` é o tom claro do acento de cada grupo, legível sobre o verde escuro do menu.
const GROUPS: { title?: string; color: string; acc: number; items: Item[] }[] = [
  { title: "Leitura", color: "var(--gc-leitura, #8fd0b0)", acc: 0, items: [
    { label: "Preceptor", href: "/preceptor", icon: "preceptor" },
    { label: "Estante", href: "/estante", icon: "estante" },
    { label: "Notas", href: "/notas", icon: "notas" },
    { label: "Revisão", href: "/revisao", icon: "revisao" },
  ] },
  { title: "Cursos", color: "#8fd9de", acc: 4, items: [
    { label: "Hub de Aprendizagem", href: "/cursos", icon: "hub" },
    { label: "Anotações", href: "/anotacoes", icon: "anotacoes" },
  ] },
  { title: "Estudo", color: "#a9c1f2", acc: 1, items: [
    { label: "Repertório", href: "/mapa", icon: "mapa" },
    { label: "Citações", href: "/citacoes", icon: "citacoes" },
    { label: "Glossário", href: "/glossario", icon: "glossario" },
  ] },
  { title: "Conexões", color: "#f0cd7a", acc: 2, items: [
    { label: "Clube do livro", href: "/clube", icon: "clube" },
    { label: "Conexões", href: "/conexoes", icon: "conexoes" },
    { label: "Pergunte às notas", href: "/pergunte", icon: "pergunte" },
  ] },
  { title: "Planejamento", color: "#f2a98f", acc: 3, items: [
    { label: "Próximas leituras", href: "/proximas", icon: "proximas" },
    { label: "Metas", href: "/metas", icon: "metas" },
  ] },
];

function Icon({ name }: { name: keyof typeof ICONS }) {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className="shrink-0">
      <path d={ICONS[name]} />
    </svg>
  );
}

export function Shell({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const path = usePathname();
  // Login desligado por enquanto. Para reativar: NEXT_PUBLIC_REQUIRE_LOGIN=true no .env.local.
  // Com Supabase ligado o login e sempre obrigatorio; sem ele (modo demonstracao) o acesso e feito pela senha do servidor.
  const requireLogin = !!process.env.NEXT_PUBLIC_SUPABASE_URL;
  const [ready, setReady] = useState(!requireLogin);
  const [open, setOpen] = useState(false);
  const [due, setDue] = useState(0);
  const [cfg, setCfg] = useState(false); // painel de configurações aberto
  const [logado, setLogado] = useState(false); // entrou pela tela de usuário e senha
  useEffect(() => setLogado(document.cookie.includes("papiro_logado=1")), [path]);
  const configured = !!process.env.NEXT_PUBLIC_SUPABASE_URL;

  useEffect(() => {
    if (!requireLogin) return;
    sb().auth.getSession().then(({ data }) => {
      if (!data.session) router.replace("/login");
      else setReady(true);
    });
  }, [router, requireLogin]);

  useEffect(() => setOpen(false), [path]);

  // Selo com a quantidade de cartões vencidos, ao lado de "Revisão".
  useEffect(() => {
    if (!ready) return;
    sb().from("notes").select("id").lte("next_review", dateStr()).neq("question", "")
      .then(({ data }) => setDue(data?.length ?? 0));
  }, [ready, path]);

  async function sair() {
    if (requireLogin) await sb().auth.signOut();
    if (logado) await fetch("/sair", { method: "POST", redirect: "manual" }).catch(() => {});
    location.replace(requireLogin ? "/login" : "/entrar");
  }

  if (!ready) return <p className="p-6" role="status">Carregando…</p>;

  return (
    <div className={`min-h-screen md:flex acc-${GROUPS.find((g) => g.items.some((i) => path.startsWith(i.href)))?.acc ?? 0}`}>
      <a href="#conteudo" className="sr-only focus:not-sr-only focus:absolute focus:p-3 focus:bg-white">Ir para o conteúdo</a>
      <header className="md:hidden flex items-center justify-between p-3 bg-nilo-2 text-papel">
        <span className="font-serif text-xl flex items-center gap-2"><Logo size={28} /> Papiro</span>
        <button className="btn sec" aria-expanded={open} aria-controls="menu" onClick={() => setOpen(!open)}>Menu</button>
      </header>

      <nav id="menu" aria-label="Principal"
        className={`side ${open ? "block" : "hidden"} md:block md:w-68 md:shrink-0 md:sticky md:top-0 md:h-screen overflow-y-auto bg-nilo-2 text-papel px-3 pb-6`}>
        <p className="hidden md:flex items-center gap-2 font-serif text-2xl py-5 mb-1 border-b border-white/15 px-2"><Logo size={32} /> Papiro</p>
        {GROUPS.map((g) => (
          <div key={g.title} style={{ "--gc": g.color } as React.CSSProperties}>
            <p className="text-xs font-bold uppercase tracking-widest px-3 mt-5 mb-1" style={{ color: g.color }}>{g.title}</p>
            <ul className="space-y-1">
              {g.items.map((n) => {
                const active = path.startsWith(n.href);
                return (
                  <li key={n.href}>
                    <Link href={n.href} aria-current={active ? "page" : undefined}
                      className={`flex items-center gap-3 rounded-lg border-l-4 px-3 py-2.5 text-[15px] ${active ? "bg-white/15 font-bold border-[color:var(--gc)]" : "border-transparent hover:bg-white/10 font-medium"}`}>
                      <span style={{ color: "var(--gc)" }}><Icon name={n.icon} /></span>
                      <span className="flex-1">{n.label}</span>
                      {n.icon === "revisao" && due > 0 && (
                        <span className="min-w-6 text-center rounded-full bg-argila text-white text-xs font-bold px-1.5 py-0.5">
                          {due}<span className="sr-only"> cartões para revisar</span>
                        </span>
                      )}
                    </Link>
                  </li>
                );
              })}
            </ul>
          </div>
        ))}
        <div className="mt-6 border-t border-white/15 pt-4">
          <button type="button" aria-expanded={cfg} aria-controls="config" onClick={() => setCfg(!cfg)}
            className="w-full min-h-11 rounded-lg border border-white/25 font-semibold text-[15px] hover:bg-white/10 cursor-pointer flex items-center justify-center gap-2">
            <span aria-hidden="true">⚙</span> Configurações
          </button>
          {cfg && (
            <div id="config" className="mt-2 space-y-2">
              <BotaoTema />
              {(requireLogin || logado) && (
                <button type="button" onClick={sair}
                  className="w-full min-h-11 rounded-lg border-2 border-white/40 font-semibold hover:bg-white/10 cursor-pointer">Sair</button>
              )}
            </div>
          )}
        </div>      </nav>

      <main id="conteudo" className={`flex-1 min-w-0 p-4 md:p-8 ${path.startsWith("/livro/") || path === "/preceptor" ? "" : "max-w-6xl"}`}>
        {!configured && path !== "/preceptor" && !path.startsWith("/cursos") && path !== "/anotacoes" && (
          <p role="status" className="card mb-5 !bg-papel-2 border-argila !py-3">
            <strong>Modo demonstração.</strong> Você está vendo as notas dos seus livros como exemplo, somente para visualização. Nada é salvo até conectar o Supabase no <code>.env.local</code> (veja o README).
          </p>
        )}
        {children}
      </main>
      {path !== "/preceptor" && <Preceptor />}
    </div>
  );
}
