import { useEffect, useRef } from 'react';
import { antesDaVotacao } from '@/nucleo/agenda';
import { api } from '@/nucleo/api';
import { armazem } from '@/nucleo/armazem';
import { C } from '@/nucleo/caminhos';
import { useArcanos, useConfig, useElenco, useTodasIndicacoes, useTodosArcanos, useTodosIndicados } from '@/nucleo/dados';
import { espelhar, espelharCenas, espelharCitados, jaDefinida } from '@/nucleo/regras';
import { useNo } from '@/nucleo/useNo';

/**
 * Mantém as cartas de "Melhor campanha" e "Melhor Grupo" iguais ao Elenco enquanto a mesa do mestre
 * está aberta. O voto exige a carta gravada, então não basta calcular na tela.
 */
export function useEspelhoDoElenco() {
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
    for (const a of arcanos.filter(jaDefinida)) for (const carta of espelhar(a, elenco, indicados[a.id] ?? [], criar)) {
      const pedido = JSON.stringify(carta);
      const chave = `${a.id}/${carta.id}`;
      if (pedidas.current.get(chave) === pedido) continue;
      pedidas.current.set(chave, pedido);
      api.salvarIndicado(carta).catch((e: unknown) => console.warn('Carta do Elenco não gravada:', e));
    }
  }, [pronto, fase, arcanos, elenco, indicados]);
}

/**
 * Acerta a escolha rápida de cada categoria, nomes e cenas, com as indicações: põe as de antes de a lista existir e as que
 * não chegaram, tira o nome e a cena que ninguém mais indica ali. Só a mesa do mestre lê tudo para saber.
 */
export function useEspelhoDosCitados() {
  const arcanos = useTodosArcanos();
  const indicacoes = useTodasIndicacoes();
  const elenco = useElenco();
  const citados = useNo<Record<string, Record<string, true>>>(C.citados);
  const cenas = useNo<Record<string, Record<string, unknown>>>(C.cenas);
  const pronto = [useNo(C.arcanos), useNo(C.todasIndicacoes), useNo(C.elenco), citados, cenas].every((n) => !n.carregando && !n.erro);
  /** O mesmo acerto não vai duas vezes seguidas: se o banco recusar, não insiste. */
  const pedido = useRef('');
  useEffect(() => {
    if (!pronto) return;
    const acerto = [
      ...Object.entries(espelharCitados(indicacoes, elenco, citados.valor ?? {})).map(([c, v]) => [`${C.citados}/${c}`, v]),
      ...Object.entries(espelharCenas(indicacoes, elenco, new Set(arcanos.filter((a) => a.alvo === 'momento').map((a) => a.id)), cenas.valor ?? {})).map(([c, v]) => [`${C.cenas}/${c}`, v]),
    ];
    const chave = JSON.stringify(acerto);
    if (pedido.current === chave) return;
    pedido.current = chave;
    if (acerto.length) armazem().gravar(Object.fromEntries(acerto)).catch((e: unknown) => console.warn('Nomes das categorias não acertados:', e));
  }, [pronto, arcanos, indicacoes, elenco, citados.valor, cenas.valor]);
}
