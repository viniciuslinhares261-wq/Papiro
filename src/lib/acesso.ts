/* Login simples (usuário e senha) para o site em modo demonstração.
   Os valores ficam só nas variáveis de ambiente PAPIRO_USUARIO e PAPIRO_SENHA, nunca no código. */
export const COOKIE = "papiro_sessao";
export const AVISO = "papiro_logado"; // sem segredo: só diz à tela que deve mostrar o botão "Sair"
export const MINIMO = 10;

export function acesso() {
  const usuario = (process.env.PAPIRO_USUARIO ?? "").trim().toLowerCase();
  const senha = process.env.PAPIRO_SENHA ?? "";
  const configurado = !!usuario && senha.length >= MINIMO;
  // Na Vercel sem Supabase o site fica fechado mesmo antes de configurar; no seu computador, só se definir a senha.
  // Com Supabase configurado, quem protege o site e o login do Supabase (e as regras de acesso do banco).
  const exigido = !process.env.NEXT_PUBLIC_SUPABASE_URL && (!!senha || !!process.env.VERCEL);
  return { usuario, senha, configurado, exigido };
}

/** Assinatura que vai no cookie: muda se o usuário ou a senha mudarem. */
export async function assinar(usuario: string, senha: string) {
  const enc = new TextEncoder();
  const key = await crypto.subtle.importKey("raw", enc.encode(senha), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const sig = await crypto.subtle.sign("HMAC", key, enc.encode(`papiro:${usuario}`));
  return Array.from(new Uint8Array(sig), (b) => b.toString(16).padStart(2, "0")).join("");
}
