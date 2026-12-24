import { criarArmazemAdiado } from './adiado';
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

/** O index.html já está baixando o Firebase; aqui ele só espera a vez de ocupar o processador. */
const depoisDaTela = () => new Promise<void>((ok) => {
  // Aba aberta no fundo não desenha nunca.
  if (document.visibilityState === 'hidden') return ok();
  requestAnimationFrame(() => setTimeout(ok));
});

/**
 * Chamar uma vez, antes de montar o React. Cada site baixa só o armazém que usa.
 * O Firebase chega depois da primeira tela, que não espera por ele; se não vier, `aoFalhar` fica sabendo.
 */
export async function prepararArmazem(aoFalhar: (erro: unknown) => void = console.error): Promise<Armazem> {
  if (atual) return atual;
  if (temFirebase && !demoAberta()) {
    const chegada = depoisDaTela().then(() => import('./firebase')).then((m) => m.criarArmazemFirebase());
    atual = criarArmazemAdiado('firebase', chegada);
    chegada.then((a) => (atual = a), aoFalhar);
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
