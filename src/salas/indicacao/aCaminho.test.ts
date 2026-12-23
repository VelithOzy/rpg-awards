import { act, renderHook } from '@testing-library/react';
import { expect, it } from 'vitest';
import { esperar, usePresas } from './aCaminho';

/** Um envio que o banco ainda não respondeu. */
function pendente() {
  let aceitar!: () => void;
  let recusar!: (e: Error) => void;
  const resposta = new Promise<void>((ok, nao) => ((aceitar = ok), (recusar = nao)));
  return { resposta, aceitar, recusar };
}

it('o envio que passou do prazo fica preso até o banco responder, aceitando ou não', async () => {
  const { result } = renderHook(() => usePresas());
  expect(esperar('a', new Error('sem conexão'))).toBeUndefined();
  const a = pendente();
  const b = pendente();
  let recusa: unknown;
  await act(async () => {
    void esperar('a', a);
    esperar('b', b)?.catch((e: unknown) => (recusa = e));
  });
  expect([...result.current]).toEqual(['a', 'b']);
  await act(async () => a.aceitar());
  expect([...result.current]).toEqual(['b']);
  await act(async () => b.recusar(new Error('recusado')));
  expect(result.current.size).toBe(0);
  expect((recusa as Error).message).toBe('recusado');
});
