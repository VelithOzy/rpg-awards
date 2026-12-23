import { act, cleanup, render, renderHook, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { agendaDeExemplo } from '@/dados/demoAgenda';
import { usarArmazem } from '@/nucleo/armazem';
import { criarArmazemDemo } from '@/nucleo/armazem/demo';
import { C } from '@/nucleo/caminhos';
import { useMesaDoOraculo } from '@/oraculo/atelie';
import { Avisos } from '@/ui';
import { useRoteiroDaNoite } from './estado';

// A demonstração guarda as lembranças dela à parte.
const CHAVE = 'demo:rpga:roteiro';
const NO = C.leitura('roteiro');
let loja: ReturnType<typeof criarArmazemDemo>;
const noBanco = async () => (await loja.ler<{ json: string; em: number }>(NO));

beforeAll(() => {
  loja = criarArmazemDemo(() => ({}));
  usarArmazem(loja);
});
beforeEach(async () => {
  localStorage.removeItem(CHAVE);
  await loja.gravar({ [NO]: null, [C.agenda]: agendaDeExemplo('apuracao', loja.agora()) });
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

  it('recusado, não insiste sozinho; "Tentar de novo" não passa por cima do que outro aparelho guardou depois', async () => {
    render(<Avisos />);
    const { result } = renderHook(useRoteiroDaNoite);
    const gravar = vi.spyOn(loja, 'gravar').mockRejectedValue(new Error('recusado'));
    vi.spyOn(console, 'error').mockImplementation(() => {});
    act(() => result.current.mudar((r) => ({ ...r, pulados: ['lua'] })));
    const botao = await screen.findByRole('button', { name: 'Tentar de novo' });
    expect(gravar).toHaveBeenCalledTimes(1);
    vi.restoreAllMocks();
    await act(() => loja.gravar({ [NO]: { json: JSON.stringify({ ordem: [], pulados: ['sol'], intervalos: [] }), em: loja.agora() + 5000 } }));
    await waitFor(() => expect(result.current.roteiro.pulados).toEqual(['sol']));
    act(() => botao.click());
    await waitFor(async () => expect((await noBanco())!.json).toContain('["sol"]'));
    await waitFor(() => expect(screen.queryByRole('button', { name: 'Tentar de novo' })).toBeNull());
  });

  it('envio que passa do prazo: o aviso sai quando o banco responde', async () => {
    render(<Avisos />);
    const { result } = renderHook(useRoteiroDaNoite);
    let chegou = () => {};
    const resposta = new Promise<void>((ok) => (chegou = ok));
    vi.spyOn(loja, 'gravar').mockRejectedValue(Object.assign(new Error('caiu'), { codigo: 'conexao-caiu', resposta }));
    act(() => result.current.mudar((r) => ({ ...r, pulados: ['lua'] })));
    await screen.findByText(/a caminho do banco/);
    await act(async () => chegou());
    await waitFor(() => expect(screen.queryByText(/a caminho do banco/)).toBeNull());
    vi.restoreAllMocks();
  });

  it('o Oráculo não o confunde com uma leitura', async () => {
    await loja.gravar({ [NO]: { json: '{"ordem":[]}', em: 9 } });
    const { result } = renderHook(useMesaDoOraculo);
    await waitFor(() => expect(result.current.carregando).toBe(false));
    expect(result.current.leituras).toEqual([]);
  });
});
