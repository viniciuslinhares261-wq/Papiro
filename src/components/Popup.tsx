"use client";
import { useEffect, useRef } from "react";

/** Janela sobre a tela, com <dialog>: prende o foco e fecha com Esc.
    Clicar fora não fecha, para não perder o que já foi digitado. */
export function Popup({ label, onClose, children }: { label: string; onClose: () => void; children: React.ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const d = ref.current!;
    if (!d.open) d.showModal();
    document.body.style.overflow = "hidden"; // a página de trás não rola
    return () => { d.close(); document.body.style.overflow = ""; };
  }, []);
  return (
    <dialog ref={ref} aria-label={label} onCancel={(e) => { e.preventDefault(); onClose(); }}
      className="m-auto w-[min(56rem,calc(100vw-1.5rem))] max-h-[calc(100dvh-1.5rem)] overflow-y-auto rounded-[.9rem] bg-transparent p-0 text-inherit backdrop:bg-black/60">
      {children}
    </dialog>
  );
}