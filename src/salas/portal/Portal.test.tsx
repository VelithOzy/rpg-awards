import { act, cleanup, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeAll, expect, it, vi } from 'vitest';
import { Route, Router } from 'wouter';
import { memoryLocation } from 'wouter/memory-location';
import { api } from '@/nucleo/api';
import { armazem, prepararArmazem } from '@/nucleo/armazem';
import { C } from '@/nucleo/caminhos';
import { ligarSessao } from '@/nucleo/sessao';
import Portal from './Portal';

beforeAll(async () => {
  // Movimento reduzido: a travessia vira um corte e o teste não depende de animação.
  vi.stubGlobal('matchMedia', (q: string) => ({ matches: q.includes('reduce'), media: q, addEventListener() {}, removeEventListener() {} }));
  await prepararArmazem();
  ligarSessao();
});
afterEach(async () => {
  cleanup();
  await act(() => armazem().sair());
});

function abrir(path: string) {
  const { hook, history } = memoryLocation({ path, record: true });
  render(<Router hook={hook}><Route path="/" component={Portal} /><Route path="/c/:codigo" component={Portal} /></Router>);
  return history;
}

it('link velho e código novo digitado: entra, e o endereço passa a ser o do convite aceito', async () => {
  const gente = userEvent.setup();
  const lugares = abrir('/c/VELHO2020');
  await gente.click(await screen.findByRole('button', { name: 'Virar a sua carta' }));
  await gente.type(await screen.findByLabelText('Código do convite'), 'dudu 2027');
  await gente.click(screen.getByRole('button', { name: 'Entrar' }));
  await waitFor(() => expect(lugares.at(-1)).toBe('/ceu'), { timeout: 5000 });
  expect(lugares).not.toContain('/c/VELHO2020');
}, 10_000);

it('convite trocado pelo mestre: o portal conta o que houve', async () => {
  await api.entrarComConvite('BIA2027');
  abrir('/');
  expect(screen.queryByText(/O seu convite mudou/)).toBeNull();
  await act(() => armazem().gravar({ [C.convite('BIA2027')]: null }));
  expect(await screen.findByText(/O seu convite mudou/)).toBeTruthy();
});
