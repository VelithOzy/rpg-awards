import { describe, expect, it } from 'vitest';
import type { Arcano, Jogador } from '@/nucleo/tipos';
import { lerLocal } from '@/oraculo/local';
import { deixarAConferir } from '@/oraculo/gestos';
import { porId } from '@/oraculo/modelo';
import { entradaDaSemente } from '@/oraculo/semente';
import { celula, emCsv, emJson, emMarkdown } from './exportar';
import { montar } from './montar';

const e = entradaDaSemente();
const arcanos = e.arcanos.map((a) => ({ ...a, romano: String(a.numero), tintas: { papel: '#fff', tinta: '#000', realce: '#000' }, ativo: true })) as unknown as Arcano[];
const jogadores = [...new Set(e.indicacoes.map((i) => i.jogadorId))].map((id, k) => ({ id, nome: `Pessoa ${k} Zeta`, sigilo: k }) as unknown as Jogador);
const lida = lerLocal(e, 'l', 1000);
const uma = Object.values(lida.arcanos)[0]!;
const leitura = deixarAConferir(lida, [uma.grupos[0]!.membros[0]!], uma.arcanoId, porId(e.indicacoes));
const fontes = { titulo: 'Prêmio', agora: Date.now(), arcanos, indicacoes: e.indicacoes, jogadores, leitura, indicados: {}, vereditos: null };
const r = montar(fontes);
const falas = (x: typeof r) => x.categorias.flatMap((c) => [...c.ranking.flatMap((g) => g.falas), ...c.aConferir]);

describe('montar', () => {
  it('nenhuma indicação some, com ou sem leitura', () => {
    expect(falas(r)).toHaveLength(e.indicacoes.length);
    expect(falas(montar({ ...fontes, leitura: null }))).toHaveLength(e.indicacoes.length);
    expect(r.porDia.reduce((s, d) => s + d.quantas, 0)).toBe(e.indicacoes.length);
    expect(r.participacao.reduce((s, p) => s + p.indicacoes, 0)).toBe(e.indicacoes.length);
  });
  it('ordena por pessoas distintas', () => {
    for (const c of r.categorias) c.ranking.reduce((antes, g) => (expect(g.pessoas).toBeLessThanOrEqual(antes), g.pessoas), Infinity);
  });
  it('sem permissão, nada do resultado sai em lugar nenhum', () => {
    expect(r.resultados).toBeNull();
    expect(emMarkdown(r, true)).not.toContain('Vencedores');
    expect(JSON.parse(emJson(r, true)).resultados).toBeNull();
  });
});

describe('exportar', () => {
  it('sem nomes, ninguém é identificado', () => {
    for (const f of [emMarkdown, emJson, emCsv]) {
      expect(f(r, false)).not.toMatch(/Zeta/);
      expect(f(r, true)).toMatch(/Zeta/);
    }
  });
  it('CSV: uma linha por indicação', () => {
    const csv = emCsv(r, true);
    expect(csv.startsWith('\ufeff')).toBe(true);
    expect(csv.trim().split('\r\n')).toHaveLength(e.indicacoes.length + 1);
  });
  it.each(['=1+1', '+55', '-2', '@SUM(A1)', ' =1', '\t=1', '\r=1', '\n=cmd', '＝1+1', '＋1', '\u200b=1', '"=1', '%0A=1', '|calc'])('CSV: %j não vira fórmula', (t) => {
    expect(celula(t).startsWith(`"'`)).toBe(true);
  });
  it('CSV: aspas, ponto e vírgula e texto comum', () => {
    expect(celula('disse "oi"; saiu')).toBe('"disse ""oi""; saiu"');
    expect(celula(3)).toBe('3');
    expect(celula('Seu Osmar')).toBe('"Seu Osmar"');
  });
  it('Markdown: texto de jogador não vira marcação', () => {
    const ruim = { ...e.indicacoes[0]!, texto: '# título\n<img src=x> [a](b) *c*' };
    const saida = emMarkdown(montar({ ...fontes, leitura: null, indicacoes: [ruim] }), false);
    expect(saida).not.toMatch(/^# título|(?<!\\)<img|(?<!\\)\[a/m);
  });
});
