import { act, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { naFolga, useAosPoucos } from './aosPoucos';

beforeEach(() => void vi.useFakeTimers());
afterEach(() => void vi.useRealTimers());
const folga = () => act(() => vi.advanceTimersToNextTimer());

it('faz um por folga, na ordem, e quem desiste não atrapalha', () => {
  const feitos: number[] = [];
  naFolga(() => feitos.push(1));
  const desistir = naFolga(() => feitos.push(2));
  naFolga(() => feitos.push(3));
  desistir();
  folga();
  expect(feitos).toEqual([1]);
  folga();
  expect(feitos).toEqual([1, 3]);
  expect(vi.getTimerCount()).toBe(0);
});

it('um que falha não segura os outros', () => {
  const feitos: number[] = [];
  naFolga(() => {
    throw new Error('quebrou');
  });
  naFolga(() => feitos.push(2));
  expect(folga).toThrow('quebrou');
  folga();
  expect(feitos).toEqual([2]);
});

it('soma até o total, recomeça com outra chave e traz tudo a pedido', () => {
  const { result, rerender } = renderHook(({ chave }) => useAosPoucos(6, 2, 3, chave), { initialProps: { chave: 'a' } });
  expect(result.current[0]).toBe(2);
  folga();
  expect(result.current[0]).toBe(5);
  folga();
  expect(result.current[0]).toBeGreaterThanOrEqual(6);
  expect(vi.getTimerCount()).toBe(0);
  rerender({ chave: 'b' });
  expect(result.current[0]).toBe(2);
  act(() => result.current[1]());
  expect(result.current[0]).toBeGreaterThanOrEqual(6);
});
