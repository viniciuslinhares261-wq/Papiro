import { useCallback, useState } from "react";

/** Lugares de uma estante: os itens e, nos lugares que sobram, um número de enfeite (ver ShelfDecor). */
export function usePrateleira<T>(itens: T[]) {
  // Quantos cabem por prateleira, para saber quantos lugares sobram para a decoração.
  const [cols, setCols] = useState(0);
  const ref = useCallback((ul: HTMLUListElement | null) => {
    if (!ul) return;
    const count = () => setCols(getComputedStyle(ul).gridTemplateColumns.split(" ").length);
    count();
    const watch = new ResizeObserver(count);
    watch.observe(ul);
    return () => watch.disconnect();
  }, []);

  // Cada prateleira começa e termina com um enfeite. Em telas estreitas (menos de 4 lugares)
  // os enfeites abrem e fecham a estante inteira, para não sobrar um item por prateleira.
  const slots: (T | number)[] = [];
  let piece = 0;
  if (cols >= 4) {
    for (let start = 0; start < itens.length; start += cols - 2) {
      const row: (T | number)[] = [piece++, ...itens.slice(start, start + cols - 2)];
      while (row.length < cols) row.push(piece++);
      slots.push(...row);
    }
  } else if (cols && itens.length) {
    slots.push(piece++, ...itens, piece++);
    while (slots.length % cols) slots.push(piece++);
  } else slots.push(...itens);
  return { ref, slots };
}