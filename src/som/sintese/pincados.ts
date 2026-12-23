import type { Sorteio } from '../musica/sorteio';
import { type Amostra, aparar, corpo, criar, modal, nivelar, type Parcial, ruidoFiltrado, semContinua, somar } from './base';

interface Corda {
  /** 0 abafado, 1 metálico. */
  brilho: number;
  /** Segundos para cair 60 dB na nota pedida. */
  t60: number;
  /** Onde o dedo puxa, de 0 a 0.5 do comprimento. */
  posicao: number;
  caixa: readonly (readonly [number, number, number])[];
}

/** Corda pinçada de Karplus e Strong, com atraso fracionário para ficar afinada. */
export function pincar(hz: number, c: Corda, segundos: number, taxa: number, s: Sorteio): Float32Array<ArrayBuffer> {
  const x = criar(segundos, taxa);
  const periodo = taxa / hz;
  // As perdas foram acertadas em 48 kHz; em outra taxa, o ajuste mantém o mesmo timbre.
  const d48 = 0.5 * (1 - c.brilho * 0.8);
  const d = (1 - Math.sqrt(Math.max(0, 1 - 4 * d48 * (1 - d48) * Math.min(1, (taxa / 48000) ** 2)))) / 2;
  // O filtro de perda atrasa `d` amostras; o passa-tudo completa a fração.
  const w = (2 * Math.PI) / periodo;
  const atrasoFiltro = Math.atan2(d * Math.sin(w), 1 - d + d * Math.cos(w)) / w;
  let inteiro = Math.floor(periodo - atrasoFiltro);
  let fracao = periodo - atrasoFiltro - inteiro;
  if (fracao < 0.3) {
    fracao += 1;
    inteiro -= 1;
  }
  const ap = Math.sin(((1 - fracao) * w) / 2) / Math.sin(((1 + fracao) * w) / 2);
  const perda = 10 ** (-3 / (hz * c.t60));

  // O gesto: a corda puxada em triângulo, com um pouco de unha.
  const n = inteiro;
  const linha = new Float32Array(n);
  const p = Math.max(2, Math.floor(n * c.posicao));
  let media = 0;
  for (let i = 0; i < n; i++) {
    const tri = i < p ? i / p : 1 - (i - p) / (n - p);
    linha[i] = (tri - 0.5) * 0.8 + (s() * 2 - 1) * (0.1 + 0.35 * c.brilho);
    media += linha[i]!;
  }
  media /= n;
  let ant = 0;
  const suave = 1 - (0.65 - 0.6 * c.brilho) ** (48000 / taxa);
  for (let volta = 0; volta < 2; volta++) {
    for (let i = 0; i < n; i++) {
      ant += suave * (linha[i]! - (volta ? 0 : media) - ant);
      linha[i] = ant;
    }
  }

  let k = 0;
  let xa = 0;
  let apX = 0;
  let apY = 0;
  for (let i = 0; i < x.length; i++) {
    const v = linha[k]!;
    x[i] = v;
    const f = perda * ((1 - d) * v + d * xa);
    xa = v;
    const y = ap * f + apX - ap * apY;
    apX = f;
    apY = y;
    linha[k] = y;
    if (++k === n) k = 0;
  }
  corpo(x, taxa, c.caixa, 0.75);
  semContinua(x, taxa, Math.min(60, hz * 0.4));
  return x;
}

const PINHO = [[190, 5, 0.5], [410, 6, 0.35], [820, 5, 0.22]] as const;
const ALAUDE = [[125, 6, 0.6], [235, 7, 0.55], [470, 6, 0.4], [1050, 4, 0.2]] as const;

const fechar = (x: Float32Array<ArrayBuffer>, taxa: number, volume: number, entra = 0.0015): Amostra => {
  aparar(x, taxa, entra, 0.12);
  nivelar([x], taxa, volume);
  return { canais: [x], taxa };
};
/** Agudos caem antes dos graves, como em qualquer corda. */
const queda = (hz: number, base: number) => Math.max(0.9, base * (220 / hz) ** 0.45);

/** Corda não tem quase nada acima de 12 kHz, e são dezenas delas na memória. */
const TAXA_CORDA = 32000;

export const PINCADOS = {
  harpa(hz: number, taxaDoAparelho: number, s: Sorteio): Amostra {
    const taxa = Math.min(TAXA_CORDA, taxaDoAparelho);
    const t60 = queda(hz, 5);
    return fechar(pincar(hz, { brilho: 0.42, t60, posicao: 0.38, caixa: PINHO }, Math.min(5, t60 * 0.85), taxa, s), taxa, 0.12);
  },
  alaude(hz: number, taxaDoAparelho: number, s: Sorteio): Amostra {
    const taxa = Math.min(TAXA_CORDA, taxaDoAparelho);
    const t60 = queda(hz, 3.2);
    const seg = Math.min(3.6, t60 * 0.9);
    // Curso duplo: duas cordas quase iguais, como no instrumento de verdade.
    const x = pincar(hz * 1.0008, { brilho: 0.6, t60, posicao: 0.17, caixa: ALAUDE }, seg, taxa, s);
    const par = pincar(hz * 0.9988, { brilho: 0.52, t60, posicao: 0.2, caixa: ALAUDE }, seg, taxa, s);
    aparar(par, taxa);
    somar(x, par, 0.7, Math.floor(taxa * 0.004));
    return fechar(x, taxa, 0.12);
  },
  /** Piano com feltro entre o martelo e a corda. */
  feltro(hz: number, _taxa: number, s: Sorteio): Amostra {
    const taxa = 24000;
    const base = queda(hz, 7);
    const parciais: Parcial[] = [];
    for (let n = 1; n <= 14 && hz * n < 5200; n++) {
      const f = hz * n * Math.sqrt(1 + 0.00035 * n * n);
      const amp = n ** -1.35 * Math.exp((-hz * n) / 1900) * Math.abs(Math.sin(Math.PI * n * 0.12)) * 3;
      // Decaimento em dois tempos e um batimento mínimo entre as cordas do trio.
      parciais.push({ hz: f, amp: amp * 0.72, t60: (base * 0.35) / (1 + 0.25 * n), entra: 0.004, fase: s() * 6 });
      parciais.push({ hz: f * (1 + 0.0004 * s.sino()), amp: amp * 0.3, t60: base / (1 + 0.18 * n), entra: 0.006, fase: s() * 6 });
    }
    const x = modal(parciais, Math.min(5, base * 0.8), taxa);
    const martelo = ruidoFiltrado(0.09, taxa, s, (t) => ({ corte: 420, ganho: 0.35 * Math.exp(-t / 0.014), q: 0.7 }), 'baixa');
    somar(x, martelo, 0.5);
    return fechar(x, taxa, 0.12, 0.003);
  },
};
