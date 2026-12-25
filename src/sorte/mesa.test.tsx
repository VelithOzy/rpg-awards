import { act, fireEvent, render, screen } from '@testing-library/react';
import { beforeAll, expect, it, vi } from 'vitest';
import { api } from '@/nucleo/api';
import { armazemDemo, prepararArmazem } from '@/nucleo/armazem';
import { C } from '@/nucleo/caminhos';
import { usePresentes } from '@/nucleo/dados';
import { ligarSessao } from '@/nucleo/sessao';
import { CartaDoDia } from './CartaDoDia';
import { dadoDe, diaDaMesa } from './sorte';

const esperar = (ms = 60) => act(() => new Promise((ok) => setTimeout(ok, ms)));
const Presentes = () => <output>{usePresentes().join()}</output>;

beforeAll(async () => {
  vi.stubGlobal('matchMedia', (q: string) => ({ matches: q.includes('reduce'), media: q, addEventListener() {}, removeEventListener() {} }));
  vi.stubGlobal('ResizeObserver', class { observe() {} unobserve() {} disconnect() {} });
  await prepararArmazem();
  ligarSessao();
  armazemDemo()!.assumirIdentidade('demo-dudu');
});

it('o dado de cada um só aparece para a mesa depois que a pessoa abre a carta', async () => {
  render(<><CartaDoDia quem="dudu" aoEntrar={null} /><Presentes /></>);
  await esperar();
  const loja = armazemDemo()!;
  expect(await loja.ler(C.cartaAberta('dudu'))).toBeNull();
  fireEvent.click(screen.getByRole('button', { name: 'Abrir a sua carta de hoje' }));
  await esperar();
  expect(await loja.ler(C.cartaAberta('dudu'))).toEqual(expect.any(Number));
  // Reaberta, a leitura já chega inteira, sem o ritual.
  fireEvent.click(screen.getByRole('button', { name: 'Fechar' }));
  await esperar(350);
  fireEvent.click(screen.getByRole('button', { name: /^A sua carta de hoje/ }));
  await esperar();
  const numeros = () => [...document.querySelectorAll('.sorte-mesa li')].map((li) => [li.lastElementChild!.textContent, li.querySelector('b')!.firstChild!.textContent]);
  const [eu, ...outros] = numeros();
  const dia = diaDaMesa(loja.agora());
  expect(eu![1]).toBe(String(dadoDe('dudu', dia)));
  expect(outros.length).toBeGreaterThan(1);
  expect(new Set(outros.map(([, n]) => n))).toEqual(new Set(['?']));
  await act(() => api.abrirCarta('ligia'));
  await esperar();
  expect(numeros().filter(([, n]) => n !== '?')).toHaveLength(2);
  // Abrir a carta não é estar na cerimônia.
  expect(document.querySelector('output')!.textContent).toBe('');
});
