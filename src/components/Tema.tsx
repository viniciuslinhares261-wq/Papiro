"use client";
import { useEffect } from "react";
import { CHAVE_TEMA } from "@/lib/tema";

/** Cor da barra do navegador no celular. */
function barra(escuro: boolean) {
  document.querySelector('meta[name="theme-color"]')?.setAttribute("content", escuro ? "#1c1916" : "#1f5c4a");
}

export function BotaoTema({ className = "" }: { className?: string }) {
  useEffect(() => barra(document.documentElement.dataset.tema === "escuro"), []);
  function alternar() {
    const escuro = document.documentElement.dataset.tema !== "escuro";
    if (escuro) document.documentElement.dataset.tema = "escuro";
    else delete document.documentElement.dataset.tema;
    try { localStorage.setItem(CHAVE_TEMA, escuro ? "escuro" : "claro"); } catch {}
    barra(escuro);
  }
  return (
    <button type="button" onClick={alternar} className={`w-full min-h-11 rounded-lg border border-white/25 font-semibold text-[15px] hover:bg-white/10 cursor-pointer ${className}`}>
      <span className="so-claro"><span aria-hidden="true">☾ </span>Modo escuro</span>
      <span className="so-escuro"><span aria-hidden="true">☀ </span>Modo claro</span>
    </button>
  );
}