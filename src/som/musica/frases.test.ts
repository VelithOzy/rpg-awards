import { describe, expect, it } from 'vitest';
import type { Harmonia } from '../motor/cena';
import { classesDaEstrela } from './afinacao';
import { acordeEm, Cansaco, compor, criarSaco, Fraseado, GESTOS, gestoDaVez, notasDaFrase } from './frases';
import { PARTITURAS } from './partituras';
import { criarSorteio } from './sorteio';
import { classe, classesSeguras } from './teoria';

const TAMANHOS = Array.from({ length: 23 }, (_, i) => i + 1);
/** Todo acorde de toda hora. */
const ACORDES: Harmonia[] = Object.values(PARTITURAS).flatMap((p) => Object.values(p.progressoes).flat().map((acorde) => ({ tonica: p.tonica, modo: p.modo, acorde })));
const cabe = (h: Harmonia, n: number) => [...classesDaEstrela(h.tonica, h.modo, h.acorde), ...classesSeguras(h.tonica, h.modo, h.acorde)].includes(classe(n));

describe('frases', () => {
  it.each(TAMANHOS)('com %i cartas: a primeira e a última cantam, nada repete nem sai do acorde, e a última é um acorde', (n) => {
    for (const gesto of GESTOS) {
      const f = compor(gesto, n, 'categoria');
      expect(f.pontos).toHaveLength(n);
      for (const h of ACORDES) {
        const notas = notasDaFrase(f, h, 66);
        expect(notas[0]!.length).toBeGreaterThan(0);
        const ultima = notas.at(-1)!;
        expect(ultima.length).toBeGreaterThanOrEqual(3);
        expect(ultima.length).toBeLessThanOrEqual(4);
        for (const m of ultima) expect(classesDaEstrela(h.tonica, h.modo, h.acorde)).toContain(classe(m));
        expect([...ultima].sort((a, b) => a - b)).toEqual(ultima);
        const linha = notas.flatMap((x) => x.slice(-1));
        for (let i = 1; i < linha.length; i++) expect(linha[i]).not.toBe(linha[i - 1]);
        for (const m of notas.flat()) {
          expect(cabe(h, m)).toBe(true);
          expect(m).toBeGreaterThanOrEqual(40);
          expect(m).toBeLessThanOrEqual(98);
        }
      }
    }
  });
  it('não é escada: numa frase longa há respiro e a linha muda de direção', () => {
    for (const gesto of GESTOS) for (const n of [8, 12, 23]) {
      const f = compor(gesto, n, 'x');
      expect(f.pontos.filter((p) => p.altura == null).length).toBeGreaterThan(0);
      const linha = notasDaFrase(f, ACORDES[0]!, 66).flatMap((x) => x.slice(-1));
      const passos = linha.slice(1).map((m, i) => Math.sign(m - linha[i]!));
      if (n > 8) expect(passos.filter((p, i) => i && p !== passos[i - 1]).length, `${gesto} ${n}: ${linha}`).toBeGreaterThan(0);
    }
  });
  it('com as cartas muito juntas, as notas ficam a 150 ms ou mais', () => {
    for (const gesto of GESTOS) for (const passo of [0.062, 0.065, 0.095]) {
      const f = compor(gesto, 23, 'x', 0, passo);
      let ultima = -9;
      f.pontos.forEach((p, i) => {
        if (p.altura == null) return;
        expect((i - ultima) * passo).toBeGreaterThan(0.14);
        ultima = i;
      });
    }
  });
  it('sessenta aberturas: nunca o mesmo gesto duas vezes seguidas, e todos aparecem', () => {
    const f = new Fraseado(criarSorteio(3));
    const ids = ['a', 'b', 'c', 'a', 'a', 'd'];
    const gestos = Array.from({ length: 60 }, (_, k) => {
      const semente = ids[k % ids.length]!;
      const frases = [0, 1, 2, 3].map((i) => f.para({ i, n: 4, semente }));
      expect(new Set(frases).size).toBe(1);
      return frases[0]!.gesto;
    });
    for (let i = 1; i < gestos.length; i++) expect(gestos[i]).not.toBe(gestos[i - 1]);
    expect(new Set(gestos).size).toBe(GESTOS.length);
  });
  it('a mesma categoria reaberta é parente: mesmo feitio, outra melodia', () => {
    const f = new Fraseado(criarSorteio(9));
    const abrir = () => [0, 1, 2, 3, 4].map((i) => f.para({ i, n: 5, semente: 'sol' }))[0]!;
    const [a, b] = [abrir(), abrir()];
    expect(b.feitio).toBe(a.feitio);
    expect(notasDaFrase(b, ACORDES[0]!, 66)).not.toEqual(notasDaFrase(a, ACORDES[0]!, 66));
  });
  it('no palco, dois aparelhos fazem a mesma frase, mesmo quem chegou no meio, e vizinhas não se repetem', () => {
    const [a, b] = [new Fraseado(criarSorteio(1)), new Fraseado(criarSorteio(2))];
    b.para({ i: 0, n: 3, semente: 'qualquer' });
    const lugar = { n: 4, semente: 'sol:2026', palco: 2026 * 23 + 19 };
    a.para({ ...lugar, i: 0 });
    expect(b.para({ ...lugar, i: 2 })).toEqual(a.para({ ...lugar, i: 2 }));
    for (let v = 46000; v < 47000; v++) expect(gestoDaVez(v)).not.toBe(gestoDaVez(v + 1));
  });
  it('o acorde que muda no meio leva a frase junto', () => {
    const [h, depois] = [ACORDES[0]!, ACORDES.find((x) => x.tonica === ACORDES[0]!.tonica && x.acorde.r !== ACORDES[0]!.acorde.r)!.acorde];
    const viva: Harmonia = { ...h, grade: { inicio: 0, passo: 0.5, ate: 4, depois } };
    expect(acordeEm(viva, 3).acorde).toBe(h.acorde);
    expect(acordeEm(viva, 4.1).acorde).toBe(depois);
  });
  it('o saco dá todos antes de repetir e obedece a quem ainda não está pronto', () => {
    const saco = criarSaco([0, 1, 2, 3, 4, 5], criarSorteio(5));
    for (let v = 0; v < 20; v++) expect(new Set(Array.from({ length: 6 }, () => saco())).size).toBe(6);
    const meio = criarSaco([0, 1, 2, 3], criarSorteio(5));
    for (let v = 0; v < 30; v++) expect(meio((x) => x < 2)).toBeLessThan(2);
  });
  it('a viagem cansa quando se repete e descansa com a pausa', () => {
    const c = new Cansaco(14);
    const niveis = Array.from({ length: 10 }, (_, i) => c.gastar(i * 3));
    expect(niveis[0]).toBe(0);
    for (let i = 1; i < niveis.length; i++) expect(niveis[i]!).toBeGreaterThan(niveis[i - 1]!);
    expect(c.gastar(27 + 45)).toBeLessThan(0.3);
  });
});
