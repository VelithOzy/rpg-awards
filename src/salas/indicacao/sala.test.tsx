import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeAll, expect, it, vi } from 'vitest';
import { agendaDeExemplo } from '@/dados/demoAgenda';
import { api } from '@/nucleo/api';
import { armazemDemo, prepararArmazem } from '@/nucleo/armazem';
import { C } from '@/nucleo/caminhos';
import { useArcano } from '@/nucleo/dados';
import { ligarSessao } from '@/nucleo/sessao';
import SalaIndicacao from './Indicacao';

const esperar = (ms = 60) => act(() => new Promise((ok) => setTimeout(ok, ms)));
const Sala = ({ id = 'mago' }) => {
  const arcano = useArcano(id);
  return arcano ? <SalaIndicacao arcano={arcano} /> : null;
};

beforeAll(async () => {
  vi.stubGlobal('matchMedia', (q: string) => ({ matches: q.includes('reduce') || q.includes('min-width'), media: q, addEventListener() {}, removeEventListener() {} }));
  // Faltam ao jsdom, e o formulário usa os dois.
  Element.prototype.scrollIntoView = () => {};
  vi.stubGlobal('ResizeObserver', class { observe() {} unobserve() {} disconnect() {} });
  await prepararArmazem();
  ligarSessao();
  armazemDemo()!.assumirIdentidade('demo-dudu');
  await api.salvarAgenda(agendaDeExemplo('indicacoes', armazemDemo()!.agora()));
});

afterEach(cleanup);

it('a folha não divide a página com lista nenhuma: as anotadas ficam no verso da carta, a mais nova primeiro, e editar abre na própria folha', async () => {
  render(<Sala />);
  await esperar();
  const pecas = () => [...document.querySelector('.sussurro-miolo')!.children].map((x) => x.classList[0]);
  const antes = pecas();
  expect(antes).toEqual(['sussurro-folha', 'so-leitor', 'sussurro-rodape']);
  expect(document.querySelector('.sussurro-virar')).toBeNull();
  for (const texto of ['Primeira', 'Segunda']) {
    await api.indicar('dudu', 'mago', { texto, campanhaId: 'camp-sal' });
    await esperar();
  }
  expect(pecas()).toEqual(antes);
  fireEvent.click(screen.getByRole('button', { name: 'Ver as suas 2 indicações' }));
  await esperar(400);
  expect([...document.querySelectorAll('.carta-verso .bilhete-texto')].map((x) => x.textContent)).toEqual(['Segunda', 'Primeira']);
  // O que está no verso é para ser usado: a carta deixa de ser uma imagem.
  expect(document.querySelector('.sussurro-carta .carta')!.getAttribute('role')).toBeNull();
  fireEvent.click(screen.getByRole('button', { name: 'Editar: Primeira' }));
  await esperar();
  expect(document.querySelectorAll('.sussurro-folha .edicao')).toHaveLength(1);
  expect(pecas()).toEqual(antes);
  fireEvent.click(screen.getByRole('button', { name: 'Fechar' }));
  await esperar();
  expect(document.querySelector('.edicao')).toBeNull();
  fireEvent.click(screen.getByRole('button', { name: 'Ver a arte' }));
  await esperar(400);
  expect(document.querySelector('.sussurro-carta .carta')!.getAttribute('role')).toBe('img');
  expect(pecas()).toEqual(antes);
});

it('a busca oferece só quem já foi indicado nesta categoria, e o nome que outra pessoa indica chega na hora', async () => {
  await armazemDemo()!.gravar({ [C.citados]: { mago: { 'pers-tonho': true }, sol: { 'npc-neide': true } } });
  render(<Sala />);
  await esperar();
  const nomes = () => [...document.querySelectorAll('[role=option] > span')].map((x) => x.textContent!);
  const campo = screen.getByRole('combobox');
  act(() => campo.focus());
  expect(nomes()).toHaveLength(1);
  expect(nomes()[0]).toContain('Tonho');
  // Escrever também não traz nome de outra categoria.
  fireEvent.change(campo, { target: { value: 'neide' } });
  expect(nomes()).toEqual(['Usar “neide”']);
  fireEvent.change(campo, { target: { value: '' } });
  await act(() => armazemDemo()!.gravar({ [C.citado('mago', 'npc-neide')]: true }));
  expect(nomes()).toHaveLength(2);
});

it('a cena pede só o que aconteceu e a campanha; editar uma antiga não perde quem estava nela', async () => {
  const antiga = { texto: 'A ponte caiu', quem: 'Tonho', campanhaId: 'camp-sal', elencoIds: { 'pers-tonho': true as const } };
  const id = await api.indicar('dudu', 'torre', antiga);
  render(<Sala id="torre" />);
  await esperar();
  expect(screen.queryByRole('combobox', { name: /quem/i })).toBeNull();
  expect(document.querySelectorAll('.escrita textarea, .escrita select, .escrita input')).toHaveLength(2);
  fireEvent.click(document.querySelector('.sussurro-virar')!);
  await esperar(400);
  fireEvent.click(screen.getByRole('button', { name: 'Editar: A ponte caiu' }));
  await esperar();
  expect(document.querySelector('.edicao .ui-busca')).toBeNull();
  fireEvent.change(document.querySelector('.edicao textarea')!, { target: { value: 'A ponte caiu duas vezes' } });
  fireEvent.click(screen.getByRole('button', { name: 'Salvar mudança' }));
  await esperar();
  const salva = await armazemDemo()!.ler<Record<string, unknown>>(C.indicacao('dudu', 'torre', id));
  expect(salva).toMatchObject({ ...antiga, texto: 'A ponte caiu duas vezes', quem: expect.stringContaining('Tonho') });
});
