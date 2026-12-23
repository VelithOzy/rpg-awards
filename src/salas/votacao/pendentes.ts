import type { Arcano, Indicado, Voto } from '@/nucleo/tipos';

/** O voto só vale enquanto a carta escolhida continuar na mesa. */
export const votoVale = (voto: Voto | undefined, indicados: Indicado[] | undefined) => !!voto && !!indicados?.some((i) => i.id === voto.indicadoId);

/** Categorias com cartas na mesa e sem voto meu, a partir da seguinte a `depoisDe`, dando a volta no dragão. */
export function pendentes(arcanos: Arcano[], indicados: Record<string, Indicado[]>, votos: Record<string, Voto>, depoisDe: string): Arcano[] {
  const i = arcanos.findIndex((a) => a.id === depoisDe);
  return [...arcanos.slice(i + 1), ...arcanos.slice(0, Math.max(0, i))].filter((a) => a.id !== depoisDe && !!indicados[a.id]?.length && !votoVale(votos[a.id], indicados[a.id]));
}

const CHAVE = 'rpga:leitura:vistas';
export function mesasVistas(): string[] {
  try {
    return JSON.parse(sessionStorage.getItem(CHAVE) ?? '[]') as string[];
  } catch {
    return [];
  }
}
export function marcarVista(arcanoId: string) {
  const v = mesasVistas();
  if (!v.includes(arcanoId)) sessionStorage.setItem(CHAVE, JSON.stringify([...v, arcanoId]));
}
