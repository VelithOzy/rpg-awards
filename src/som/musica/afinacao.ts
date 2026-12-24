import type { Harmonia } from '../motor/cena';
import { PREMIO } from './motivo';
import type { Sorteio } from './sorteio';
import { type Acorde, classe, classesDoAcorde, classesSeguras, maisPerto, MODOS, type Modo, notaDoGrau, notasNaFaixa } from './teoria';

/** A escolha das notas das estrelas. Só contas: nada aqui sabe de áudio nem de tela. */

/** Da estrela mais baixa do céu à mais alta. */
export const FAIXA_DO_CEU = [62, 91] as const;
type Afinacao = Pick<Harmonia, 'tonica' | 'modo' | 'acorde'>;

/** As classes do acorde. A um acorde vazio (só fundamental e quinta) junta a terça que o modo subentende, se ela couber. */
export function classesDaEstrela(tonica: number, modo: Modo, a: Acorde): number[] {
  const cs = classesDoAcorde(tonica, modo, a);
  if (cs.length > 2) return cs;
  const terca = classe(notaDoGrau(tonica, a.modo ?? modo, a.r + 2));
  return classesSeguras(tonica, modo, a).includes(terca) ? [cs[0]!, terca, ...cs.slice(1)] : cs;
}

const alturaEmNotas = (altura: number, [min, max]: readonly [number, number]) => min + (max - min) * Math.max(0, Math.min(1, altura));

/** A nota do acorde na altura pedida. Se for a mesma de há pouco, a vizinha para o lado em que a mão vai. */
export function escolherNota(classes: readonly number[], faixa: readonly [number, number], altura: number, antes?: { nota: number; altura: number } | null): number {
  const notas = notasNaFaixa(classes, faixa);
  const alvo = alturaEmNotas(altura, faixa);
  let i = 0;
  for (let k = 1; k < notas.length; k++) if (Math.abs(notas[k]! - alvo) < Math.abs(notas[i]! - alvo)) i = k;
  if (antes && notas[i] === antes.nota && notas.length > 1) {
    const rumo = Math.sign(altura - antes.altura) || Math.sign(alvo - notas[i]!) || 1;
    i = notas[i + rumo] == null ? i - rumo : i + rumo;
  }
  return notas[i] ?? Math.round(alvo);
}

/** Condução de voz: a nota presa fica, se servir ao acorde novo, ou vai à mais próxima dele. */
export const conduzirNota = (nota: number, classes: readonly number[]) =>
  classes.reduce((m, c) => (Math.abs(maisPerto(c, nota) - nota) < Math.abs(m - nota) ? maisPerto(c, nota) : m), Infinity);

/** O nome de batismo da estrela: a nota da escala na altura dela. Quando o acorde a contém, a estrela brilha com ele. */
export function pertenceAoAcorde({ tonica, modo, acorde }: Afinacao, altura: number): boolean {
  const escala = MODOS[acorde.modo ?? modo].map((s) => classe(tonica + s));
  const alvo = alturaEmNotas(altura, FAIXA_DO_CEU);
  const batismo = escala.reduce((m, c) => (Math.abs(maisPerto(c, Math.round(alvo)) - alvo) < Math.abs(m - alvo) ? maisPerto(c, Math.round(alvo)) : m), Infinity);
  return classesDaEstrela(tonica, modo, acorde).includes(classe(batismo));
}

export interface Mao {
  /** Na ordem em que os dedos tocam. A última é a da estrela. */
  notas: number[];
}
/** Onde mora a fundamental da mão esquerda. */
const GRAVE = 48;
const TENTATIVAS = 28;

/** Um acorde aberto na mão de um harpista: outra abertura a cada vez, com a nona ou a sexta quando o modo deixa. */
export function abrirMao({ tonica, modo, acorde }: Afinacao, topo: number, s: Sorteio, antes: readonly number[] = []): Mao {
  const cs = classesDaEstrela(tonica, modo, acorde);
  const seguras = classesSeguras(tonica, modo, acorde);
  const doces = [8, 5].map((g) => classe(notaDoGrau(tonica, acorde.modo ?? modo, acorde.r + g))).filter((c) => seguras.includes(c) && !cs.includes(c));
  const doce = doces.length && s.chance(0.6) ? s.um(doces) : null;
  let raiz = maisPerto(cs[0]!, GRAVE);
  if (raiz > topo - 12) raiz -= 12;
  const meio = notasNaFaixa(doce == null ? cs : [...cs, doce], [raiz + 7, topo - 3]);

  let melhor: number[] = [];
  let nota = -Infinity;
  for (let k = 0; k < TENTATIVAS; k++) {
    const quer = s.inteiro(3, 5);
    const dedos: number[] = [];
    let ultimo = raiz;
    for (const n of meio) {
      const vao = n - ultimo;
      // Embaixo os dedos abrem, em cima podem juntar.
      if (vao < (n < 57 ? 5 : n < 64 ? 3 : 2) || dedos.length >= quer || (!s.chance(0.5) && vao < 9)) continue;
      dedos.push(n);
      ultimo = n;
    }
    const distintas = new Set([raiz, ...dedos, topo].map(classe));
    const repetidas = dedos.filter((n) => antes.includes(n)).length;
    const maiorVao = [...dedos, topo].reduce((m, n, i, v) => Math.max(m, n - (v[i - 1] ?? raiz)), 0);
    const vale = distintas.size * 2 + dedos.length * 0.5 + (doce != null && distintas.has(doce) ? 1 : 0) + (distintas.has(cs[1]!) ? 1.5 : 0)
      - repetidas * 0.9 - Math.max(0, maiorVao - 12) * 0.7 + s() * 0.8;
    if (vale > nota) [melhor, nota] = [dedos, vale];
  }
  // Às vezes a fundamental espera, e chega por baixo pouco antes da estrela.
  return { notas: s.chance(0.35) && melhor.length > 1 ? [...melhor, raiz, topo] : [raiz, ...melhor, topo] };
}

/** Segundos por batida quando o dragão responde. */
const BATIDA = 0.52;
/** Quando cada nota da resposta começa, em segundos, e quanto dura a frase inteira. O mapa acende por aqui. */
export const RESPOSTA = PREMIO.d.map((_, i) => PREMIO.d.slice(0, i).reduce((t, d) => t + d, 0) * BATIDA);
export const RESPOSTA_DURA = PREMIO.d.reduce((t, d) => t + d, 0) * BATIDA;

/** O motivo do prêmio, em aberto, a partir da fundamental do acorde de agora. Sem quinta justa ali, a partir da tônica. */
export function notasDaResposta({ tonica, modo, acorde }: Afinacao): number[] {
  const m = acorde.modo ?? modo;
  const grau = (r: number, g: number) => notaDoGrau(tonica, m, r + g);
  const r = grau(acorde.r, 4) - grau(acorde.r, 0) === 7 ? acorde.r : 0;
  const base = maisPerto(classe(grau(r, 0)), 73) - grau(r, 0);
  return PREMIO.g.map((g) => grau(r, g!) + base);
}
