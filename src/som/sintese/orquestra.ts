import type { Sorteio } from '../musica/sorteio';
import { type Amostra, aparar, criar, modal, nivelar, type Parcial, ruidoFiltrado, semContinua, somar, TAU } from './base';
import type { PerfilPad } from './pad';
import { pincar } from './pincados';

/* O que a música das viradas pede e a casa não tinha: arcos com brilho, coro em "a", sino de catedral, pizzicato, prato. */

const pico = (f: number, centro: number, largura: number) => 1 / (1 + ((f - centro) / largura) ** 2);

export const PADS_DA_ORQUESTRA: Record<'arcos' | 'coroA' | 'flauta', PerfilPad> = {
  /** Naipe de arcos com o breu de verdade: harmônicos até 9 kHz, para o filtro da nota abrir e fechar. */
  arcos: {
    cents: 17, nucleo: 0.22, abertura: 0.7, ar: 0.012, teto: 10500,
    amp: (n, f) => (n ** -0.92 * (0.6 + 0.7 * pico(f, 280, 90) + 0.55 * pico(f, 480, 130) + 0.55 * pico(f, 1100, 380) + 0.6 * pico(f, 2700, 800))) / (1 + (f / 6200) ** 3),
  },
  /** A boca do coro aberta: formantes de "a". */
  coroA: {
    cents: 26, nucleo: 0.1, abertura: 0.85, ar: 0.05,
    amp: (n, f) => n ** -0.5 * (0.35 * pico(f, 320, 120) + pico(f, 690, 150) + 0.72 * pico(f, 1130, 160) + 0.3 * pico(f, 2750, 320) + 0.2 * pico(f, 3500, 420) + 0.012),
  },
  flauta: { cents: 5, nucleo: 0.6, abertura: 0.35, ar: 0.13, amp: (n) => [0, 1, 0.55, 0.3, 0.1, 0.06, 0.03, 0.012][n] ?? 0 },
};

const fechar = (canais: Float32Array<ArrayBuffer>[], taxa: number, volume: number, entra = 0.001, sai = 0.25): Amostra => {
  for (const c of canais) {
    semContinua(c, taxa, 20);
    aparar(c, taxa, entra, sai);
  }
  nivelar(canais, taxa, volume);
  return { canais, taxa };
};

/**
 * Sino de catedral com os cinco nomes que os sineiros dão às parciais: zumbido, prima, terça, quinta e nominal.
 * A terça é menor nos sinos antigos; a maior existe e é ela que serve à dominante.
 */
function catedral(hz: number, s: Sorteio, terca: number): Amostra {
  const taxa = 24000;
  const p: Parcial[] = [
    { hz: hz * 0.5, amp: 0.62, t60: 15, entra: 0.02 }, { hz: hz * 0.998, amp: 0.55, t60: 9, entra: 0.006 }, { hz: hz * terca, amp: 0.5, t60: 6.5 },
    { hz: hz * 1.5, amp: 0.16, t60: 4.5 }, { hz: hz * 2, amp: 1, t60: 6 }, { hz: hz * 2 * terca, amp: 0.2, t60: 2.6 }, { hz: hz * 3, amp: 0.42, t60: 2.4 },
    { hz: hz * 4.02, amp: 0.36, t60: 1.6 }, { hz: hz * 5.03, amp: 0.2, t60: 0.9 }, { hz: hz * 6.05, amp: 0.2, t60: 0.7 }, { hz: hz * 8.2, amp: 0.15, t60: 0.4 }, { hz: hz * 10.6, amp: 0.1, t60: 0.25 },
  ];
  const lados = [0, 1].map(() => {
    // Dois modos quase iguais por parcial: o batimento lento é a respiração do bronze.
    const dobro = p.flatMap((q): Parcial[] => [
      { ...q, amp: q.amp * 0.62, fase: s() * 0.5 }, { ...q, hz: q.hz + s.entre(0.25, 0.8), amp: q.amp * 0.38, fase: s() * TAU },
    ]);
    const x = modal(dobro, 9, taxa);
    somar(x, ruidoFiltrado(0.09, taxa, s, (t) => ({ corte: 2600, ganho: 1.3 * Math.exp(-t / 0.012), q: 1.1 })));
    somar(x, ruidoFiltrado(0.2, taxa, s, (t) => ({ corte: 300, ganho: 1.2 * Math.exp(-t / 0.03), q: 0.8 }), 'baixa'));
    return x;
  });
  return fechar(lados, taxa, 0.12, 0.001, 1.2);
}

