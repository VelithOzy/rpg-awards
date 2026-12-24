import { useSyncExternalStore } from 'react';

/**
 * Quanto enfeite o aparelho aguenta. 2: tudo. 1: corta o que ninguém nota. 0: só o que conta a história.
 * O palpite vem do que o aparelho diz de si e da última visita; quem mede de verdade é o motor do céu, que chama `definirFolego`.
 * O CSS lê `<html data-folego="1">` ou `"0"`; com 2, o atributo nem existe.
 */
export type Folego = 0 | 1 | 2;

const CHAVE = 'rpga:folego';
const ouvintes = new Set<() => void>();

/** `deviceMemory` só existe no Chrome; sem ele, quem decide é a medição. */
export function palpite({ hardwareConcurrency: nucleos = 8, deviceMemory: memoria = 8 }: { hardwareConcurrency?: number; deviceMemory?: number }): Folego {
  if (memoria <= 2 || (nucleos <= 2 && memoria <= 4)) return 0;
  return memoria <= 4 || nucleos <= 2 ? 1 : 2;
}
function inicial(): Folego {
  try {
    const v = localStorage.getItem(CHAVE);
    if (v === '0' || v === '1' || v === '2') return Number(v) as Folego;
  } catch {
    // Sem armazenamento, vale o palpite.
  }
  return typeof navigator === 'undefined' ? 2 : palpite(navigator);
}
let atual = inicial();

function espalhar() {
  if (typeof document === 'undefined') return;
  if (atual < 2) document.documentElement.dataset.folego = String(atual);
  else delete document.documentElement.dataset.folego;
}
espalhar();

export const folego = () => atual;
export function definirFolego(n: Folego) {
  if (n === atual) return;
  atual = n;
  try {
    localStorage.setItem(CHAVE, String(n));
  } catch {
    // Vale só para esta visita.
  }
  espalhar();
  ouvintes.forEach((o) => o());
}
export function assinarFolego(o: () => void): () => void {
  ouvintes.add(o);
  return () => void ouvintes.delete(o);
}
export const useFolego = () => useSyncExternalStore(assinarFolego, folego, () => 2 as Folego);
