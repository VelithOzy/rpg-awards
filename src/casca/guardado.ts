import { armazemDemo } from '@/nucleo/armazem';

/**
 * Lembranças do site neste navegador. Com o armazenamento bloqueado, só de ler já dá erro;
 * aí a memória da página segura o valor até ela fechar.
 */
const reserva = new Map<string, string>();
type Onde = 'aparelho' | 'aba';
const loja = (onde: Onde) => (onde === 'aba' ? sessionStorage : localStorage);

/** Quem espia a demonstração não mexe nas lembranças do site de verdade. */
const nome = (chave: string) => (armazemDemo() ? `demo:${chave}` : chave);

export function ler(qual: string, onde: Onde = 'aparelho'): string | null {
  const chave = nome(qual);
  try {
    return reserva.get(chave) ?? loja(onde).getItem(chave);
  } catch {
    return null;
  }
}
export function gravar(qual: string, valor: string, onde: Onde = 'aparelho') {
  const chave = nome(qual);
  try {
    loja(onde).setItem(chave, valor);
    reserva.delete(chave);
  } catch {
    reserva.set(chave, valor);
  }
}
