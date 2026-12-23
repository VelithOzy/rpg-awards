import { act, cleanup, renderHook, waitFor } from '@testing-library/react';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { usarArmazem } from '@/nucleo/armazem';
import { criarArmazemDemo } from '@/nucleo/armazem/demo';
import { C } from '@/nucleo/caminhos';
import { useMesaDoOraculo } from '@/oraculo/atelie';
import { useRoteiroDaNoite } from './estado';

const CHAVE = 'rpga:roteiro';
const NO = C.leitura('roteiro');
let loja: ReturnType<typeof criarArmazemDemo>;
const noBanco = async () => (await loja.ler<{ json: string; em: number }>(NO));

beforeAll(() => {
  loja = criarArmazemDemo(() => ({}));
  usarArmazem(loja);
});
beforeEach(async () => {
  localStorage.removeItem(CHAVE);
  await loja.gravar({ [NO]: null, [C.fase]: 'apuracao' });
});
afterEach(cleanup);

describe('roteiro no banco', () => {
  it('o que se monta num aparelho aparece em outro, que nunca o viu', async () => {
    const aqui = renderHook(useRoteiroDaNoite);
    act(() => aqui.result.current.mudar((r) => ({ ...r, pulados: ['lua'], intervalos: [{ id: 'i1', depois: 'abertura' }] })));
    await waitFor(async () => expect(await noBanco()).not.toBeNull());
    aqui.unmount();
    localStorage.removeItem(CHAVE);
    const outro = renderHook(useRoteiroDaNoite);
    await waitFor(() => expect(outro.result.current.roteiro).toMatchObject({ pulados: ['lua'], intervalos: [{ id: 'i1' }] }));
  });

  it('o que já estava só neste navegador sobe para o banco, mas não passa por cima do que é mais novo', async () => {
    localStorage.setItem(CHAVE, JSON.stringify({ ordem: ['torre'], pulados: [], intervalos: [] }));
    const a = renderHook(useRoteiroDaNoite);
    await waitFor(async () => expect((await noBanco())?.json).toContain('torre'));
    a.unmount();
    await act(() => loja.gravar({ [NO]: { json: JSON.stringify({ ordem: ['sol'], pulados: [], intervalos: [] }), em: 5 } }));
    const b = renderHook(useRoteiroDaNoite);
    await waitFor(() => expect(b.result.current.roteiro.ordem).toEqual(['sol']));
    expect((await noBanco())!.em).toBe(5);
  });

  it('duas mudanças seguidas se somam, e sem banco a mudança fica neste navegador', async () => {
    const { result } = renderHook(useRoteiroDaNoite);
    const gravar = vi.spyOn(loja, 'gravar').mockRejectedValue(new Error('sem rede'));
    vi.spyOn(console, 'error').mockImplementation(() => {});
    act(() => {
      result.current.mudar((r) => ({ ...r, pulados: [...r.pulados, 'lua'] }));
      result.current.mudar((r) => ({ ...r, pulados: [...r.pulados, 'sol'] }));
    });
    await waitFor(() => expect(gravar).toHaveBeenCalled());
    expect(result.current.roteiro.pulados).toEqual(['lua', 'sol']);
    vi.restoreAllMocks();
    cleanup();
    renderHook(useRoteiroDaNoite);
    await waitFor(async () => expect((await noBanco())?.json).toContain('["lua","sol"]'));
  });

  it('o Oráculo não o confunde com uma leitura', async () => {
    await loja.gravar({ [NO]: { json: '{"ordem":[]}', em: 9 } });
    const { result } = renderHook(useMesaDoOraculo);
    await waitFor(() => expect(result.current.carregando).toBe(false));
    expect(result.current.leituras).toEqual([]);
  });
});
