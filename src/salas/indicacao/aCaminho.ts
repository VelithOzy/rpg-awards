import { create } from 'zustand';

/**
 * Envios que passaram do prazo e ainda esperam a resposta do banco. O SDK já os mostra como gravados,
 * então quem lê a lista precisa saber que não chegaram. Fica fora das telas: sair e voltar não muda isso.
 */
const useEsperas = create<{ ids: ReadonlySet<string> }>(() => ({ ids: new Set() }));
export const usePresas = () => useEsperas((s) => s.ids);

/** Se o erro foi só demora, devolve a resposta que ainda vem. */
export function esperar(id: string, erro: unknown): Promise<void> | undefined {
  const { resposta } = (erro ?? {}) as { resposta?: Promise<void> };
  if (!resposta) return undefined;
  useEsperas.setState((s) => ({ ids: new Set(s.ids).add(id) }));
  return resposta.finally(() => useEsperas.setState((s) => ({ ids: new Set([...s.ids].filter((x) => x !== id)) })));
}
