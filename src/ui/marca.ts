import { useLayoutEffect } from 'react';

/**
 * Conta para a raiz do documento o que está na tela, em `<html data-com-nome>`.
 * Com `:root:has(...)` no lugar disto, cada nó que nasce, até o dígito da contagem, refaz o estilo da página inteira.
 */
export type NomeDaMarca =
  | 'ceu' | 'portal' | 'coberta' | 'palco' | 'palco-aberto'
  | 'livro' | 'papel' | 'salao' | 'festa' | 'final'
  | 'mestre' | 'comando' | 'demo';

const quantas = new Map<NomeDaMarca, number>();

/** Durante uma troca de sala, a que sai e a que entra podem pedir a mesma marca: ela só cai com a última. */
export function marcar(nome: NomeDaMarca): () => void {
  const raiz = document.documentElement;
  const n = quantas.get(nome) ?? 0;
  quantas.set(nome, n + 1);
  if (!n) raiz.setAttribute(`data-com-${nome}`, '');
  let vale = true;
  return () => {
    if (!vale) return;
    vale = false;
    const resta = (quantas.get(nome) ?? 1) - 1;
    quantas.set(nome, resta);
    if (!resta) raiz.removeAttribute(`data-com-${nome}`);
  };
}

/** Ao lado do elemento que dá nome à marca: nasce e morre com ele. */
export function Marca({ nome }: { nome: NomeDaMarca }) {
  useLayoutEffect(() => marcar(nome), [nome]);
  return null;
}
