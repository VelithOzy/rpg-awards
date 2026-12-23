import { gravar, ler } from '@/casca/guardado';
import { votoInteiro } from '@/nucleo/dados';
import type { Arcano, Indicado, Voto } from '@/nucleo/tipos';

/** Categorias com cartas na mesa e sem voto inteiro meu, a partir da seguinte a `depoisDe`, dando a volta no dragão. */
export function pendentes(arcanos: Arcano[], indicados: Record<string, Indicado[]>, votos: Record<string, Voto>, depoisDe: string): Arcano[] {
  const i = arcanos.findIndex((a) => a.id === depoisDe);
  return [...arcanos.slice(i + 1), ...arcanos.slice(0, Math.max(0, i))].filter((a) => a.id !== depoisDe && !!indicados[a.id]?.length && !votoInteiro(votos[a.id], indicados[a.id]!));
}

const CHAVE = 'rpga:leitura:vistas';
export function mesasVistas(): string[] {
  try {
    return JSON.parse(ler(CHAVE, 'aba') ?? '[]') as string[];
  } catch {
    return [];
  }
}
export function marcarVista(arcanoId: string) {
  const v = mesasVistas();
  if (!v.includes(arcanoId)) gravar(CHAVE, JSON.stringify([...v, arcanoId]), 'aba');
}
