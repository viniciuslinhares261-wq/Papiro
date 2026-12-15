/* Tela de entrada. É um HTML completo, sem depender de arquivos do site, para que todo o resto possa ficar protegido. */
import { NextResponse, type NextRequest } from "next/server";
import { acesso, assinar, AVISO, COOKIE, MINIMO } from "@/lib/acesso";
import { SCRIPT_TEMA } from "@/lib/tema";

export const dynamic = "force-dynamic";

/** Só aceita voltar para uma página do próprio site. */
const destino = (v: unknown) => (typeof v === "string" && /^\/(?![\/\\])[\w\-\/]*$/.test(v) ? v : "/estante");

/** Diz o que falta, sem revelar valores (enquanto não estiver configurado, ninguém consegue entrar). */
function problema() {
  const { usuario, senha } = acesso();
  const faltas = [];
  if (!usuario) faltas.push("<code>PAPIRO_USUARIO</code> está vazia ou não chegou ao site.");
  if (!senha) faltas.push("<code>PAPIRO_SENHA</code> está vazia ou não chegou ao site.");
  else if (senha.length < MINIMO) faltas.push(`<code>PAPIRO_SENHA</code> tem menos de ${MINIMO} caracteres.`);
  return faltas.join("<br>");
}

function pagina(de: string, erro: string, configurado: boolean, status = 200) {
  const form = configurado
    ? `<form method="post" action="/entrar">
        <input type="hidden" name="de" value="${de}">
        <label for="u">Usuário</label><input id="u" name="usuario" autocomplete="username" autocapitalize="none" required autofocus>
        <label for="s">Senha</label><input id="s" name="senha" type="password" autocomplete="current-password" required>
        <button>Entrar</button>
      </form>`
    : `<p class="erro">O acesso ainda não foi configurado.<br>${problema()}</p>`;
  const html = `<!doctype html><html lang="pt-BR"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1"><meta name="robots" content="noindex">
<title>Entrar · Papiro</title><script>${SCRIPT_TEMA}</script><style>
*{box-sizing:border-box}
body{margin:0;min-height:100vh;display:grid;place-items:center;padding:16px;background:#123528;font:16px/1.5 system-ui,"Segoe UI",sans-serif;color:#24302a}
main{width:100%;max-width:380px;background:#fbf7ec;border-radius:16px;border-top:6px solid #c8962d;padding:32px 28px;box-shadow:0 20px 50px #0006}
h1{font:400 2.25rem/1.1 Georgia,serif;margin:0;color:#1d5c43}
.sub{margin:4px 0 24px;color:#55605a}
label{display:block;font-weight:600;margin:14px 0 4px}
input{width:100%;min-height:46px;padding:8px 12px;font:inherit;border:2px solid #b9b09a;border-radius:8px;background:#fff}
input:focus-visible,button:focus-visible{outline:3px solid #c8962d;outline-offset:2px}
button{width:100%;min-height:48px;margin-top:22px;font:inherit;font-weight:700;color:#fff;background:#1d5c43;border:0;border-radius:8px;cursor:pointer}
.erro{color:#8f3318;font-weight:600}
code{overflow-wrap:anywhere}
[data-tema=escuro]{color-scheme:dark}
[data-tema=escuro] body{background:#151311;color:#f1eadc}
[data-tema=escuro] main{background:#221e1a}
[data-tema=escuro] h1{color:#dcae52}
[data-tema=escuro] .sub{color:#b7ab97}
[data-tema=escuro] input{background:#1c1916;color:#f1eadc;border-color:#6b6052}
[data-tema=escuro] button{background:#dcae52;color:#1d1609}
[data-tema=escuro] .erro{color:#e58a6b}
</style></head><body><main>
<h1>Papiro</h1><p class="sub">Caderno de Leitura</p>
${erro ? `<p class="erro" role="alert">${erro}</p>` : ""}${form}
</main></body></html>`;
  return new NextResponse(html, { status, headers: { "content-type": "text/html; charset=utf-8", "cache-control": "no-store" } });
}

export function GET(req: NextRequest) {
  const { configurado, exigido } = acesso();
  if (!exigido) return NextResponse.redirect(new URL("/estante", req.url));
  return pagina(destino(req.nextUrl.searchParams.get("de")), "", configurado);
}

export async function POST(req: NextRequest) {
  const { usuario, senha, configurado } = acesso();
  const dados = await req.formData().catch(() => null);
  const de = destino(dados?.get("de"));
  const u = String(dados?.get("usuario") ?? "").trim().toLowerCase();
  const s = String(dados?.get("senha") ?? "");
  const esperado = configurado ? await assinar(usuario, senha) : "";

  if (!configurado || !s || (await assinar(u, s)) !== esperado) {
    await new Promise((r) => setTimeout(r, 1000)); // dificulta tentativas em série
    return pagina(de, configurado ? "Usuário ou senha incorretos." : "", configurado, 401);
  }

  const res = NextResponse.redirect(new URL(de, req.url), 303);
  const opcoes = { path: "/", sameSite: "lax" as const, secure: req.nextUrl.protocol === "https:", maxAge: 60 * 60 * 24 * 30 };
  res.cookies.set(COOKIE, esperado, { ...opcoes, httpOnly: true });
  res.cookies.set(AVISO, "1", opcoes);
  return res;
}
