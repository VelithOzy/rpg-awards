import type { Harmonia } from '../motor/cena';
import { classesDaEstrela } from './afinacao';
import { criarSorteio, semear, type Sorteio } from './sorteio';
import { classe, classesSeguras, maisPerto, notasNaFaixa } from './teoria';

/**
 * Uma mão de cartas (ou uma fileira de estrelas) é uma frase, não uma escada: tem desenho, acento, respiro e chegada.
 * O desenho mora em graus relativos; as notas saem dele e do acorde do momento, então a frase segue a música
 * mesmo que o acorde mude no meio. Só contas: nada aqui sabe de áudio.
 */
export const GESTOS = ['sobe', 'arco', 'pergunta', 'tercas', 'pendulo', 'desce', 'vale', 'eco'] as const;
export type Gesto = (typeof GESTOS)[number];

export interface PontoDaFrase {
  /** Graus acima da base, com fração: é um desenho, quem afina é o acorde. `null` é respiro: a carta só tem papel. */
  altura: number | null;
  /** 0 a 1. */
  forca: number;
  /** Tempo forte: só nota do acorde. No fraco, também as de passagem que não brigam com ele. */
  forte: boolean;
  /** A nota leva outra uma terça ou sexta abaixo. */
  par?: boolean;
}
export interface Frase {
  gesto: Gesto;
  pontos: PontoDaFrase[];
  /** 0 a 1: escolhas que não mudam enquanto a semente for a mesma (timbre, registro). É o parentesco entre duas aberturas. */
  feitio: number;
}

/** Cartas por membro numa frase longa: mais que isto e ninguém ouve um desenho. */
const MEMBRO = 6;
/** Notas mais juntas que isto viram metralhadora: as cartas do meio ficam só com o papel. */
const VAO = 0.15;
const GRAU = 12 / 7;

/** O desenho, de 0 a 1, em `u` de 0 a 1. `i` conta dentro do membro. */
const DESENHO: Record<Gesto, (u: number, i: number) => number> = {
  sobe: (u) => u,
  arco: (u) => (u < 0.6 ? Math.sin((Math.PI / 2) * (u / 0.6)) : 1 - 0.8 * ((u - 0.6) / 0.4) ** 1.3),
  // Sobe e para em aberto; responde de um ponto mais baixo e volta para casa.
  pergunta: (u) => (u <= 0.5 ? 0.15 + 1.5 * u : 0.62 - 1.2 * (u - 0.5)),
  tercas: (u) => 0.25 + 0.55 * u + 0.12 * Math.sin(u * 7),
  pendulo: (u, i) => 0.45 + (i % 2 ? 0.5 : -0.42) * (1 - 0.45 * u),
  desce: (u) => 1 - 0.95 * u,
  vale: (u) => 0.8 - 0.8 * Math.sin(Math.PI * Math.min(1, u * 1.05)) + 0.2 * u,
  // Cada nota ganha um eco, uma oitava acima e quase nada.
  eco: (u) => 0.55 * u,
};
/** Onde a última nota pousa. Quem desce resolve em cima; quem sobe não passa do teto. */
const POUSO: Record<Gesto, number> = { sobe: 1, arco: 0.35, pergunta: 0.05, tercas: 0.7, pendulo: 0.45, desce: 1.05, vale: 1, eco: 0.8 };

/** Tamanhos iguais, com o que sobra nos primeiros. */
function repartir(n: number): number[] {
  const k = n > 8 ? Math.round(n / MEMBRO) : 1;
  return Array.from({ length: k }, (_, i) => Math.floor(n / k) + (i < n % k ? 1 : 0));
}

/**
 * Compõe a frase de `n` cartas. `passo` são os segundos entre uma e outra, se forem poucos.
 * `volta` conta as aberturas da mesma semente: muda acentos e respiros, não o feitio.
 */
