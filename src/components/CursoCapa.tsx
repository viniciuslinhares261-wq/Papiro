"use client";
import { useState } from "react";
import { salvarCapaCurso, type Curso } from "@/lib/cursos";
import { resize } from "./CoverPicker";

/** Como na estante: a câmera aparece sobre o cartaz e a imagem também pode ser arrastada até ele. */
export function CursoCapa({ curso, onChange, children }: { curso: Curso; onChange: () => void; children: React.ReactNode }) {
  const [msg, setMsg] = useState("");
  const [over, setOver] = useState(false);

  async function save(file: File | null) {
    setMsg(file ? "Enviando…" : "");
    try {
      const data = file ? await resize(file).catch(() => { throw new Error("Use um arquivo JPG ou PNG."); }) : null;
      await salvarCapaCurso(curso.id, data);
      setMsg("");
      onChange();
    } catch (e) { setMsg(e instanceof Error ? e.message : "Não consegui salvar a imagem."); }
  }

  return (
    <div className={`shelf-book !h-auto ${over ? "shelf-over" : ""}`}
      onDragOver={(e) => { if (e.dataTransfer.types.includes("Files")) { e.preventDefault(); setOver(true); } }}
      onDragLeave={(e) => !e.currentTarget.contains(e.relatedTarget as Node) && setOver(false)}
      onDrop={(e) => { e.preventDefault(); setOver(false); const f = e.dataTransfer.files[0]; if (f) save(f); }}>
      {children}
      <label className="shelf-pick" title="Escolher imagem do curso (ou arraste a imagem sobre ele)">
        <svg aria-hidden="true" viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <path d="M4 8h3l2-3h6l2 3h3v11H4z" /><circle cx="12" cy="13" r="3.5" />
        </svg>
        <input type="file" accept="image/*" className="sr-only" aria-label={`Escolher imagem do curso ${curso.title}`}
          onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ""; if (f) save(f); }} />
      </label>
      {(curso.cover || curso.cover_path) && (
        <button type="button" className="shelf-pick !top-12" title="Remover imagem" aria-label={`Remover imagem do curso ${curso.title}`} onClick={() => save(null)}>
          <span aria-hidden="true" className="!block text-xl leading-none">×</span>
        </button>
      )}
      {msg && <p role="status" className="shelf-msg">{msg}</p>}
    </div>
  );
}