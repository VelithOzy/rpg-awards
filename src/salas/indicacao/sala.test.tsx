import { act, fireEvent, render, screen } from '@testing-library/react';
import { beforeAll, expect, it, vi } from 'vitest';
import { agendaDeExemplo } from '@/dados/demoAgenda';
import { api } from '@/nucleo/api';
import { armazemDemo, prepararArmazem } from '@/nucleo/armazem';
import { useArcano } from '@/nucleo/dados';
import { ligarSessao } from '@/nucleo/sessao';
import SalaIndicacao from './Indicacao';

const esperar = (ms = 60) => act(() => new Promise((ok) => setTimeout(ok, ms)));
const Sala = () => {
  const arcano = useArcano('mago');
  return arcano ? <SalaIndicacao arcano={arcano} /> : null;
};

beforeAll(async () => {
  vi.stubGlobal('matchMedia', (q: string) => ({ matches: q.includes('reduce'), media: q, addEventListener() {}, removeEventListener() {} }));
  // Faltam ao jsdom, e o formulário usa os dois.
  Element.prototype.scrollIntoView = () => {};
  vi.stubGlobal('ResizeObserver', class { observe() {} unobserve() {} disconnect() {} });
  await prepararArmazem();
  ligarSessao();
  armazemDemo()!.assumirIdentidade('demo-dudu');
  await api.salvarAgenda(agendaDeExemplo('indicacoes', armazemDemo()!.agora()));
});

it('as anotadas têm lugar reservado, a mais nova vem primeiro, e editar abre na própria folha', async () => {
  render(<Sala />);
  await esperar();
  const pecas = () => [...document.querySelector('.sussurro-miolo')!.children].map((x) => x.classList[0]);
  const antes = pecas();
  expect(antes).toEqual(['sussurro-folha', 'sussurro-lista', 'sussurro-rodape']);
  for (const texto of ['Primeira', 'Segunda']) {
    await api.indicar('dudu', 'mago', { texto, campanhaId: 'camp-sal' });
    await esperar();
  }
  expect(pecas()).toEqual(antes);
  expect([...document.querySelectorAll('.bilhete-texto')].slice(0, 2).map((x) => x.textContent)).toEqual(['Segunda', 'Primeira']);
  fireEvent.click(screen.getByRole('button', { name: 'Editar: Primeira' }));
  await esperar();
  expect(document.querySelectorAll('.sussurro-folha .edicao')).toHaveLength(1);
  expect(document.querySelector('.sussurro-lista .edicao')).toBeNull();
  expect(pecas()).toEqual(antes);
  fireEvent.click(screen.getByRole('button', { name: 'Fechar' }));
  await esperar();
  expect(document.querySelector('.edicao')).toBeNull();
  expect(pecas()).toEqual(antes);
});
