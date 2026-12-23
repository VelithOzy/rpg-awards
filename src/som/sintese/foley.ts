import type { Sorteio } from '../musica/sorteio';
import { type Amostra, aparar, criar, eficaz, modal, nivelar, type Parcial, ruidoFiltrado, semContinua, somar, TAU } from './base';

const fechar = (canais: Float32Array<ArrayBuffer>[], taxa: number, volume: number, janela = 0.05, sai = 0.03): Amostra => {
  for (const c of canais) {
    semContinua(c, taxa, 30);
    aparar(c, taxa, 0.002, sai);
  }
  nivelar(canais, taxa, volume, janela);
  return { canais, taxa };
};
const morro = (t: number, centro: number, largura: number) => Math.exp(-(((t - centro) / largura) ** 2));
const golpe = (t: number, em: number, queda: number) => (t < em ? 0 : (1 - Math.exp(-(t - em) / 0.0012)) * Math.exp(-(t - em) / queda));

/** Ruído curto e macio de papel batendo em papel. */
function estalar(x: Float32Array, taxa: number, s: Sorteio, em: number, ganho: number, corte: number, queda: number) {
  const b = ruidoFiltrado(queda * 7 + 0.004, taxa, s, (t) => ({ corte: corte * (0.6 + 0.4 * Math.exp(-t / queda)), ganho: golpe(t, 0, queda), q: 0.7 }));
  somar(x, b, ganho, Math.floor(em * taxa));
}

