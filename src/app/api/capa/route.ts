/* Capas no modo demonstração: guarda as imagens em public/capas, dentro do próprio projeto.
   Só funciona no seu computador (next dev, sem Supabase, acessado por localhost). */
import { mkdir, readdir, rm, stat, writeFile } from "node:fs/promises";
import path from "node:path";
import { slug } from "@/lib/slug";

const DIR = path.join(process.cwd(), "public", "capas");
const IMAGE = /\.(jpe?g|png|webp)$/i;

export const dynamic = "force-dynamic";

/** Lista as capas da pasta: { "nome-do-livro": "/capas/arquivo.jpg?v=..." }. */
export async function GET() {
  const capas: Record<string, string> = {};
  const files = await readdir(DIR).catch(() => [] as string[]);
  for (const f of files.filter((f) => IMAGE.test(f))) {
    const { mtimeMs } = await stat(path.join(DIR, f));
    capas[slug(f.replace(IMAGE, ""))] = `/capas/${encodeURIComponent(f)}?v=${Math.round(mtimeMs)}`;
  }
  return Response.json({ capas });
}

export async function POST(req: Request) {
  const host = req.headers.get("host") ?? "";
  const origin = req.headers.get("origin");
  const local = /^(localhost|127\.0\.0\.1|\[::1\])(:\d+)?$/.test(host);
  if (process.env.NODE_ENV !== "development" || process.env.NEXT_PUBLIC_SUPABASE_URL || !local || origin !== `http://${host}`) {
    return Response.json({ error: "Envio permitido só no seu computador, no modo demonstração." }, { status: 403 });
  }
  const { title, data } = (await req.json().catch(() => ({}))) as { title?: string; data?: string };
  const name = slug(title ?? "");
  const b64 = data?.match(/^data:image\/jpeg;base64,([A-Za-z0-9+/=]+)$/)?.[1];
  if (!name || !b64 || b64.length > 4_000_000) return Response.json({ error: "Imagem inválida." }, { status: 400 });

  await mkdir(DIR, { recursive: true });
  // Remove uma capa anterior do mesmo livro em outro formato.
  for (const f of await readdir(DIR)) {
    if (IMAGE.test(f) && slug(f.replace(IMAGE, "")) === name) await rm(path.join(DIR, f));
  }
  await writeFile(path.join(DIR, `${name}.jpg`), Buffer.from(b64, "base64"));
  return Response.json({ url: `/capas/${name}.jpg?v=${Date.now()}` });
}
