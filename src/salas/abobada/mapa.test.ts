import { describe, expect, it } from 'vitest';
import { ARCANOS } from '@/dados/arcanos';
import { ESTRELAS } from '@/dados/constelacao';
import { aoLongo, comprimento, trechosDoDragao } from './desenho';
import { arrumarRotulos, caixaDoRotulo, type PedidoDeRotulo } from './rotulos';

const area = { x: 0, y: 0, l: 1000, a: 700 };
const pedido = (id: string, x: number, y: number, extra: Partial<PedidoDeRotulo> = {}): PedidoDeRotulo => ({ id, x, y, raio: 20, largura: 120, altura: 36, peso: 0, ...extra });

describe('linhas do dragão', () => {
  it('com todas as categorias, liga todas em sequência', () => {
    const t = trechosDoDragao(ARCANOS);
    for (let i = 0; i < ARCANOS.length - 1; i++) expect(t.some((x) => x.de === ARCANOS[i]!.id && x.ate === ARCANOS[i + 1]!.id)).toBe(true);
  });
  it('categoria desligada some sem partir a espinha nem mudar o corpo', () => {
    const t = trechosDoDragao(ARCANOS.filter((a) => a.lugar !== 5 && a.lugar !== 6));
    const ponte = t.find((x) => x.de === ARCANOS[4]!.id && x.ate === ARCANOS[7]!.id)!;
    expect(ponte.pontos).toHaveLength(4);
    expect(ponte.pontos[1]).toEqual({ x: ESTRELAS[5]!.x, y: ESTRELAS[5]!.y });
    expect(t.some((x) => [x.de, x.ate].includes(ARCANOS[5]!.id))).toBe(false);
  });
  it('nenhum par de estrelas é ligado duas vezes', () => {
    for (const fora of [[], [21], [9, 21], [5, 6]]) {
      const pares = trechosDoDragao(ARCANOS.filter((a) => !fora.includes(a.lugar))).map((x) => [x.de, x.ate].sort().join('-'));
      expect(new Set(pares).size).toBe(pares.length);
    }
  });
  it('aguenta uma ou nenhuma categoria', () => {
    expect(trechosDoDragao([])).toEqual([]);
    expect(trechosDoDragao([ARCANOS[3]!])).toEqual([]);
  });
  it('anda pelo caminho dobrado', () => {
    const c = [{ x: 0, y: 0 }, { x: 10, y: 0 }, { x: 10, y: 10 }];
    expect(comprimento(c)).toBe(20);
    expect(aoLongo(c, 15)).toEqual({ x: 10, y: 5 });
    expect(aoLongo(c, 99)).toEqual({ x: 10, y: 10 });
  });
});

describe('rótulos', () => {
  it('nenhum bate no outro nem sai da área', () => {
    const ps = Array.from({ length: 30 }, (_, i) => pedido(`e${i}`, 60 + ((i * 137) % 880), 60 + ((i * 89) % 580)));
    const lados = arrumarRotulos(ps, area);
    const caixas = ps.filter((p) => lados.has(p.id)).map((p) => caixaDoRotulo(p, lados.get(p.id)!));
    expect(caixas.length).toBeGreaterThan(8);
    caixas.forEach((a, i) => caixas.forEach((b, j) => {
      if (i < j) expect(a.x < b.x + b.l && b.x < a.x + a.l && a.y < b.y + b.a && b.y < a.y + a.a).toBe(false);
    }));
    for (const c of caixas) expect(c.x >= 0 && c.y >= 0 && c.x + c.l <= 1000 && c.y + c.a <= 700).toBe(true);
  });
  it('o mais importante fica com o lugar', () => {
    const lados = arrumarRotulos([pedido('a', 100, 100, { peso: 1 }), pedido('b', 104, 100, { peso: 9 })], { x: 30, y: 60, l: 150, a: 100 });
    expect(lados.has('b')).toBe(true);
    expect(lados.has('a')).toBe(false);
  });
  it('fica do mesmo lado enquanto couber', () => {
    expect(arrumarRotulos([pedido('a', 400, 300, { antes: 'esquerda' })], area).get('a')).toBe('esquerda');
  });
  it('desvia dos controles', () => {
    expect(arrumarRotulos([pedido('a', 400, 300)], area, [{ x: 300, y: 310, l: 200, a: 200 }]).get('a')).toBe('cima');
  });
});
