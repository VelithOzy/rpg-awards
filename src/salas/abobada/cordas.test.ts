import { describe, expect, it } from 'vitest';
import { ESTRELAS } from '@/dados/constelacao';
import { alturaNoCeu } from './canto';
import { cruzou, desvio, modosDaCorda, resto, TREMOR } from './cordas';
import { criarOuvido } from './segredo';

const reta = [{ x: 0, y: 0 }, { x: 100, y: 0 }];

describe('cordas do dragão', () => {
  it('sente onde e para que lado a mão cruzou', () => {
    expect(cruzou(reta, { x: 30, y: -5 }, { x: 30, y: 5 }, 10)).toEqual({ d: 30, sentido: 1 });
    expect(cruzou(reta, { x: 70, y: 5 }, { x: 70, y: -5 }, 10)).toEqual({ d: 70, sentido: -1 });
    const dobrada = [{ x: 0, y: 0 }, { x: 50, y: 0 }, { x: 50, y: 50 }];
    expect(cruzou(dobrada, { x: 40, y: 20 }, { x: 60, y: 20 }, 10)?.d).toBe(70);
  });
  it('ignora quem não cruza, quem raspa ao longo e quem passa rente à estrela', () => {
    expect(cruzou(reta, { x: 30, y: 2 }, { x: 30, y: 9 }, 10)).toBeNull();
    expect(cruzou(reta, { x: 20, y: -1 }, { x: 80, y: 1 }, 10)).toBeNull();
    expect(cruzou(reta, { x: 5, y: -5 }, { x: 5, y: 5 }, 10)).toBeNull();
    expect(cruzou(reta, { x: 30, y: 0 }, { x: 30, y: 0 }, 10)).toBeNull();
  });
  it('um cruzamento partido em dois movimentos soa uma vez só', () => {
    const passos = [-4, -2, 0, 2, 4].map((y) => ({ x: 50, y }));
    expect(passos.slice(1).filter((b, i) => cruzou(reta, passos[i]!, b, 10))).toHaveLength(1);
  });
  it('começa puxada no ponto do toque, tem as pontas presas e se aquieta', () => {
    const agora = modosDaCorda(0, 0.3, 8);
    expect(desvio(0.3, agora)).toBeGreaterThan(0.75);
    expect(desvio(0.3, agora)).toBeGreaterThan(desvio(0.7, agora));
    expect(desvio(0, agora)).toBeCloseTo(0);
    expect(desvio(1, agora)).toBeCloseTo(0);
    for (let u = 0; u <= 1; u += 0.1) expect(Math.abs(desvio(u, modosDaCorda(TREMOR, 0.3, 8)))).toBeLessThan(0.03);
    expect(resto(-1)).toBe(0);
    expect(resto(0)).toBe(1);
  });
});

describe('segredo', () => {
  const tocar = (lugares: number[], passo = 600) => {
    const o = criarOuvido();
    return lugares.map((l, i) => o.ouvir(`e${l}`, alturaNoCeu(l), i * passo));
  };
  it('responde ao contorno: salto, passo atrás, salto menor, passo atrás', () => {
    expect(tocar([2, 5, 4, 7, 5])).toEqual([false, false, false, false, true]);
    expect(tocar([3, 7, 12, 9, 8]).at(-1)).toBe(true);
  });
  it('perdoa o que veio antes e a estrela tocada duas vezes', () => {
    expect(tocar([20, 14, 2, 5, 5, 4, 7, 5]).at(-1)).toBe(true);
  });
  it('não responde a quem só passeia pela linha, nem a frase partida por um silêncio', () => {
    const linha = ESTRELAS.map((_, i) => i);
    expect(tocar(linha).some(Boolean)).toBe(false);
    expect(tocar([...linha].reverse()).some(Boolean)).toBe(false);
    expect(tocar([2, 5, 4, 7, 5], 8000).some(Boolean)).toBe(false);
  });
  it('por acaso, quase nunca', () => {
    let s = 7;
    const sorte = () => (s = (s * 1103515245 + 12345) % 2147483648) / 2147483648;
    const o = criarOuvido();
    let vezes = 0;
    for (let i = 0; i < 20000; i++) {
      const l = Math.floor(sorte() * 23);
      if (o.ouvir(`e${l}`, alturaNoCeu(l), i * 500)) vezes++;
    }
    expect(vezes / 20000).toBeLessThan(0.002);
  });
});
