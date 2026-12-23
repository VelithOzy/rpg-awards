/** O placar como conta pura: quanto veio de primeiras, quanto de segundas, e quando cada escolha cai na barra. */
import { emPontos } from '@/nucleo/dados';
import { type Indicado, PONTOS, type Revelado } from '@/nucleo/tipos';
import { CONTAGEM } from './poses';

type Numeros = Record<string, number>;

/**
 * O que as segundas escolhas fizeram com o resultado. 'viraram': alguém fora da ponta tinha mais primeiras
 * que todos os que estão nela. 'desempataram': havia empate em primeiras e elas deixaram um só na frente.
 */
export type Efeito = 'viraram' | 'desempataram';
export function efeitoDasSegundas(placar: Numeros, primeiras: Numeros | undefined): Efeito | null {
  if (!primeiras) return null;
  const ids = Object.keys(placar);
  const maior = Math.max(0, ...ids.map((id) => placar[id]!));
  if (!maior) return null;
  const naPonta = ids.filter((id) => placar[id] === maior);
  const de = (id: string) => primeiras[id] ?? 0;
  const mais = Math.max(...ids.map(de));
  // Ninguém teve primeira escolha: zero a zero não é empate que as segundas desfaçam.
  if (!mais) return null;
  if (naPonta.every((id) => de(id) < mais)) return 'viraram';
  return naPonta.length === 1 && ids.filter((id) => de(id) === mais).length > 1 ? 'desempataram' : null;
}
export const FRASE_DO_EFEITO: Record<Efeito, string> = {
  viraram: 'As segundas escolhas viraram o resultado',
  desempataram: 'As segundas escolhas desempataram',
};

export interface Linha {
  indicado: Indicado; venceu: boolean; pontos: number;
  /** Quantas escolhas de cada tipo. Sem o detalhe gravado, `null`: só se sabe o total. */
  escolhas: { primeiras: number; segundas: number } | null;
  /** Posição na contagem das primeiras e na final, a partir de 0. */
  antes: number; lugar: number;
}
export interface Placar {
  linhas: Linha[];
  /** Pontos de quem mais somou: o tamanho da barra cheia. */
  maior: number;
  /** Dá para contar em duas etapas. */
  emPartes: boolean;
  efeito: Efeito | null;
  /** Os pontos empataram e só parte dos empatados venceu: alguém decidiu. */
  decidido: boolean;
}

export function montarPlacar(indicados: Indicado[], { placar = {}, primeiras, vencedores }: Pick<Revelado, 'placar' | 'primeiras' | 'vencedores'>): Placar {
  const lista = indicados.filter((i) => i.id in placar);
  const pontos = (i: Indicado) => placar[i.id] ?? 0;
  const prim = (i: Indicado) => primeiras?.[i.id] ?? 0;
  const seg = (i: Indicado) => (pontos(i) - prim(i) * PONTOS.primeira) / PONTOS.segunda;
  // Uma conta que não fecha é dado antigo ou mexido à mão: melhor a barra inteira que um trecho errado.
  const emPartes = !!primeiras && lista.every((i) => Number.isInteger(prim(i)) && Number.isInteger(seg(i)) && seg(i) >= 0);
  const venceu = (i: Indicado) => !!vencedores[i.id];
  const desempate = (a: Indicado, b: Indicado) => Number(venceu(b)) - Number(venceu(a)) || a.ordem - b.ordem;
  const final = [...lista].sort((a, b) => pontos(b) - pontos(a) || desempate(a, b));
  const antes = emPartes ? [...lista].sort((a, b) => prim(b) - prim(a) || a.ordem - b.ordem) : final;
  const maior = Math.max(0, ...lista.map(pontos));
  const naPonta = lista.filter((i) => maior > 0 && pontos(i) === maior);
  return {
    linhas: final.map((i, lugar) => ({
      indicado: i, venceu: venceu(i), pontos: pontos(i), escolhas: emPartes ? { primeiras: prim(i), segundas: seg(i) } : null, antes: antes.indexOf(i), lugar,
    })),
    maior: maior || 1, emPartes, efeito: emPartes ? efeitoDasSegundas(placar, primeiras) : null,
    decidido: naPonta.length > 1 && !naPonta.every(venceu),
  };
}

// ---------- a contagem na cerimônia ----------
const ABRE_LINHAS = 0.9;
const PAUSA = 0.9;
/** Tudo em segundos desde o começo da revelação. */
export interface Tempos {
  /** Quando cai a k-ésima escolha de cada tipo, contando de 0. Todas as linhas andam juntas. */
  primeira: (k: number) => number; segunda: (k: number) => number;
  /** Começo da etapa das segundas. */
  segundas: number;
  /** As linhas tomam o lugar final e a frase aparece. */
  troca: number; fim: number;
}
/** Passo largo com poucos votos e curto com muitos: a conta nunca passa de uns sete segundos. */
export function temposDaContagem({ linhas, emPartes }: Placar): Tempos {
  const max = (f: (l: Linha) => number) => Math.max(0, ...linhas.map(f));
  const [np, ns] = [max((l) => l.escolhas?.primeiras ?? 1), max((l) => l.escolhas?.segundas ?? 0)];
  const [pp, ps] = [Math.min(0.34, 1.9 / np), Math.min(0.42, 2.1 / Math.max(1, ns))];
  const inicio = CONTAGEM + ABRE_LINHAS;
  const segundas = inicio + np * pp + (emPartes && ns ? PAUSA : 0);
  const troca = segundas + ns * ps + 0.6;
  return { primeira: (k) => inicio + k * pp, segunda: (k) => segundas + 0.25 + k * ps, segundas, troca: troca + 0.25, fim: troca + 1.4 };
}
/** Pontos já à vista num instante. */
export function pontosEm(l: Linha, t: number, tempos: Tempos): number {
  if (!l.escolhas) return t >= tempos.primeira(0) ? l.pontos : 0;
  const cairam = (n: number, quando: (k: number) => number) => { let k = 0; while (k < n && quando(k) <= t) k++; return k; };
  return cairam(l.escolhas.primeiras, tempos.primeira) * PONTOS.primeira + cairam(l.escolhas.segundas, tempos.segunda) * PONTOS.segunda;
}

/** Tudo de uma linha em palavras, para quem ouve a tela. */
export function emPalavras({ indicado, pontos, escolhas }: Pick<Linha, 'indicado' | 'pontos' | 'escolhas'>): string {
  const soma = `${indicado.nome}: ${emPontos(pontos)}`;
  return escolhas ? `${soma}, com ${plural(escolhas.primeiras, 'primeira', 'primeiras')} e ${plural(escolhas.segundas, 'segunda', 'segundas')}` : soma;
}
const plural = (n: number, um: string, varios: string) => `${n} ${n === 1 ? um : varios}`;
