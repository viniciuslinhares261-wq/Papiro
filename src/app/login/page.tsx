"use client";
import { useState } from "react";
import { sb } from "@/lib/supabase";
import { Logo } from "@/components/Logo";

export default function Login() {
  const [email, setEmail] = useState("");
  const [senha, setSenha] = useState("");
  const [erro, setErro] = useState("");
  const [busy, setBusy] = useState(false);

  async function entrar(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true); setErro("");
    const { error } = await sb().auth.signInWithPassword({ email: email.trim(), password: senha });
    if (error) { setErro("E-mail ou senha incorretos."); setBusy(false); return; }
    location.replace("/preceptor");
  }

  return (
    <main className="min-h-screen grid place-items-center p-6">
      <form onSubmit={entrar} className="card max-w-md w-full">
        <div className="text-center"><Logo size={64} /></div>
        <h1 className="font-serif text-4xl mt-2 text-center">Papiro</h1>
        <p className="mt-2 text-tinta-2 text-center">Seu caderno de leitura. Privado: só você acessa.</p>
        <label className="lbl" htmlFor="le">E-mail</label>
        <input id="le" type="email" autoComplete="username" required className="field" value={email} onChange={(e) => setEmail(e.target.value)} />
        <label className="lbl" htmlFor="ls">Senha</label>
        <input id="ls" type="password" autoComplete="current-password" required className="field" value={senha} onChange={(e) => setSenha(e.target.value)} />
        {erro && <p role="alert" className="mt-3 text-argila font-semibold">{erro}</p>}
        <button className="btn mt-6 w-full" disabled={busy}>{busy ? "Entrando…" : "Entrar"}</button>
      </form>
    </main>
  );
}