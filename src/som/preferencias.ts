import type { Som } from './contrato';

export interface Preferencias {
  volume: Som['volume'];
  mudo: boolean;
}
const CHAVE = 'rpga:som';
export const PADRAO: Preferencias = { volume: { geral: 0.8, musica: 0.6, efeitos: 0.8 }, mudo: false };

export const limitar = (n: unknown, reserva: number) =>
  typeof n === 'number' && Number.isFinite(n) ? Math.max(0, Math.min(1, n)) : reserva;

export function lerPreferencias(): Preferencias {
  try {
    const p = JSON.parse(localStorage.getItem(CHAVE) ?? '{}') as Partial<Preferencias>;
    const v = p.volume ?? PADRAO.volume;
    return {
      volume: {
        geral: limitar(v.geral, PADRAO.volume.geral), musica: limitar(v.musica, PADRAO.volume.musica), efeitos: limitar(v.efeitos, PADRAO.volume.efeitos),
      },
      mudo: p.mudo === true,
    };
  } catch {
    return PADRAO;
  }
}
export function gravarPreferencias(p: Preferencias) {
  try {
    localStorage.setItem(CHAVE, JSON.stringify(p));
  } catch {
    // Sem armazenamento (aba privada), a escolha vale só para esta visita.
  }
}
