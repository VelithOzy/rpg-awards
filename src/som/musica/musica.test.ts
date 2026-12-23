import { describe, expect, it } from 'vitest';
import { HORA_DA_FASE } from '@/nucleo/tipos';
import { Agendador } from './agendador';
import { criarCompositor } from './compositor';
import { criarVariador, duracao, PREMIO, PREMIO_COMPLETO, VARIACOES, variar } from './motivo';
import type { Compasso, Evento, Partitura } from './partitura';
import { PARTITURAS } from './partituras';
import { criarSorteio } from './sorteio';
import {
  type Acorde, baixoDoAcorde, classe, classesDoAcorde, classesSeguras, conduzir, maisPerto, MODOS, notaDeEfeito, notaDoGrau,
} from './teoria';

const TODAS = Object.values(PARTITURAS);
const compor = (p: Partitura, semente: number, n: number): Compasso[] => {
  const c = criarCompositor(p, semente);
  return Array.from({ length: n }, () => c.proximoCompasso());
};
const solistas = (p: Partitura) => p.vozes.map((v) => v.inst).filter((i) => !Object.values(p.camadas).some((k) => k.inst === i));

describe('teoria', () => {
  it('conta graus para cima e para baixo da tônica', () => {
    expect([0, 2, 4, 7, -1].map((g) => notaDoGrau(62, 'dorico', g))).toEqual([62, 65, 69, 74, 60]);
  });
  it('monta acordes com empréstimo e inversão', () => {
    const v: Acorde = { r: 4, t: [0, 2, 4], modo: 'harmonico', c: 1 };
    expect(classesDoAcorde(67, 'eolio', v)).toEqual([2, 6, 9]);
    expect(baixoDoAcorde(62, 'jonio', { r: 0, t: [0, 2, 4], b: 2, c: 1 }, 38)).toBe(42);
  });
  it('acha a nota mais próxima de uma classe', () => {
    for (let c = 0; c < 12; c++) {
      const n = maisPerto(c, 60);
      expect(classe(n)).toBe(c);
      expect(Math.abs(n - 60)).toBeLessThanOrEqual(6);
    }
  });
  it('conduz vozes por passos curtos, sem embolar no grave', () => {
    for (const p of TODAS) {
      for (const k of Object.values(p.camadas)) {
        if (k.tipo !== 'colchao') continue;
        for (const prog of Object.values(p.progressoes)) {
          let antes: number[] | null = null;
          for (const a of [...prog, ...prog]) {
            const notas = conduzir(antes, classesDoAcorde(p.tonica, p.modo, a), k.faixa, k.vozes);
            expect(notas).toHaveLength(k.vozes);
            expect(notas[0]).toBeGreaterThanOrEqual(k.faixa[0]);
            expect(notas.at(-1)).toBeLessThanOrEqual(k.faixa[1]);
            notas.slice(1).forEach((n, i) => {
              if (n < 60) expect(n - notas[i]!).toBeGreaterThanOrEqual(3);
            });
            if (antes) {
              const passo = notas.reduce((s, n, i) => s + Math.abs(n - antes![i]!), 0) / notas.length;
              expect(passo).toBeLessThanOrEqual(5);
            }
            antes = notas;
          }
        }
      }
    }
  });
  it('dá aos efeitos notas que sobem com o grau e nunca batem com o acorde', () => {
    for (const p of TODAS) {
      for (const a of Object.values(p.progressoes).flat()) {
        const doAcorde = classesDoAcorde(p.tonica, p.modo, a);
        const seguras = classesSeguras(p.tonica, p.modo, a);
        for (const c of seguras) if (!doAcorde.includes(c)) expect(doAcorde).not.toContain(classe(c - 1));
        const subida = Array.from({ length: 8 }, (_, g) => notaDeEfeito(seguras, g));
        subida.slice(1).forEach((n, i) => expect(n).toBeGreaterThan(subida[i]!));
        for (let g = 0; g < 60; g++) expect(notaDeEfeito(seguras, g)).toBeLessThanOrEqual(67 + 26);
      }
    }
  });
});

