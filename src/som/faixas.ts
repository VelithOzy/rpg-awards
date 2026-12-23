import type { Ambiente } from './contrato';

/**
 * Músicas do mestre. Ponha o arquivo em `public/musica/` e escreva o nome dele aqui;
 * ele toca no lugar da música gerada, em laço e com fusão. O que não estiver na lista
 * continua gerado. Passo a passo em `public/musica/LEIAME.md`.
 *
 *   crepusculo: 'taverna.mp3',
 */
export const FAIXAS: Partial<Record<Exclude<Ambiente, 'silencio'>, string>> = {};
