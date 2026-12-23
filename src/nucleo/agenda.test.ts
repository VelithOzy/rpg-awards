import { describe, expect, it } from 'vitest';
import { agendaPara, andamentoDaFase, conferirAgenda, dataPulada, faseEm, MARCOS, proximaVirada } from './agenda';
import { type Agenda, FASES } from './tipos';

const cheia: Agenda = Object.fromEntries(MARCOS.map((m, i) => [m, (i + 1) * 100]));

describe('agenda', () => {
  it('cada data abre a fase seguinte, no instante exato', () => {
    expect(faseEm(undefined, 1e15)).toBe('vespera');
    FASES.forEach((f, i) => {
      expect(faseEm(cheia, i * 100)).toBe(f);
      expect(faseEm(cheia, i * 100 + 99)).toBe(f);
    });
  });
  it('data que falta no meio não trava a noite', () => {
    expect(faseEm({ indicacoesAbrem: 100, votacaoAbre: 300 }, 300)).toBe('votacao');
    expect(faseEm({ cerimoniaAbre: 500 }, 600)).toBe('cerimonia');
  });
  it('a próxima virada é a primeira com data depois da fase de agora', () => {
    expect(proximaVirada(cheia, 0)).toEqual({ marco: 'indicacoesAbrem', em: 100, fase: 'indicacoes' });
    expect(proximaVirada({ indicacoesAbrem: 100, votacaoAbre: 300 }, 150)).toEqual({ marco: 'votacaoAbre', em: 300, fase: 'votacao' });
    expect(proximaVirada(cheia, 600)).toBeNull();
    expect(proximaVirada(undefined, 0)).toBeNull();
  });
  it('o andamento vai de 0 a 1 dentro da fase', () => {
    expect(andamentoDaFase(cheia, 100)).toBe(0);
    expect(andamentoDaFase(cheia, 150)).toBe(0.5);
    expect(andamentoDaFase(cheia, 199)).toBeCloseTo(0.99);
    expect(andamentoDaFase(cheia, 700)).toBe(0);
    const longe = 60 * 86_400_000;
    expect(andamentoDaFase({ indicacoesAbrem: longe }, 0)).toBe(0);
    expect(andamentoDaFase({ indicacoesAbrem: longe }, longe - 7 * 86_400_000)).toBeCloseTo(0.5);
  });
  it('ir para qualquer fase, de qualquer agenda, chega nela', () => {
    for (const a of [undefined, {}, cheia, { votacaoAbre: 300 }, { indicacoesFecham: 200, cerimoniaFecha: 600 }] as (Agenda | undefined)[])
      for (const agora of [50, 100, 250, 450, 900])
        for (const f of FASES) {
          const nova = agendaPara(a, f, agora);
          expect(faseEm(nova, agora), `${JSON.stringify(a)} ${agora} ${f}`).toBe(f);
          // O que ainda ia acontecer depois da fase pedida continua marcado.
          MARCOS.slice(FASES.indexOf(f)).forEach((m) => expect(nova[m]).toBe((a?.[m] ?? 0) > agora ? a![m] : undefined));
        }
  });
  it('voltar uma fase guarda a data em que ela abriu', () => {
    expect(agendaPara(cheia, 'indicacoes', 250)).toEqual({ ...cheia, indicacoesFecham: undefined });
  });
  it('avisa a fase sem data por onde a noite passaria direto', () => {
    expect(dataPulada(cheia, 50)).toBeNull();
    expect(dataPulada({ ...cheia, indicacoesAbrem: undefined }, 50)).toBe('indicacoesAbrem');
    expect(dataPulada({ ...cheia, votacaoAbre: undefined }, 250)).toBe('votacaoAbre');
    // Sem data no fim não pula nada: a noite só espera.
    expect(dataPulada({ indicacoesAbrem: 100 }, 50)).toBeNull();
    expect(dataPulada(undefined, 50)).toBeNull();
    expect(dataPulada({ ...cheia, indicacoesAbrem: undefined }, 250)).toBeNull();
  });
  it('aponta a data fora de ordem, pulando as vazias', () => {
    expect(conferirAgenda(cheia)).toEqual({});
    expect(conferirAgenda({ indicacoesAbrem: 5, votacaoAbre: 5 })).toEqual({ votacaoAbre: 'Precisa vir depois de "as indicações abrem".' });
  });
});