describe('motivo', () => {
  it('só se completa na fanfarra: fora dela para na dominante', () => {
    expect(PREMIO.g).toEqual([0, 4, 3, 5, 4]);
    expect(PREMIO_COMPLETO.g).toEqual([...PREMIO.g, 7]);
    const usa = (p: Partitura, t: string) => [...(p.introducao ?? []), ...p.forma].some((s) => s.frases?.some((f) => f.tema === t));
    for (const p of TODAS) expect(usa(p, 'completo')).toBe(p.ambiente === 'triunfo');
  });
  it('aparece em todas as horas', () => {
    for (const hora of Object.values(HORA_DA_FASE)) {
      expect(PARTITURAS[hora].forma.some((s) => s.frases?.some((f) => f.tema === 'premio')), hora).toBe(true);
    }
  });
  it('soa com o mesmo contorno em qualquer modo', () => {
    for (const modo of Object.keys(MODOS) as (keyof typeof MODOS)[]) {
      const n = PREMIO.g.map((g) => notaDoGrau(62, modo, g!));
      expect(n.slice(1).map((x, i) => Math.sign(x - n[i]!))).toEqual([1, -1, 1, -1]);
    }
  });
  it('varia sem repetir a variação e sem perder notas', () => {
    const s = criarSorteio(5);
    const proxima = criarVariador(s);
    let antes = '';
    for (let i = 0; i < 300; i++) {
      const v = proxima();
      if (v !== 'igual') expect(v).not.toBe(antes);
      antes = v;
    }
    const t = { g: [0, 2, 1, -1, 0], d: [1.5, 0.5, 1, 1, 4] };
    for (const v of VARIACOES) {
      const u = variar(t, v, s);
      expect(u.g).toHaveLength(u.d.length);
      if (v !== 'aumentar') expect(duracao(u)).toBeCloseTo(duracao(t), 5);
      expect(t.g).toEqual([0, 2, 1, -1, 0]);
    }
  });
});

describe('partituras', () => {
  it('tem canal na orquestra para tudo que toca', () => {
    for (const p of TODAS) {
      for (const s of [...(p.introducao ?? []), ...p.forma]) {
        expect(p.progressoes[s.prog], `${p.ambiente} ${s.prog}`).toBeDefined();
        for (const n of Object.keys(s.com)) expect(p.orquestra[p.camadas[n]!.inst], `${p.ambiente} ${n}`).toBeDefined();
        const total = p.progressoes[s.prog]!.reduce((x, a) => x + a.c, 0);
        for (const f of s.frases ?? []) expect(f.c).toBeLessThan(total);
      }
      for (const v of p.vozes) expect(p.orquestra[v.inst], `${p.ambiente} ${v.inst}`).toBeDefined();
    }
  });
  it('cada hora tem modo e andamento próprios', () => {
    const horas = Object.values(HORA_DA_FASE).map((h) => PARTITURAS[h]);
    expect(new Set(horas.map((p) => p.bpm)).size).toBe(horas.length);
    expect(new Set(horas.map((p) => `${p.tonica} ${p.modo}`)).size).toBe(horas.length);
  });
});

