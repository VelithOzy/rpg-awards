/** Do recorte à leitura pronta. Os três caminhos entram aqui e saem conferidos. */
import type { Indicacao } from '@/nucleo/tipos';
import { conferir, encaixar, novasDesde, problemas, reconciliar } from './conferir';
import { encaixarLocal, proporLocal } from './local';
import { trocarArcanos } from './mesa';
import type { Entrada, Leitura, Proposta } from './modelo';

export type Escopo =
  | { tipo: 'tudo' }
  /** Refaz uma categoria. O que o mestre trouxe de outra fica onde está. */
  | { tipo: 'categoria'; arcanoId: string }
  /** Só o que chegou depois da leitura e ninguém guardou à mão. */
  | { tipo: 'novas' };

const lugares = (l: Leitura, arcanoId: string) => {
  const a = l.arcanos[arcanoId];
  return new Set(a ? [...a.grupos.flatMap((g) => g.membros), ...a.aConferir] : []);
};
export function novasSoltas(l: Leitura, indicacoes: Indicacao[]): Indicacao[] {
  const soltas = new Set(Object.values(l.arcanos).flatMap((a) => a.aConferir));
  return novasDesde(l, indicacoes).filter((i) => soltas.has(i.id));
}

/** O que vai ser lido, no formato que o pedido espera. */
export function recortar(escopo: Escopo, tudo: Entrada, leitura: Leitura | null): Entrada {
  if (escopo.tipo === 'tudo' || !leitura) return tudo;
  if (escopo.tipo === 'novas') return { ...tudo, indicacoes: novasSoltas(leitura, tudo.indicacoes), contexto: tudo.indicacoes };
  const la = lugares(leitura, escopo.arcanoId);
  return { ...tudo, indicacoes: tudo.indicacoes.filter((i) => i.arcanoId === escopo.arcanoId && la.has(i.id)) };
}

export type Dados = Pick<Leitura, 'id' | 'fonte' | 'em'> & { modelo?: string };

export function compor(escopo: Escopo, proposta: Proposta, tudo: Entrada, leitura: Leitura | null, dados: Dados): Leitura {
  const quais = recortar(escopo, tudo, leitura).indicacoes;
  let saida: Leitura;
  if (escopo.tipo === 'tudo' || !leitura) saida = conferir(proposta, tudo.indicacoes, dados);
  else if (escopo.tipo === 'novas') saida = encaixar(leitura, proposta, quais, tudo.indicacoes);
  else saida = trocarArcanos(leitura, conferir(proposta, quais, dados), [escopo.arcanoId]);
  return garantir(saida, tudo.indicacoes);
}

export function comporLocal(escopo: Escopo, tudo: Entrada, leitura: Leitura | null, dados: Dados): Leitura {
  const recorte = recortar(escopo, tudo, leitura);
  if (escopo.tipo === 'novas' && leitura) return garantir(encaixarLocal(leitura, tudo, recorte.indicacoes), tudo.indicacoes);
  return compor(escopo, proporLocal(recorte), tudo, leitura, dados);
}

/** Última porta antes da tela e do banco. */
export function garantir(l: Leitura, indicacoes: Indicacao[]): Leitura {
  if (!problemas(l, indicacoes).length) return l;
  const consertada = reconciliar(l, indicacoes);
  const resta = problemas(consertada, indicacoes);
  if (resta.length) throw new Error(`A leitura ficou inconsistente e não foi guardada. ${resta[0]}`);
  return consertada;
}
