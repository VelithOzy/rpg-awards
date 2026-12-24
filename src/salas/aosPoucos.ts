import { useCallback, useEffect, useState } from 'react';

/** O que pode esperar a tela sossegar: um por folga, na ordem em que chegou, para a soma nunca virar um engasgo. */
const fila: (() => void)[] = [];
let marcada = false;

const chamar = () => {
  marcada = true;
  // O Safari não tem requestIdleCallback.
  if (typeof requestIdleCallback === 'function') requestIdleCallback(andar, { timeout: 160 });
  else setTimeout(andar, 24);
};
function andar() {
  marcada = false;
  const f = fila.shift();
  if (fila.length) chamar();
  f?.();
}

/** Devolve como desistir. */
export function naFolga(f: () => void): () => void {
  fila.push(f);
  if (!marcada) chamar();
  return () => {
    const i = fila.indexOf(f);
    if (i >= 0) fila.splice(i, 1);
  };
}

/**
 * Quantos itens de uma lista longa já podem existir: começa em `inicio`, soma `passo` por folga e para no total.
 * O que se vê primeiro chega no primeiro quadro; o resto não o atrasa. Outra `chave` recomeça a conta.
 * O segundo valor traz tudo de uma vez, para quem precisa alcançar um item que ainda não chegou.
 */
export function useAosPoucos(total: number, inicio: number, passo: number, chave = ''): [number, () => void] {
  const [conta, setConta] = useState({ n: inicio, chave });
  const n = conta.chave === chave ? conta.n : inicio;
  useEffect(() => (n >= total ? undefined : naFolga(() => setConta({ n: n + passo, chave }))), [n, total, passo, chave]);
  return [n, useCallback(() => setConta({ n: Infinity, chave }), [chave])];
}
