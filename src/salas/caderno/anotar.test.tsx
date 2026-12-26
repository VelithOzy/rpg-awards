import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeAll, expect, it, vi } from 'vitest';
import { agendaDeExemplo } from '@/dados/demoAgenda';
import { api } from '@/nucleo/api';
import { armazemDemo, prepararArmazem } from '@/nucleo/armazem';
import { C } from '@/nucleo/caminhos';
import { ligarSessao } from '@/nucleo/sessao';
import { AnotarRapido } from './AnotarRapido';

const esperar = (ms = 40) => act(() => new Promise((ok) => setTimeout(ok, ms)));

beforeAll(async () => {
  vi.stubGlobal('matchMedia', (q: string) => ({ matches: q.includes('reduce'), media: q, addEventListener() {}, removeEventListener() {} }));
  // Faltam ao jsdom, e o formulário usa os dois.
  Element.prototype.scrollIntoView = () => {};
  vi.stubGlobal('ResizeObserver', class { observe() {} disconnect() {} });
  await prepararArmazem();
  ligarSessao();
  armazemDemo()!.assumirIdentidade('demo-dudu');
  await api.salvarAgenda(agendaDeExemplo('indicacoes', armazemDemo()!.agora()));
});
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

it('a categoria que já encheu não vale, mesmo trazida pelo caderno', async () => {
  await api.configurar({ maxIndicacoes: 1 });
  await api.indicar('dudu', 'mago', { texto: 'A primeira', campanhaId: 'camp-sal' });
  const indicar = vi.spyOn(api, 'indicar');
  render(<AnotarRapido aberto aoFechar={() => {}} arcanoId="mago" />);
  await esperar();
  fireEvent.change(document.querySelector('.anotar textarea')!, { target: { value: 'A que passa do limite' } });
  fireEvent.change(document.querySelector('.anotar select')!, { target: { value: 'camp-sal' } });
  await esperar();
  fireEvent.click(document.querySelector('.anotar-enviar')!);
  await esperar();
  expect(indicar).not.toHaveBeenCalled();
  expect(screen.getByText('Escolha a categoria.')).toBeTruthy();
});

it('com espaço, a categoria trazida pelo caderno segue escolhida e a indicação é anotada', async () => {
  await api.configurar({ maxIndicacoes: 2 });
  const indicar = vi.spyOn(api, 'indicar');
  render(<AnotarRapido aberto aoFechar={() => {}} arcanoId="mago" />);
  await esperar();
  fireEvent.change(document.querySelector('.anotar textarea')!, { target: { value: 'A segunda, que cabe' } });
  fireEvent.change(document.querySelector('.anotar select')!, { target: { value: 'camp-sal' } });
  await esperar();
  fireEvent.click(document.querySelector('.anotar-enviar')!);
  await esperar(80);
  expect(indicar).toHaveBeenCalledOnce();
  expect(indicar.mock.calls[0]![1]).toBe('mago');
});

it('só aparece no texto quem já foi indicado na categoria escolhida', async () => {
  await api.configurar({ maxIndicacoes: 0 });
  await armazemDemo()!.gravar({ [C.citados]: { mago: { 'pers-tonho': true }, sol: { 'npc-neide': true } } });
  render(<AnotarRapido aberto aoFechar={() => {}} />);
  await esperar();
  fireEvent.change(document.querySelector('.anotar textarea')!, { target: { value: 'O Tonho brigou com a Dona Neide do Pastel' } });
  await esperar();
  const fichas = () => [...document.querySelectorAll('.anotar-citados .ui-ficha')].map((x) => x.textContent);
  expect(fichas()).toEqual([]);
  for (const [id, nome] of [['mago', 'Tonho'], ['sol', 'Neide']] as const) {
    fireEvent.click(document.querySelector(`.anotar input[value="${id}"]`)!);
    await esperar();
    expect(fichas()).toHaveLength(1);
    expect(fichas()[0]).toContain(nome);
  }
  // Cena não pergunta quem estava.
  await armazemDemo()!.gravar({ [C.citado('torre', 'pers-tonho')]: true });
  fireEvent.click(document.querySelector('.anotar input[value="torre"]')!);
  await esperar();
  expect(fichas()).toEqual([]);
});
