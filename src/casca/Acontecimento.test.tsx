import { act, cleanup, render, screen } from '@testing-library/react';
import { afterEach, beforeAll, beforeEach, expect, it, vi } from 'vitest';
import { Router } from 'wouter';
import { memoryLocation } from 'wouter/memory-location';
import { agendaDeExemplo } from '@/dados/demoAgenda';
import { api } from '@/nucleo/api';
import { armazemDemo, prepararArmazem } from '@/nucleo/armazem';
import { ligarSessao } from '@/nucleo/sessao';
import type { Fase } from '@/nucleo/tipos';
import { Avisos } from '@/ui';
import { Acontecimento } from './Acontecimento';
import { observarEscrita } from './escrita';
import { lerRota } from './rotas';

const esperar = (ms = 30) => act(() => new Promise((ok) => setTimeout(ok, ms)));
const irPara = (fase: Fase) => api.salvarAgenda(agendaDeExemplo(fase, armazemDemo()!.agora()));
beforeAll(async () => {
  vi.stubGlobal('matchMedia', (q: string) => ({ matches: q.includes('reduce'), media: q, addEventListener() {}, removeEventListener() {} }));
  await prepararArmazem();
  ligarSessao();
  observarEscrita();
});
beforeEach(() => armazemDemo()!.assumirIdentidade('demo-bia'));
afterEach(cleanup);

/** O acontecimento, os avisos e, na sala de indicação, um campo. */
function abrir(local: string) {
  const { hook } = memoryLocation({ path: local });
  const Cena = ({ local }: { local: string }) => (
    <Router hook={hook}>{local.startsWith('/arcano') && <textarea aria-label="texto" />}<Acontecimento rota={lerRota(local)} /><Avisos /></Router>
  );
  const { rerender } = render(<Cena local={local} />);
  return (para: string) => rerender(<Cena local={para} />);
}

it('o aviso do texto em aberto muda quando a pessoa sai da sala, e ainda copia o que ela escreveu', async () => {
  await irPara('indicacoes');
  localStorage.setItem('demo:rpga:fase-vista:bia', 'indicacoes');
  const ir = abrir('/arcano/torre');
  await esperar();
  const campo = screen.getByLabelText<HTMLTextAreaElement>('texto');
  campo.value = 'o navio partiu ao meio';
  campo.dispatchEvent(new Event('input', { bubbles: true }));
  await act(() => irPara('votacao'));
  await esperar();
  expect(screen.getByText(/continua na tela/)).toBeTruthy();

  ir('/ceu');
  await esperar();
  expect(screen.queryByText(/continua na tela/)).toBeNull();
  expect(screen.getByText('Guardei neste aparelho o que você escreveu.')).toBeTruthy();
  const writeText = vi.fn().mockResolvedValue(undefined);
  vi.stubGlobal('navigator', Object.assign(Object.create(navigator), { clipboard: { writeText } }));
  await act(async () => screen.getByRole('button', { name: 'Copiar texto' }).click());
  expect(writeText).toHaveBeenCalledWith('o navio partiu ao meio');
});

it('o convite para o salão some quando a pessoa chega lá por outro caminho', async () => {
  await irPara('cerimonia');
  localStorage.setItem('demo:rpga:fase-vista:bia', 'cerimonia');
  const ir = abrir('/cerimonia');
  await esperar();
  await act(() => irPara('encerrado'));
  await esperar();
  expect(screen.getByRole('button', { name: 'Visitar o salão' })).toBeTruthy();
  ir('/ceu');
  await esperar(300);
  expect(screen.getByRole('button', { name: 'Visitar o salão' })).toBeTruthy();
  ir('/salao');
  await esperar(300);
  expect(screen.queryByRole('button', { name: 'Visitar o salão' })).toBeNull();
});
