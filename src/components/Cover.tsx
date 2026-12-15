"use client";
import { useEffect, useState } from "react";
import { signedUrl } from "@/lib/supabase";
import type { Book } from "@/lib/models";

// No modo demonstração a capa escolhida fica guardada só neste navegador.
export const COVER_EVENT = "papiro-capa";
export const coverKey = (id: string) => `papiro-capa-${id}`;

// Cores de "encadernação" da marca; cada título fica sempre com a mesma.
const TONES = ["#1f5c4a", "#a8482a", "#2f4f8f", "#8a6414", "#2a7f86", "#4f6b41", "#6b2f3f", "#2b3a55"];
const toneOf = (title: string) => TONES[[...title].reduce((h, c) => (h * 31 + c.charCodeAt(0)) >>> 0, 7) % TONES.length];

export function Cover({ book, className = "", tipo = "livro" }: { book: Pick<Book, "id" | "title" | "cover_url" | "cover_path">; className?: string; tipo?: "livro" | "curso" }) {
  const [src, setSrc] = useState<string | null>(book.cover_url);
  useEffect(() => {
    const load = () => {
      const local = process.env.NEXT_PUBLIC_SUPABASE_URL ? null : localStorage.getItem(coverKey(book.id));
      if (local) setSrc(local);
      else if (book.cover_path) signedUrl("covers", book.cover_path).then(setSrc);
      else setSrc(book.cover_url);
    };
    load();
    window.addEventListener(COVER_EVENT, load);
    return () => window.removeEventListener(COVER_EVENT, load);
  }, [book.id, book.cover_path, book.cover_url]);

  return src ? (
    // eslint-disable-next-line @next/next/no-img-element
    <img src={src} alt={`Capa do ${tipo} ${book.title}`} className={`object-cover rounded-md ${className}`} />
  ) : (
    <div role="img" aria-label={`Capa genérica do ${tipo} ${book.title}`} style={{ backgroundColor: toneOf(book.title) }}
      className={`grid place-items-center p-2 text-center font-serif text-white rounded-md shadow ${className}`}>
      <span className="border-y border-[#f0cd7a]/70 py-2 px-1 leading-snug line-clamp-6">{book.title}</span>
    </div>
  );
}
