import { describe, expect, it } from 'vitest';
import { abrirMao, classesDaEstrela, conduzirNota, escolherNota, FAIXA_DO_CEU, notasDaResposta, pertenceAoAcorde, RESPOSTA } from './afinacao';
import { PARTITURAS } from './partituras';
import { criarSorteio } from './sorteio';
import { classe, classesDoAcorde, classesSeguras } from './teoria';

/** Todo acorde de toda hora do céu. */
const HARMONIAS = Object.values(PARTITURAS).flatMap((p) => Object.values(p.progressoes).flat().map((acorde) => ({ nome: p.ambiente, tonica: p.tonica, modo: p.modo, acorde })));
const classes = (h: (typeof HARMONIAS)[number]) => classesDaEstrela(h.tonica, h.modo, h.acorde);

describe('nota da estrela', () => {
  it('é do acorde e está no céu, em todas as horas', () => {
    for (const h of HARMONIAS) {
      const doAcorde = classesDoAcorde(h.tonica, h.modo, h.acorde);
      const cs = classes(h);
      expect(cs.length).toBeGreaterThan(2);
      // Só o acorde vazio ganha uma nota, e ela não bate com nenhuma dele.
      if (doAcorde.length > 2) expect(cs).toEqual(doAcorde);
      else expect(cs.every((c) => classesSeguras(h.tonica, h.modo, h.acorde).includes(c))).toBe(true);
      for (let a = 0; a <= 1; a += 0.05) {
        const n = escolherNota(cs, FAIXA_DO_CEU, a);
        expect(cs).toContain(classe(n));
        expect(n).toBeGreaterThanOrEqual(FAIXA_DO_CEU[0]);
        expect(n).toBeLessThanOrEqual(FAIXA_DO_CEU[1]);
      }
    }
  });
  it('sobe com a altura da estrela', () => {
    for (const h of HARMONIAS) {
      const notas = [0, 0.2, 0.4, 0.6, 0.8, 1].map((a) => escolherNota(classes(h), FAIXA_DO_CEU, a));
      expect(notas).toEqual([...notas].sort((a, b) => a - b));
      expect(notas.at(-1)! - notas[0]!).toBeGreaterThan(18);
    }
  });
  it('nunca repete a de há pouco, e segue o rumo da mão', () => {
    const s = criarSorteio(3);
    for (const h of HARMONIAS) {
      let antes: { nota: number; altura: number } | null = null;
      for (let i = 0; i < 60; i++) {
        const altura = Math.max(0, Math.min(1, (antes?.altura ?? 0.5) + s.entre(-0.06, 0.06)));
        const nota = escolherNota(classes(h), FAIXA_DO_CEU, altura, antes);
        if (antes) expect(nota).not.toBe(antes.nota);
        expect(classes(h)).toContain(classe(nota));
        antes = { nota, altura };
      }
    }
    expect(escolherNota([0, 4, 7], [60, 72], 0.35, { nota: 64, altura: 0.3 })).toBe(67);
    expect(escolherNota([0, 4, 7], [60, 72], 0.32, { nota: 64, altura: 0.4 })).toBe(60);
  });
  it('presa, vai à nota mais próxima do acorde novo e fica quando já serve', () => {
    for (const de of HARMONIAS) for (const para of HARMONIAS.filter((h) => h.nome === de.nome)) {
      const nota = escolherNota(classes(de), FAIXA_DO_CEU, 0.55);
      const nova = conduzirNota(nota, classes(para));
      expect(classes(para)).toContain(classe(nova));
      expect(Math.abs(nova - nota)).toBeLessThanOrEqual(3);
      if (classes(para).includes(classe(nota))) expect(nova).toBe(nota);
    }
  });
});

describe('mão de harpista', () => {
  it('abre o acorde de baixo para cima e termina na estrela, sem nota estranha nem dedos embolados', () => {
    const s = criarSorteio(11);
    for (const h of HARMONIAS) for (const topo of [62, 70, 78, 91].map((n) => conduzirNota(n, classes(h)))) {
      const { notas } = abrirMao(h, topo, s);
      expect(notas.at(-1)).toBe(topo);
      expect(notas.length).toBeGreaterThanOrEqual(3);
      expect(notas.map(classe).every((c) => classesSeguras(h.tonica, h.modo, h.acorde).includes(c) || classes(h).includes(c))).toBe(true);
      const ordem = [...notas].sort((a, b) => a - b);
      expect(classe(ordem[0]!)).toBe(classes(h)[0]);
      ordem.slice(1).forEach((n, i) => expect(n - ordem[i]!).toBeGreaterThanOrEqual(n < 57 ? 5 : 2));
      // De baixo para cima, salvo a fundamental que espera.
      const dedos = notas.slice(0, -1).filter((n) => n !== ordem[0]);
      expect(dedos).toEqual([...dedos].sort((a, b) => a - b));
    }
  });
  it('muda de abertura a cada clique', () => {
    const s = criarSorteio(5);
    const h = HARMONIAS[0]!;
    let antes: number[] = [];
    let iguais = 0;
    const vistas = new Set<string>();
    for (let i = 0; i < 40; i++) {
      const { notas } = abrirMao(h, 81, s, antes);
      if (notas.join() === antes.join()) iguais++;
      vistas.add(notas.join());
      antes = notas;
    }
    expect(iguais).toBe(0);
    expect(vistas.size).toBeGreaterThan(12);
  });
});

describe('o céu e a música', () => {
  it('cada acorde acende parte das estrelas, nunca todas nem nenhuma', () => {
    for (const h of HARMONIAS) {
      const acesas = Array.from({ length: 23 }, (_, i) => pertenceAoAcorde(h, i / 22)).filter(Boolean).length;
      expect(acesas).toBeGreaterThan(5);
      expect(acesas).toBeLessThan(20);
    }
  });
  it('o dragão responde 1, 5, 4, 6, 5 em qualquer acorde, e não resolve', () => {
    expect(RESPOSTA).toHaveLength(5);
    for (const h of HARMONIAS) {
      const [a, b, c, d, e] = notasDaResposta(h) as [number, number, number, number, number];
      expect(b - a).toBe(7);
      expect(e).toBe(b);
      expect(b - c).toBeGreaterThan(0);
      expect(b - c).toBeLessThanOrEqual(2);
      expect(d - b).toBeGreaterThan(0);
      expect(d - b).toBeLessThanOrEqual(2);
    }
  });
});
