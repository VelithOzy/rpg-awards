import { describe, expect, it } from 'vitest';
import type { Folego } from '@/ui/folego';
import { criarGovernador, type Janela } from './governador';

const boa: Janela = { quadro: 16.7, ocupada: 0.2, carga: 0.05, atraso: 0 };
const processador: Janela = { quadro: 33, ocupada: 0.95, carga: 0.1, atraso: 0 };
const placa: Janela = { quadro: 33, ocupada: 0.1, carga: 0.8, atraso: 1 };
const novo = (nivel = 0, folego: Folego = 2) => {
  const g = criarGovernador({ nivel, folego });
  return { g, viver: (j: Janela, vezes = 1, preso = false) => { for (let i = 0; i < vezes; i++) g.julgar(j, preso); return [g.nivel, g.folego]; } };
};

describe('governador', () => {
  it('processador lento tira o fôlego e não encosta no céu', () => {
    const { viver } = novo();
    expect(viver(processador)).toEqual([0, 2]);
    expect(viver(processador)).toEqual([0, 1]);
    expect(viver(processador, 10)).toEqual([0, 0]);
  });
  it('um tranco solto não é lentidão', () => {
    const { viver } = novo();
    for (let i = 0; i < 9; i++) viver(i % 2 ? boa : processador);
    expect(viver(boa)).toEqual([0, 2]);
  });
  it('placa cansada rebaixa o céu, depois também o enfeite', () => {
    const { viver } = novo();
    expect(viver(placa)).toEqual([1, 2]);
    expect(viver(placa)).toEqual([2, 2]);
    expect(viver(placa)).toEqual([2, 1]);
    expect(viver(placa, 9)).toEqual([4, 0]);
    expect(novo().viver({ ...placa, carga: 2 })).toEqual([2, 2]);
  });
  it('tela que só dá 30 quadros por segundo não é culpa de ninguém', () => {
    expect(novo().viver({ quadro: 33.3, ocupada: 0.1, carga: 0.05, atraso: 0 }, 50)).toEqual([0, 2]);
  });
  it('placa em marcha lenta, com carga alta mas em dia, fica como está', () => {
    expect(novo().viver({ ...boa, carga: 0.9 }, 50)).toEqual([0, 2]);
    expect(novo().viver({ ...processador, carga: 0.9 }, 10)).toEqual([0, 0]);
    expect(novo().viver({ ...processador, atraso: 0.9 }, 10)).toEqual([0, 0]);
  });
  it('sobe devagar, e desiste se não couber', () => {
    const { viver } = novo(2);
    expect(viver(boa, 6)).toEqual([2, 2]);
    expect(viver(boa)).toEqual([1, 2]);
    expect(viver(placa)).toEqual([2, 2]);
    expect(viver(boa, 200)).toEqual([2, 2]);
  });
  it('o fôlego volta um degrau por visita, só depois de um minuto livre, e nunca se caiu nela', () => {
    const { viver } = novo(1, 0);
    expect(viver(boa, 14)).toEqual([0, 0]);
    expect(viver(boa, 300)).toEqual([0, 1]);
    const outro = novo(0, 2);
    outro.viver(processador, 2);
    expect(outro.viver(boa, 300)).toEqual([0, 1]);
  });
  it('no meio de uma cena o enfeite não muda; o céu ainda pode aliviar', () => {
    expect(novo().viver(processador, 9, true)).toEqual([0, 2]);
    expect(novo().viver(placa, 9, true)).toEqual([4, 2]);
    expect(novo(1, 1).viver(boa, 300, true)).toEqual([1, 1]);
  });
});
