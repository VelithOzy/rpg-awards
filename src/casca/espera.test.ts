import { describe, expect, it } from 'vitest';
import { agendaDeExemplo } from '@/dados/demoAgenda';
import { faseEm, MARCOS } from '@/nucleo/agenda';
import { FASES } from '@/nucleo/tipos';
import { caminhoDoCeu, ESPERA, faixaDe, trocaDeFaixa, vigiliaEm } from './espera';

const MIN = 60_000, H = 60 * MIN, DIA = 24 * H;

describe('a espera', () => {
  it('a edição de exemplo cai na fase pedida, com o tempo pedido', () => {
    for (const f of FASES) for (const faltam of [undefined, 20_000, MIN, 5 * DIA]) {
      const a = agendaDeExemplo(f, 1e12, faltam);
      expect(faseEm(a, 1e12), f).toBe(f);
      const t = MARCOS.map((m) => a[m]!);
      expect(t).toEqual([...t].sort((x, y) => x - y));
      if (faltam && f !== 'encerrado') expect(vigiliaEm(a, 1e12)!.em - 1e12).toBe(faltam);
    }
  });
  it('cada distância tem a sua frase, e a troca acorda na hora certa', () => {
    expect([30 * DIA, 5 * DIA, 2 * DIA, 10 * H, 3 * H, 30 * MIN, 5 * MIN, 40_000, 9000].map(faixaDe))
      .toEqual(['longe', 'semana', 'dias', 'hoje', 'horas', 'hora', 'minutos', 'minuto', 'instantes']);
    for (const falta of [30 * DIA, 5 * DIA, 61 * MIN, 61_000]) {
      const passa = trocaDeFaixa(falta);
      expect(faixaDe(falta - passa + 1)).toBe(faixaDe(falta));
      expect(faixaDe(falta - passa)).not.toBe(faixaDe(falta));
    }
    for (const falas of Object.values(ESPERA)) for (const f of Object.values(falas)) {
      expect(f.length).toBeLessThan(90);
      expect(f).toMatch(/[.?]$/);
    }
  });
  it('sem a data do fim desta fase, conta para a próxima sem frase trocada', () => {
    const v = vigiliaEm({ indicacoesAbrem: 1, votacaoAbre: 1e6 }, 1000)!;
    expect(v).toMatchObject({ fase: 'indicacoes', marco: 'votacaoAbre', rotulo: 'A votação começa em', frase: null });
    expect(vigiliaEm({ indicacoesAbrem: 1 }, 1000)).toBeNull();
  });
  it('o céu só anda para a frente, corre no último minuto e nunca chega antes da hora', () => {
    const a = agendaDeExemplo('votacao', 0, 9 * DIA - 1000);
    const fim = a.votacaoFecha!;
    let antes = -1;
    for (const t of [0, 1 * DIA, 4 * DIA, 8 * DIA, fim - 2 * MIN, fim - 30_000, fim - 1]) {
      const c = caminhoDoCeu(a, t)!;
      expect(c.para).toBe('lobo');
      expect(c.quanto).toBeGreaterThan(antes);
      antes = c.quanto;
    }
    expect(antes).toBeLessThan(0.9);
    // De dia o papel é claro e o texto da aurora também: o céu quase não cede.
    const show = agendaDeExemplo('cerimonia', 0, 1000);
    expect(caminhoDoCeu(show, 0)!.quanto).toBeLessThanOrEqual(0.2);
    expect(caminhoDoCeu(agendaDeExemplo('encerrado', 0), 0)).toBeNull();
  });
});
