/**
 * Só para testes: 148 indicações bagunçadas de propósito, com 22 categorias genéricas.
 * Congeladas em JSON para que mudar categorias ou a demonstração não mexa no que o Oráculo prova.
 */
import type { Entrada } from './modelo';
import semente from './semente.json';

export const entradaDaSemente = (): Entrada => structuredClone(semente) as unknown as Entrada;
export const buscar = (e: Entrada, trecho: string) => e.indicacoes.find((i) => i.texto.includes(trecho))!.id;
