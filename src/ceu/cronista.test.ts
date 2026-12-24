import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { criarCronista } from './cronista';

beforeEach(() => {
  // A caixa de recados entrega na hora: o que se mede é a conta, não o navegador.
  vi.stubGlobal('MessageChannel', class {
    port1 = { onmessage: () => {}, close() {} };
    port2 = { postMessage: () => this.port1.onmessage() };
  });
});
afterEach(() => vi.unstubAllGlobals());

it('fecha a janela com a mediana, que um tranco solto não mexe, e com o quanto a página trabalhou', () => {
  const aoFechar = vi.fn(), c = criarCronista(aoFechar);
  let agora = 5000;
  vi.spyOn(performance, 'now').mockImplementation(() => agora + 8);
  c.quadro(agora);
  for (let i = 0; i < 95 && !aoFechar.mock.calls.length; i++) c.quadro((agora += i === 20 ? 300 : 16));
  expect(aoFechar).toHaveBeenCalledTimes(1);
  const [janela, ms] = aoFechar.mock.calls[0]!;
  expect(janela.quadro).toBe(16);
  expect(janela.ocupada).toBeCloseTo(0.5);
  expect(ms).toBeGreaterThanOrEqual(1500);
});

it('parada, a página descansa entre duas contas; mexeu, conta de novo na hora', () => {
  const c = criarCronista(() => {});
  let agora = 5000;
  const passar = (quieto: boolean, n: number) => Array.from({ length: n }, () => c.quadro((agora += 16), quieto));
  expect(passar(true, 97).slice(1).filter((quer) => !quer).length).toBeLessThan(5);
  expect(passar(true, 400)).not.toContain(true);
  expect(passar(false, 1)).toEqual([true]);
  expect(passar(true, 60)).not.toContain(false);
});

it('voltar de uma aba escondida recomeça a conta', () => {
  const aoFechar = vi.fn(), c = criarCronista(aoFechar);
  let agora = 0;
  for (let i = 0; i < 80; i++) c.quadro((agora += 16));
  c.quadro((agora += 5000));
  for (let i = 0; i < 80; i++) c.quadro((agora += 16));
  expect(aoFechar).not.toHaveBeenCalled();
});
