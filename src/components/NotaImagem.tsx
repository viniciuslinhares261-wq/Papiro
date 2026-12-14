"use client";
import { useState } from "react";
import type { NoteImage } from "@/lib/imagens";

/** Ilustração de uma nota, com legenda (que também serve de texto alternativo). */
export function NotaImagem({ image, onCaption, onRemove }: { image: NoteImage; onCaption: (c: string) => void; onRemove: () => void }) {
  const [caption, setCaption] = useState(image.caption);
  if (image.example) {
    return (
      <figure className="my-3">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={image.url} alt={image.caption} className="mx-auto w-full max-w-xl rounded-md border border-[#e6dcc0]" />
        <figcaption className="mt-1 text-center text-sm italic text-tinta-2">{image.caption} (ilustração de exemplo)</figcaption>
      </figure>
    );
  }
  return (
    <figure className="my-3">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={image.url} alt={image.caption || "Imagem que ilustra esta nota"} className="mx-auto max-h-96 max-w-full rounded-md border border-[#e6dcc0]" />
      <figcaption className="flex items-center justify-center gap-3 mt-1">
        <input aria-label="Legenda da imagem" placeholder="Escrever legenda…" value={caption}
          className="min-w-0 flex-1 max-w-md bg-transparent text-center text-sm italic text-tinta-2 border-b border-transparent hover:border-[#cbbd97] focus:border-nilo min-h-8"
          onChange={(e) => setCaption(e.target.value)}
          onBlur={() => caption.trim() !== image.caption && onCaption(caption.trim())}
          onKeyDown={(e) => e.key === "Enter" && e.currentTarget.blur()} />
        <button className="text-sm underline text-tinta-2 min-h-8" onClick={onRemove}>Remover imagem</button>
      </figcaption>
    </figure>
  );
}
