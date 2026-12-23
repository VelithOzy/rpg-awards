import { describe, expect, it } from 'vitest';
import { conferirAgenda, MARCOS } from '@/nucleo/agenda';
import { porExtenso } from '@/nucleo/agenda';
import { novoFim } from './prolongar';
import { sugerirDatas } from './sugestao';

describe('calendário', () => {
  const agora = new Date(2027, 0, 5, 15, 30).getTime();
  it('sugere uma edição inteira, em ordem, com a cerimônia no sábado', () => {
    const a = sugerirDatas({}, agora);
    expect(Object.keys(a)).toEqual([...MARCOS]);
    expect(conferirAgenda(a)).toEqual({});
    expect(new Date(a.cerimoniaAbre!).getDay()).toBe(6);
    expect(new Date(a.indicacoesAbrem!).getHours()).toBe(20);
  });
  it('só preenche o que falta, sem passar por cima do que o mestre marcou', () => {
    const minha = { indicacoesFecham: agora + 5 * 86_400_000, votacaoAbre: agora + 6 * 86_400_000 };
    const s = sugerirDatas(minha, agora);
    expect(s).not.toHaveProperty('votacaoAbre');
    expect(conferirAgenda({ ...minha, ...s })).toEqual({});
    const apertada = { indicacoesAbrem: agora, votacaoAbre: agora + 3_600_000 };
    expect(conferirAgenda({ ...apertada, ...sugerirDatas(apertada, agora) })).toEqual({});
  });
  it('escreve a data como se fala', () => {
    expect(porExtenso(new Date(2027, 1, 6, 20, 0).getTime())).toBe('sábado, 6 de fevereiro, às 20h');
    expect(porExtenso(new Date(2027, 1, 7, 9, 5).getTime())).toBe('domingo, 7 de fevereiro, às 9h05');
  });
  it('a cerimônia que atrasa ganha quinze minutos, e só quando está para acabar', () => {
    expect(novoFim(100 * 60_000, 90 * 60_000)).toBeNull();
    expect(novoFim(100 * 60_000, 96 * 60_000)).toBe(115 * 60_000);
    expect(novoFim(100 * 60_000, 130 * 60_000)).toBe(145 * 60_000);
  });
});
