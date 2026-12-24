import { describe, expect, it } from 'vitest';
import { FASES } from '@/nucleo/tipos';
import { CHEGADA, escreverRoteiro, PRELUDIO, type Roteiro, type TipoDeMarca } from '@/virada/roteiro';
import { classe, MODOS } from '../musica/teoria';
import { PARTITURAS } from '../musica/partituras';
import { compor } from './compor';
import { sustenta } from './orquestra';
import { classesDaCifra, type Nota, type Peca } from './pauta';

const roteiros: Roteiro[] = FASES.slice(1).flatMap((f, i) => [PRELUDIO, CHEGADA].map((p) => escreverRoteiro(FASES[i]!, f, p)));
roteiros.push(...FASES.slice(0, -1).map((f, i) => escreverRoteiro(FASES[i + 1]!, f, CHEGADA)));
const pecas = roteiros.map((r) => [`${r.ato} em ${r.hora}, prelúdio de ${r.preludio}`, compor(r)] as const);

const NOMES = ['C', 'C#', 'D', 'Eb', 'E', 'F', 'F#', 'G', 'G#', 'A', 'Bb', 'B'];
const nome = (n: number) => `${NOMES[classe(n)]}${Math.floor(n / 12) - 1}`;
const trechoEm = (p: Peca, t: number) => p.harmonia.filter((h) => h.em <= t + 0.03).at(-1)!;
const cifraEm = (p: Peca, t: number) => trechoEm(p, t).cifra;
const diz = (n: Nota) => `${n.voz} ${nome(n.n)} em ${n.em.toFixed(2)}`;

describe.each(pecas)('%s', (_, p) => {
  const { r } = p;
  it('toda nota é do acorde escrito, ou passa depressa por uma nota do modo', () => {
    const { tonica, modo } = PARTITURAS[r.hora];
    const erradas = p.notas.filter((n) => {
      if (n.fora) return false;
      if (classesDaCifra(cifraEm(p, n.em)).includes(classe(n.n))) return false;
      const doPreludio = n.em < -0.05;
      const escala = MODOS[trechoEm(p, n.em).modo ?? modo].map((g) => classe(tonica + g));
      return doPreludio || (sustenta(n.voz) && n.dur > r.batida * 1.55) || !escala.includes(classe(n.n));
    });
    expect(erradas.map((n) => `${diz(n)} sobre ${cifraEm(p, n.em)}`)).toEqual([]);
  });
  it('duas vozes nunca ficam presas em semitom ou nona menor sem querer', () => {
    const longas = p.notas.filter((n) => sustenta(n.voz) && !n.fora);
    const choques = new Set<string>();
    for (const [i, a] of longas.entries()) {
      for (const b of longas.slice(i + 1)) {
        const juntas = Math.min(a.em + a.dur, b.em + b.dur) - Math.max(a.em, b.em);
        const d = Math.abs(a.n - b.n);
        if (juntas < 0.3 || (d !== 1 && d !== 13)) continue;
        // Nona menor sobre a fundamental da dominante: está escrita na cifra.
        if (/7b9|9$/.test(cifraEm(p, Math.max(a.em, b.em))) && Math.max(a.em, b.em) < 0) continue;
        choques.add(`${diz(a)} com ${diz(b)} por ${juntas.toFixed(2)} s sobre ${cifraEm(p, Math.max(a.em, b.em))}`);
      }
    }
    expect([...choques]).toEqual([]);
  });
  it('a mesma voz não salta mais que uma oitava, e quem sustenta não passa de uma sexta sem motivo', () => {
    const fios = new Map<number, Nota[]>();
    for (const n of p.notas) if (n.fio) fios.set(n.fio, [...(fios.get(n.fio) ?? []), n]);
    const saltos: string[] = [];
    for (const f of fios.values()) {
      f.sort((a, b) => a.em - b.em);
      f.slice(1).forEach((n, i) => {
        const d = Math.abs(n.n - f[i]!.n);
        if (d > (sustenta(n.voz) && !['baixos', 'celos'].includes(n.voz) ? 9 : 14)) saltos.push(`${diz(f[i]!)} para ${nome(n.n)} (${d})`);
      });
    }
    expect(saltos).toEqual([]);
  });
  it('cada marca do roteiro tem uma nota ou um golpe exatamente nela', () => {
    const mudas: TipoDeMarca[] = ['silencio', 'sol'];
    for (const m of r.marcas) {
      if (mudas.includes(m.tipo)) continue;
      expect([...p.notas, ...p.ruidos].some((n) => Math.abs(n.em - m.em) < 1e-6), `${m.tipo} ${m.n ?? ''}`).toBe(true);
    }
  });
  it('é tocável: notas sãs, dentro da peça e em quantidade que um celular aguenta', () => {
    for (const n of p.notas) {
      expect(n.n, diz(n)).toBeGreaterThanOrEqual(24);
      expect(n.n, diz(n)).toBeLessThanOrEqual(108);
      expect(n.v > 0 && n.v <= 1.45 && n.dur > 0, `${diz(n)} v ${n.v} dur ${n.dur}`).toBe(true);
      expect(n.em).toBeGreaterThanOrEqual(-r.preludio - 0.02);
      expect(n.em).toBeLessThan(r.fim);
    }
    expect(p.notas.length).toBeLessThan(700);
    // Vozes ao mesmo tempo, contando a cauda escrita.
    let pico = 0;
    for (let t = -r.preludio; t < r.fim; t += 0.1) pico = Math.max(pico, p.notas.filter((n) => sustenta(n.voz) && n.em <= t && n.em + n.dur > t).length);
    expect(pico).toBeLessThan(56);
  });
  it('a mesma peça sai igual toda vez', () => {
    expect(compor(r)).toEqual(p);
  });
});

describe('silêncio', () => {
  it('entre o dragão apagado e o uivo, nenhuma nota nasce nem atravessa', () => {
    const r = escreverRoteiro('votacao', 'apuracao');
    const m = r.marcas.find((x) => x.tipo === 'silencio')!;
    const p = compor(r);
    expect(p.cortes.some((c) => Math.abs(c.em - m.em) < 1e-6 && c.sobra === 0)).toBe(true);
    expect([...p.notas, ...p.ruidos].filter((n) => n.em > m.em && n.em < m.ate! - 0.15)).toEqual([]);
  });
});
