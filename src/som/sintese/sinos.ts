import type { Sorteio } from '../musica/sorteio';
import { type Amostra, aparar, criar, modal, nivelar, type Parcial, ruidoFiltrado, semContinua, somar, TAU } from './base';

/** Para o que não tem agudos: metade da memória e do trabalho. */
const TAXA_BAIXA = 24000;

const fechar = (canais: Float32Array<ArrayBuffer>[], taxa: number, volume: number, entra = 0.001): Amostra => {
  for (const c of canais) aparar(c, taxa, entra, 0.25);
  nivelar(canais, taxa, volume);
  return { canais, taxa };
};

/** Cada parcial em dobro, com um fio de diferença: o batimento é o que faz o sino respirar. */
const dobrar = (lista: Parcial[], s: Sorteio, cents: number): Parcial[] =>
  lista.flatMap((p) => {
    const d = 2 ** ((cents * (0.6 + 0.8 * s())) / 1200);
    return [{ ...p, amp: p.amp * 0.6, fase: s() * TAU }, { ...p, hz: p.hz * d, amp: p.amp * 0.45, fase: s() * TAU }];
  });

export const SINOS = {
  /** Taça de vidro tocada de leve. */
  vidro(hz: number, taxaDoAparelho: number, s: Sorteio): Amostra {
    // Nada aqui passa de 9 kHz: taxa menor, um terço a menos de memória.
    const taxa = Math.min(32000, taxaDoAparelho);
    const t = Math.max(1.6, 5.2 * (880 / hz) ** 0.4);
    const p: Parcial[] = [
      { hz, amp: 1, t60: t, entra: 0.003 }, { hz: hz * 2.002, amp: 0.16, t60: t * 0.6, entra: 0.002 },
      { hz: hz * 2.76, amp: 0.24, t60: t * 0.34 }, { hz: hz * 5.4, amp: 0.09, t60: t * 0.14 }, { hz: hz * 8.9, amp: 0.03, t60: t * 0.06 },
    ].filter((q) => q.hz < 9000);
    const seg = Math.min(5.5, t);
    return fechar([modal(dobrar(p, s, 2.2), seg, taxa), modal(dobrar(p, s, 2.2), seg, taxa)], taxa, 0.11, 0.002);
  },
  /** Celesta por modulação de frequência: ataque de estrela, cauda pura. */
  celesta(hz: number, taxaDoAparelho: number, s: Sorteio): Amostra {
    const taxa = Math.min(32000, taxaDoAparelho);
    const t60 = Math.max(1.2, 3.2 * (880 / hz) ** 0.4);
    const x = criar(Math.min(3.6, t60 * 1.05), taxa);
    const k = 6.908 / t60;
    const indice = Math.min(1.7, 2600 / hz);
    const f1 = s() * TAU;
    for (let i = 0; i < x.length; i++) {
      const t = i / taxa;
      const m1 = indice * Math.exp(-t * 9) * Math.sin(TAU * hz * 3.0 * t + f1);
      const m2 = 0.35 * Math.exp(-t * 2.2) * Math.sin(TAU * hz * 1.0007 * t);
      x[i] = Math.exp(-t * k) * (Math.sin(TAU * hz * t + m1 + m2) + 0.18 * Math.exp(-t * 3) * Math.sin(TAU * hz * 4.02 * t));
    }
    // Modular pela própria frequência empurra a onda para um lado; isto a recentra.
    semContinua(x, taxa);
    return fechar([x], taxa, 0.11, 0.002);
  },
  /** Sino grande e distante. A terça foi trocada por uma quarta para servir a acordes maiores e menores. */
  sino(hz: number, _taxa: number, s: Sorteio): Amostra {
    const taxa = TAXA_BAIXA;
    const t = Math.max(3, 7 * (220 / hz) ** 0.35);
    const p: Parcial[] = [
      { hz: hz * 0.5, amp: 0.5, t60: t * 1.2, entra: 0.03 }, { hz, amp: 1, t60: t, entra: 0.006 }, { hz: hz * 1.5, amp: 0.28, t60: t * 0.6 },
      { hz: hz * 2, amp: 0.7, t60: t * 0.65 }, { hz: hz * 2.67, amp: 0.22, t60: t * 0.35 }, { hz: hz * 3.01, amp: 0.3, t60: t * 0.3 },
      { hz: hz * 4.1, amp: 0.2, t60: t * 0.2 }, { hz: hz * 5.43, amp: 0.13, t60: t * 0.12 }, { hz: hz * 6.8, amp: 0.07, t60: t * 0.08 },
    ];
    const seg = Math.min(7, t);
    return fechar([modal(dobrar(p, s, 3), seg, taxa), modal(dobrar(p, s, 3), seg, taxa)], taxa, 0.11, 0.003);
  },
  /** Metais: os harmônicos altos chegam depois, e é isso que soa como sopro humano. */
  metal(hz: number, _taxa: number, s: Sorteio): Amostra {
    const taxa = TAXA_BAIXA;
    const seg = 5;
    const lados = [0, 1].map(() => {
      const x = criar(seg, taxa);
      for (let v = 0; v < 2; v++) {
        const desafino = 2 ** ((s.sino() * 5) / 1200);
        const vib = 4.6 + s() * 0.8;
        const fv = s() * TAU;
        let fase = s() * TAU;
        const nh = Math.min(12, Math.floor(4600 / hz));
        const amps = Array.from({ length: nh }, (_, i) => {
          const f = hz * (i + 1);
          return (i + 1) ** -0.6 * (0.5 + 1 / (1 + ((f - 700) / 450) ** 2)) / (1 + (f / 2300) ** 3);
        });
        // Senos múltiplos e curvas de entrada por recorrência: vinte vezes mais rápido que calcular cada um.
        const falta = amps.map(() => 1);
        const cai = amps.map((_, n) => Math.exp(-1 / ((0.022 + 0.012 * n) * taxa)));
        for (let i = 0; i < x.length; i++) {
          const t = i / taxa;
          const prof = 0.0022 * Math.min(1, Math.max(0, t - 0.5) * 1.5);
          fase += (TAU * hz * desafino * (1 + prof * Math.sin(TAU * vib * t + fv) - 0.012 * Math.exp(-t / 0.03))) / taxa;
          const corpoT = 0.78 + 0.22 * Math.exp(-t / 0.5);
          let y = 0;
          const dobro = 2 * Math.cos(fase);
          let anterior = 0;
          let seno = Math.sin(fase);
          for (let n = 0; n < nh; n++) {
            y += amps[n]! * (1 - falta[n]!) * seno;
            falta[n]! *= cai[n]!;
            const proximo = dobro * seno - anterior;
            anterior = seno;
            seno = proximo;
          }
          x[i]! += y * corpoT;
        }
      }
      return x;
    });
    return fechar(lados, taxa, 0.11, 0.004);
  },
  timpano(hz: number, taxa: number, s: Sorteio): Amostra {
    const p: Parcial[] = [
      { hz, amp: 1, t60: 2.4, entra: 0.004 }, { hz: hz * 1.5, amp: 0.6, t60: 1.7, entra: 0.003 }, { hz: hz * 1.99, amp: 0.42, t60: 1.2 },
      { hz: hz * 2.44, amp: 0.25, t60: 0.9 }, { hz: hz * 2.9, amp: 0.16, t60: 0.6 }, { hz: hz * 0.86, amp: 0.4, t60: 0.35 },
    ];
    const x = modal(p.map((q) => ({ ...q, fase: s() * 0.6 })), 2.6, taxa);
    somar(x, ruidoFiltrado(0.16, taxa, s, (t) => ({ corte: 620, ganho: 1.1 * Math.exp(-t / 0.024), q: 0.8 }), 'baixa'));
    return fechar([x], taxa, 0.13, 0.002);
  },
  /** Batida grave e redonda, com harmônicos médios para existir em caixas pequenas. */
  pulso(hz: number, taxa: number, s: Sorteio): Amostra {
    const x = criar(0.9, taxa);
    let fase = 0;
    for (let i = 0; i < x.length; i++) {
      const t = i / taxa;
      fase += (TAU * hz * (1 + 0.9 * Math.exp(-t / 0.022))) / taxa;
      const y = Math.sin(fase) * Math.exp(-t / 0.17) * (1 - Math.exp(-t / 0.004));
      x[i] = Math.tanh(y * 1.9) + 0.16 * Math.sin(fase * 2.01) * Math.exp(-t / 0.08);
    }
    somar(x, ruidoFiltrado(0.06, taxa, s, (t) => ({ corte: 380, ganho: 0.5 * Math.exp(-t / 0.012), q: 0.7 }), 'baixa'));
    return fechar([x], taxa, 0.16, 0.003);
  },
};
