import { armazem } from '@/nucleo/armazem';
import type { Fase } from '@/nucleo/tipos';

const DIA = 86_400_000;
export const dataLonga = (ms: number) => new Date(ms).toLocaleDateString('pt-BR', { day: 'numeric', month: 'long' }).replace(/^1 de/, '1º de');
export const agora = () => armazem().agora();

export type EstadoDoPrazo =
  | { tipo: 'sem' }
  /** Falta tempo: só a data, sem pressa. */
  | { tipo: 'calmo'; data: string }
  /** Últimos três dias: vale contar. */
  | { tipo: 'perto'; ate: number }
  /** A data passou e o mestre ainda não fechou. */
  | { tipo: 'vencido' };

export function estadoDoPrazo(ate: number | undefined, hoje = agora()): EstadoDoPrazo {
  if (!ate) return { tipo: 'sem' };
  if (ate <= hoje) return { tipo: 'vencido' };
  return ate - hoje <= 3 * DIA ? { tipo: 'perto', ate } : { tipo: 'calmo', data: dataLonga(ate) };
}

/** Uma frase sobre o momento do evento, para quem ainda está na porta. O relógio vem logo abaixo (Vigilia). */
export const FRASE_DA_FASE: Record<Fase, string> = {
  vespera: 'As indicações ainda não abriram.',
  indicacoes: 'As indicações estão abertas.',
  montagem: 'As indicações fecharam. O mestre está montando a votação.',
  votacao: 'A votação está aberta.',
  apuracao: 'Os votos estão selados. Falta a cerimônia.',
  cerimonia: 'A cerimônia está aberta agora.',
  encerrado: 'Os vencedores esperam no salão.',
};