export const FOLEY = {
  /** Madeira seca com uma ponta de vidro: o som de encostar numa moldura. */
  madeira(taxa: number, s: Sorteio): Amostra {
    const f = 410 * s.entre(0.95, 1.05);
    const p: Parcial[] = [
      { hz: f, amp: 1, t60: 0.11 }, { hz: f * 2.42, amp: 0.5, t60: 0.07 }, { hz: f * 4.1, amp: 0.22, t60: 0.04 }, { hz: f * 0.5, amp: 0.5, t60: 0.09 },
    ];
    const x = modal(p.map((q) => ({ ...q, fase: s() * 0.4 })), 0.16, taxa);
    estalar(x, taxa, s, 0, 0.35, 2200, 0.004);
    return fechar([x], taxa, 0.12, 0.03);
  },
  /** Carta virando: o ar por baixo dela e o estalo do dorso na mesa. */
  virar(taxa: number, s: Sorteio): Amostra {
    const bate = s.entre(0.13, 0.16);
    const x = ruidoFiltrado(0.32, taxa, s, (t) => ({
      corte: 700 + 2300 * morro(t, bate * 0.8, 0.07), ganho: 0.55 * morro(t, bate * 0.72, 0.05), q: 0.9,
    }));
    estalar(x, taxa, s, bate, 0.9, 2500, 0.007);
    estalar(x, taxa, s, bate + s.entre(0.012, 0.022), 0.4, 1700, 0.012);
    somar(x, modal([{ hz: 165, amp: 0.3, t60: 0.09 }, { hz: 290, amp: 0.16, t60: 0.06 }], 0.12, taxa), 1, Math.floor(bate * taxa));
    return fechar([x], taxa, 0.12);
  },
  /** Carta deslizando do maço e pousando no feltro. */
  distribuir(taxa: number, s: Sorteio): Amostra {
    const bate = s.entre(0.085, 0.11);
    const x = ruidoFiltrado(0.3, taxa, s, (t) => ({ corte: 2600 - 1300 * Math.min(1, t / bate), ganho: t < bate ? 0.4 * (t / bate) ** 1.5 : 0.4 * Math.exp(-(t - bate) / 0.012), q: 0.8 }));
    estalar(x, taxa, s, bate, 0.65, 1500, 0.01);
    somar(x, modal([{ hz: 128 * s.entre(0.94, 1.06), amp: 0.55, t60: 0.12 }, { hz: 240, amp: 0.2, t60: 0.07 }], 0.16, taxa), 1, Math.floor(bate * taxa));
    return fechar([x], taxa, 0.12);
  },
  /** Um corte em cascata: as folhas aceleram, o maço se junta e bate na mesa. */
  embaralhar(taxa: number, s: Sorteio): Amostra {
    const x = criar(0.86, taxa);
    let t = 0.02;
    const n = 24;
    for (let i = 0; i < n; i++) {
      const u = i / n;
      estalar(x, taxa, s, t, (0.3 + 0.5 * Math.sin(Math.PI * u)) * s.entre(0.7, 1.1), 1900 + 900 * u, 0.005);
      t += (0.026 - 0.013 * Math.sin(Math.PI * u)) * s.entre(0.8, 1.2);
    }
    const ponte = ruidoFiltrado(0.18, taxa, s, (k) => ({ corte: 900 + 1700 * (k / 0.18), ganho: 0.4 * morro(k, 0.09, 0.05), q: 0.9 }));
    somar(x, ponte, 0.8, Math.floor((t + 0.01) * taxa));
    const junta = Math.min(0.72, t + 0.16);
    estalar(x, taxa, s, junta, 0.75, 1300, 0.01);
    somar(x, modal([{ hz: 150, amp: 0.4, t60: 0.1 }], 0.13, taxa), 1, Math.floor(junta * taxa));
    return fechar([x], taxa, 0.11);
  },
  /** Três sílabas sem voz, perto do ouvido. */
  sussurro(taxa: number, s: Sorteio): Amostra {
    const lados = [0, 1].map(() => criar(0.85, taxa));
    let em = 0.02;
    for (const [dur, f1, f2, forca] of [[0.17, 1500, 3100, 0.8], [0.14, 900, 2100, 1], [0.32, 1250, 2700, 0.8]] as const) {
      const d = dur * s.entre(0.9, 1.15);
      for (const [f, g] of [[f1, 1], [f2, 0.42], [420, 0.25]] as const) {
        const b = ruidoFiltrado(d, taxa, s, (t) => ({ corte: f * (1.12 - 0.22 * (t / d)), ganho: g * forca * Math.sin(Math.PI * Math.min(1, t / d)) ** 1.4, q: 2.6 }));
        somar(lados[0]!, b, 1, Math.floor(em * taxa));
        somar(lados[1]!, b, 0.72, Math.floor((em + 0.0004) * taxa));
      }
      em += d * 0.92;
    }
    return fechar(lados, taxa, 0.1, 0.1, 0.05);
  },
  /** Cera quente: chiado que aumenta e bolhas que estouram cada vez mais perto. */
  chama(taxaDoAparelho: number, s: Sorteio): Amostra {
    const taxa = Math.min(32000, taxaDoAparelho);
    const seg = 4;
    const lados = [0, 1].map(() => {
      const x = ruidoFiltrado(seg, taxa, s, (t) => ({
        corte: 900 + 900 * Math.min(1, t / 1.1), ganho: 0.1 * Math.min(1, t / 1.1) ** 1.5 * (0.8 + 0.2 * Math.sin(t * 23 + 3 * Math.sin(t * 7))), q: 0.7,
      }));
      let t = 0.1;
      while (t < seg - 0.1) {
        const forca = Math.min(1, t / 1.1);
        estalar(x, taxa, s, t, (0.12 + 0.3 * forca) * s.entre(0.3, 1), s.entre(1200, 2900), s.entre(0.002, 0.006));
        t += s.entre(0.03, 0.17 - 0.08 * forca);
      }
      return x;
    });
    return fechar(lados, taxa, 0.09, 0.3, 0.3);
  },
  /** O lacre: peso, cera que cede e o metal que desgruda. */
  carimbo(taxa: number, s: Sorteio): Amostra {
    const x = modal(
      [{ hz: 74, amp: 1, t60: 0.34, entra: 0.002 }, { hz: 118, amp: 0.7, t60: 0.22 }, { hz: 212, amp: 0.42, t60: 0.12 }, { hz: 390, amp: 0.2, t60: 0.07 }],
      0.7, taxa,
    );
    estalar(x, taxa, s, 0, 0.5, 900, 0.016);
    const cede = ruidoFiltrado(0.42, taxa, s, (t) => ({
      corte: 420 + 500 * morro(t, 0.12, 0.08) + 160 * Math.sin(t * 90), ganho: 0.75 * morro(t, 0.13, 0.09) * (0.6 + 0.4 * Math.sin(t * 130) ** 2), q: 2.2,
    }));
    somar(x, cede, 0.8, Math.floor(0.03 * taxa));
    estalar(x, taxa, s, s.entre(0.4, 0.44), 0.22, 1900, 0.006);
    return fechar([x], taxa, 0.16, 0.08, 0.1);
  },
  /** Vento de viagem: passa por você e some. */
  sopro(taxa: number, s: Sorteio): Amostra {
    const lados = [0, 0.09].map((atraso) =>
      ruidoFiltrado(1.9, taxa, s, (t) => {
        const u = t - atraso;
        return { corte: 220 + 1500 * morro(u, 0.68, 0.36), ganho: morro(u, 0.7, u < 0.7 ? 0.36 : 0.48), q: 1.1 };
      }),
    );
    return fechar(lados, taxa, 0.1, 0.3, 0.2);
  },
  /** Tum e tá, com médios suficientes para o celular. */
  batida(taxa: number, s: Sorteio): Amostra {
    const x = criar(0.75, taxa);
    for (const [em, f0, g] of [[0, 52, 1], [s.entre(0.255, 0.275), 63, 0.66]] as const) {
      const n = Math.floor(em * taxa);
      let fase = 0;
      for (let i = 0; i + n < x.length && i < taxa * 0.4; i++) {
        const t = i / taxa;
        fase += (TAU * f0 * (1 + 0.75 * Math.exp(-t / 0.028))) / taxa;
        const env = (1 - Math.exp(-t / 0.006)) * Math.exp(-t / 0.085);
        x[n + i]! += g * (Math.tanh(2.2 * Math.sin(fase) * env) + (0.42 * Math.sin(fase * 3) + 0.26 * Math.sin(fase * 5)) * env ** 2);
      }
      somar(x, ruidoFiltrado(0.07, taxa, s, (t) => ({ corte: 260, ganho: golpe(t, 0, 0.018), q: 0.8 }), 'baixa'), 0.6 * g, n);
    }
    return fechar([x], taxa, 0.2, 0.1, 0.06);
  },
  /** Gongo: o golpe é escuro e o brilho floresce depois. */
  gongo(_taxa: number, s: Sorteio): Amostra {
    const taxa = 24000;
    const f0 = 73.4;
    const razoes = [1, 1.52, 2.0, 2.41, 2.98, 3.47, 4.06, 4.62, 5.3, 6.1, 6.85, 7.7, 8.6, 9.8, 11.1, 12.7, 14.4, 16.3, 18.6, 21.2, 24.3, 27.9];
    // As fases graves são comuns aos dois lados: num celular, que soma tudo em mono, o golpe não se anula.
    const fases = razoes.map(() => s() * TAU);
    const lados = [0, 1].map(() => {
      const p = razoes.flatMap((r, i): Parcial[] => {
        const hz = f0 * r * (1 + (i < 9 ? 0.0004 : 0.004) * s.sino());
        const amp = 1.1 * (i + 1) ** -0.42;
        const t60 = 8 / (1 + 0.1 * i);
        const entra = i < 3 ? 0.012 : 0.03 + 0.024 * i;
        return [{ hz, amp, t60, entra, fase: i < 9 ? fases[i]! : s() * TAU }, { hz: hz * (1 + 0.0035 * s()), amp: amp * 0.7, t60: t60 * 0.8, entra: entra * 1.4, fase: s() * TAU }];
      });
      // O enxame agudo do metal: chega por último e é o primeiro a ir.
      for (let k = 0; k < 22; k++) p.push({ hz: s.entre(1900, 5600), amp: 0.1, t60: s.entre(1.4, 3.4), entra: s.entre(0.25, 0.6), fase: s() * TAU });
      const x = modal(p, 7.5, taxa);
      somar(x, ruidoFiltrado(0.12, taxa, s, (t) => ({ corte: 420, ganho: 2 * golpe(t, 0, 0.022), q: 0.7 }), 'baixa'));
      return x;
    });
    return fechar(lados, taxa, 0.16, 0.4, 0.8);
  },
  /** O impacto da revelação: um chão que cai e o ar que abre. */
  impacto(taxa: number, s: Sorteio): Amostra {
    const seg = 3.2;
    const x = criar(seg, taxa);
    let fase = 0;
    for (let i = 0; i < x.length; i++) {
      const t = i / taxa;
      fase += (TAU * (36.7 + 78 * Math.exp(-t / 0.06))) / taxa;
      x[i] = Math.tanh(2.1 * Math.sin(fase) * Math.exp(-t / 0.55)) * (1 - Math.exp(-t / 0.003)) + 0.22 * Math.sin(fase * 2) * Math.exp(-t / 0.4);
    }
    const lados = [0, 1].map(() => {
      const y = new Float32Array(x);
      somar(y, ruidoFiltrado(seg, taxa, s, (t) => ({ corte: 380 + 2600 * Math.exp(-t / 0.16), ganho: 0.75 * golpe(t, 0, 0.1) + 0.12 * Math.exp(-t / 0.8), q: 0.6 }), 'baixa'), 0.8);
      return y;
    });
    return fechar(lados, taxa, 0.2, 0.2, 0.5);
  },
  /** Prato com baquetas macias: cresce e se desfaz. Escuro de propósito. */
  prato(taxa: number, s: Sorteio): Amostra {
    const seg = 4;
    const lados = [0, 1].map(() => {
      const x = ruidoFiltrado(seg, taxa, s, (t) => ({
        corte: 1500 + 2700 * morro(t, 1.15, 0.6), ganho: t < 1.15 ? (t / 1.15) ** 2.6 : Math.exp(-(t - 1.15) / 0.75), q: 0.55,
      }));
      const p: Parcial[] = Array.from({ length: 26 }, () => ({ hz: s.entre(900, 5200), amp: 0.02, t60: s.entre(1.6, 3.6), entra: 0.9, fase: s() * TAU }));
      somar(x, modal(p, seg, taxa), 0.7);
      return x;
    });
    return fechar(lados, taxa, 0.1, 0.3, 0.8);
  },
  /** Laço de ruído rosado para o vento da hora do lobo. O filtro que respira fica no motor. */
  vento(taxa: number, s: Sorteio): Amostra {
    const seg = 7;
    const emenda = Math.floor(taxa * 1.2);
    const lados = [0, 1].map(() => {
      const n = Math.floor(seg * taxa);
      const bruto = new Float32Array(n + emenda);
      let b0 = 0, b1 = 0, b2 = 0;
      for (let i = 0; i < bruto.length; i++) {
        const w = s() * 2 - 1;
        b0 = 0.99765 * b0 + w * 0.099046;
        b1 = 0.963 * b1 + w * 0.2965164;
        b2 = 0.57 * b2 + w * 1.0526913;
        bruto[i] = b0 + b1 + b2 + w * 0.1848;
      }
      const x = bruto.slice(0, n);
      for (let i = 0; i < emenda; i++) {
        const u = (i / emenda) * (Math.PI / 2);
        x[i] = bruto[i]! * Math.sin(u) + bruto[n + i]! * Math.cos(u);
      }
      return x;
    });
    const g = 0.1 / eficaz(lados);
    for (const c of lados) for (let i = 0; i < c.length; i++) c[i]! *= g;
    return { canais: lados, taxa, laco: true };
  },
} satisfies Record<string, (taxa: number, s: Sorteio) => Amostra>;

