/* Ilustração de uma nota: desenhada pelo Claude quando houver credencial; sem ele, um cartão ilustrado simples. */

const escape = (s: string) => s.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]!);

/** Desenho do cartão simples, escolhido pelas palavras da nota. */
const MOTIVOS: [RegExp, string][] = [
  [/equil[íi]brio|balan[çc]a|prazer|sofrimento/i, "M320 80v110 M270 190h100 M250 95h140 M250 95l-30 55h60z M390 95l-30 55h60z"],
  [/tempo|passado|futuro|presente|m[êe]s|semana|espera/i, "M285 80h70 M285 190h70 M292 80c0 40 56 70 56 110 M348 80c0 40-56 70-56 110"],
  [/h[áa]bito|cresc|aprend|come[çc]/i, "M320 190v-70 M320 135c-4-34-34-46-60-42 4 34 30 46 60 42 M320 120c4-34 34-46 60-42-4 34-30 46-60 42 M280 190h80"],
  [/mercado|pre[çc]o|invest|dinheiro|lucro|gr[áa]fico|ciclo/i, "M250 80v110h140 M262 170l34-40 28 22 52-62 M356 88h22v22"],
  [/falar|convers|palavra|comunica|p[úu]blico|pessoa/i, "M255 85h130v75h-70l-34 30v-30h-26z M285 112h70 M285 134h46"],
  [/./, "M320 75a44 44 0 0 1 26 80v17h-52v-17a44 44 0 0 1 26-80z M298 186h44 M306 200h28"],
];

function cartao(book: string, idea: string, text: string) {
  const lines: string[] = [""];
  for (const word of idea.split(/\s+/)) {
    const last = lines.length - 1;
    if ((lines[last] + " " + word).trim().length > 40) lines.push(word);
    else lines[last] = (lines[last] + " " + word).trim();
  }
  if (lines.length > 4) lines.splice(4, lines.length, lines[3] + "…");
  const motivo = MOTIVOS.find(([re]) => re.test(text))![1];
  return `<svg xmlns="http://www.w3.org/2000/svg" width="640" height="400" viewBox="0 0 640 400" font-family="Georgia, serif">
<rect width="640" height="400" fill="#faf5e9"/><rect x="14" y="14" width="612" height="372" rx="14" fill="none" stroke="#c9962b" stroke-width="3"/>
<circle cx="320" cy="135" r="90" fill="#f1e8d0"/>
<path d="${motivo}" fill="none" stroke="#1f5c4a" stroke-width="7" stroke-linecap="round" stroke-linejoin="round"/>
${lines.map((l, i) => `<text x="320" y="${262 + i * 32}" font-size="26" text-anchor="middle" fill="#2b2118">${escape(l)}</text>`).join("")}
<text x="320" y="372" font-size="17" font-style="italic" text-anchor="middle" fill="#5b4a39">${escape(book)}</text></svg>`;
}

/** Transforma o SVG em PNG (o que passa adiante é só o desenho, nunca o código). */
async function toFile(svg: string): Promise<File> {
  const img = new Image();
  img.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
  await img.decode();
  const canvas = document.createElement("canvas");
  canvas.width = 1280;
  canvas.height = 800;
  canvas.getContext("2d")!.drawImage(img, 0, 0, 1280, 800);
  const blob = await new Promise<Blob>((ok, bad) => canvas.toBlob((b) => (b ? ok(b) : bad(new Error("Falha no desenho."))), "image/png"));
  return new File([blob], "ilustracao.png", { type: "image/png" });
}

export async function illustrate(book: string, body: string, tags: string[]): Promise<{ file: File; byClaude: boolean; caption: string }> {
  const first = body.split(/(?<=[.!?])\s|\n/)[0].trim();
  const caption = `Ilustração do Lúcio: ${first.length > 90 ? `${first.slice(0, 87).trimEnd()}…` : first}`;
  const res = await fetch("/api/ilustrar", {
    method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ book, note: body }),
  }).catch(() => null);
  if (res?.ok) {
    const { svg } = (await res.json()) as { svg: string };
    const file = await toFile(svg).catch(() => null); // SVG malformado: cai no cartão
    if (file) return { file, byClaude: true, caption };
  }
  return { file: await toFile(cartao(book, first, `${tags.join(" ")} ${body}`)), byClaude: false, caption };
}
