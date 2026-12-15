"use client";

/* Script que o navegador executa ao ler o HTML (guia "preventing-flash-before-hydration" do Next). */
export function ScriptInicial({ html }: { html: string }) {
  return (
    <script type={typeof window === "undefined" ? "text/javascript" : "text/plain"} suppressHydrationWarning
      dangerouslySetInnerHTML={{ __html: html }} />
  );
}