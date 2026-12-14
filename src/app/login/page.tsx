"use client";
import { sb } from "@/lib/supabase";
import { Logo } from "@/components/Logo";

export default function Login() {
  async function entrar() {
    await sb().auth.signInWithOAuth({
      provider: "google",
      options: { redirectTo: `${location.origin}/auth/callback` },
    });
  }
  return (
    <main className="min-h-screen grid place-items-center p-6">
      <div className="card max-w-md w-full text-center">
        <Logo size={64} />
        <h1 className="font-serif text-4xl mt-2">Papiro</h1>
        <p className="mt-2 text-tinta-2">Seu caderno de leitura. Privado: só você acessa.</p>
        <button className="btn mt-6 w-full" onClick={entrar}>
          Entrar com Google
        </button>
        <p className="mt-4 text-sm text-tinta-2">Não há cadastro por e-mail e senha.</p>
      </div>
    </main>
  );
}
