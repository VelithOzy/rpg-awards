import type { criarArmazemDemo } from './demo';
import type { Armazem } from './tipos';

export type { Armazem, Cancelar, Identidade } from './tipos';

export const temFirebase = Boolean(import.meta.env.VITE_FIREBASE_DATABASE_URL);

let atual: Armazem | null = null;

/** Chamar uma vez, antes de montar o React. Cada site baixa só o armazém que usa. */
export async function prepararArmazem(): Promise<Armazem> {
  if (atual) return atual;
  if (temFirebase) {
    atual = await (await import('./firebase')).criarArmazemFirebase();
  } else {
    const [{ criarArmazemDemo }, { semearDemo }] = await Promise.all([import('./demo'), import('@/dados/demo')]);
    atual = criarArmazemDemo(semearDemo);
  }
  return atual;
}

export function armazem(): Armazem {
  if (!atual) throw new Error('prepararArmazem() precisa rodar antes.');
  return atual;
}

/** Só para testes. */
export function usarArmazem(a: Armazem) {
  atual = a;
}

export function armazemDemo(): ReturnType<typeof criarArmazemDemo> | null {
  return atual?.modo === 'demo' ? (atual as ReturnType<typeof criarArmazemDemo>) : null;
}
