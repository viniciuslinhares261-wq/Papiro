"use client";
import { useState } from "react";
import { sb } from "@/lib/supabase";
import { isDemo } from "@/lib/demo";
import type { Book } from "@/lib/models";
import { COVER_EVENT, coverKey } from "./Cover";

/** Reduz a imagem (lado maior de até 900 px) para carregar rápido e caber no navegador. */
export async function resize(file: File): Promise<string> {
  const img = await createImageBitmap(file);
  const k = Math.min(1, 900 / Math.max(img.width, img.height));
  const cv = document.createElement("canvas");
  cv.width = Math.round(img.width * k);
  cv.height = Math.round(img.height * k);
  cv.getContext("2d")!.drawImage(img, 0, 0, cv.width, cv.height);
  return cv.toDataURL("image/jpeg", 0.85);
}

export function CoverPicker({ book, onChange, compact, children }: { book: Book; onChange?: () => void; compact?: boolean; children?: React.ReactNode }) {
  const [msg, setMsg] = useState("");
  const [over, setOver] = useState(false); // imagem sendo arrastada sobre o livro

  function pick(input: HTMLInputElement) {
    const file = input.files?.[0];
    input.value = ""; // permite escolher o mesmo arquivo de novo
    if (file) send(file);
  }

  async function send(file: File) {
    setMsg("Enviando…");
    try {
      const data = await resize(file);
      if (isDemo()) {
        // Salva o arquivo em public/capas; se não der, guarda só neste navegador.
        const res = await fetch("/api/capa", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ title: book.title, data }) }).catch(() => null);
        const url: string | undefined = res?.ok ? (await res.json()).url : undefined;
        localStorage.setItem(coverKey(book.id), url ?? data);
        window.dispatchEvent(new Event(COVER_EVENT));
        setMsg(url ? "Capa salva no projeto." : "Capa salva neste navegador.");
      } else {
        const supa = sb();
        const { data: u } = await supa.auth.getUser();
        const path = `${u.user!.id}/${book.id}-${Date.now()}-cover`;
        const blob = await (await fetch(data)).blob();
        const up = await supa.storage.from("covers").upload(path, blob, { contentType: "image/jpeg" });
        if (up.error) throw up.error;
        const res = await supa.from("books").update({ cover_path: path, cover_url: null }).eq("id", book.id);
        if (res.error) throw res.error;
        setMsg("Capa salva.");
      }
      onChange?.();
    } catch {
      setMsg("Não foi possível salvar essa imagem. Tente um arquivo JPG ou PNG menor.");
    }
  }

  // Na estante: o livro aceita imagem arrastada e tem um botão de capa sobre ele.
  if (compact) {
    return (
      <div className={`shelf-book ${over ? "shelf-over" : ""}`}
        onDragOver={(e) => { if (e.dataTransfer.types.includes("Files")) { e.preventDefault(); setOver(true); } }}
        onDragLeave={(e) => !e.currentTarget.contains(e.relatedTarget as Node) && setOver(false)}
        onDrop={(e) => { e.preventDefault(); setOver(false); const f = e.dataTransfer.files[0]; if (f) send(f); }}>
        {children}
        <label className="shelf-pick" title="Escolher imagem de capa (ou arraste a imagem sobre o livro)">
          <svg aria-hidden="true" viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <path d="M4 8h3l2-3h6l2 3h3v11H4z" /><circle cx="12" cy="13" r="3.5" />
          </svg>
          <span>Pôr capa</span>
          <input type="file" accept="image/*" className="sr-only" aria-label={`Escolher imagem de capa de ${book.title}`}
            onChange={(e) => pick(e.target)} />
        </label>
        {msg && <p role="status" className="shelf-msg">{msg}</p>}
      </div>
    );
  }

  return (
    <div>
      <label className="btn sec w-full cursor-pointer focus-within:outline-3 focus-within:outline-nilo">
        Trocar capa
        <input type="file" accept="image/*" className="sr-only" aria-label={`Escolher imagem de capa de ${book.title}`}
          onChange={(e) => pick(e.target)} />
      </label>
      {msg && <p role="status" className="text-sm text-tinta-2 mt-1">{msg}</p>}
    </div>
  );
}
