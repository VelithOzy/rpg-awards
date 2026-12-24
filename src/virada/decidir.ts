/** O que fazer com a pessoa quando a hora está para virar ou acabou de virar. Só a decisão, sem React nem relógio. */
import type { NomeDeSala } from '@/casca/rotas';
import type { Fase } from '@/nucleo/tipos';
import { CHEGADA, PRELUDIO } from './roteiro';

export interface Situacao {
  para: Fase;
  sala: NomeDeSala;
  visivel: boolean;
  /** Há texto que ainda não foi enviado. */
  escrevendo: boolean;
  /** Está na carta com um voto escolhido e sem lacre: os últimos segundos são dela. */
  porSelar: boolean;
  /** Na sala da cerimônia, o mestre já passou da antessala. */
  showComecou: boolean;
}

/** Os dez segundos finais: palco inteiro, só o número pequeno, ou nada. */
export function naContagem(s: Situacao): 'virada' | 'discreta' | 'nada' {
  if (s.sala === 'mestre' || s.sala === 'portal' || s.sala === 'nenhuma') return 'nada';
  // Ali a cena é do mestre; só a aurora cabe, e só antes de a cortina abrir.
  if (s.sala === 'cerimonia') return s.para === 'cerimonia' && !s.showComecou ? (s.visivel ? 'virada' : 'nada') : 'nada';
  if (s.escrevendo || s.porSelar) return 'discreta';
  return s.visivel ? 'virada' : 'nada';
}

/** A fase trocou com a pessoa no site. `esperar`: a aba está escondida, e a virada fica para quando ela voltar. */
export function naTroca(s: Situacao): 'virada' | 'texto' | 'chamado' | 'nada' | 'esperar' {
  // Quem já foi ao salão pelos créditos não precisa ser chamado para lá.
  if (s.sala === 'mestre' || (s.sala === 'salao' && s.para === 'encerrado')) return 'nada';
  if (s.sala === 'cerimonia' && s.para !== 'cerimonia') return 'chamado';
  if (s.sala === 'cerimonia' && s.showComecou) return 'nada';
  if (s.escrevendo) return 'texto';
  return s.visivel ? 'virada' : 'esperar';
}

/** Quem voltou logo ainda vê a virada inteira, com a contagem; depois disso, só a chegada. */
const LOGO = 10 * 60_000;
export const preludioDaVolta = (haQuanto: number) => (haQuanto < LOGO ? PRELUDIO : CHEGADA);

/** Esconder a aba antes de o título aparecer é perder a virada: ela recomeça na volta. */
export const perdeu = (t: number, titulo: number) => t < titulo;
