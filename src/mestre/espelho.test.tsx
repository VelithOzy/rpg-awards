import { act, render } from '@testing-library/react';
import { expect, it, vi } from 'vitest';
import { armazemDemo, prepararArmazem } from '@/nucleo/armazem';
import { C } from '@/nucleo/caminhos';
import { useEspelhoDosCitados } from './espelho';

const esperar = () => act(() => new Promise((ok) => setTimeout(ok, 60)));
const Mesa = () => (useEspelhoDosCitados(), null);

it('a mesa aberta completa a lista com as indicações de antes dela e tira o nome que ninguém mais indica ali', async () => {
  vi.stubGlobal('matchMedia', (q: string) => ({ matches: false, media: q, addEventListener() {}, removeEventListener() {} }));
  await prepararArmazem();
  const loja = armazemDemo()!;
  const certa = await loja.ler(C.citados);
  const cenas = await loja.ler<Record<string, object>>(C.cenas);
  await loja.gravar({ [C.citados]: null, [C.cenas]: null });
  render(<Mesa />);
  await esperar();
  expect(await loja.ler(C.citados)).toEqual(certa);
  expect(Object.keys(cenas!).length).toBeGreaterThan(3);
  expect(await loja.ler(C.cenas)).toEqual(cenas);
  await act(() => loja.gravar({ [C.todasIndicacoes]: { bia: { sol: { i1: { texto: 'Neide', em: 1, elencoIds: { 'npc-neide': true } } } } } }));
  await esperar();
  expect(await loja.ler(C.citados)).toEqual({ sol: { 'npc-neide': true } });
  expect(await loja.ler(C.cenas)).toBeNull();
  const gravar = vi.spyOn(loja, 'gravar');
  await esperar();
  expect(gravar).not.toHaveBeenCalled();
});