/**
 * Sala imaginária: ruído que perde os agudos enquanto morre. A energia total é 1,
 * então o volume molhado acompanha o seco sem surpresa.
 */
export function impulso(segundos: number, escuro: number, taxa: number, s: Sorteio): Amostra {
  const canais = [0, 1].map(() => {
    const x = criar(segundos, taxa);
    const pre = Math.floor(0.014 * taxa);
    let a = 0;
    let b = 0;
    for (let i = pre; i < x.length; i++) {
      const t = (i - pre) / taxa;
      const corte = 500 + escuro * Math.exp(-t / (segundos * 0.22));
      const k = 1 - Math.exp((-TAU * corte) / taxa);
      a += k * ((s() * 2 - 1) - a);
      b += k * (a - b);
      // O corte mais baixo tira energia; a raiz devolve para a queda continuar exponencial.
      x[i] = (b / Math.sqrt(k)) * (1 - Math.exp(-t / 0.028)) * 10 ** ((-3 * t) / segundos);
    }
    semContinua(x, taxa, 110);
    semContinua(x, taxa, 70);
    aparar(x, taxa, 0.001, 0.3);
    return x;
  });
  let soma = 0;
  for (const c of canais) for (let i = 0; i < c.length; i++) soma += c[i]! ** 2;
  const g = 1 / Math.sqrt(soma / 2);
  for (const c of canais) for (let i = 0; i < c.length; i++) c[i]! *= g;
  return { canais, taxa };
}
