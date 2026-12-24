import { type RefObject, useEffect } from 'react';
import { useFolego } from './folego';
import { useMovimentoReduzido } from './useMovimentoReduzido';

/** Passos por segundo, por fôlego do aparelho. Zero não respira. */
const PASSOS = [0, 15, 30] as const;

/**
 * Movimento lento e sem fim. Uma animação CSS refaz o estilo do elemento a cada quadro da tela, 120 vezes por
 * segundo se ela deixar; aqui o tempo anda em degraus que o olho não separa, e entre um e outro nada acontece.
 * A curva vem no `easing` de cada quadro: a da animação inteira é a dos degraus. `quadros` precisa ser constante.
 */
export function useRespirar(ref: RefObject<Element | null>, quadros: Keyframe[], ms: number, ligado = true, atraso = 0) {
  const passos = PASSOS[useFolego()];
  const reduzido = useMovimentoReduzido();
  useEffect(() => {
    if (!ligado || reduzido || !passos) return;
    const a = ref.current?.animate?.(quadros, { duration: ms, delay: atraso, iterations: Infinity, easing: `steps(${Math.round((ms / 1000) * passos)})` });
    return () => a?.cancel();
  }, [ref, quadros, ms, ligado, atraso, passos, reduzido]);
}
