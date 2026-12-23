import { useEffect, useRef } from 'react';
import { antesDaVotacao } from '@/nucleo/agenda';
import { api } from '@/nucleo/api';
import { C } from '@/nucleo/caminhos';
import { useArcanos, useConfig, useElenco, useTodosIndicados } from '@/nucleo/dados';
import { espelhar, jaDefinida } from '@/nucleo/regras';
import { useNo } from '@/nucleo/useNo';

/**
 * Mantém as cartas de "Melhor campanha" iguais às campanhas do Elenco enquanto a mesa do mestre
 * está aberta. O voto exige a carta gravada, então não basta calcular na tela.
 */
export function useEspelhoDasCampanhas() {
  const arcanos = useArcanos();
  const elenco = useElenco();
  const indicados = useTodosIndicados();
  const { fase, carregando } = useConfig();
  const nos = [useNo(C.arcanos), useNo(C.elenco), useNo(C.todosIndicados)];
  const pronto = !carregando && nos.every((n) => !n.carregando && !n.erro);
  /** Último pedido de cada carta: o mesmo não vai duas vezes seguidas, nem se o banco recusar. */
  const pedidas = useRef(new Map<string, string>());
  useEffect(() => {
    if (!pronto) return;
    const criar = antesDaVotacao(fase) || fase === 'votacao';
    for (const a of arcanos.filter(jaDefinida)) for (const carta of espelhar(a.id, elenco, indicados[a.id] ?? [], criar)) {
      const pedido = JSON.stringify(carta);
      const chave = `${a.id}/${carta.id}`;
      if (pedidas.current.get(chave) === pedido) continue;
      pedidas.current.set(chave, pedido);
      api.salvarIndicado(carta).catch((e: unknown) => console.warn('Carta da campanha não gravada:', e));
    }
  }, [pronto, fase, arcanos, elenco, indicados]);
}
