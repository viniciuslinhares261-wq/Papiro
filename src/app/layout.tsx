import "./globals.css";
import type { Metadata, Viewport } from "next";

export const metadata: Metadata = {
  title: "Papiro",
  description: "Papiro: seu caderno de leitura privado para organizar, revisar e fixar o que você lê.",
};
export const viewport: Viewport = { width: "device-width", initialScale: 1, themeColor: "#1f5c4a" };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="pt-BR">
      <body>{children}</body>
    </html>
  );
}
