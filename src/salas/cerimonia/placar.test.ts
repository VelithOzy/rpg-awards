import { describe, expect, it } from 'vitest';
import type { Indicado } from '@/nucleo/tipos';
import { efeitoDasSegundas, emPalavras, montarPlacar, pontosEm, temposDaContagem } from './placar';
import { CONTAGEM, larguraBase, LINHA, PISO, type Mesa, NOME, poseVencedora, quadroDaContagem } from './poses';

const cartas = ['a', 'b', 'c', 'd'].map((id, ordem): Indicado => ({ id, arcanoId: 'sol', nome: id.toUpperCase(), ordem }));
const revelado = (placar: Record<string, number>, primeiras: Record<string, number> | undefined, ...quem: string[]) => ({ placar, primeiras, vencedores: Object.fromEntries(quem.map((q) => [q, true as const])) });
const virada = revelado({ a: 3.5, b: 3, c: 0.5, d: 0 }, { a: 2, b: 3, c: 0, d: 0 }, 'a');

describe('efeito das segundas escolhas', () => {
  it('vira quando quem tinha mais primeiras fica atrás', () => {
    expect(efeitoDasSegundas(virada.placar, virada.primeiras)).toBe('viraram');
    expect(efeitoDasSegundas({ a: 3, b: 2.5 }, { a: 3, b: 1 })).toBeNull();
  });
  it('desempata quando as primeiras estavam iguais', () => {
    expect(efeitoDasSegundas({ a: 3, b: 2.5 }, { a: 2, b: 2 })).toBe('desempataram');
  });
  it('empate em pontos não é desempate, e só é virada se todos os líderes tinham menos primeiras', () => {
    expect(efeitoDasSegundas({ a: 2.5, b: 2.5 }, { a: 2, b: 1 })).toBeNull();
    expect(efeitoDasSegundas({ a: 2.5, b: 2.5, c: 2 }, { a: 1, b: 1, c: 2 })).toBe('viraram');
  });
  it('sem votos ou sem o detalhe, não afirma nada', () => {
    expect(efeitoDasSegundas({ a: 0, b: 0 }, { a: 0, b: 0 })).toBeNull();
    expect(efeitoDasSegundas({ a: 2 }, undefined)).toBeNull();
  });
  it('sem nenhuma primeira escolha, não houve empate a desfazer', () => {
    expect(efeitoDasSegundas({ a: 0.5, b: 0 }, { a: 0, b: 0 })).toBeNull();
  });
});

describe('placar da revelação', () => {
  it('separa primeiras de segundas e guarda o lugar de antes e o de depois', () => {
    const p = montarPlacar(cartas, virada);
    expect(p.linhas.map((l) => [l.indicado.id, l.antes, l.lugar, l.escolhas])).toEqual([
      ['a', 1, 0, { primeiras: 2, segundas: 3 }], ['b', 0, 1, { primeiras: 3, segundas: 0 }], ['c', 2, 2, { primeiras: 0, segundas: 1 }], ['d', 3, 3, { primeiras: 0, segundas: 0 }],
    ]);
    expect(p).toMatchObject({ maior: 3.5, emPartes: true, efeito: 'viraram', decidido: false });
    expect(emPalavras(p.linhas[0]!)).toBe('A: 3,5 pontos, com 2 primeiras e 3 segundas');
  });
  it('dado antigo, sem primeiras ou com conta que não fecha, vira barra inteira', () => {
    for (const primeiras of [undefined, { a: 4, b: 0, c: 0, d: 0 }]) {
      const p = montarPlacar(cartas, revelado({ a: 3, b: 1, c: 0, d: 0 }, primeiras, 'a'));
      expect(p.emPartes).toBe(false);
      expect(p.linhas.every((l) => l.escolhas === null && l.antes === l.lugar)).toBe(true);
      expect(temposDaContagem(p).fim).toBeGreaterThan(CONTAGEM);
    }
  });
  it('empate decidido pelo mestre põe o vencedor na frente e avisa', () => {
    const empate = { a: 2, b: 2, c: 0, d: 0 };
    expect(montarPlacar(cartas, revelado(empate, empate, 'b'))).toMatchObject({ decidido: true, linhas: [{ indicado: { id: 'b' } }, { indicado: { id: 'a' } }, {}, {}] });
    expect(montarPlacar(cartas, revelado(empate, empate, 'a', 'b')).decidido).toBe(false);
  });
  it('conta primeiro as primeiras, depois as segundas, e termina no total', () => {
    const p = montarPlacar(cartas, virada);
    const t = temposDaContagem(p);
    const em = (quando: number) => p.linhas.map((l) => pontosEm(l, quando, t));
    expect(em(CONTAGEM)).toEqual([0, 0, 0, 0]);
    expect(em(t.segundas)).toEqual([2, 3, 0, 0]);
    expect(em(t.troca)).toEqual([3.5, 3, 0.5, 0]);
    expect(CONTAGEM).toBeGreaterThan(NOME + 4);
  });
  it('com vinte pessoas a contagem ainda cabe no fôlego da mesa', () => {
    const p = montarPlacar(cartas, revelado({ a: 20, b: 10, c: 0, d: 0 }, { a: 20, b: 0, c: 0, d: 0 }, 'a'));
    const t = temposDaContagem(p);
    expect(t.fim - CONTAGEM).toBeLessThan(8);
  });
});

describe('quadro da contagem', () => {
  const telas = [[1920, 1080], [1440, 900], [1024, 600], [844, 390], [390, 844], [360, 640], [768, 1024]] as const;
  it.each(telas)('em %ix%i o placar não encosta no nome, na carta nem na borda', (w, h) => {
    for (let n = 1; n <= 8; n++) for (const quantas of [1, 2, 3]) {
      const m: Mesa = { w, h, emPe: w < h * 0.9, n };
      const { nome, placar } = quadroDaContagem(m, n);
      expect(nome.fim - nome.topo).toBeGreaterThan(h * (m.emPe ? 0.12 : h < 560 ? 0.159 : 0.28));
      // Celular deitado: até cinco cartas, a letra do placar não desce do piso.
      if (h < 560 && n <= 5) expect(placar.corpo).toBeGreaterThanOrEqual(PISO);
      expect(nome.fim).toBeLessThan(placar.topo);
      expect(placar.topo + placar.titulo * 1.9 + placar.corpo * LINHA * n + placar.pe).toBeCloseTo(h);
      for (let k = 0; k < quantas; k++) {
        const p = poseVencedora(k, quantas, m, true);
        const largo = larguraBase(m) * p.escala;
        expect(Math.abs(p.x) + largo / 2).toBeLessThanOrEqual(w / 2);
        if (m.emPe) expect(h / 2 + p.y + (largo * 6) / 7).toBeLessThanOrEqual(nome.topo);
        else if (n > 1 || quantas > 1) expect(w / 2 + p.x + largo / 2).toBeLessThan(placar.esquerda);
      }
    }
  });
});