describe('compositor', () => {
  it('repete a música com a mesma semente e muda com outra', () => {
    const nota = (c: Compasso[]) => c.flatMap((x) => x.eventos.map((e) => `${e.inst}${e.nota}@${e.batida.toFixed(3)}`)).join();
    for (const p of TODAS) {
      expect(nota(compor(p, 3, 40))).toBe(nota(compor(p, 3, 40)));
      expect(nota(compor(p, 3, 40))).not.toBe(nota(compor(p, 4, 40)));
    }
  });
  it('por mais de uma hora, entrega só eventos sãos', () => {
    for (const p of TODAS) {
      let segundos = 0;
      let notas = 0;
      const c = criarCompositor(p, 11);
      while (segundos < 4000) {
        const k = c.proximoCompasso();
        segundos += k.segundos;
        notas += k.eventos.length;
        for (const e of k.eventos) {
          if (!(e.batida >= 0 && e.batida < k.batidas + 0.5 && e.dur > 0 && e.vel > 0 && e.vel <= 1 && Number.isInteger(e.nota) && e.nota >= 24 && e.nota <= 108 && Math.abs(e.lado) <= 1)) {
            throw new Error(`${p.ambiente}: ${JSON.stringify(e)}`);
          }
        }
      }
      const porMinuto = (notas / segundos) * 60;
      expect(porMinuto, p.ambiente).toBeGreaterThan(20);
      expect(porMinuto, p.ambiente).toBeLessThan(260);
    }
  });
  it('põe as notas de apoio da melodia dentro do acorde e na região do instrumento', () => {
    for (const p of TODAS) {
      const inst = solistas(p);
      const temPremio = (i: number) => {
        const s = i < 0 ? p.introducao!.at(i)! : p.forma[i % p.forma.length]!;
        return s.frases?.some((f) => typeof f.tema === 'string');
      };
      for (const k of compor(p, 21, 120)) {
        if (temPremio(k.secao)) continue;
        const cl = classesDoAcorde(p.tonica, p.modo, k.acorde);
        for (const e of k.eventos.filter((x) => inst.includes(x.inst))) {
          const voz = p.vozes.find((v) => v.inst === e.inst)!;
          expect(e.nota).toBeGreaterThanOrEqual(voz.faixa[0]);
          expect(e.nota).toBeLessThanOrEqual(voz.faixa[1]);
          if (e.batida < 0.04) expect(cl, `${p.ambiente} ${e.nota}`).toContain(classe(e.nota));
        }
      }
    }
  });
  it('deixa a melodia respirar: mais compassos sem ela do que com ela, ou perto disso', () => {
    for (const h of Object.values(HORA_DA_FASE)) {
      const p = PARTITURAS[h];
      const c = compor(p, 8, 200);
      const cantados = c.filter((k) => k.eventos.some((e) => solistas(p).includes(e.inst))).length;
      expect(cantados / c.length, h).toBeLessThan(0.65);
    }
  });
  it('no suspense, a dissonância se acumula em cada seção e nunca acaba', () => {
    const p = PARTITURAS.suspense;
    const soando = (secao: Compasso[], ate: number): Evento[] =>
      secao.flatMap((k, i) => k.eventos.filter((e) => e.inst === 'cordas' && i + e.batida / 4 <= ate && i + (e.batida + e.dur) / 4 > ate));
    const c = compor(p, 2, 8 * 60);
    for (let s = 0; s < 60; s++) {
      const secao = c.slice(s * 8, s * 8 + 8);
      expect(soando(secao, 7.2).length).toBeGreaterThan(soando(secao, 1.5).length + 3);
    }
  });
});

describe('agendador', () => {
  it('entrega tudo uma vez só, em ordem e sem buraco', () => {
    const p = PARTITURAS.crepusculo;
    const a = new Agendador(criarCompositor(p, 1), 10);
    const todos = a.compor(80).length;
    let recebidos = 0;
    let antes = 0;
    for (let t = 10; t < 95; t += 0.4) {
      for (const e of a.colher(t)) {
        expect(e.quando).toBeGreaterThanOrEqual(antes);
        antes = e.quando;
        recebidos++;
      }
    }
    expect(recebidos).toBe(todos);
    expect(a.pendentes).toBe(0);
  });
  it('depois de um engasgo, continua de onde parou', () => {
    const a = new Agendador(criarCompositor(PARTITURAS.vespera, 1), 0);
    a.compor(30);
    a.colher(5);
    const antes = a.proximo;
    const acorde = a.compassoEm(antes)!.acorde;
    a.empurrar(60);
    expect(a.proximo).toBeCloseTo(antes + 60);
    expect(a.compassoEm(antes + 60)!.acorde).toBe(acorde);
  });
});
