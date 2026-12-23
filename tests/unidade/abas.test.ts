import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { criarArmazemDemo } from '@/nucleo/armazem/demo';

const semente = () => ({ placar: { a: 1 } });
beforeEach(() => localStorage.clear());
afterEach(() => vi.useRealTimers());

it('uma aba recebe o dado da outra mesmo com o armazenamento atrasado', async () => {
  const uma = criarArmazemDemo(semente);
  const outra = criarArmazemDemo(semente);
  const velho = localStorage.getItem('rpga:demo:arvore')!;
  await uma.gravar({ 'placar/b': 2 });
  localStorage.setItem('rpga:demo:arvore', velho);
  await vi.waitFor(async () => expect(await outra.ler('placar')).toEqual({ a: 1, b: 2 }));
  // E gravar logo depois não desfaz o que veio de lá.
  await outra.gravar({ 'placar/c': 3 });
  await vi.waitFor(async () => expect(await uma.ler('placar')).toEqual({ a: 1, b: 2, c: 3 }));
});

it('aba que abriu com armazenamento atrasado pega a árvore de quem já estava', async () => {
  const uma = criarArmazemDemo(semente);
  const velho = localStorage.getItem('rpga:demo:arvore')!;
  await uma.gravar({ 'placar/b': 2 });
  localStorage.setItem('rpga:demo:arvore', velho);
  const nova = criarArmazemDemo(semente);
  await vi.waitFor(async () => expect(await nova.ler('placar/b')).toBe(2));
});

it('reiniciar vale para todas, e banco de outra semente não se mistura', async () => {
  const uma = criarArmazemDemo(semente);
  const outra = criarArmazemDemo(semente);
  await uma.gravar({ 'placar/b': 2 });
  await vi.waitFor(async () => expect(await outra.ler('placar/b')).toBe(2));
  outra.reiniciar();
  await vi.waitFor(async () => expect(await uma.ler('placar')).toEqual({ a: 1 }));
  localStorage.clear();
  const alheia = criarArmazemDemo(semente);
  await uma.gravar({ 'placar/z': 9 });
  await new Promise((ok) => setTimeout(ok, 100));
  expect(await alheia.ler('placar/z')).toBeNull();
});
