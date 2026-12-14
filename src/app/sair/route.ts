import { NextResponse, type NextRequest } from "next/server";
import { AVISO, COOKIE } from "@/lib/acesso";

export function POST(req: NextRequest) {
  const res = NextResponse.redirect(new URL("/entrar", req.url), 303);
  res.cookies.delete(COOKIE);
  res.cookies.delete(AVISO);
  return res;
}
