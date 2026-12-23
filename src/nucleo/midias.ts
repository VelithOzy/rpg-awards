/**
 * As imagens das cartas. Uma imagem gravada nunca muda (trocar cria outro id), então cada aparelho
 * baixa uma vez e guarda. Cada uma tem uma versão leve, que aparece primeiro.
 */
import { useCallback, useEffect, useSyncExternalStore } from 'react';
import { armazem } from './armazem';
import { C } from './caminhos';
import { porNoCofre, tirarDoCofre } from './cofre';

export const idLeve = (id: string) => `${id}-p`;
/** No fim da imagem que se imprime com as cores dela, e não nas tintas da carta. */
export const MARCA_DE_CORES = '#cor';
export const temCores = (imagem: string | null | undefined) => !!imagem?.endsWith(MARCA_DE_CORES);
/** O endereço para o `src`, sem a marca. */
export const enderecoDa = (imagem: string) => (temCores(imagem) ? imagem.slice(0, -MARCA_DE_CORES.length) : imagem);

/** null: o banco respondeu que não há. */
const prontas = new Map<string, string | null>();
const pedidos = new Map<string, Promise<string | null>>();
const ouvintes = new Map<string, Set<() => void>>();

function chegou(id: string, valor: string | null) {
  prontas.set(id, valor);
  ouvintes.get(id)?.forEach((o) => o());
}

/** Rejeita sem rede; aí o próximo pedido tenta de novo. */
export function pedirMidia(id: string): Promise<string | null> {
  if (prontas.has(id)) return Promise.resolve(prontas.get(id)!);
  let p = pedidos.get(id);
  if (!p) {
    const deVerdade = armazem().modo !== 'demo';
    p = (async () => {
      const guardada = deVerdade ? await tirarDoCofre<string>('midias', id) : undefined;
      const valor = guardada ?? (await armazem().ler<string>(C.midia(id)));
      if (deVerdade && !guardada && valor) void porNoCofre('midias', id, valor);
      chegou(id, valor);
      return valor;
    })().finally(() => pedidos.delete(id));
    pedidos.set(id, p);
  }
  return p;
}

/** A imagem acabou de sair daqui: quem a mostra não precisa buscar. */
export const lembrarMidia = chegou;

function useUma(id: string | undefined): string | null | undefined {
  const assinar = useCallback((o: () => void) => {
    if (!id) return () => {};
    const s = ouvintes.get(id) ?? new Set();
    ouvintes.set(id, s.add(o));
    return () => void s.delete(o);
  }, [id]);
  const valor = useSyncExternalStore(assinar, () => (id ? prontas.get(id) : null));
  useEffect(() => {
    if (!id) return;
    let t: ReturnType<typeof setTimeout>;
    let vivo = true;
    const tentar = () => void pedirMidia(id).catch(() => vivo && (t = setTimeout(tentar, 4000)));
    tentar();
    return () => {
      vivo = false;
      clearTimeout(t);
    };
  }, [id]);
  return valor;
}

/** A melhor versão que já chegou. As leves de toda a mesa vêm antes da primeira cheia. */
export function useMidia(id: string | undefined, tamanho: 'cheia' | 'leve' = 'cheia'): string | null {
  const leve = useUma(id && idLeve(id));
  // Imagem de antes das versões leves só tem a cheia.
  const cheia = useUma(id && (leve === null || (tamanho === 'cheia' && leve !== undefined)) ? id : undefined);
  return cheia ?? leve ?? (id ? (prontas.get(id) ?? null) : null);
}
