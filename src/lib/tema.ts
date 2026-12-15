/* Tema claro ou escuro, guardado neste navegador. */
export const CHAVE_TEMA = "papiro-tema";

/** Roda antes da primeira pintura, para a página não piscar clara quando o escuro está escolhido. */
export const SCRIPT_TEMA = `try{if(localStorage.getItem("${CHAVE_TEMA}")==="escuro")document.documentElement.dataset.tema="escuro"}catch(e){}`;