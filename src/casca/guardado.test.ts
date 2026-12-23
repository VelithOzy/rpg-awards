import { afterEach, expect, it, vi } from 'vitest';
import { gravar, ler } from './guardado';

afterEach(() => {
  vi.restoreAllMocks();
  localStorage.clear();
});

it('com o armazenamento bloqueado não lança erro e lembra enquanto a página estiver aberta', () => {
  const barrar = () => { throw new DOMException('bloqueado', 'SecurityError'); };
  vi.spyOn(Storage.prototype, 'getItem').mockImplementation(barrar);
  vi.spyOn(Storage.prototype, 'setItem').mockImplementation(barrar);
  expect(ler('a')).toBeNull();
  gravar('a', '1');
  expect(ler('a')).toBe('1');
  vi.restoreAllMocks();
  gravar('a', '2');
  expect([ler('a'), localStorage.getItem('a')]).toEqual(['2', '2']);
});
