import type { Sorteio } from '../musica/sorteio';
import { type Amostra, aparar, corpo, modal, nivelar, type Parcial, ruidoFiltrado, somar, TAU } from './base';
import { pincar } from './pincados';

/** Nada aqui passa de 10 kHz, e um canal basta: quem abre o estéreo é a sala. */
const TAXA = 32000;

const fechar = (x: Float32Array<ArrayBuffer>, taxa: number, entra: number): Amostra => {
  aparar(x, taxa, entra, 0.25);
  nivelar([x], taxa, 0.11);
  return { canais: [x], taxa };
};
const soltas = (lista: Parcial[], s: Sorteio) => lista.map((p) => ({ ...p, fase: s() * TAU }));
const CAIXA_PEQUENA = [[620, 7, 0.5], [1180, 6, 0.35], [2300, 5, 0.18]] as const;
const ARMACAO = [[260, 6, 0.4], [610, 7, 0.3], [1500, 5, 0.2]] as const;

/** As vozes das estrelas do mapa: pequenas, agudas, feitas para uma mão que passa. */
export const ESTELARES = {
  /** Caixa de música: um dente de aço, o estalo do cilindro soltando-o e a caixinha em volta. */
  caixinha(hz: number, taxaDoAparelho: number, s: Sorteio): Amostra {
    const taxa = Math.min(TAXA, taxaDoAparelho);
    const t = Math.max(1.1, 2.9 * (880 / hz) ** 0.35);
    const x = modal(soltas([
      { hz, amp: 1, t60: t, entra: 0.001 }, { hz: hz * 1.0012, amp: 0.35, t60: t * 0.8, entra: 0.001 },
      { hz: hz * 3.01, amp: 0.1, t60: t * 0.3 }, { hz: hz * 6.27, amp: 0.2, t60: 0.22 }, { hz: hz * 9.1, amp: 0.05, t60: 0.09 },
    ].filter((p) => p.hz < 10000), s), Math.min(3.2, t), taxa);
    somar(x, ruidoFiltrado(0.03, taxa, s, (u) => ({ corte: 3400, ganho: 0.5 * Math.exp(-u / 0.004), q: 1.4 })), 0.5);
    corpo(x, taxa, CAIXA_PEQUENA, 0.85);
    return fechar(x, taxa, 0.001);
  },
  /** Harmônico de harpa: a palma encosta no meio da corda e sobra só a oitava, redonda, com um sopro de dedo. */
  harmonico(hz: number, taxaDoAparelho: number, s: Sorteio): Amostra {
    const taxa = Math.min(TAXA, taxaDoAparelho);
    const t = Math.max(1.5, 3.8 * (660 / hz) ** 0.4);
    const x = modal(soltas([
      { hz, amp: 1, t60: t, entra: 0.004 }, { hz: hz * 1.0009, amp: 0.4, t60: t * 1.15, entra: 0.006 },
      { hz: hz * 2.001, amp: 0.3, t60: t * 0.5, entra: 0.003 }, { hz: hz * 3.004, amp: 0.14, t60: t * 0.3 }, { hz: hz * 4.01, amp: 0.06, t60: t * 0.18 },
      // A corda inteira ainda se ouve lá embaixo, quase nada.
      { hz: hz * 0.5, amp: 0.07, t60: t * 0.5, entra: 0.01 },
    ], s), Math.min(4, t), taxa);
    somar(x, ruidoFiltrado(0.05, taxa, s, (u) => ({ corte: 1500, ganho: 0.4 * Math.exp(-u / 0.009), q: 0.9 })), 0.35);
    return fechar(x, taxa, 0.002);
  },
  /** Sininho de mão: as parciais altas cintilam e somem, a fundamental canta. */
  sininho(hz: number, taxaDoAparelho: number, s: Sorteio): Amostra {
    const taxa = Math.min(TAXA, taxaDoAparelho);
    const t = Math.max(1.8, 4.6 * (660 / hz) ** 0.4);
    const x = modal(soltas([
      { hz, amp: 1, t60: t, entra: 0.003 }, { hz: hz * 1.0016, amp: 0.6, t60: t * 0.9, entra: 0.003 },
      { hz: hz * 2, amp: 0.24, t60: t * 0.55 }, { hz: hz * 3, amp: 0.15, t60: t * 0.4 }, { hz: hz * 3.004, amp: 0.09, t60: t * 0.36 },
      { hz: hz * 5.02, amp: 0.1, t60: t * 0.16 }, { hz: hz * 8.05, amp: 0.05, t60: t * 0.08 },
    ].filter((p) => p.hz < 10000), s), Math.min(4.2, t), taxa);
    return fechar(x, taxa, 0.002);
  },
  /** As linhas do dragão: saltério de arame, duas cordas por nota, puxadas perto da ponta. */
  lira(hz: number, taxaDoAparelho: number, s: Sorteio): Amostra {
    const taxa = Math.min(TAXA, taxaDoAparelho);
    const t60 = Math.max(0.8, 2.6 * (330 / hz) ** 0.45);
    const seg = Math.min(2.6, t60);
    const x = pincar(hz * 1.0007, { brilho: 0.72, t60, posicao: 0.13, caixa: ARMACAO }, seg, taxa, s);
    const par = pincar(hz * 0.9993, { brilho: 0.66, t60: t60 * 0.9, posicao: 0.16, caixa: ARMACAO }, seg, taxa, s);
    aparar(par, taxa);
    somar(x, par, 0.7, Math.floor(taxa * 0.003));
    return fechar(x, taxa, 0.0012);
  },
};
