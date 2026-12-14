/** "Rápido e Devagar" -> "rapido-e-devagar": nome do arquivo da capa em public/capas. */
export const slug = (s: string) =>
  s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "");
