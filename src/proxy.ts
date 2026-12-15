import { NextResponse, type NextRequest } from "next/server";
import { acesso, assinar, COOKIE } from "@/lib/acesso";

// Sem "matcher": protege tudo, inclusive o arquivo das notas, as capas e o JavaScript do site.
export async function proxy(req: NextRequest) {
  const { usuario, senha, configurado, exigido } = acesso();
  const path = req.nextUrl.pathname;
  // Com Supabase, as notas de exemplo do modo demonstracao nao podem ficar publicas.
  if (process.env.NEXT_PUBLIC_SUPABASE_URL && path.startsWith("/demo-notas")) return new NextResponse("Nao encontrado.", { status: 404 });
  if (!exigido || path === "/entrar") return NextResponse.next();

  if (configurado && req.cookies.get(COOKIE)?.value === (await assinar(usuario, senha))) return NextResponse.next();

  if (req.method === "GET" && req.headers.get("accept")?.includes("text/html")) {
    const url = new URL("/entrar", req.url);
    if (path !== "/") url.searchParams.set("de", path);
    return NextResponse.redirect(url);
  }
  return new NextResponse("Entre no Papiro para continuar.", { status: 401 });
}
