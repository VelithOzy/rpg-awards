import type { criarArmazemDemo } from './demo';
import type { Armazem } from './tipos';

export type { Armazem, Cancelar, Identidade } from './tipos';

export const temFirebase = Boolean(import.meta.env.VITE_FIREBASE_DATABASE_URL);

let atual: Armazem | null = null;

/**
 * No site com banco, a demonstração só abre pela mesa do mestre e vale para esta aba.
 * Sem banco nenhum (desenvolvimento, ou um projeto recém-copiado), ela é o que há para mostrar.
 */
const CHAVE_DEMO = 'rpga:demo:aberta';
function demoAberta(): boolean {
  try {
    return sessionStorage.getItem(CHAVE_DEMO) !== null;
  } catch {
    return false;
  }
}
export function abrirDemo() {
  sessionStorage.setItem(CHAVE_DEMO, 'abrindo');
  location.reload();
}
export function sairDaDemo() {
  sessionStorage.removeItem(CHAVE_DEMO);
  location.hash = '#/mestre';
  location.reload();
}

/** Chamar uma vez, antes de montar o React. Cada site baixa só o armazém que usa. */
export async function prepararArmazem(): Promise<Armazem> {
  if (atual) return atual;
  if (temFirebase && !demoAberta()) {
    atual = await (await import('./firebase')).criarArmazemFirebase();
  } else {
    const [{ criarArmazemDemo }, { semearDemo }] = await Promise.all([import('./demo'), import('@/dados/demo')]);
    const demo = criarArmazemDemo(semearDemo);
    // Quem abre já é o mestre: não precisa entrar de novo.
    if (temFirebase && sessionStorage.getItem(CHAVE_DEMO) === 'abrindo') {
      demo.assumirIdentidade('demo-mestre');
      sessionStorage.setItem(CHAVE_DEMO, 'sim');
    }
    atual = demo;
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
