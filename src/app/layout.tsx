import "./globals.css";
import type { Metadata, Viewport } from "next";
import { ScriptInicial } from "@/components/ScriptInicial";
import { SCRIPT_TEMA } from "@/lib/tema";

export const metadata: Metadata = {
  title: "Papiro",
  description: "Papiro: seu caderno de leitura privado para organizar, revisar e fixar o que você lê.",
};
export const viewport: Viewport = { width: "device-width", initialScale: 1, themeColor: "#1f5c4a" };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="pt-BR" suppressHydrationWarning>
      <head><ScriptInicial html={SCRIPT_TEMA} /></head>
      <body>{children}</body>
    </html>
  );
}
