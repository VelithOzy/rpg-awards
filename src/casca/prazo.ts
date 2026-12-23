import { armazem } from '@/nucleo/armazem';
import type { Config } from '@/nucleo/tipos';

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

/** Uma frase sobre o momento do evento, para quem ainda está na porta. */
export function fraseDaFase({ fase, prazos }: Pick<Config, 'fase' | 'prazos'>): string {
  const ate = (ms?: number) => (ms && ms > agora() ? ` até ${dataLonga(ms)}` : '');
  switch (fase) {
    case 'vespera': return 'As indicações abrem em breve.';
    case 'indicacoes': return `Indicações abertas${ate(prazos?.indicacoes)}.`;
    case 'votacao': return `Votação aberta${ate(prazos?.votacao)}.`;
    case 'apuracao': return prazos?.cerimonia && prazos.cerimonia > agora() ? `Votos selados. A cerimônia é em ${dataLonga(prazos.cerimonia)}.` : 'Votos selados. Falta a cerimônia.';
    case 'cerimonia': return 'A cerimônia está aberta agora.';
    case 'encerrado': return 'Os vencedores esperam no salão.';
  }
}
