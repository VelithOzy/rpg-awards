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

/**
 * Fibra que cede: o papel faz ruído em estalidos de um milésimo, muitos fracos e poucos fortes, cada um numa altura.
 * É isso, e não o chiado, que o ouvido reconhece como papel.
 */
function fibras(x: Float32Array, taxa: number, s: Sorteio, de: number, ate: number, quantas: number, forca: (u: number) => number, [grave, agudo]: readonly [number, number]) {
  for (let k = 0; k < quantas; k++) {
    const u = s();
    const amp = forca(u) * 0.13 * (0.12 + s()) ** -1.15;
    const f = Math.min(taxa * 0.42, grave * (agudo / grave) ** s());
    const queda = s.entre(0.0002, 0.0011) * taxa;
    const w = (TAU * f) / taxa;
    const fase = s() * TAU;
    const em = Math.floor((de + (ate - de) * u) * taxa);
    for (let i = 0; i < queda * 6 && em + i < x.length; i++) x[em + i]! += amp * Math.min(1, i / 4) * Math.exp(-i / queda) * Math.sin(w * i + fase);
  }
}

/** Papel que raspa nunca é um chiado liso: agarra e solta, cada grão com a sua força. `grao` em segundos. */
function raspar(segundos: number, taxa: number, s: Sorteio, grao: number, forma: (t: number) => { corte: number; ganho: number; q?: number }) {
  const x = ruidoFiltrado(segundos, taxa, s, forma);
  let [de, para, falta, dura] = [s(), s(), 0, 1];
  for (let i = 0; i < x.length; i++) {
    if (falta-- <= 0) {
      [de, para] = [para, 0.12 + 1.2 * s() ** 2];
      falta = dura = Math.ceil(grao * s.entre(0.35, 1.65) * taxa);
    }
    x[i]! *= para + (de - para) * (falta / dura);
  }
  return x;
}

/** Em que instante de cada som a carta chega, em segundos. Quem põe nota em cima acerta por aqui. */
export const BATE = { virar: 0.14, virarLento: 0.27, estalo: 0.035, distribuir: 0.1, pousar: 0.025, sopro: 0.9 } as const;
/** O papel não tem nada de que se sinta falta acima de 16 kHz: um terço a menos de memória em mais do dobro de variantes. */
const TAXA_PAPEL = 32000;

