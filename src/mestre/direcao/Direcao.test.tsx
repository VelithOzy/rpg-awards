import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { agendaDeExemplo } from '@/dados/demoAgenda';
import { api } from '@/nucleo/api';
import { usarArmazem } from '@/nucleo/armazem';
import { criarArmazemDemo } from '@/nucleo/armazem/demo';
import { C } from '@/nucleo/caminhos';
import type { Palco } from '@/nucleo/tipos';

vi.mock('./Miniatura', () => ({ Miniatura: () => null }));
vi.mock('./Ensaio', () => ({ Ensaio: () => null }));
import Direcao from './Direcao';

let loja: ReturnType<typeof criarArmazemDemo>;
const palco = () => loja.ler<Palco>(C.palco);
/** Como se a cena estivesse no ar há `s` segundos, posta por outra aba. */
const noAr = (cena: Palco['cena'], seq: number, s: number) => act(() => loja.gravar({ [C.palco]: { cena, seq, desde: loja.agora() - s * 1000 } }));
const passar = (ms: number) => act(() => new Promise((ok) => setTimeout(ok, ms)));
const botao = () => screen.getByRole('button', { name: /Próxima cena|embaralharem/ });

beforeAll(() => {
  vi.stubGlobal('ResizeObserver', class { observe() {} unobserve() {} disconnect() {} });
  Element.prototype.scrollTo ??= () => {};
  // Uma loja só: as escutas de useNo sobrevivem alguns segundos entre um teste e outro.
  localStorage.clear();
  loja = criarArmazemDemo(() => ({}));
  usarArmazem(loja);
});
beforeEach(async () => {
  await loja.gravar({
    [C.palco]: null, [C.revelados]: null,
    [C.agenda]: agendaDeExemplo('cerimonia', loja.agora()),
    [C.indicado('mago', 'm1')]: { nome: 'M1', ordem: 0 }, [C.indicado('mago', 'm2')]: { nome: 'M2', ordem: 1 },
    [C.voto('ana', 'mago')]: { primeira: 'm1', segunda: 'm2', em: 1 },
  });
});
afterEach(cleanup);

describe('direção: um toque, uma cena', () => {
  it('segura o avanço que chega logo depois de outra aba trocar a cena', async () => {
    await noAr({ tipo: 'arcano', arcanoId: 'mago' }, 5, 60);
    render(<Direcao />);
    await waitFor(botao);
    await passar(950);
    await noAr({ tipo: 'indicados', arcanoId: 'mago' }, 6, 0);
    fireEvent.click(botao());
    await passar(50);
    expect((await palco())!.seq).toBe(6);
    await passar(950);
    fireEvent.click(botao());
    await waitFor(async () => expect((await palco())!.cena.tipo).toBe('suspense'));
  });

  it('não revela enquanto as cartas embaralham; depois, um toque basta', async () => {
    await noAr({ tipo: 'suspense', arcanoId: 'mago' }, 5, 5.5);
    render(<Direcao />);
    await waitFor(botao);
    await passar(950);
    expect(botao().getAttribute('aria-disabled')).toBe('true');
    fireEvent.keyDown(window.document.body, { key: ' ' });
    fireEvent.click(botao());
    await passar(50);
    expect((await palco())!.seq).toBe(5);
    await passar(900);
    fireEvent.click(botao());
    await waitFor(async () => expect((await palco())!.cena.tipo).toBe('revelacao'));
    const { vencedores } = (await loja.ler<{ vencedores: object }>(C.revelado('mago')))!;
    expect(vencedores).toEqual({ m1: true });
  });

  it('Enter preso no botão não vira fila de cliques', async () => {
    const dirigir = vi.spyOn(api, 'dirigir');
    render(<Direcao />);
    await waitFor(botao);
    // fireEvent devolve false quando a ação padrão, o clique, foi impedida.
    expect(fireEvent.keyDown(botao(), { key: 'Enter' })).toBe(true);
    expect(fireEvent.keyDown(botao(), { key: 'Enter', repeat: true })).toBe(false);
    expect(dirigir).not.toHaveBeenCalled();
  });
});
