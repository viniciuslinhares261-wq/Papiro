"use client";
import { useSearchParams } from "next/navigation";
import { Suspense, useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  forceCollide, forceLink, forceManyBody, forceSimulation, forceX, forceY,
  type Simulation, type SimulationLinkDatum, type SimulationNodeDatum,
} from "d3-force";
import { sb } from "@/lib/supabase";
import type { Book, Note } from "@/lib/models";
import { carregarExtras, citaTema, SEM_EXTRAS, type Extras } from "@/lib/repertorio";
import { CURSO_STATUS, progresso } from "@/lib/cursos";
import { aulasAlcancadas } from "@/lib/progresso";
import Link from "next/link";
import { PastasGrafo } from "@/components/PastasGrafo";

// Paleta da marca em tons claros, para brilhar sobre o fundo verde-noite.
const COLORS = ["#a882ff", "#c3a9ff", "#8f6ee0", "#d9c8ff", "#b08cf0", "#7f62c4"];
const BG = "#0f2f25";

type Kind = "livro" | "tema" | "ideia" | "curso" | "anotacao" | "citacao" | "verbete";
const KIND: Record<Kind, string> = { livro: "Livro", tema: "Tema", ideia: "Ideia-chave", curso: "Curso", anotacao: "Anotação de curso", citacao: "Citação", verbete: "Verbete" };
const CURSO_COR = "#b99bff";
const CITACAO_COR = "#ddceff";
const VERBETE_COR = "#8667cf";
type GNode = SimulationNodeDatum & { id: string; kind: Kind; label: string; color: string; r: number; note?: Note; shared?: boolean; text?: string; sub?: string };
type GLink = SimulationLinkDatum<GNode> & { source: string | GNode; target: string | GNode; extra?: boolean };
type View = { x: number; y: number; k: number };

const clip = (s: string, n: number) => (s.length > n ? s.slice(0, n - 1) + "…" : s);
const themeOf = (n: Note) => n.tags[0] ?? "Sem tema";
const endId = (e: string | GNode) => (typeof e === "string" ? e : e.id);

const ALL = "todos";
const tagsOf = (n: Note) => (n.tags.length ? n.tags : ["Sem tema"]);
const SHARED = "#e6dbff"; // tema que aparece em mais de um livro: a ponte entre eles

/** Livros ligados pelos temas, com as ideias-chave como folhas. Com um livro só, ele fica no centro. */
function buildGraph(books: Book[], notes: Note[], cross: boolean, ideas: boolean) {
  const mine = books.filter((b) => notes.some((n) => n.book_id === b.id));
  const booksWith = new Map<string, Set<string>>();
  for (const n of notes) for (const tag of tagsOf(n)) booksWith.set(tag, (booksWith.get(tag) ?? new Set()).add(n.book_id));
  // Temas: a primeira tag de cada nota e também as tags que ligam dois ou mais livros.
  const primary = new Set(notes.map(themeOf));
  const themes = [...booksWith.keys()].filter((t) => primary.has(t) || booksWith.get(t)!.size > 1).sort();
  const bookColor = new Map(mine.map((b, i) => [b.id, COLORS[i % COLORS.length]]));
  const one = mine.length === 1;
  const color = new Map(themes.map((t, i) => [t,
    one ? COLORS[i % COLORS.length] : booksWith.get(t)!.size > 1 ? SHARED : bookColor.get([...booksWith.get(t)!][0])!]));

  const nodes: GNode[] = mine.map((b) => ({ id: `b:${b.id}`, kind: "livro", label: b.title, color: one ? "#a882ff" : bookColor.get(b.id)!, r: 26 }));
  const links: GLink[] = [];
  for (const t of themes) {
    const count = notes.filter((n) => tagsOf(n).includes(t)).length;
    nodes.push({ id: `t:${t}`, kind: "tema", label: t, color: color.get(t)!, r: 9 + Math.min(10, count), shared: booksWith.get(t)!.size > 1 });
    for (const b of mine) {
      const own = notes.filter((n) => n.book_id === b.id);
      const main = own.some((n) => themeOf(n) === t);
      if (main) links.push({ source: `b:${b.id}`, target: `t:${t}` });
      else if (!one && booksWith.get(t)!.size > 1 && own.some((n) => tagsOf(n).includes(t))) links.push({ source: `b:${b.id}`, target: `t:${t}`, extra: true });
    }
  }
  if (ideas) for (const n of notes) {
    nodes.push({ id: n.id, kind: "ideia", label: n.key_idea || n.body.slice(0, 60) || "(sem ideia-chave)", color: color.get(themeOf(n))!, r: 6, note: n });
    links.push({ source: `t:${themeOf(n)}`, target: n.id });
    // Tags secundárias criam a teia entre temas, como os links do Obsidian.
    if (cross) for (const tag of n.tags.slice(1)) if (color.has(tag)) links.push({ source: `t:${tag}`, target: n.id, extra: true });
  }
  return { nodes, links };
}