export const SINOS_DA_ORQUESTRA = {
  catedral: (hz: number, _taxa: number, s: Sorteio) => catedral(hz, s, 1.189),
  catedralMaior: (hz: number, _taxa: number, s: Sorteio) => catedral(hz, s, 1.26),
  /** Corda de arco beliscada: madeira que responde e morre em meio segundo. */
  pizz(hz: number, taxaDoAparelho: number, s: Sorteio): Amostra {
    const taxa = Math.min(32000, taxaDoAparelho);
    const t60 = Math.min(1.5, 0.75 * (220 / hz) ** 0.35);
    const x = pincar(hz, { brilho: 0.34, t60, posicao: 0.3, caixa: [[108, 5, 0.5], [215, 7, 0.7], [430, 6, 0.5], [900, 4, 0.25]] }, t60 * 1.1, taxa, s);
    return fechar([x], taxa, 0.12, 0.0015, 0.15);
  },
};

/** Prato aberto por baquetas: enxame de modos que nasce claro e escurece. */
function prato(taxaDoAparelho: number, s: Sorteio, segundos: number): Float32Array<ArrayBuffer>[] {
  const taxa = Math.min(32000, taxaDoAparelho);
  return [0, 1].map(() => {
    const x = ruidoFiltrado(segundos, taxa, s, (t) => ({ corte: 3200 + 4200 * Math.exp(-t / 0.5), ganho: 0.8 * Math.exp(-t / 0.05) + 0.5 * Math.exp(-t / (segundos * 0.2)), q: 0.5 }));
    const p: Parcial[] = Array.from({ length: 34 }, () => {
      const f = 420 * 24 ** s();
      return { hz: f, amp: 0.045 * (900 / f) ** 0.25, t60: segundos * s.entre(0.5, 1) * (1400 / f) ** 0.3, entra: s.entre(0.001, 0.04), fase: s() * TAU };
    });
    somar(x, modal(p, segundos, taxa));
    return x;
  });
}

export const RUIDOS_DA_ORQUESTRA = {
  estouro(taxa: number, s: Sorteio): Amostra {
    return fechar(prato(taxa, s, 5), Math.min(32000, taxa), 0.1, 0.0015, 1);
  },
  /** O mesmo prato de trás para a frente: o ar que o golpe puxa antes de cair. */
  puxada(taxa: number, s: Sorteio): Amostra {
    const lados = prato(taxa, s, 2.4);
    for (const c of lados) c.reverse();
    return fechar(lados, Math.min(32000, taxa), 0.1, 0.3, 0.012);
  },
  /** Escapamento de relógio: a âncora solta um dente. As variantes são o tique e o taque. */
  escapamento(taxa: number, s: Sorteio): Amostra {
    const f = s.entre(0.92, 1.08);
    const x = modal([{ hz: 2350 * f, amp: 0.7, t60: 0.05 }, { hz: 3900 * f, amp: 0.4, t60: 0.03 }, { hz: 620 * f, amp: 0.8, t60: 0.07 }, { hz: 240, amp: 0.5, t60: 0.09 }], 0.16, taxa);
    somar(x, ruidoFiltrado(0.03, taxa, s, (t) => ({ corte: 3200, ganho: 0.8 * Math.exp(-t / 0.002), q: 0.9 })));
    // O dente seguinte encosta logo depois.
    somar(x, x.slice(0, Math.floor(0.05 * taxa)), 0.3, Math.floor(0.045 * taxa));
    return fechar([x], taxa, 0.12, 0.0005, 0.03);
  },
  /** A tampa da caixa: madeira, feltro e o trinco. */
  tampa(taxa: number, s: Sorteio): Amostra {
    const x = criar(0.5, taxa);
    somar(x, modal([{ hz: 96, amp: 1, t60: 0.22 }, { hz: 173, amp: 0.8, t60: 0.15 }, { hz: 342, amp: 0.6, t60: 0.09 }, { hz: 710, amp: 0.25, t60: 0.05 }], 0.4, taxa));
    somar(x, ruidoFiltrado(0.08, taxa, s, (t) => ({ corte: 900, ganho: 1.1 * Math.exp(-t / 0.012), q: 0.7 }), 'baixa'));
    somar(x, modal([{ hz: 1850, amp: 0.4, t60: 0.05 }, { hz: 3300, amp: 0.25, t60: 0.03 }], 0.1, taxa), 1, Math.floor(0.075 * taxa));
    return fechar([x], taxa, 0.15, 0.0005, 0.1);
  },
} satisfies Record<string, (taxa: number, s: Sorteio) => Amostra>;