export function compor(gesto: Gesto, n: number, semente: string, volta = 0, passo = 1): Frase {
  const deCasa = criarSorteio(semear(semente));
  const feitio = deCasa();
  // Duas aberturas da mesma categoria têm os mesmos desvios, como a letra de uma pessoa.
  const letra = Array.from({ length: 7 }, () => (deCasa.chance(0.45) ? deCasa.um([-1, 1]) : 0));
  const s = criarSorteio(semear(`${semente}#${volta}`));
  const cada = Math.max(1, Math.ceil(VAO / passo - 0.01));
  const membros = repartir(n);
  const pontos: PontoDaFrase[] = [];
  membros.forEach((m, k) => {
    const ultimo = k === membros.length - 1;
    const abre = Math.min(9, 2.2 + 1.15 * m);
    // Numa frase longa os membros também fazem um arco.
    const degrau = membros.length > 1 ? 2.6 * Math.sin((Math.PI * (k + 0.4)) / membros.length) : 0;
    const cala = m >= 4 && cada === 1 && (m > 4 || s.chance(0.5)) ? s.inteiro(1, m - 3) : -1;
    const alturas = Array.from({ length: m }, (_, i) => DESENHO[gesto](m > 1 ? i / (m - 1) : 1, i));
    const pico = alturas.indexOf(Math.max(...alturas));
    for (let i = 0; i < m; i++) {
      const fim = ultimo && i === m - 1;
      const muda = i === cala || (cada > 1 && (i % cada > 0 || (ultimo && i > m - 1 - cada))) || (!ultimo && i === m - 1 && m > 3);
      const eco = gesto === 'eco' && i % 2 === 1;
      const forte = i % (2 * cada) === 0 || i === pico || eco;
      const desvio = i === 0 || i === pico || fim || eco ? 0 : letra[(k * 3 + i) % letra.length]!;
      pontos.push({
        altura: muda && !fim ? null : (fim ? POUSO[gesto] : alturas[eco ? i - 1 : i]!) * abre + degrau * (fim ? 0.5 : 1) + desvio + (eco && !fim ? 7 : 0),
        forca: fim ? 0.9 : eco ? 0.34 : Math.min(1, (i === 0 ? 0.72 : i === pico ? 0.82 : forte ? 0.66 : 0.52) + (0.08 * pontos.length) / n + s.sino() * 0.05),
        forte: forte || fim,
        ...(gesto === 'tercas' && !fim && { par: true }),
      });
    }
  });
  return { gesto, pontos, feitio };
}

/** O acorde que vale num instante: perto da troca, já é o que vem. */
export function acordeEm(h: Harmonia, quando: number): Harmonia {
  return h.grade && quando > h.grade.ate - 0.03 ? { ...h, acorde: h.grade.depois, grade: undefined } : h;
}

const mais = (lista: readonly number[], alvo: number) => lista.reduce((m, n) => (Math.abs(n - alvo) < Math.abs(m - alvo) ? n : m), Infinity);

/** Uma terça, quarta ou sexta abaixo, a que o acorde tiver. */
function parDe(nota: number, seguras: readonly number[]): number[] {
  const vao = [3, 4, 9, 8, 5].find((d) => seguras.includes(classe(nota - d)));
  return vao ? [nota - vao] : [];
}

/** O pequeno acorde da última carta: aberto embaixo, com a melodia em cima. */
export function resolver(h: Harmonia, topo: number, feitio: number): number[] {
  const cs = classesDaEstrela(h.tonica, h.modo, h.acorde);
  let raiz = maisPerto(cs[0]!, topo - 17);
  if (raiz > topo - 12) raiz -= 12;
  const meio = notasNaFaixa(cs, [raiz + 6, topo - 3]).filter((n) => classe(n) !== classe(raiz));
  // Uma ou duas vozes no meio; primeiro a que falta para o acorde ficar inteiro.
  const faltam = meio.filter((n) => classe(n) !== classe(topo));
  const escolha = faltam.length ? faltam : meio;
  const uma = escolha[Math.floor(feitio * escolha.length)];
  const outra = meio.find((n) => uma != null && Math.abs(n - uma) >= 3 && classe(n) !== classe(uma));
  return [raiz, ...[uma, ...(feitio > 0.4 ? [outra] : [])].filter((n): n is number => n != null).sort((a, b) => a - b), topo];
}