/** Acrescenta ao grafo os cursos (com as anotações), as citações e os verbetes. */
function addExtras(graph: { nodes: GNode[]; links: GLink[] }, notes: Note[], x: Extras) {
  const { nodes, links } = graph;
  const has = new Set(nodes.map((n) => n.id));
  const themes = nodes.filter((n) => n.kind === "tema");
  for (const c of x.cursos) {
    const mine = x.anotacoes.filter((a) => a.course_id === c.id);
    nodes.push({ id: `c:${c.id}`, kind: "curso", label: c.title, color: CURSO_COR, r: 22, sub: c.provider });
    const texto = `${c.title} ${mine.map((a) => `${a.lesson} ${a.body}`).join(" ")}`;
    for (const t of themes) if (citaTema(texto, t.label)) links.push({ source: `c:${c.id}`, target: t.id, extra: true });
    for (const a of mine) {
      nodes.push({ id: `a:${a.id}`, kind: "anotacao", label: a.body.slice(0, 60), color: CURSO_COR, r: 6, text: a.body, sub: `${c.title}${a.lesson ? ` · ${a.lesson}` : ""}` });
      links.push({ source: `c:${c.id}`, target: `a:${a.id}` });
    }
  }
  // Citações e verbetes ficam presos à nota de origem; sem as ideias à vista, ao tema dela ou ao livro.
  const anchor = (noteId: string | null | undefined, bookId: string) => {
    const note = notes.find((n) => n.id === noteId);
    return [noteId ?? "", note ? `t:${themeOf(note)}` : "", `b:${bookId}`].find((id) => has.has(id));
  };
  for (const q of x.citacoes) {
    const source = anchor(q.note_id, q.book_id);
    if (!source) continue;
    nodes.push({ id: `q:${q.id}`, kind: "citacao", label: `“${q.text.slice(0, 60)}”`, color: CITACAO_COR, r: 7, text: q.text, sub: q.speaker ?? "" });
    links.push({ source, target: `q:${q.id}` });
  }
  for (const v of x.verbetes) {
    const source = anchor(v.glossary_term_notes?.[0]?.note_id, v.book_id);
    if (!source) continue;
    nodes.push({ id: `v:${v.id}`, kind: "verbete", label: v.term, color: VERBETE_COR, r: 7, text: v.definition });
    links.push({ source, target: `v:${v.id}` });
  }
  return graph;
}

