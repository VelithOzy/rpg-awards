import { act, cleanup, render, screen } from '@testing-library/react';
import { afterEach, beforeAll, beforeEach, expect, it, vi } from 'vitest';
import { ARCANOS } from '@/dados/arcanos';
import { agendaDeExemplo } from '@/dados/demoAgenda';
import { api } from '@/nucleo/api';
import { armazemDemo, prepararArmazem } from '@/nucleo/armazem';
import { C } from '@/nucleo/caminhos';
import { ligarSessao } from '@/nucleo/sessao';
import type { Voto } from '@/nucleo/tipos';
import { Avisos, definirMovimento } from '@/ui';
import { guardarRascunho, largarEnvio, lerRascunho, semLacre } from './escolhas';
import { marcarVista } from './pendentes';
import Votacao from './Votacao';

// Segurar o lacre é gesto; aqui basta o que ele chama.
vi.mock('@/carta', async (original) => ({
  ...(await original<typeof import('@/carta')>()),
  SegurarParaSelar: ({ aoSelar }: { aoSelar: () => Promise<void> }) => <button type="button" onClick={() => void aoSelar().catch(() => {})}>selar</button>,
}));

const arcano = ARCANOS.find((a) => a.id === 'torre')!;
const VOTO = C.voto('caju', 'torre');
const novo = { primeira: 'torre-2', segunda: 'torre-1' };
const votar = api.votar;
const esperar = (ms: number) => act(() => new Promise((ok) => setTimeout(ok, ms)));
const banco = () => armazemDemo()!;

beforeAll(async () => {
  vi.stubGlobal('matchMedia', (q: string) => ({ matches: q.includes('reduce'), media: q, addEventListener() {}, removeEventListener() {} }));
  for (const nome of ['ResizeObserver', 'IntersectionObserver']) vi.stubGlobal(nome, class { observe() {} unobserve() {} disconnect() {} });
  await prepararArmazem();
  ligarSessao();
});
beforeEach(async () => {
  marcarVista('torre');
  banco().assumirIdentidade('demo-caju');
  await api.salvarAgenda(agendaDeExemplo('votacao', banco().agora()));
  await banco().gravar({ [VOTO]: null });
  guardarRascunho('caju', 'torre', novo);
});
afterEach(() => {
  cleanup();
  api.votar = votar;
  largarEnvio('caju', 'torre');
  vi.restoreAllMocks();
});

const abrir = async () => {
  const tela = render(<Votacao arcano={arcano} />);
  await esperar(50);
  return tela;
};
/** O prazo passa sem resposta. Como no SDK, este aparelho já vê o voto; quem sabe do resto é a promessa. */
const cairNoMeio = () => {
  let responder = (_: boolean) => {};
  api.votar = async (j, a, primeira, segunda) => {
    const resposta = new Promise<void>((ok, erro) => (responder = (chegou) => (chegou ? ok() : erro(new Error('recusado')))));
    await banco().gravar({ [C.voto(j, a)]: { primeira, segunda, em: 1 } });
    throw Object.assign(new Error('A conexão caiu.'), { codigo: 'conexao-caiu', resposta });
  };
  return async (chegou: boolean) => {
    if (!chegou) await act(() => banco().gravar({ [VOTO]: null }));
    responder(chegou);
    await esperar(50);
  };
};
const selar = () => act(async () => screen.getByRole('button', { name: 'selar' }).click());

it('conexão que cai no meio do envio não apaga a escolha: se o banco recusar, a pessoa fica sabendo', async () => {
  const responder = cairNoMeio();
  const tela = await abrir();
  await selar();
  await esperar(50);
  expect(screen.getByRole('alert').textContent).toContain('ainda está a caminho');
  expect(lerRascunho('caju', 'torre')).toEqual(novo);

  // Sair e voltar encontra a mesma espera, sem lacre de voto gravado.
  tela.unmount();
  await abrir();
  expect(screen.getByRole('alert').textContent).toContain('ainda está a caminho');
  expect(lerRascunho('caju', 'torre')).toEqual(novo);

  // O banco recusou: a escolha volta aos assentos e conta como perdida se a votação fechar.
  await responder(false);
  expect(screen.getByRole('alert').textContent).toContain('não foi aceito');
  expect(lerRascunho('caju', 'torre')).toEqual(novo);
  expect(semLacre('caju', [arcano], {})).toHaveLength(1);
});

it('voto que ficou a caminho e chegou: a escolha guardada sai de cena', async () => {
  const responder = cairNoMeio();
  await abrir();
  await selar();
  await esperar(50);
  await responder(true);
  expect(screen.queryByRole('alert')).toBeNull();
  expect(lerRascunho('caju', 'torre')).toBeNull();
});

it('recusa na hora, com a sala aberta, fala só na sala', async () => {
  api.votar = async () => { throw Object.assign(new Error('O banco recusou.'), { codigo: 'permission_denied' }); };
  render(<Avisos />);
  await abrir();
  await selar();
  await esperar(50);
  expect(screen.getAllByText(/recusou/)).toHaveLength(1);
  expect(screen.queryByText(/não foi aceito pelo banco/)).toBeNull();
});

it('quem já saiu da sala recebe o aviso da recusa', async () => {
  const responder = cairNoMeio();
  render(<Avisos />);
  const tela = await abrir();
  await selar();
  tela.unmount();
  await responder(false);
  expect(screen.getByText(new RegExp(`${arcano.titulo} não foi aceito`))).toBeDefined();
  expect(lerRascunho('caju', 'torre')).toEqual(novo);
});

it('quem sai da sala enquanto o voto é gravado não deixa sobra', async () => {
  let gravar = () => {};
  api.votar = async (...a) => {
    await new Promise<void>((ok) => (gravar = ok));
    return votar(...a);
  };
  const tela = await abrir();
  await act(async () => screen.getByRole('button', { name: 'selar' }).click());
  tela.unmount();
  gravar();
  await esperar(50);
  expect(await banco().ler<Voto>(VOTO)).toMatchObject(novo);
  expect(lerRascunho('caju', 'torre')).toBeNull();
});

it('na chegada, a carta da categoria é a mesma que vira até o maço', async () => {
  definirMovimento('completo');
  try {
    const { container } = render(<Votacao arcano={ARCANOS.find((a) => a.id === 'louco')!} />);
    await esperar(50);
    const carta = container.querySelector('.leitura-chegada .carta');
    expect(carta).not.toBeNull();
    expect(carta!.querySelector('.carta-verso')).toBeNull();

    await act(async () => container.querySelector<HTMLElement>('.leitura-palco')!.click());
    // Outra no lugar dela já nasceria de costas, sem virar.
    expect(container.querySelector('.leitura-chegada .carta')).toBe(carta);
    expect(carta!.querySelector('.carta-verso')).not.toBeNull();

    await esperar(700);
    expect(container.querySelector('.leitura-chegada')).toBeNull();
  } finally {
    definirMovimento('aparelho');
  }
});
