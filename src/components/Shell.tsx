"use client";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { sb } from "@/lib/supabase";
import { dateStr } from "@/lib/srs";
import { carregarCursos } from "@/lib/cursos";
import { PainelContexto } from "./PainelContexto";
import { Logo } from "./Logo";
import { Preceptor } from "./Preceptor";
import { BotaoTema } from "./Tema";

const ICONS: Record<string, string> = {
  lado: "M4 3h16a1 1 0 0 1 1 1v16a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1z M9 3v18",
  busca: "M11 19a8 8 0 1 0 0-16 8 8 0 0 0 0 16z M21 21l-4.3-4.3",
  ajustes: "M4 6h10 M18 6h2 M4 12h4 M12 12h8 M4 18h12 M16 4v4 M10 10v4 M18 16v4",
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

type Arquivo = { nome: string; href: string };
const PAGINAS: Arquivo[] = GROUPS.flatMap((g) => g.items.map((i) => ({ nome: i.label, href: i.href })));
const EXTRAS: Arquivo[] = [{ nome: "Exportar", href: "/exportar" }, { nome: "Importar notas", href: "/notas/importar" }];
const semAcento = (s: string) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();

/** Layout em estilo de cofre de notas: faixa de atalhos, arquivos, abas, página e painel de ligações. */
export function Shell({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const path = usePathname();
  // Login desligado por enquanto. Para reativar: NEXT_PUBLIC_REQUIRE_LOGIN=true no .env.local.
  // Com Supabase ligado o login e sempre obrigatorio; sem ele (modo demonstracao) o acesso e feito pela senha do servidor.
  const requireLogin = !!process.env.NEXT_PUBLIC_SUPABASE_URL;
  const [ready, setReady] = useState(!requireLogin);
  const [open, setOpen] = useState(false); // arquivos abertos no celular
  const [lado, setLado] = useState(true); // arquivos visíveis no computador
  const [due, setDue] = useState(0);
  const [cfg, setCfg] = useState(false); // painel de configurações aberto
  const [logado, setLogado] = useState(false); // entrou pela tela de usuário e senha
  const [livros, setLivros] = useState<Arquivo[]>([]);
  const [cursos, setCursos] = useState<Arquivo[]>([]);
  const [abas, setAbas] = useState<string[]>([]);
  const [busca, setBusca] = useState("");
  const dialogo = useRef<HTMLDialogElement>(null);
  useEffect(() => setLogado(document.cookie.includes("papiro_logado=1")), [path]);
  const configured = !!process.env.NEXT_PUBLIC_SUPABASE_URL;

  useEffect(() => {
    if (!requireLogin) return;
    sb().auth.getSession().then(({ data }) => {
      if (!data.session) router.replace("/login");
      else setReady(true);
    });
  }, [router, requireLogin]);

  useEffect(() => { setOpen(false); setCfg(false); dialogo.current?.close(); }, [path]);

  // Selo de revisão e os "arquivos" de livros e cursos.
  useEffect(() => {
    if (!ready) return;
    sb().from("notes").select("id").lte("next_review", dateStr()).neq("question", "")
      .then(({ data }) => setDue(data?.length ?? 0));
    sb().from("books").select("id,title").order("title")
      .then(({ data }) => setLivros(((data ?? []) as { id: string; title: string }[]).map((b) => ({ nome: b.title, href: `/livro/${b.id}` }))));
    carregarCursos()
      .then(({ courses }) => setCursos(courses.map((c) => ({ nome: c.title, href: `/cursos/${c.id}` }))))
      .catch(() => {});
  }, [ready, path]);

  // Cada página visitada vira uma aba (guardadas enquanto o navegador estiver aberto).
  useEffect(() => {
    let antes: string[] = [];
    try { antes = JSON.parse(sessionStorage.getItem("papiro-abas") ?? "[]"); } catch {}
    const agora = antes.includes(path) ? antes : [...antes, path].slice(-8);
    sessionStorage.setItem("papiro-abas", JSON.stringify(agora));
    setAbas(agora);
  }, [path]);

  useEffect(() => { setLado(localStorage.getItem("papiro-lado") !== "fechado"); }, []);

  function abrirBusca() {
    setBusca("");
    if (!dialogo.current?.open) dialogo.current?.showModal();
  }
  useEffect(() => {
    const tecla = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && (e.key.toLowerCase() === "k" || e.key.toLowerCase() === "o")) { e.preventDefault(); abrirBusca(); }
    };
    window.addEventListener("keydown", tecla);
    return () => window.removeEventListener("keydown", tecla);
  }, []);

  function alternarLado() {
    if (window.matchMedia("(max-width: 767px)").matches) return setOpen(!open);
    localStorage.setItem("papiro-lado", lado ? "fechado" : "aberto");
    setLado(!lado);
  }

  function fecharAba(href: string) {
    const resto = abas.filter((a) => a !== href);
    sessionStorage.setItem("papiro-abas", JSON.stringify(resto));
    setAbas(resto);
    if (href === path) router.push(resto[Math.max(0, abas.indexOf(href) - 1)] ?? "/estante");
  }

  async function sair() {
    if (requireLogin) await sb().auth.signOut();
    if (logado) await fetch("/sair", { method: "POST", redirect: "manual" }).catch(() => {});
    location.replace(requireLogin ? "/login" : "/entrar");
  }

  if (!ready) return <p className="p-6" role="status">Carregando…</p>;

  const todos = [...PAGINAS, ...EXTRAS, ...livros, ...cursos];
  const nomeDe = (href: string) => todos.find((a) => a.href === href)?.nome ?? (href.startsWith("/livro/") ? "Livro" : href.startsWith("/cursos/") ? "Curso" : "Página");
  const achados = todos.filter((a) => semAcento(a.nome).includes(semAcento(busca.trim())));
  const [, secao, id] = path.split("/");
  const contexto = (secao === "livro" || secao === "cursos") && id ? { tipo: secao as "livro" | "cursos", id } : null;

  const arquivo = (a: Arquivo, icon?: keyof typeof ICONS) => (
    <li key={a.href}>
      <Link href={a.href} aria-current={path === a.href ? "page" : undefined} className="obs-arq">
        {icon && <Icon name={icon} />}
        <span className="flex-1 truncate">{a.nome}</span>
        {icon === "revisao" && due > 0 && <span className="obs-selo">{due}<span className="sr-only"> cartões para revisar</span></span>}
      </Link>
    </li>
  );
  const atalho = (rotulo: string, icon: keyof typeof ICONS, aoClicar: () => void, extra?: React.ReactNode) => (
    <button type="button" className="obs-atalho" title={rotulo} aria-label={rotulo} onClick={aoClicar}><Icon name={icon} />{extra}</button>
  );

  return (
    <div className={`obs acc-${GROUPS.find((g) => g.items.some((i) => path.startsWith(i.href)))?.acc ?? 0}`}>
      <a href="#conteudo" className="sr-only focus:not-sr-only focus:absolute focus:z-50 focus:p-3 focus:bg-white">Ir para o conteúdo</a>

      <nav className="obs-faixa" aria-label="Atalhos">
        {atalho("Mostrar ou esconder arquivos", "lado", alternarLado)}
        {atalho("Abrir rápido (Ctrl+K)", "busca", abrirBusca)}
        {atalho("Repertório", "mapa", () => router.push("/mapa"))}
        {atalho(due ? `Revisão (${due})` : "Revisão", "revisao", () => router.push("/revisao"), due > 0 && <i className="obs-ponto" />)}
        {atalho("Preceptor", "preceptor", () => router.push("/preceptor"))}
        <span className="flex-1" />
        <button type="button" className="obs-atalho" title="Configurações" aria-label="Configurações" aria-expanded={cfg} aria-controls="config" onClick={() => setCfg(!cfg)}><Icon name="ajustes" /></button>
        {cfg && (
          <div id="config" className="obs-config">
            <BotaoTema />
            {(requireLogin || logado) && <button type="button" onClick={sair} className="btn sec w-full">Sair</button>}
          </div>
        )}
      </nav>

      <nav id="menu" aria-label="Principal" className={`obs-lado ${open ? "aberto" : ""} ${lado ? "" : "fechado"}`}>
        <p className="flex items-center gap-2 font-serif text-xl px-2 py-2"><Logo size={26} /> Papiro</p>
        <button type="button" className="obs-busca" onClick={abrirBusca}>Abrir rápido… <kbd>Ctrl K</kbd></button>
        {GROUPS.map((g) => (
          <details key={g.title} open>
            <summary>{g.title}</summary>
            <ul>{g.items.map((n) => arquivo({ nome: n.label, href: n.href }, n.icon))}</ul>
          </details>
        ))}
        <details>
          <summary>Livros ({livros.length})</summary>
          <ul>{livros.map((a) => arquivo(a))}</ul>
        </details>
        <details>
          <summary>Meus cursos ({cursos.length})</summary>
          <ul>{cursos.map((a) => arquivo(a))}</ul>
        </details>
      </nav>

      <div className="obs-centro">
        <div className="obs-abas" role="navigation" aria-label="Abas abertas">
          {abas.map((href) => (
            <span key={href} className={`obs-aba ${href === path ? "on" : ""}`}>
              <Link href={href} aria-current={href === path ? "page" : undefined}>{nomeDe(href)}</Link>
              {abas.length > 1 && <button type="button" aria-label={`Fechar ${nomeDe(href)}`} onClick={() => fecharAba(href)}>×</button>}
            </span>
          ))}
        </div>

        <div className="flex flex-1 min-w-0">
          <main id="conteudo" className="flex-1 min-w-0 p-3 md:p-8">
            <div className={path.startsWith("/livro/") || path === "/preceptor" ? "" : "max-w-6xl mx-auto"}>
              {!configured && path !== "/preceptor" && !path.startsWith("/cursos") && path !== "/anotacoes" && (
                <p role="status" className="card mb-5 !bg-papel-2 border-argila !py-3">
                  <strong>Modo demonstração.</strong> Você está vendo as notas dos seus livros como exemplo, somente para visualização. Nada é salvo até conectar o Supabase no <code>.env.local</code> (veja o README).
                </p>
              )}
              {children}
            </div>
          </main>
          {contexto && <PainelContexto {...contexto} />}
        </div>

        <footer className="obs-status">
          <span>{nomeDe(path)}</span>
          <span>{livros.length} livros</span>
          <span>{cursos.length} cursos</span>
          <span>{due} para revisar</span>
        </footer>
      </div>

      <dialog ref={dialogo} className="obs-dialogo" aria-label="Abrir rápido" onClick={(e) => e.target === e.currentTarget && dialogo.current?.close()}>
        <form className="p-2" onSubmit={(e) => { e.preventDefault(); if (achados[0]) { dialogo.current?.close(); router.push(achados[0].href); } }}>
          <input autoFocus className="field" value={busca} onChange={(e) => setBusca(e.target.value)} placeholder="Página, livro ou curso…" aria-label="Buscar" />
          <ul className="max-h-[46vh] overflow-y-auto mt-2">
            {achados.map((a) => (
              <li key={a.href}><Link href={a.href} className="obs-arq" onClick={() => dialogo.current?.close()}>{a.nome}</Link></li>
            ))}
            {!achados.length && <li className="p-2 text-tinta-2">Nada encontrado.</li>}
          </ul>
        </form>
      </dialog>

      {path !== "/preceptor" && <Preceptor />}
    </div>
  );
}
