"use client";
import { useEffect, useState } from "react";
import { sb } from "@/lib/supabase";
import { download, printPdf, pushToGoogleDoc, toHtml, toMarkdown } from "@/lib/export";
import type { Book, Note } from "@/lib/models";

export default function Exportar() {
  const [books, setBooks] = useState<Book[]>([]);
  const [notes, setNotes] = useState<Note[]>([]);
  const [scope, setScope] = useState("geral");
  const [token, setToken] = useState<string | null>(null);
  const [docs, setDocs] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState("");
  const [link, setLink] = useState("");

  useEffect(() => {
    const supa = sb();
    supa.from("books").select("*").order("title").then(({ data }) => setBooks((data as Book[]) ?? []));
    supa.from("notes").select("*").then(({ data }) => setNotes((data as Note[]) ?? []));
    supa.from("drive_exports").select("scope,doc_id").then(({ data }) => setDocs(Object.fromEntries((data ?? []).map((d) => [d.scope, d.doc_id]))));
    supa.auth.getSession().then(({ data }) => setToken(data.session?.provider_token ?? null));
  }, []);

  const picked = scope === "geral" ? books : books.filter((b) => b.id === scope);
  const sections = picked.map((book) => ({ book, notes: notes.filter((n) => n.book_id === book.id) })).filter((s) => s.notes.length);
  const title = scope === "geral" ? "Papiro: todas as notas" : `Papiro: ${picked[0]?.title ?? ""}`;
  const fileBase = scope === "geral" ? "papiro-notas" : `papiro-${(picked[0]?.title ?? "livro").replace(/[^\w\-]+/g, "_")}`;

  async function connect() {
    await sb().auth.signInWithOAuth({
      provider: "google",
      options: {
        scopes: "https://www.googleapis.com/auth/drive.file",
        queryParams: { access_type: "offline", prompt: "consent" },
        redirectTo: `${location.origin}/auth/callback?next=/exportar`,
      },
    });
  }

  async function enviar() {
    if (!token || !sections.length) return;
    setBusy(true); setMsg(""); setLink("");
    try {
      const id = await pushToGoogleDoc(token, title, toHtml(sections, title), docs[scope]);
      const { data: u } = await sb().auth.getUser();
      await sb().from("drive_exports").upsert({ user_id: u.user!.id, scope, doc_id: id, synced_at: new Date().toISOString() });
      setDocs({ ...docs, [scope]: id });
      setLink(`https://docs.google.com/document/d/${id}/edit`);
      setMsg(docs[scope] ? "Documento atualizado no seu Google Drive." : "Documento criado no seu Google Drive.");
    } catch (e) {
      const m = e instanceof Error ? e.message : "";
      if (m === "TOKEN") { setToken(null); setMsg("A permissão do Google Drive expirou. Conecte de novo."); }
      else setMsg(m || "Não foi possível enviar.");
    }
    setBusy(false);
  }

  return (
    <div className="max-w-3xl">
      <h1 className="font-serif text-4xl">Exportar notas</h1>
      <label className="lbl" htmlFor="es">O que exportar</label>
      <select id="es" className="field max-w-sm" value={scope} onChange={(e) => { setScope(e.target.value); setMsg(""); setLink(""); }}>
        <option value="geral">Documento geral (todos os livros)</option>
        {books.map((b) => <option key={b.id} value={b.id}>{b.title}</option>)}
      </select>
      <p className="mt-2 text-tinta-2">{sections.reduce((s, x) => s + x.notes.length, 0)} notas, organizadas por capítulo, tema e ideia-chave.</p>

      <section className="card mt-4" aria-label="NotebookLM">
        <h2 className="font-serif text-2xl">NotebookLM (via Google Docs)</h2>
        {token ? (
          <button className="btn mt-2" onClick={enviar} disabled={busy || !sections.length}>
            {busy ? "Enviando…" : docs[scope] ? "Atualizar documento no NotebookLM" : "Enviar para o NotebookLM"}
          </button>
        ) : (
          <>
            <p>Para criar o documento no seu Drive, o Papiro precisa de permissão. Ela só alcança os arquivos que o próprio Papiro criar.</p>
            <button className="btn mt-2" onClick={connect}>Conectar Google Drive</button>
          </>
        )}
        {msg && <p role="status" className="mt-3 font-semibold">{msg}</p>}
        {link && <p><a className="underline" href={link} target="_blank" rel="noreferrer">Abrir o documento no Google Docs</a></p>}
        <ol className="list-decimal pl-6 mt-3 text-tinta-2 text-base">
          <li>Envie o documento por aqui.</li>
          <li>No NotebookLM, adicione-o uma vez como fonte: “Adicionar fonte” → Google Drive → o documento.</li>
          <li>Depois de atualizar por aqui, abra a fonte no NotebookLM e clique em “Clique para sincronizar com o Drive”. O NotebookLM não permite automatizar esse último passo.</li>
        </ol>
      </section>

      <section className="card mt-4" aria-label="Baixar arquivos">
        <h2 className="font-serif text-2xl">Baixar</h2>
        <div className="flex flex-wrap gap-2 mt-2">
          <button className="btn sec" disabled={!sections.length} onClick={() => download(`${fileBase}.md`, toMarkdown(sections, title), "text/markdown;charset=utf-8")}>Markdown (.md)</button>
          <button className="btn sec" disabled={!sections.length} onClick={() => { if (!printPdf(toHtml(sections, title))) setMsg("O navegador bloqueou a nova janela. Permita pop-ups e tente de novo."); }}>PDF</button>
        </div>
        <p className="text-sm text-tinta-2 mt-2">PDF: na tela de impressão, escolha “Salvar como PDF”.</p>
      </section>
    </div>
  );
}
