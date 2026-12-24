import { useMemo } from 'react';
import { create } from 'zustand';
import { api } from '@/nucleo/api';
import type { Indicacao } from '@/nucleo/tipos';
import { avisar } from '@/ui';
import { usePresas } from './aCaminho';

/**
 * O banco não aceita devolver uma indicação com a data antiga. Então apagar só some com ela da
 * tela e espera: desfazer nesse tempo traz tudo de volta, inclusive o "há 5 dias".
 */
const ESPERA = 8000;
interface Pendente { i: Indicacao; relogio: ReturnType<typeof setTimeout> }
const usePendentes = create<{ de: Record<string, Pendente> }>(() => ({ de: {} }));

function esquecer(id: string) {
  usePendentes.setState((s) => {
    const { [id]: _fora, ...de } = s.de;
    return { de };
  });
}

async function consumar(id: string) {
  const p = usePendentes.getState().de[id];
  if (!p) return;
  clearTimeout(p.relogio);
  try {
    await api.apagarIndicacao(p.i.jogadorId, p.i.arcanoId, id);
  } catch (erro) {
    avisar({ tipo: 'erro', texto: `Não consegui apagar. ${erro instanceof Error ? erro.message : ''}`, acao: { rotulo: 'Tentar de novo', aoTocar: () => apagarComVolta(p.i) } });
  }
  esquecer(id);
}

/** Ao sair da sala o mapa precisa contar certo: apaga já o que estava esperando. */
export const consumarApagadas = () => Object.keys(usePendentes.getState().de).forEach((id) => void consumar(id));
if (typeof window !== 'undefined') window.addEventListener('pagehide', consumarApagadas);

export function apagarComVolta(i: Indicacao) {
  usePendentes.setState((s) => ({ de: { ...s.de, [i.id]: { i, relogio: setTimeout(() => void consumar(i.id), ESPERA) } } }));
  avisar({
    texto: 'Indicação apagada.', duracao: ESPERA - 300, chave: `apagada-${i.id}`,
    acao: {
      rotulo: 'Desfazer',
      aoTocar: () => {
        const p = usePendentes.getState().de[i.id];
        if (p) {
          clearTimeout(p.relogio);
          return esquecer(i.id);
        }
        const { texto, quem, campanhaId, motivo, elencoIds } = i;
        api.indicar(i.jogadorId, i.arcanoId, { texto, quem, campanhaId, motivo, elencoIds }, i.id)
          .catch((erro: Error) => avisar({ tipo: 'erro', texto: `Não consegui trazer de volta. ${erro.message}` }));
      },
    },
  });
}

/** Tira da lista o que está sendo apagado e o que ainda não chegou ao banco. */
export function useSemApagadas(lista: Indicacao[]): Indicacao[] {
  const de = usePendentes((s) => s.de);
  const presas = usePresas();
  return useMemo(() => lista.filter((i) => !de[i.id] && !presas.has(i.id)), [lista, de, presas]);
}