export const FOLEY = {
  /** Madeira seca com uma ponta de vidro: o som de encostar numa moldura. */
  madeira(taxa: number, s: Sorteio): Amostra {
    const f = s.entre(330, 500);
    const oca = s();
    const p: Parcial[] = [
      { hz: f, amp: 1, t60: s.entre(0.08, 0.12) }, { hz: f * s.entre(2.3, 2.6), amp: 0.2 + 0.3 * oca, t60: 0.06 }, { hz: f * 4.1, amp: 0.12, t60: 0.035 }, { hz: f * 0.5, amp: 0.7 - 0.3 * oca, t60: 0.1 },
    ];
    const x = modal(p.map((q) => ({ ...q, fase: s() * 0.4, entra: 0.0012 })), 0.16, taxa);
    estalar(x, taxa, s, 0, 0.22, s.entre(1500, 2400), 0.004);
    return fechar([x], taxa, 0.12, 0.03);
  },
  /** Carta virando no ar: o dedo solta a borda, a fibra canta mais alto conforme ela acelera, e o dorso bate. */
  virar(_taxa: number, s: Sorteio): Amostra {
    const taxa = TAXA_PAPEL;
    const bate = BATE.virar + s.entre(-0.008, 0.008);
    const [pressa, corpo, brilho] = [s(), s(), s()];
    const largo = 0.075 - 0.045 * pressa;
    const teto = 2100 + 3000 * brilho;
    const x = raspar(0.34, taxa, s, 0.006 + 0.006 * s(), (t) => ({
      corte: 750 + teto * Math.min(1, t / bate) ** 2 * (t < bate ? 1 : Math.exp(-(t - bate) / 0.03)), ganho: 0.42 * morro(t, bate * 0.86, largo) + 0.09 * morro(t, bate + 0.06, 0.035), q: 1.5,
    }));
    // Às vezes a borda se anuncia antes de a face passar.
    if (s.chance(0.55)) {
      const solta = Math.max(0.012, bate - s.entre(0.085, 0.12));
      estalar(x, taxa, s, solta, 0.25 + 0.2 * pressa, 3300, 0.0022);
      fibras(x, taxa, s, solta, solta + 0.02, 5, () => 0.6, [2200, 7000]);
    }
    fibras(x, taxa, s, Math.max(0.01, bate - largo * 1.7), bate, 16 + s.inteiro(0, 22), (u) => 0.4 + 0.6 * u, [1500, 7800]);
    estalar(x, taxa, s, bate, 0.95 + 0.5 * pressa, 2700 + 1700 * brilho, 0.0034);
    estalar(x, taxa, s, bate + 0.001, 0.75, 1300, 0.0085);
    // A folha assenta: uma ponta depois da outra.
    if (s.chance(0.7)) estalar(x, taxa, s, bate + s.entre(0.016, 0.042), s.entre(0.2, 0.55), 2100, 0.005);
    fibras(x, taxa, s, bate + 0.01, bate + 0.12, s.inteiro(3, 11), (u) => 0.55 * (1 - u), [1300, 5200]);
    somar(x, modal([{ hz: s.entre(140, 185), amp: 0.14 + 0.3 * corpo, t60: 0.09, entra: 0.001 }, { hz: s.entre(270, 420), amp: 0.2, t60: 0.05 }, { hz: s.entre(760, 1050), amp: 0.13, t60: 0.035 }], 0.14, taxa), 1, Math.floor(bate * taxa));
    return fechar([x], taxa, 0.12);
  },
  /** A mesma carta sem pressa: dobra, sussurra inteira e se deita. */
  virarLento(_taxa: number, s: Sorteio): Amostra {
    const taxa = TAXA_PAPEL;
    const bate = BATE.virarLento + s.entre(-0.01, 0.01);
    const [meio, brilho] = [s.entre(0.5, 0.78), s()];
    const x = raspar(0.62, taxa, s, 0.013 + 0.008 * s(), (t) => ({
      corte: 600 + (1500 + 1500 * brilho) * Math.min(1, t / bate) ** 1.6 * (t < bate ? 1 : Math.exp(-(t - bate) / 0.05)),
      ganho: 0.4 * morro(t, bate * meio, t < bate * meio ? 0.1 : 0.08) + 0.08 * morro(t, bate + 0.08, 0.05), q: 1.4,
    }));
    fibras(x, taxa, s, 0.03, bate, 34 + s.inteiro(0, 40), (u) => 0.3 + 0.7 * Math.sin(Math.PI * u), [1100, 6400]);
    estalar(x, taxa, s, bate, 0.6, 2300, 0.0045);
    estalar(x, taxa, s, bate + 0.002, 0.7, 950, 0.012);
    estalar(x, taxa, s, bate + s.entre(0.03, 0.06), s.entre(0.12, 0.34), 1800, 0.007);
    fibras(x, taxa, s, bate, bate + 0.2, 10, (u) => 0.5 * (1 - u), [1100, 4300]);
    somar(x, modal([{ hz: s.entre(120, 150), amp: 0.5, t60: 0.13, entra: 0.0015 }, { hz: s.entre(240, 330), amp: 0.22, t60: 0.07 }], 0.2, taxa), 1, Math.floor(bate * taxa));
    return fechar([x], taxa, 0.12, 0.05, 0.06);
  },
  /** Virada num estalo: a carta arqueia e escapa do dedo. */
  estalo(_taxa: number, s: Sorteio): Amostra {
    const taxa = TAXA_PAPEL;
    const bate = BATE.estalo;
    const cauda = s.entre(0.014, 0.034);
    const x = raspar(0.2, taxa, s, 0.004, (t) => ({ corte: 1700 + 2900 * morro(t, bate, 0.028), ganho: 0.22 * morro(t, bate * 0.85, 0.014) + 0.2 * (t > bate ? Math.exp(-(t - bate) / cauda) : 0), q: 1 }));
    const mola = s.entre(560, 980);
    estalar(x, taxa, s, bate, 1.1, s.entre(2600, 4300), 0.0024);
    // O cartão arqueado é uma lâmina: devolve um "tac" com altura.
    somar(x, modal([{ hz: mola, amp: 0.36, t60: s.entre(0.03, 0.055), entra: 0.0006 }, { hz: mola * 2.65, amp: 0.22, t60: 0.026, entra: 0.0005 }, { hz: 190, amp: 0.2, t60: 0.06, entra: 0.001 }], 0.09, taxa), 1, Math.floor(bate * taxa));
    fibras(x, taxa, s, bate, bate + s.entre(0.05, 0.11), s.inteiro(8, 20), (u) => 0.75 * (1 - u), [1900, 7600]);
    return fechar([x], taxa, 0.105);
  },
  /** Carta que sai do maço, desliza e para no feltro: o atrito desce com a velocidade e o pano engole o golpe. */
  distribuir(_taxa: number, s: Sorteio): Amostra {
    const taxa = TAXA_PAPEL;
    const bate = BATE.distribuir + s.entre(-0.006, 0.006);
    const [longe, peso, seda] = [s(), s(), s()];
    const freia = 0.012 + 0.06 * longe * longe;
    const x = raspar(0.34, taxa, s, 0.005 + 0.007 * seda, (t) => ({
      corte: 3300 - 900 * seda - 1700 * Math.min(1, t / (bate + freia)), ganho: 0.34 * (t < bate ? Math.min(1, t / (0.02 + 0.05 * longe)) * (1 - 0.35 * (t / bate)) : 0.65 * Math.exp(-(t - bate) / (freia * 0.6))), q: 1.2,
    }));
    // A folha de cima se solta da de baixo.
    estalar(x, taxa, s, 0.006, 0.2 + 0.3 * s(), 3000, 0.0025);
    fibras(x, taxa, s, 0.004, 0.06, s.inteiro(6, 16), (u) => 0.8 * (1 - u), [1700, 6800]);
    estalar(x, taxa, s, bate, 0.45 + 0.35 * peso, 1200, 0.009);
    somar(x, modal([{ hz: s.entre(96, 138), amp: 0.32 + 0.4 * peso, t60: 0.1, entra: 0.002 }, { hz: s.entre(210, 270), amp: 0.2, t60: 0.055 }], 0.16, taxa), 1, Math.floor(bate * taxa));
    return fechar([x], taxa, 0.12);
  },
  /** Carta que cai de chapa: o ar escapa por baixo e ela encosta de uma vez. */
  pousar(_taxa: number, s: Sorteio): Amostra {
    const taxa = TAXA_PAPEL;
    const bate = BATE.pousar;
    const ar = s.entre(0.016, 0.05);
    const x = raspar(0.24, taxa, s, 0.005, (t) => ({ corte: 800 + 900 * morro(t, bate, 0.02), ganho: 0.3 * morro(t, bate * 0.9, 0.012) + 0.2 * (t > bate ? Math.exp(-(t - bate) / ar) : 0), q: 0.9 }));
    estalar(x, taxa, s, bate, 0.7, s.entre(1500, 2700), 0.006);
    if (s.chance(0.6)) estalar(x, taxa, s, bate + s.entre(0.022, 0.05), s.entre(0.16, 0.36), 2200, 0.005);
    fibras(x, taxa, s, bate, bate + 0.08, 7, (u) => 0.6 * (1 - u), [1500, 6000]);
    somar(x, modal([{ hz: s.entre(112, 150), amp: 0.42, t60: 0.11, entra: 0.0015 }, { hz: s.entre(230, 300), amp: 0.24, t60: 0.07 }, { hz: s.entre(460, 600), amp: 0.12, t60: 0.04 }], 0.18, taxa), 1, Math.floor(bate * taxa));
    return fechar([x], taxa, 0.12);
  },
  /** Um corte em cascata: as folhas aceleram, o maço faz ponte, se junta e bate na mesa. */
  embaralhar(_taxa: number, s: Sorteio): Amostra {
    const taxa = TAXA_PAPEL;
    const x = criar(0.95, taxa);
    const n = s.inteiro(20, 28);
    const largo = 0.6 / n;
    let t = 0.02;
    for (let i = 0; i < n; i++) {
      const u = i / n;
      const forca = (0.22 + 0.4 * Math.sin(Math.PI * u)) * s.entre(0.6, 1.15);
      estalar(x, taxa, s, t, forca, 2100 + 1500 * u, 0.0036);
      estalar(x, taxa, s, t + 0.001, forca * 0.4, 900, 0.006);
      t += largo * (1.15 - 0.6 * Math.sin(Math.PI * u)) * s.entre(0.72, 1.28);
    }
    const ponte = raspar(0.22, taxa, s, 0.006, (k) => ({ corte: 800 + 2200 * (k / 0.22), ganho: 0.3 * morro(k, 0.11, 0.055), q: 1.2 }));
    fibras(ponte, taxa, s, 0.02, 0.2, 40, (u) => 0.3 + 0.5 * u, [1500, 6500]);
    somar(x, ponte, 0.8, Math.floor((t + 0.005) * taxa));
    const junta = Math.min(0.8, t + s.entre(0.17, 0.21));
    for (const [em, g] of [[0, 0.5], [s.entre(0.05, 0.075), 0.26]] as const) {
      estalar(x, taxa, s, junta + em, g, 1250, 0.009);
      somar(x, modal([{ hz: s.entre(140, 165), amp: g * 0.6, t60: 0.09 }], 0.1, taxa), 1, Math.floor((junta + em) * taxa));
    }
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
  /** Vento de viagem: passa por você e some. O ponto mais perto é `BATE.sopro`. */
  sopro(_taxa: number, s: Sorteio): Amostra {
    const taxa = 16000;
    const [fundo, alto, rajada] = [s.entre(170, 230), s.entre(620, 1000), s.entre(1.5, 2.6)];
    const lados = [0, s.entre(0.05, 0.12)].map((atraso) =>
      ruidoFiltrado(2.3, taxa, s, (t) => {
        const u = t - atraso;
        return { corte: fundo + alto * morro(u, BATE.sopro - 0.04, 0.42), ganho: morro(u, BATE.sopro, u < BATE.sopro ? 0.42 : 0.52) * (0.88 + 0.12 * Math.sin(u * rajada * TAU)), q: 0.8 };
      }),
    );
    return fechar(lados, taxa, 0.1, 0.3, 0.3);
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
