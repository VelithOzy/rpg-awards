import { afterEach, expect, it, vi } from 'vitest';
import { assinarFolego, definirFolego, folego, palpite } from './folego';

afterEach(() => definirFolego(2));

it('o palpite só rebaixa quem diz ser fraco', () => {
  expect(palpite({ hardwareConcurrency: 8, deviceMemory: 8 })).toBe(2);
  expect(palpite({ hardwareConcurrency: 4, deviceMemory: 8 })).toBe(2);
  expect(palpite({ hardwareConcurrency: 8, deviceMemory: 4 })).toBe(1);
  expect(palpite({ hardwareConcurrency: 2, deviceMemory: 4 })).toBe(0);
  expect(palpite({ hardwareConcurrency: 8, deviceMemory: 2 })).toBe(0);
  // Safari não diz a memória: sem prova, ninguém é fraco.
  expect(palpite({ hardwareConcurrency: 4 })).toBe(2);
});
it('avisa quem ouve, marca a página e lembra para a próxima visita', () => {
  const o = vi.fn(), parar = assinarFolego(o);
  definirFolego(1);
  definirFolego(1);
  expect(o).toHaveBeenCalledTimes(1);
  expect(folego()).toBe(1);
  expect(document.documentElement.dataset.folego).toBe('1');
  expect(localStorage.getItem('rpga:folego')).toBe('1');
  definirFolego(2);
  expect(document.documentElement.dataset.folego).toBeUndefined();
  parar();
});
