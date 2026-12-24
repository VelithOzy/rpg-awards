/**
 * Quanto o site se mexe. O aparelho dá o palpite (`prefers-reduced-motion`), a pessoa decide:
 * muita gente desliga as animações do Windows só para jogar melhor, e nem sabe que os sites obedecem.
 * O CSS lê a resposta em `<html data-movimento="menos">`.
 */
export type Movimento = 'aparelho' | 'completo' | 'menos';

const CHAVE = 'rpga:movimento';
let guardada: MediaQueryList | null = null;
const consulta = () => (guardada ??= typeof matchMedia === 'function' ? matchMedia('(prefers-reduced-motion: reduce)') : null);
const ouvintes = new Set<() => void>();

function lerEscolha(): Movimento {
  try {
    const v = localStorage.getItem(CHAVE);
    return v === 'completo' || v === 'menos' ? v : 'aparelho';
  } catch {
    return 'aparelho';
  }
}
let escolha = lerEscolha();

/** O aparelho pede menos movimento, seja qual for a escolha feita aqui. */
export const aparelhoPedeMenos = () => consulta()?.matches ?? false;
export const escolhaDeMovimento = () => escolha;
export const movimentoReduzido = () => (escolha === 'aparelho' ? aparelhoPedeMenos() : escolha === 'menos');

function espalhar() {
  if (movimentoReduzido()) document.documentElement.dataset.movimento = 'menos';
  else delete document.documentElement.dataset.movimento;
  ouvintes.forEach((o) => o());
}
export function definirMovimento(m: Movimento) {
  escolha = m;
  try {
    if (m === 'aparelho') localStorage.removeItem(CHAVE);
    else localStorage.setItem(CHAVE, m);
  } catch {
    // Sem armazenamento (aba privada), a escolha vale só para esta visita.
  }
  espalhar();
}
export function assinarMovimento(o: () => void): () => void {
  ouvintes.add(o);
  return () => void ouvintes.delete(o);
}

consulta()?.addEventListener?.('change', espalhar);
if (typeof document !== 'undefined') espalhar();
