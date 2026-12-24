import type { Roteiro } from '@/virada/roteiro';
import { criarSorteio, semear, type Sorteio } from '../musica/sorteio';
import { classe, type Modo } from '../musica/teoria';
import type { Receita } from '../sintese/oficina';
import type { NomeDaVoz } from './orquestra';

/** Altura escrita: dó central é C4. */
const LETRAS: Record<string, number> = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
export function altura(nome: string): number {
  const m = /^([A-G])([#b]?)(-?\d)$/.exec(nome);
  if (!m) throw new Error(`nota ilegível: ${nome}`);
  return 12 * (Number(m[3]) + 1) + LETRAS[m[1]!]! + (m[2] === '#' ? 1 : m[2] === 'b' ? -1 : 0);
}
const raizDe = (letra: string) => classe(altura(`${letra}4`));

const QUALIDADES: Record<string, readonly number[]> = {
  '': [0, 4, 7], m: [0, 3, 7], 5: [0, 7], 6: [0, 4, 7, 9], m6: [0, 3, 7, 9], 7: [0, 4, 7, 10], m7: [0, 3, 7, 10], maj7: [0, 4, 7, 11],
  add9: [0, 2, 4, 7], madd9: [0, 2, 3, 7], 9: [0, 2, 4, 7, 10], m9: [0, 2, 3, 7, 10], maj9: [0, 2, 4, 7, 11], 69: [0, 2, 4, 7, 9], m11: [0, 2, 3, 5, 7, 10],
  sus2: [0, 2, 7], sus4: [0, 5, 7], '7sus4': [0, 5, 7, 10], '9sus4': [0, 2, 5, 7, 10], '7b9': [0, 1, 4, 7, 10], '7b9sus4': [0, 1, 5, 7, 10],
  m7b5: [0, 3, 6, 10], dim7: [0, 3, 6, 9], mmaj7: [0, 3, 7, 11], 13: [0, 2, 4, 7, 9, 10],
};
/** Classes de altura de um símbolo de acorde: "Gm7", "A7/C#", "D9sus4". */
export function classesDaCifra(cifra: string): number[] {
  const m = /^([A-G][#b]?)([^/]*)(?:\/([A-G][#b]?))?$/.exec(cifra);
  const q = m && QUALIDADES[m[2]!];
  if (!m || !q) throw new Error(`cifra ilegível: ${cifra}`);
  const r = raizDe(m[1]!);
  return [...new Set([...q.map((d) => (r + d) % 12), ...(m[3] ? [raizDe(m[3])] : [])])];
}

/** Ponto de uma curva de dinâmica: fração da nota e quanto da intensidade dela. */
export type Curva = readonly (readonly [fracao: number, quanto: number])[];

export interface Expressao {
  /** Dinâmica por dentro da nota. Sem ela, reta. */
  curva?: Curva;
  ataque?: number;
  solta?: number;
  lado?: number;
  /** Portamento: vem desta altura em `desliza` segundos. */
  de?: number;
  desliza?: number;
  /** Caminho inteiro de afinação, em semitons a partir da nota: [fração, semitons]. */
  trilha?: Curva;
  /** Trinado com a nota tantos semitons acima. */
  trilo?: number;
  /** Cromatismo ou dissonância de propósito: o verificador deixa passar. */
  fora?: boolean;
  /** Dobra de outra voz: celular vive sem ela. */
  dobra?: boolean;
  /** Pertence ao trecho seguinte, mesmo começando antes do corte. */
  atravessa?: boolean;
  /** Multiplica o envio para a sala: longe é quase só sala. */
  longe?: number;
}
export interface Nota extends Expressao {
  voz: NomeDaVoz;
  n: number;
  /** Segundos a partir da troca de fase. */
  em: number;
  dur: number;
  v: number;
  /** Mesma voz de um coral ou de uma melodia: é entre elas que um salto se ouve. */
  fio?: number;
}
type NomeDoRuido = Extract<Receita, { feitio: 'foley' }>['nome'];
export interface Ruido {
  som: NomeDoRuido;
  em: number;
  v: number;
  ritmo?: number;
  lado?: number;
  sala?: number;
  corte?: number;
  dur?: number;
  variante?: number;
  atravessa?: boolean;
}
/** Acaba um trecho da peça: o que soava se cala em `queda` segundos e a sala dele sobra só `sobra`. */
export interface Corte {
  em: number;
  queda: number;
  sobra: number;
}
export interface Trecho {
  em: number;
  cifra: string;
  /** Empréstimo: a escala destas notas de passagem não é a da hora. */
  modo?: Modo;
}
export interface Peca {
  r: Roteiro;
  notas: Nota[];
  ruidos: Ruido[];
  cortes: Corte[];
  harmonia: Trecho[];
  /** Segundos de reverberação da sala desta peça. */
  sala: number;
  /** Acerto de volume: as sete soam com o mesmo peso no site. */
  nivel: number;
  /** Quantas vozes já foram escritas. */
  fios?: number;
}

/** Imprecisão humana, em segundos. Nas marcas do roteiro, nenhuma: ali a imagem espera. */
const MAO = 0.009;
const PERTO = 1e-4;

/** Quem escreve a peça. As posições são em batidas a partir da troca; `segundos()` dá a mesma pauta em segundos. */
export class Pauta {
  private s: Sorteio;
  private exatas: number[];
  private constructor(readonly peca: Peca, private b: number, s?: Sorteio) {
    this.s = s ?? criarSorteio(semear(`${peca.r.ato}:${peca.r.hora}`));
    this.exatas = peca.r.marcas.flatMap((m) => (m.ate == null ? [m.em] : [m.em, m.ate]));
  }
  static nova(r: Roteiro): Pauta {
    return new Pauta({ r, notas: [], ruidos: [], cortes: [], harmonia: [], sala: 4.6, nivel: 1 }, r.batida);
  }
  segundos(): Pauta {
    return new Pauta(this.peca, 1, this.s);
  }
  /** Posição, em batidas, da marca `i` daquele tipo. */
  marca(tipo: Roteiro['marcas'][number]['tipo'], i = 0): number {
    return this.peca.r.marcas.filter((m) => m.tipo === tipo)[i]!.em / this.b;
  }

  private fio() {
    return (this.peca.fios = (this.peca.fios ?? 0) + 1);
  }

  /** "0 Gm | 4 Ebmaj7/G | 6 Bb~eolio": a harmonia escrita, contra a qual tudo é conferido. Depois do til, o modo emprestado. */
  harmonia(texto: string) {
    for (const t of texto.split('|')) {
      const [em, escrita] = t.trim().split(/\s+/) as [string, string];
      const [cifra, modo] = escrita.split('~') as [string, Modo?];
      classesDaCifra(cifra);
      this.peca.harmonia.push({ em: Number(em) * this.b, cifra, ...(modo && { modo }) });
    }
  }

  /** Uma nota ou um acorde: 'G3' ou 'G3 Bb3 D4'. */
  toca(voz: NomeDaVoz, notas: string | number, em: number, dur: number, v: number, e: Expressao & { fio?: number } = {}) {
    const alturas = typeof notas === 'number' ? [notas] : notas.split(/\s+/).map(altura);
    const t = em * this.b;
    const exata = this.exatas.some((x) => Math.abs(x - t) < PERTO);
    alturas.forEach((n, i) => {
      const lado = e.lado ?? (alturas.length > 1 ? ((i / (alturas.length - 1)) * 2 - 1) * 0.3 : 0);
      this.peca.notas.push({
        ...e, voz, n, lado, em: exata ? t : t + this.s.sino() * MAO, dur: dur * this.b, v: v * (1 + this.s.sino() * 0.04),
      });
    });
  }

  /**
   * Melodia: "G4:1 A4:.5 Bb4 -:1". A duração vale até a próxima mudar; `*` depois da nota marca cromatismo de propósito.
   * `v` pode ser um par: do começo ao fim da frase. `liga` estica cada nota sobre a seguinte.
   */
  linha(voz: NomeDaVoz, texto: string, em: number, v: number | readonly [number, number], e: Expressao & { liga?: number } = {}) {
    const itens = texto.trim().split(/\s+/);
    const { liga = 0.04, ...exp } = e;
    let dur = 1;
    let t = em;
    const fio = this.fio();
    itens.forEach((x, i) => {
      const [nome, d] = x.split(':') as [string, string?];
      if (d) dur = Number(d);
      const forca = typeof v === 'number' ? v : v[0] + ((v[1] - v[0]) * i) / Math.max(1, itens.length - 1);
      const fora = nome.endsWith('*');
      if (nome !== '-') this.toca(voz, fora ? nome.slice(0, -1) : nome, t, dur + liga / this.b, forca, fora ? { ...exp, fio, fora } : { ...exp, fio });
      t += dur;
    });
  }

  /**
   * Coral a várias vozes: cada linha é [batida, 'D4 G4 Bb4', dinâmica]. A voz que repete a nota não a ataca de novo: segura,
   * e a dinâmica das linhas vira o desenho dela por dentro.
   */
  coral(voz: NomeDaVoz, linhas: readonly (readonly [number, string, number])[], fim: number, e: Expressao = {}) {
    const alturas = linhas.map(([, n]) => (n ? n.split(/\s+/).map(altura) : []));
    const vozes = Math.max(...alturas.map((a) => a.length));
    for (let i = 0; i < vozes; i++) {
      const fio = this.fio();
      for (let l = 0; l < linhas.length; l++) {
        const n = alturas[l]![i];
        if (n == null) continue;
        let ate = l;
        while (ate + 1 < linhas.length && alturas[ate + 1]![i] === n) ate++;
        const em = linhas[l]![0];
        const acaba = linhas[ate + 1]?.[0] ?? fim;
        const v = Math.max(...linhas.slice(l, ate + 1).map((x) => x[2]), 0.01);
        const curva: [number, number][] = linhas.slice(l, ate + 1).map((x) => [(x[0] - em) / (acaba - em), x[2] / v]);
        const depois = linhas[ate + 1]?.[2] ?? linhas[ate]![2];
        curva.push([1, Math.min(1, depois / v)]);
        this.toca(voz, n, em, acaba - em, v, { curva, lado: vozes > 1 ? ((i / (vozes - 1)) * 2 - 1) * 0.35 : 0, fio, ...e });
        l = ate;
      }
    }
  }

  ruido(som: NomeDoRuido, em: number, v: number, o: Omit<Ruido, 'som' | 'em' | 'v'> = {}) {
    this.peca.ruidos.push({ ...o, som, em: em * this.b, v, dur: o.dur == null ? undefined : o.dur * this.b });
  }
  cortar(em: number, queda: number, sobra: number) {
    this.peca.cortes.push({ em: em * this.b, queda, sobra });
  }
  /** Rufo: golpes que se adensam de `passo[0]` a `passo[1]` segundos. */
  rufo(voz: NomeDaVoz, nota: string, em: number, ate: number, v: readonly [number, number], passo: readonly [number, number] = [0.085, 0.062], e: Expressao = {}) {
    const [a, z] = [em * this.b, ate * this.b];
    for (let t = a, i = 0; t < z; i++) {
      const u = (t - a) / (z - a);
      // Duas baquetas: a esquerda é sempre um pouco mais fraca.
      this.toca(voz, nota, t / this.b, 0.12 / this.b, (v[0] + (v[1] - v[0]) * u ** 1.6) * (i % 2 ? 0.86 : 1), { lado: i % 2 ? 0.12 : -0.05, ...e });
      t += passo[0] + (passo[1] - passo[0]) * u;
    }
  }
}
