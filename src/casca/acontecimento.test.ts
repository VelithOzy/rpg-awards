import { expect, it } from 'vitest';
import { guardarRascunho, semLacre } from '@/salas/votacao/escolhas';
import { fraseSemLacre } from './Acontecimento';

it('conta quais escolhas ficaram sem lacre quando a votação fechou', () => {
  guardarRascunho('dudu', 'mago', { primeira: 'x' });
  guardarRascunho('dudu', 'louco', null);
  guardarRascunho('bia', 'louco', { primeira: 'x' });
  const arcanos = [{ id: 'louco' }, { id: 'mago' }];
  expect(semLacre('dudu', arcanos, {})).toEqual([{ id: 'mago' }]);
  expect(semLacre('dudu', arcanos, { mago: { primeira: 'x', segunda: 'y' } })).toEqual([{ id: 'mago' }]);
  // O voto entrou depois que a pessoa saiu da sala: o rascunho é sobra, não escolha perdida.
  expect(semLacre('dudu', arcanos, { mago: { primeira: 'x' } })).toEqual([]);
  expect(semLacre(null, arcanos, {})).toEqual([]);
  expect(fraseSemLacre(['Prêmio Titanic'])).toBe('A votação fechou antes de você selar Prêmio Titanic. Essa escolha não foi gravada; fale com o mestre.');
  expect(fraseSemLacre(['Naruto', 'Diva'])).toContain('selar Naruto e Diva. Essas escolhas não foram gravadas');
  expect(fraseSemLacre(['a', 'b', 'c', 'd'])).toContain('selar 4 categorias.');
});