/** As notas de cada carta sobre o acorde de agora, na ordem em que se tocam. Respiro é lista vazia. `base` é a nota MIDI do grau zero. */
export function notasDaFrase(f: Frase, h: Harmonia, base: number): number[][] {
  const fortes = classesDaEstrela(h.tonica, h.modo, h.acorde);
  const seguras = classesSeguras(h.tonica, h.modo, h.acorde);
  const faixa = [base - 4, base + 32] as const;
  const [doAcorde, soltas] = [notasNaFaixa(fortes, faixa), notasNaFaixa([...new Set([...fortes, ...seguras])], faixa)];
  let antes: { nota: number; altura: number } | null = null;
  return f.pontos.map((p, i) => {
    if (p.altura == null) return [];
    const lista = p.forte ? doAcorde : soltas;
    const alvo = base + p.altura * GRAU;
    let nota = mais(lista, alvo);
    if (antes && nota === antes.nota) {
      // A mesma nota duas vezes para a frase: vai à vizinha do lado em que o desenho anda.
      const k = lista.indexOf(nota);
      const rumo = Math.sign(p.altura - antes.altura) || 1;
      nota = lista[k + rumo] ?? lista[k - rumo] ?? nota;
    }
    antes = { nota, altura: p.altura };
    if (i === f.pontos.length - 1) return resolver(h, nota, f.feitio);
    return p.par ? [...parDe(nota, seguras), nota] : [nota];
  });
}

/** Tira de um saco embaralhado: tudo sai uma vez antes de repetir, e a emenda entre dois sacos não repete. */
export function criarSaco<T>(itens: readonly T[], s: Sorteio): (serve?: (x: T) => boolean) => T {
  let saco: T[] = [];
  let ultimo: T | undefined;
  return (serve = () => true) => {
    const achar = () => saco.findIndex((x) => x !== ultimo && serve(x));
    let i = achar();
    if (i < 0) {
      saco = [...itens];
      for (let k = saco.length - 1; k > 0; k--) {
        const j = s.inteiro(0, k);
        [saco[k], saco[j]] = [saco[j]!, saco[k]!];
      }
      i = Math.max(0, achar());
    }
    return (ultimo = saco.splice(i, 1)[0]!);
  };
}

/** No palco ninguém sorteia: o gesto sai da vez da categoria, o mesmo em todo aparelho, e duas vezes seguidas nunca dão no mesmo. */
export function gestoDaVez(vez: number): Gesto {
  const n = GESTOS.length;
  const bloco = Math.floor(vez / n);
  const ordem = (b: number) => {
    const s = criarSorteio(b * 7919 + 17);
    const resto = [...GESTOS];
    return GESTOS.map(() => resto.splice(s.inteiro(0, resto.length - 1), 1)[0]!);
  };
  const deste = ordem(bloco);
  // A emenda com o bloco de trás: se bater, a primeira troca de lugar com a do meio.
  if (deste[0] === ordem(bloco - 1)[n - 1]) [deste[0], deste[3]] = [deste[3]!, deste[0]!];
  return deste[((vez % n) + n) % n]!;
}

/** Guarda a frase em curso e decide quando começa outra. */
export class Fraseado {
  private saco;
  private abertas = new Map<string, { volta: number; gesto: Gesto }>();
  private atual: { frase: Frase; semente: string; n: number; i: number } | null = null;

  constructor(s: Sorteio) {
    this.saco = criarSaco(GESTOS, s);
  }

  para({ i, n, semente = 'mesa', palco, passo }: { i: number; n: number; semente?: string; palco?: number; passo?: number }): Frase {
    const a = this.atual;
    if (a && a.semente === semente && a.n === n && i > a.i) {
      a.i = i;
      return a.frase;
    }
    let frase: Frase;
    if (palco != null) frase = compor(gestoDaVez(palco), n, semente, 0, passo);
    else {
      // A mesma categoria reaberta soa parente da outra vez, nunca igual.
      const antes = this.abertas.get(semente);
      const volta = (antes?.volta ?? -1) + 1;
      const gesto = this.saco((g) => g !== antes?.gesto);
      this.abertas.set(semente, { volta, gesto });
      frase = compor(gesto, n, semente, volta, passo);
    }
    this.atual = { frase, semente, n, i };
    return frase;
  }
}

/** Fadiga de um som que se repete: sobe um a cada vez e se esquece em `memoria` segundos. */
export class Cansaco {
  private nivel = 0;
  private em = -Infinity;
  constructor(private memoria: number) {}
  /** Quanto já cansava antes desta vez. */
  gastar(t: number): number {
    const antes = this.nivel * Math.exp(-(t - this.em) / this.memoria) || 0;
    this.nivel = antes + 1;
    this.em = t;
    return antes;
  }
}
