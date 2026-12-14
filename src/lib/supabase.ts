import { createBrowserClient } from "@supabase/ssr";
import type { SupabaseClient } from "@supabase/supabase-js";
import { demoClient, isDemo } from "./demo";

let client: SupabaseClient | null = null;

/** Cliente do navegador (criado sob demanda). Sem Supabase configurado, usa o modo demonstração (somente leitura). */
export function sb(): SupabaseClient {
  if (!client) {
    client = isDemo()
      ? demoClient()
      : createBrowserClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!);
  }
  return client;
}

/** URL assinada (1 h) para um arquivo de bucket privado. */
export async function signedUrl(bucket: "pdfs" | "covers", path: string) {
  const { data } = await sb().storage.from(bucket).createSignedUrl(path, 3600);
  return data?.signedUrl ?? null;
}
