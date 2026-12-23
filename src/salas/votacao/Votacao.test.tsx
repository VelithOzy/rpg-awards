import { act, cleanup, render, screen } from '@testing-library/react';
import { afterEach, beforeAll, beforeEach, expect, it, vi } from 'vitest';
import { ARCANOS } from '@/dados/arcanos';
import { api } from '@/nucleo/api';
import { armazemDemo, prepararArmazem } from '@/nucleo/armazem';
import { C } from '@/nucleo/caminhos';
import { ligarSessao } from '@/nucleo/sessao';
import type { Voto } from '@/nucleo/tipos';
import { guardarEnvio, guardarRascunho, lerRascunho, semLacre } from './escolhas';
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
  await api.configurar({ fase: 'votacao' });
  await banco().gravar({ [VOTO]: null });
  guardarRascunho('caju', 'torre', novo);
});
afterEach(() => {
  cleanup();
  api.votar = votar;
  guardarEnvio('caju', 'torre', null);
  vi.restoreAllMocks();
});

const abrir = async () => {
  const tela = render(<Votacao arcano={arcano} />);
  await esperar(50);
  return tela;
};
/** O SDK mostra o voto neste aparelho antes de o banco responder. */
const cairNoMeio = () => {
  api.votar = async (j, a, primeira, segunda) => {
    await banco().gravar({ [C.voto(j, a)]: { primeira, segunda, em: 1 } });
    throw Object.assign(new Error('A conexão caiu.'), { codigo: 'conexao-caiu' });
  };
  vi.spyOn(banco(), 'ler').mockResolvedValue(null as never);
};

it('conexão que cai no meio do envio não apaga a escolha: se o banco recusar, a pessoa fica sabendo', async () => {
  cairNoMeio();
  const tela = await abrir();
  await act(async () => screen.getByRole('button', { name: 'selar' }).click());
  await esperar(50);
  expect(screen.getByRole('alert').textContent).toContain('ainda está a caminho');
  expect(lerRascunho('caju', 'torre')).toEqual(novo);

  // Sair e voltar encontra a mesma espera, sem lacre de voto gravado.
  tela.unmount();
  await abrir();
  expect(screen.getByRole('alert').textContent).toContain('ainda está a caminho');
  expect(lerRascunho('caju', 'torre')).toEqual(novo);

  // O banco recusou: a escolha volta aos assentos e conta como perdida se a votação fechar.
  await act(() => banco().gravar({ [VOTO]: null }));
  await esperar(2700);
  expect(screen.getByRole('alert').textContent).toContain('não foi aceito');
  expect(lerRascunho('caju', 'torre')).toEqual(novo);
  expect(semLacre('caju', [arcano], {})).toHaveLength(1);
}, 10_000);

it('voto que ficou a caminho e chegou: a escolha guardada sai de cena', async () => {
  cairNoMeio();
  await abrir();
  await act(async () => screen.getByRole('button', { name: 'selar' }).click());
  vi.mocked(banco().ler).mockResolvedValue({ ...novo, em: 1 } as never);
  await esperar(2700);
  expect(screen.queryByRole('alert')).toBeNull();
  expect(lerRascunho('caju', 'torre')).toBeNull();
}, 10_000);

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