function Mapa() {
  const params = useSearchParams();
  const [books, setBooks] = useState<Book[]>([]);
  const [bookId, setBookId] = useState(params.get("livro") ?? ALL);
  const [allNotes, setAllNotes] = useState<Note[] | null>(null);
  const [ideas, setIdeas] = useState(true);
  const [cross, setCross] = useState(true);
  const [extras, setExtras] = useState<Extras>(SEM_EXTRAS);
  const [verCursos, setVerCursos] = useState(true);
  const [verCitacoes, setVerCitacoes] = useState(true);
  const [verVerbetes, setVerVerbetes] = useState(true);
  const [query, setQuery] = useState("");
  const [hover, setHover] = useState<string | null>(null);
  const [selId, setSelId] = useState<string | null>(null);
  const [view, setView] = useState<View>({ x: 0, y: 0, k: 1 });
  const [size, setSize] = useState({ w: 800, h: 600 });
  const [, setFrame] = useState(0);
  const boxRef = useRef<HTMLDivElement>(null);
  const svgRef = useRef<SVGSVGElement>(null);
  const simRef = useRef<Simulation<GNode, GLink> | null>(null);
  const pointers = useRef(new Map<number, { x: number; y: number }>());
  const gesture = useRef<{ node: GNode | null; moved: number; dist: number }>({ node: null, moved: 0, dist: 0 });
  const touched = useRef(false); // o usuário já mexeu na câmera?

  // Recalcula a cada abertura: toda nota nova entra no repertório sozinha.
  useEffect(() => {
    sb().from("books").select("*").order("title").then(({ data }) => setBooks((data as Book[]) ?? []));
    sb().from("notes").select("*").then(({ data }) => setAllNotes((data as Note[]) ?? []));
    carregarExtras().then(setExtras);
  }, []);
  useEffect(() => { setSelId(null); }, [bookId]);

  const all = bookId === ALL;
  const book = books.find((b) => b.id === bookId);
  const notes = useMemo(() => (allNotes ?? []).filter((n) => bookId === ALL || n.book_id === bookId), [allNotes, bookId]);
  // Os cursos não são de um livro: só aparecem na visão geral.
  const shownExtras = useMemo<Extras>(() => {
    const doLivro = (x: { book_id: string }) => bookId === ALL || x.book_id === bookId;
    const cursos = verCursos && bookId === ALL ? extras.cursos : [];
    return {
      cursos, anotacoes: ideas ? extras.anotacoes : [],
      citacoes: verCitacoes ? extras.citacoes.filter(doLivro) : [],
      verbetes: verVerbetes ? extras.verbetes.filter(doLivro) : [],
    };
  }, [extras, bookId, ideas, verCursos, verCitacoes, verVerbetes]);
  const has = (books.length > 0 && notes.length > 0) || shownExtras.cursos.length > 0;
  const graph = useMemo(() => (has ? addExtras(buildGraph(books, notes, cross, ideas), notes, shownExtras) : { nodes: [], links: [] }), [has, books, notes, cross, ideas, shownExtras]);

  const fit = useCallback(() => {
    const ns = simRef.current?.nodes() ?? [];
    if (!ns.length) return;
    const xs = ns.map((n) => n.x ?? 0), ys = ns.map((n) => n.y ?? 0);
    const [x0, x1, y0, y1] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
    const k = Math.min(1.6, size.w / (x1 - x0 + 120), size.h / (y1 - y0 + 100));
    setView({ k, x: size.w / 2 - ((x0 + x1) / 2) * k, y: size.h / 2 - ((y0 + y1) / 2) * k });
  }, [size]);

  // Física do grafo.
  useEffect(() => {
    if (!graph.nodes.length) return;
    const old = new Map((simRef.current?.nodes() ?? []).map((n) => [n.id, n]));
    for (const n of graph.nodes) {
      const o = old.get(n.id);
      if (o) { n.x = o.x; n.y = o.y; }
    }
    const sim = forceSimulation<GNode, GLink>(graph.nodes)
      .force("link", forceLink<GNode, GLink>(graph.links).id((n) => n.id)
        .distance((l) => (l.extra ? 140 : endId(l.source).startsWith("b:") && endId(l.target).startsWith("t:") ? 150 : 62))
        .strength((l) => (l.extra ? 0.03 : 0.55)))
      .force("charge", forceManyBody<GNode>().strength((n) => (n.r < 9 ? -130 : -460)))
      .force("collide", forceCollide<GNode>().radius((n) => n.r + 7))
      .force("x", forceX<GNode>(0).strength(0.045))
      .force("y", forceY<GNode>(0).strength(0.06))
      .stop();
    simRef.current = sim;
    const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    sim.tick(still ? 300 : 80);
    setFrame((f) => f + 1);
    if (!still) sim.on("tick", () => setFrame((f) => f + 1)).restart();
    return () => { sim.stop(); };
  }, [graph]);

  useEffect(() => {
    const el = boxRef.current;
    if (!el) return;
    const ro = new ResizeObserver(([e]) => setSize({ w: e.contentRect.width, h: e.contentRect.height }));
    ro.observe(el);
    return () => ro.disconnect();
  }, [has]);

  // Enquadra o grafo sozinho até o usuário mexer na câmera.
  useEffect(() => {
    touched.current = false;
  }, [bookId]);
  useEffect(() => {
    if (!has) return;
    const timers = [0, 700, 1800].map((ms) => setTimeout(() => !touched.current && fit(), ms));
    return () => timers.forEach(clearTimeout);
  }, [graph, fit, has]);

  const zoomAt = useCallback((factor: number, px: number, py: number) => {
    touched.current = true;
    setView((v) => {
      const k = Math.min(4, Math.max(0.25, v.k * factor));
      return { k, x: px - ((px - v.x) / v.k) * k, y: py - ((py - v.y) / v.k) * k };
    });
  }, []);

  // Roda do mouse: zoom no ponto do cursor (precisa de listener não passivo).
  useEffect(() => {
    const svg = svgRef.current;
    if (!svg) return;
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      const r = svg.getBoundingClientRect();
      zoomAt(Math.exp(-e.deltaY * 0.0015), e.clientX - r.left, e.clientY - r.top);
    };
    svg.addEventListener("wheel", onWheel, { passive: false });
    return () => svg.removeEventListener("wheel", onWheel);
  }, [has, zoomAt]);

  function down(e: React.PointerEvent<SVGSVGElement>) {
    e.currentTarget.setPointerCapture(e.pointerId);
    pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    const id = (e.target as Element).closest("[data-id]")?.getAttribute("data-id");
    const node = graph.nodes.find((n) => n.id === id) ?? null;
    gesture.current = { node, moved: 0, dist: 0 };
  }
  function move(e: React.PointerEvent<SVGSVGElement>) {
    const prev = pointers.current.get(e.pointerId);
    if (!prev) return;
    const cur = { x: e.clientX, y: e.clientY };
    pointers.current.set(e.pointerId, cur);
    const g = gesture.current;
    const dx = cur.x - prev.x, dy = cur.y - prev.y;
    g.moved += Math.abs(dx) + Math.abs(dy);
    const all = [...pointers.current.values()];
    const r = e.currentTarget.getBoundingClientRect();
    if (all.length === 2) { // pinça no celular
      const dist = Math.hypot(all[0].x - all[1].x, all[0].y - all[1].y);
      if (g.dist) zoomAt(dist / g.dist, (all[0].x + all[1].x) / 2 - r.left, (all[0].y + all[1].y) / 2 - r.top);
      g.dist = dist;
      return;
    }
    if (g.moved < 4) return;
    touched.current = true;
    if (g.node) {
      g.node.fx = (cur.x - r.left - view.x) / view.k;
      g.node.fy = (cur.y - r.top - view.y) / view.k;
      simRef.current?.alphaTarget(0.25).restart();
    } else {
      setView((v) => ({ ...v, x: v.x + dx, y: v.y + dy }));
    }
  }
  function up(e: React.PointerEvent<SVGSVGElement>) {
    pointers.current.delete(e.pointerId);
    const g = gesture.current;
    if (g.node) {
      g.node.fx = null; g.node.fy = null;
      if (g.moved < 6) setSelId(g.node.id);
    } else if (g.moved < 4) setSelId(null);
    simRef.current?.alphaTarget(0);
    g.node = null; g.dist = 0;
  }

  // Destaque: passar o mouse (ou selecionar) acende o nó e os vizinhos.
  const focus = hover ?? selId;
  const near = useMemo(() => {
    if (!focus) return null;
    const s = new Set([focus]);
    for (const l of graph.links) {
      if (endId(l.source) === focus) s.add(endId(l.target));
      if (endId(l.target) === focus) s.add(endId(l.source));
    }
    return s;
  }, [focus, graph]);
  const q = query.trim().toLowerCase();
  const matches = (n: GNode) => !q || `${n.label} ${n.note?.body ?? ""} ${n.note?.tags.join(" ") ?? ""} ${n.text ?? ""} ${n.sub ?? ""}`.toLowerCase().includes(q);
  const found = q ? graph.nodes.filter((n) => n.kind !== "livro" && matches(n)).length : 0;

  const picked = notes.find((n) => n.id === selId); // ideia aberta mesmo com as folhas escondidas
  const sel: GNode | undefined = graph.nodes.find((n) => n.id === selId)
    ?? (picked ? { id: picked.id, kind: "ideia", label: picked.key_idea, color: "#a882ff", r: 6, note: picked } : undefined);
  const titleOfBook = (id: string) => books.find((b) => b.id === id)?.title ?? "";
  const ideasOf = (themeId: string) => notes.filter((n) => tagsOf(n).some((tag) => `t:${tag}` === themeId));
  const name = book?.title ?? "Todos os livros";
  const curso = sel?.kind === "curso" ? extras.cursos.find((c) => `c:${c.id}` === sel.id) : undefined;
  const themeCount = graph.nodes.filter((n) => n.kind === "tema").length;
  const sharedCount = graph.nodes.filter((n) => n.shared).length;

  // Onde cada nó está guardado, para o menu de pastas.
  const bookOfNode = (n: GNode) => {
    if (n.note) return titleOfBook(n.note.book_id);
    if (n.kind === "citacao") return titleOfBook(extras.citacoes.find((c) => `q:${c.id}` === n.id)?.book_id ?? "");
    if (n.kind === "verbete") return titleOfBook(extras.verbetes.find((v) => `v:${v.id}` === n.id)?.book_id ?? "");
    if (n.kind === "anotacao") return extras.anotacoes.find((a) => `a:${a.id}` === n.id)?.course_id;
  };
  const folderItems = graph.nodes.map((n) => {
    const g = bookOfNode(n);
    return { id: n.id, kind: n.kind, label: n.label, grupo: n.kind === "anotacao" ? extras.cursos.find((c) => c.id === g)?.title : g };
  });

  /** Seleciona o nó escolhido no menu e leva a câmera até ele. */
  function goTo(id: string) {
    setSelId(id);
    const n = simRef.current?.nodes().find((x) => x.id === id);
    if (!n) return;
    touched.current = true;
    setView((v) => {
      const k = Math.max(v.k, 1.2);
      return { k, x: size.w / 2 - (n.x ?? 0) * k, y: size.h / 2 - (n.y ?? 0) * k };
    });
  }

  function exportPng() {
    const svg = svgRef.current;
    if (!svg || !has) return;
    const ns = graph.nodes;
    const xs = ns.map((n) => n.x ?? 0), ys = ns.map((n) => n.y ?? 0);
    const x0 = Math.min(...xs) - 180, y0 = Math.min(...ys) - 60;
    const w = Math.max(...xs) - x0 + 180, h = Math.max(...ys) - y0 + 60;
    const clone = svg.cloneNode(true) as SVGSVGElement;
    clone.setAttribute("xmlns", "http://www.w3.org/2000/svg");
    clone.setAttribute("viewBox", `${x0} ${y0} ${w} ${h}`);
    clone.setAttribute("width", String(w * 2));
    clone.setAttribute("height", String(h * 2));
    clone.querySelector("[data-vp]")?.setAttribute("transform", "");
    const fundo = getComputedStyle(document.documentElement).getPropertyValue("--color-nilo-3").trim() || BG; // acompanha o tema
    clone.querySelectorAll(`[stroke="${BG}"]`).forEach((e) => e.setAttribute("stroke", fundo));
    const url = URL.createObjectURL(new Blob([new XMLSerializer().serializeToString(clone)], { type: "image/svg+xml" }));
    const img = new Image();
    img.onload = () => {
      const cv = document.createElement("canvas");
      cv.width = w * 2; cv.height = h * 2;
      const ctx = cv.getContext("2d")!;
      ctx.fillStyle = fundo; ctx.fillRect(0, 0, cv.width, cv.height);
      ctx.drawImage(img, 0, 0);
      URL.revokeObjectURL(url);
      const a = document.createElement("a");
      a.download = `repertorio-${name.replace(/[^\w\-]+/g, "_")}.png`;
      a.href = cv.toDataURL("image/png");
      a.click();
    };
    img.src = url;
  }

  const tool = "min-w-11 min-h-11 rounded-lg bg-white/10 px-3 text-sm font-semibold text-papel hover:bg-white/20 backdrop-blur";

  return (
    <div>
      <h1 className="font-serif">Repertório</h1>
      <div className="flex flex-wrap items-end gap-3 mt-3">
        <div>
          <label className="lbl !mt-0" htmlFor="mb">Visualização</label>
          <select id="mb" className="field" value={bookId} onChange={(e) => setBookId(e.target.value)}>
            <option value={ALL}>Todos os livros e cursos</option>
            {books.map((b) => <option key={b.id} value={b.id}>{b.title}</option>)}
          </select>
        </div>
        <div>
          <label className="lbl !mt-0" htmlFor="ms">Buscar no mapa</label>
          <input id="ms" type="search" className="field" placeholder="ideia, tema, palavra…" autoComplete="off" value={query} onChange={(e) => setQuery(e.target.value)} />
        </div>
        <label className="flex items-center gap-2 min-h-11 font-semibold">
          <input type="checkbox" className="w-5 h-5 accent-nilo" checked={cross} onChange={(e) => setCross(e.target.checked)} />
          Ligações entre temas
        </label>
        <label className="flex items-center gap-2 min-h-11 font-semibold">
          <input type="checkbox" className="w-5 h-5 accent-nilo" checked={ideas} onChange={(e) => setIdeas(e.target.checked)} />
          Mostrar ideias
        </label>
        {([["Cursos", verCursos, setVerCursos], ["Citações", verCitacoes, setVerCitacoes], ["Verbetes", verVerbetes, setVerVerbetes]] as const).map(([label, on, set]) => (
          <label key={label} className="flex items-center gap-2 min-h-11 font-semibold">
            <input type="checkbox" className="w-5 h-5 accent-nilo" checked={on} onChange={(e) => set(e.target.checked)} />
            {label}
          </label>
        ))}
        {q && <p role="status" className="min-h-11 flex items-center text-tinta-2">{found} encontrados</p>}
      </div>

      {!allNotes && <p role="status" className="mt-6">Carregando…</p>}
      {allNotes && !has && <p className="mt-6">Ainda não há notas aqui. Adicione notas e o repertório aparece.</p>}
      {has && all && <p className="mt-2 text-tinta-2">{themeCount} temas, {sharedCount} deles ligando livros diferentes (os pontos claros).</p>}
      {has && (
        <p className="mt-1 text-sm text-tinta-2">Círculo: livro, tema ou ideia · Quadrado: curso e anotação · Losango: citação · Triângulo: verbete.</p>
      )}

      {has && (
        <div ref={boxRef} className="relative mt-4 rounded-2xl overflow-hidden touch-none border-2 border-ouro/60 h-[76vh] min-h-105 bg-nilo-3">
          <svg
            ref={svgRef} width={size.w} height={size.h} className="block cursor-grab active:cursor-grabbing select-none" role="group"
            aria-label={`Repertório: ${name}, ${themeCount} temas e ${notes.length} ideias`}
            onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up}
          >
            <g data-vp transform={`translate(${view.x} ${view.y}) scale(${view.k})`}>
              {graph.links.map((l, i) => {
                const s = l.source as GNode, t = l.target as GNode;
                if (typeof s !== "object" || typeof t !== "object") return null;
                const lit = focus && (s.id === focus || t.id === focus);
                return (
                  <line key={i} x1={s.x} y1={s.y} x2={t.x} y2={t.y}
                    stroke={lit ? t.color : "#faf5e9"} strokeWidth={(lit ? 2 : 1) / Math.sqrt(view.k)}
                    strokeDasharray={l.extra ? "3 4" : undefined}
                    opacity={lit ? 0.95 : near || q ? 0.05 : all && s.kind === "livro" && t.shared ? 0.55 : l.extra ? 0.1 : 0.22} />
                );
              })}
              {graph.nodes.map((n) => {
                const dim = (near && !near.has(n.id)) || (!!q && n.kind !== "livro" && !matches(n));
                // Tema com muitas ideias: os rótulos se atropelariam; a lista aparece no painel e no zoom.
                const showLabel = !dim && ((n.kind === "livro") || (n.kind === "curso") || (n.kind === "tema" && (!all || !!n.shared || !!near?.has(n.id) || view.k > 0.9 || !!q)) || focus === n.id || (!!near?.has(n.id) && near.size <= 7) || view.k > 1.7 || (!!q && found <= 12));
                const folha = n.r < 9; // ideia, anotação, citação ou verbete
                const size_ = n.kind === "tema" ? 13 : n.kind === "livro" || n.kind === "curso" ? 16 : 11;
                const fs = size_ / Math.max(folha ? 0.8 : 0.5, Math.min(view.k, 1.6));
                return (
                  <g key={n.id} data-id={n.id} transform={`translate(${n.x ?? 0} ${n.y ?? 0})`} opacity={dim ? 0.13 : 1}
                    role="button" tabIndex={0} className="!outline-none" aria-label={`${KIND[n.kind]}: ${n.label}`}
                    style={{ cursor: "pointer", transition: "opacity .18s" }}
                    onPointerEnter={(e) => e.pointerType === "mouse" && setHover(n.id)} onPointerLeave={() => setHover(null)}
                    onFocus={() => setHover(n.id)} onBlur={() => setHover(null)}
                    onKeyDown={(e) => (e.key === "Enter" || e.key === " ") && (e.preventDefault(), setSelId(n.id))}>
                    <circle r={n.r + 7} fill={n.color} opacity={focus === n.id ? 0.35 : folha ? 0.08 : 0.16} />
                    {n.kind === "curso" || n.kind === "anotacao" ? (
                      <rect x={-n.r * 0.9} y={-n.r * 0.9} width={n.r * 1.8} height={n.r * 1.8} rx={n.r * 0.25} fill={n.color} stroke={selId === n.id ? "#fff" : "none"} strokeWidth={3} />
                    ) : n.kind === "citacao" || n.kind === "verbete" ? (
                      <path d={n.kind === "citacao" ? `M0 ${-n.r * 1.3}L${n.r * 1.3} 0 0 ${n.r * 1.3} ${-n.r * 1.3} 0z` : `M0 ${-n.r * 1.3}L${n.r * 1.2} ${n.r * 0.8} ${-n.r * 1.2} ${n.r * 0.8}z`} fill={n.color} stroke={selId === n.id ? "#fff" : "none"} strokeWidth={3} />
                    ) : (
                      <circle r={n.r} fill={n.color} stroke={selId === n.id ? "#fff" : "none"} strokeWidth={3} />
                    )}
                    {showLabel && (
                      <text y={n.r + fs + 3} textAnchor="middle" fontSize={fs} fontFamily="system-ui, sans-serif"
                        fontWeight={folha ? 400 : 700} fill="#faf5e9" stroke={BG} strokeWidth={4} paintOrder="stroke">
                        {clip(n.label, focus === n.id ? 70 : folha ? 30 : 24)}
                      </text>
                    )}
                  </g>
                );
              })}
            </g>
          </svg>

          <div className="absolute left-3 bottom-3 flex flex-wrap gap-2">
            <button className={tool} onClick={() => zoomAt(1.3, size.w / 2, size.h / 2)} aria-label="Aumentar zoom">＋</button>
            <button className={tool} onClick={() => zoomAt(1 / 1.3, size.w / 2, size.h / 2)} aria-label="Diminuir zoom">－</button>
            <button className={tool} onClick={() => { touched.current = true; fit(); }}>Enquadrar</button>
            <button className={tool} onClick={() => (document.fullscreenElement ? document.exitFullscreen() : boxRef.current?.requestFullscreen())}>Tela cheia</button>
            <button className={tool} onClick={exportPng}>Exportar PNG</button>
          </div>
          <p className="absolute right-4 bottom-4 hidden lg:block text-xs text-papel/70 pointer-events-none">
            Arraste os nós ou o fundo · role ou faça pinça para zoom · clique para abrir
          </p>

          <PastasGrafo itens={folderItems} selId={selId} onPick={goTo} onHover={setHover} />

          {sel && (
            <aside aria-label="Detalhe" aria-live="polite"
              className="absolute right-3 top-3 bottom-3 w-[min(21rem,calc(100%-1.5rem))] overflow-y-auto rounded-xl bg-papel text-tinta p-4 shadow-2xl touch-auto space-y-3 border-t-4"
              style={{ borderTopColor: sel.color }}>
              <div className="flex justify-between gap-2">
                <p className="text-xs font-bold uppercase tracking-widest text-tinta-2">{KIND[sel.kind]}</p>
                <button className="min-w-11 min-h-11 -mt-3 -mr-2 text-xl" onClick={() => setSelId(null)} aria-label="Fechar detalhe">✕</button>
              </div>
              <h2 className="font-serif !mt-0">{sel.label}</h2>
              {sel.note && (
                <>
                  <p className="text-sm text-tinta-2">{all && `${titleOfBook(sel.note.book_id)} · `}{sel.note.chapter_page} · {sel.note.tags.join(", ")}</p>
                  <div><p className="font-semibold">Nota</p><p className="whitespace-pre-wrap">{sel.note.body}</p></div>
                  {sel.note.question && <div><p className="font-semibold">Pergunta</p><p>{sel.note.question}</p>{sel.note.answer && <p className="text-tinta-2 mt-1">Resposta: {sel.note.answer}</p>}</div>}
                  <div><p className="font-semibold">Onde posso usar isso?</p><p className={sel.note.use_case ? "" : "text-tinta-2"}>{sel.note.use_case || "Ainda não preenchido."}</p></div>
                </>
              )}
              {(sel.kind === "citacao" || sel.kind === "verbete" || sel.kind === "anotacao") && (
                <>
                  <p className="whitespace-pre-wrap">{sel.text}</p>
                  {sel.sub && <p className="text-sm text-tinta-2">{sel.sub}</p>}
                  <Link className="underline" href={sel.kind === "citacao" ? "/citacoes" : sel.kind === "verbete" ? "/glossario" : "/anotacoes"}>
                    {sel.kind === "citacao" ? "Ver em Citações" : sel.kind === "verbete" ? "Ver no Glossário" : "Ver em Anotações"}
                  </Link>
                </>
              )}
              {curso && (() => {
                const own = extras.anotacoes.filter((a) => a.course_id === curso.id);
                return (
                  <>
                    <p>{[curso.provider, CURSO_STATUS[curso.status]].filter(Boolean).join(" · ")}</p>
                    <p>{progresso({ ...curso, lessons_done: aulasAlcancadas(curso, own) })}% concluído · {own.length} {own.length === 1 ? "anotação" : "anotações"}</p>
                    <Link className="btn inline-block" href={`/cursos/${curso.id}`}>Abrir curso</Link>
                  </>
                );
              })()}
              {sel.kind === "tema" && (
                <ul className="space-y-2">
                  {ideasOf(sel.id).map((n) => (
                    <li key={n.id}><button className="text-left w-full rounded-lg border border-[#e6dcc0] bg-white p-2 min-h-11" onClick={() => setSelId(n.id)}>{n.key_idea}{all && <span className="block text-sm text-tinta-2">{titleOfBook(n.book_id)}</span>}</button></li>
                  ))}
                </ul>
              )}
              {sel.kind === "livro" && (() => {
                const b = books.find((x) => `b:${x.id}` === sel.id)!;
                const own = notes.filter((n) => n.book_id === b.id);
                return (
                  <>
                    <p>{b.author} · {own.length} ideias em {new Set(own.map(themeOf)).size} temas.</p>
                    {all && <button className="btn" onClick={() => setBookId(b.id)}>Ver só este livro</button>}
                  </>
                );
              })()}
            </aside>
          )}
        </div>
      )}
    </div>
  );
}

export default function Page() {
  return <Suspense fallback={<p role="status">Carregando…</p>}><Mapa /></Suspense>;
}
