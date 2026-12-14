/* Vídeos do Clube do livro: só links do YouTube. No modo demonstração ficam no navegador. */
import { sb } from "./supabase";
import { isDemo } from "./demo";
import type { Book } from "./models";

export type Video = { id: string; book_id: string; youtube_id: string; title: string; channel?: string; example?: boolean };

/** Modelos para visualização (conferidos no YouTube). */
const EXAMPLES = [
  { youtube_id: "ISS8CFXWaCo", title: "Análise do livro Antifrágil", channel: "Só no Papiro · Patrick (português)" },
  { youtube_id: "GpYaWAHl6wQ", title: "Antifrágil: resumo e lições do livro", channel: "Economia para Iniciantes (português)" },
  { youtube_id: "S3REdLZ8Xis", title: "Nassim Taleb no Talks at Google", channel: "Talks at Google (inglês)" },
  { youtube_id: "B2-QCv-hChY", title: "Nassim Taleb: How Things Gain from Disorder", channel: "Stanford eCorner (inglês)" },
];

const KEY = "papiro-videos";
function local(): Video[] {
  try { return JSON.parse(localStorage.getItem(KEY) ?? "[]"); } catch { return []; }
}

export async function loadVideos(books: Book[]): Promise<Video[]> {
  if (!isDemo()) {
    const { data, error } = await sb().from("videos").select("*").order("created_at");
    if (error) throw error;
    return (data ?? []) as Video[];
  }
  const anti = books.find((b) => b.title === "Antifrágil");
  const examples = anti ? EXAMPLES.map((v) => ({ ...v, id: `exemplo-${v.youtube_id}`, book_id: anti.id, example: true })) : [];
  return [...examples, ...local()];
}

export async function addVideo(v: { book_id: string; youtube_id: string; title: string }) {
  if (isDemo()) {
    localStorage.setItem(KEY, JSON.stringify([...local(), { ...v, id: crypto.randomUUID() }]));
    return;
  }
  const { error } = await sb().from("videos").insert(v);
  if (error) throw error;
}

export async function deleteVideo(id: string) {
  if (isDemo()) {
    localStorage.setItem(KEY, JSON.stringify(local().filter((v) => v.id !== id)));
    return;
  }
  const { error } = await sb().from("videos").delete().eq("id", id);
  if (error) throw error;
}

/** Extrai o código de um link do YouTube (watch, youtu.be, shorts, live ou embed). */
export function youtubeId(link: string): string | null {
  try {
    const u = new URL(link.trim().replace(/^(?!https?:\/\/)/, "https://"));
    const host = u.hostname.replace(/^(www|m)\./, "");
    const id = host === "youtu.be" ? u.pathname.slice(1)
      : host === "youtube.com" || host === "youtube-nocookie.com"
        ? u.searchParams.get("v") ?? u.pathname.match(/^\/(?:shorts|live|embed)\/([^/]+)/)?.[1]
        : null;
    return id && /^[\w-]{11}$/.test(id) ? id : null;
  } catch {
    return null;
  }
}
