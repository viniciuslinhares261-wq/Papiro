import Anthropic from "@anthropic-ai/sdk";
import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";

export const MODEL_FAST = "claude-haiku-5-5"; // glossário e conexões (volume alto)
export const MODEL_CHAT = "claude-sonnet-5-5"; // chat com as notas

/** Cliente Supabase com a sessão do usuário (cookies): a RLS continua valendo. */
export async function userClient() {
  const store = await cookies();
  const supabase = createServerClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!, {
    cookies: {
      getAll: () => store.getAll(),
      setAll: (list) => { try { list.forEach(({ name, value, options }) => store.set(name, value, options)); } catch { /* rota somente leitura */ } },
    },
  });
  const { data } = await supabase.auth.getUser();
  return { supabase, user: data.user };
}

export function claude() {
  if (!process.env.ANTHROPIC_API_KEY) throw new Error("ANTHROPIC_API_KEY não configurada no servidor.");
  return new Anthropic();
}

/** Pede uma resposta estruturada ao modelo, forçando o uso de uma ferramenta com o esquema dado. */
export async function structured<T>(model: string, system: string, user: string, schema: Record<string, unknown>, maxTokens = 4000): Promise<T> {
  const res = await claude().messages.create({
    model, max_tokens: maxTokens, system,
    messages: [{ role: "user", content: user }],
    tools: [{ name: "resultado", description: "Devolve o resultado estruturado.", input_schema: { type: "object", ...schema } as Anthropic.Tool.InputSchema }],
    tool_choice: { type: "tool", name: "resultado" },
  });
  const block = res.content.find((b) => b.type === "tool_use");
  if (!block || block.type !== "tool_use") throw new Error("O modelo não devolveu o formato esperado.");
  return block.input as T;
}

export const json = (data: unknown, status = 200) => Response.json(data, { status });
