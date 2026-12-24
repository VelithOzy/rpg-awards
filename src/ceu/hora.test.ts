import { expect, test } from 'vitest';
import { criarHora } from './hora';
import { PALETAS } from './paletas';

test('quando o céu recua, a lua apaga num lugar e acende no outro, sem atravessar o céu à vista', () => {
  const hora = criarHora('noite');
  const andar = (caminho: { para: 'meianoite' | 'lobo'; quanto: number } | null) => hora.andar(1 / 60, { horaForcada: null, caminho }, 6);
  for (let i = 0; i < 300; i++) andar({ para: 'lobo', quanto: 1 });
  expect(hora.tinta.luaX).toBeCloseTo(PALETAS.lobo.luaX, 2);
  let meio = 0;
  for (let i = 0; i < 600; i++) {
    andar(null);
    const { luaX, luaBrilho } = hora.tinta;
    const longe = Math.min(Math.abs(luaX - PALETAS.lobo.luaX), Math.abs(luaX - PALETAS.noite.luaX));
    if (longe > 0.02) meio = Math.max(meio, luaBrilho);
  }
  expect(meio).toBe(0);
  expect(hora.tinta.luaX).toBeCloseTo(PALETAS.noite.luaX, 3);
  expect(hora.tinta.luaBrilho).toBeCloseTo(PALETAS.noite.luaBrilho, 2);
});
