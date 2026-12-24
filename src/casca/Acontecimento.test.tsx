import { act, cleanup, render, screen } from '@testing-library/react';
import { afterEach, beforeAll, beforeEach, expect, it, vi } from 'vitest';
import { Router } from 'wouter';
import { memoryLocation } from 'wouter/memory-location';
import { agendaDeExemplo } from '@/dados/demoAgenda';
import { api } from '@/nucleo/api';
import { armazemDemo, prepararArmazem } from '@/nucleo/armazem';
import { ligarSessao } from '@/nucleo/sessao';
import type { Fase } from '@/nucleo/tipos';
import { Avisos } from '@/ui';
import { buscarTela, useCena } from '@/virada/estado';
import { viradasVistas } from '@/virada/testemunho';
import { Acontecimento } from './Acontecimento';
import { observarEscrita } from './escrita';
import { lerRota } from './rotas';
import { useFinal } from './Vigilia';

const esperar = (ms = 30) => act(() => new Promise((ok) => setTimeout(ok, ms)));
const irPara = (fase: Fase) => api.salvarAgenda(agendaDeExemplo(fase, armazemDemo()!.agora()));
beforeAll(async () => {
  vi.stubGlobal('matchMedia', (q: string) => ({ matches: q.includes('reduce'), media: q, addEventListener() {}, removeEventListener() {} }));
  // Faltam ao jsdom, e os atos usam os dois ao carregar.
  vi.stubGlobal('Path2D', class {});
  HTMLImageElement.prototype.decode = () => Promise.resolve();
  await prepararArmazem();
  ligarSessao();
  observarEscrita();
});
// O jsdom não desenha: um pincel que aceita tudo basta. Sem ele o primeiro ato falharia, e a falha vale para a visita inteira.
const pincel: object = new Proxy(() => {}, { get: (_, k) => (k === Symbol.toPrimitive ? () => 1 : pincel), set: () => true, apply: () => pincel });
const canvas = vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(pincel as never);
beforeEach(() => armazemDemo()!.assumirIdentidade('demo-bia'));
afterEach(() => {
  cleanup();
  useCena.setState({ cena: null });
});
const cena = () => useCena.getState().cena;
const esconder = (sim: boolean) => act(() => {
  Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => (sim ? 'hidden' : 'visible') });
  document.dispatchEvent(new Event('visibilitychange'));
});

/** O acontecimento, os avisos e, na sala de indicação, um campo. */
function abrir(local: string) {
  const { hook } = memoryLocation({ path: local });
  const Cena = ({ local }: { local: string }) => (
    <Router hook={hook}>{local.startsWith('/arcano') && <textarea aria-label="texto" />}<Acontecimento rota={lerRota(local)} /><Avisos /></Router>
  );
  const { rerender } = render(<Cena local={local} />);
  return (para: string) => rerender(<Cena local={para} />);
}

it('o aviso do texto em aberto muda quando a pessoa sai da sala, e ainda copia o que ela escreveu', async () => {
  await irPara('indicacoes');
  localStorage.setItem('demo:rpga:fase-vista:bia', 'indicacoes');
  const ir = abrir('/arcano/torre');
  await esperar();
  const campo = screen.getByLabelText<HTMLTextAreaElement>('texto');
  campo.value = 'o navio partiu ao meio';
  campo.dispatchEvent(new Event('input', { bubbles: true }));
  await act(() => irPara('votacao'));
  await esperar();
  expect(screen.getByText(/continua na tela/)).toBeTruthy();

  ir('/ceu');
  await esperar();
  expect(screen.queryByText(/continua na tela/)).toBeNull();
  expect(screen.getByText('Guardei neste aparelho o que você escreveu.')).toBeTruthy();
  const writeText = vi.fn().mockResolvedValue(undefined);
  vi.stubGlobal('navigator', Object.assign(Object.create(navigator), { clipboard: { writeText } }));
  await act(async () => screen.getByRole('button', { name: 'Copiar texto' }).click());
  expect(writeText).toHaveBeenCalledWith('o navio partiu ao meio');
});

it('o convite para o salão some quando a pessoa chega lá por outro caminho', async () => {
  await irPara('cerimonia');
  localStorage.setItem('demo:rpga:fase-vista:bia', 'cerimonia');
  const ir = abrir('/cerimonia');
  await esperar();
  await act(() => irPara('encerrado'));
  await esperar();
  expect(screen.getByRole('button', { name: 'Visitar o salão' })).toBeTruthy();
  ir('/ceu');
  await esperar(300);
  expect(screen.getByRole('button', { name: 'Visitar o salão' })).toBeTruthy();
  ir('/salao');
  await esperar(300);
  expect(screen.queryByRole('button', { name: 'Visitar o salão' })).toBeNull();
});

it('quem abre o site e já conhece a fase não vê virada; quem perdeu a troca vê a chegada ao pisar no mapa', async () => {
  await irPara('montagem');
  localStorage.setItem('demo:rpga:fase-vista:bia', 'montagem');
  abrir('/ceu');
  await esperar();
  expect(cena()).toBeNull();
  cleanup();

  localStorage.setItem('demo:rpga:fase-vista:bia', 'vespera');
  const ir = abrir('/caderno');
  await esperar();
  expect(cena()).toBeNull();
  ir('/ceu');
  await esperar();
  // Passou por duas fases: só a última, a partir da hora que a pessoa deixou.
  expect(cena()).toMatchObject({ modo: 'chegada', aoVivo: false, roteiro: { de: 'vespera', para: 'montagem', preludio: 3 } });
});

it('com a aba escondida nada toca; na volta, a virada vem inteira', async () => {
  await irPara('indicacoes');
  localStorage.setItem('demo:rpga:fase-vista:bia', 'indicacoes');
  abrir('/ceu');
  await esperar();
  await esconder(true);
  await act(() => irPara('montagem'));
  await esperar();
  expect(cena()).toBeNull();
  await act(() => api.salvarAgenda({ indicacoesAbrem: 1000, indicacoesFecham: armazemDemo()!.agora() - 60_000 }));
  await esconder(false);
  await esperar();
  expect(cena()).toMatchObject({ modo: 'chegada', aoVivo: false, roteiro: { para: 'montagem', preludio: 10 } });
  // Esconder antes do título é perder: a fase volta a ser novidade.
  await esconder(true);
  await esperar();
  expect(cena()).toBeNull();
  expect(localStorage.getItem('demo:rpga:fase-vista:bia')).toBe('indicacoes');
  await esconder(false);
  await esperar();
  expect(cena()?.roteiro.para).toBe('montagem');
});

it('a contagem abre o palco na hora marcada, não toma o de quem escreve, e se desfaz quando o mestre adia', async () => {
  await buscarTela();
  await irPara('indicacoes');
  localStorage.setItem('demo:rpga:fase-vista:bia', 'indicacoes');
  const ir = abrir('/arcano/torre');
  await esperar();
  const campo = screen.getByLabelText<HTMLTextAreaElement>('texto');
  campo.value = 'ainda escrevendo';
  campo.dispatchEvent(new Event('input', { bubbles: true }));
  const em = armazemDemo()!.agora() + 9000;
  const agenda = { ...agendaDeExemplo('indicacoes', armazemDemo()!.agora()), indicacoesFecham: em };
  await act(() => api.salvarAgenda(agenda));
  await act(async () => useFinal.setState({ faltam: 9 }));
  expect(cena()).toBeNull();
  expect(useCena.getState().numeros).toBe('discreta');

  ir('/caderno');
  await esperar();
  await act(async () => useFinal.setState({ faltam: 8 }));
  expect(cena()).toMatchObject({ modo: 'contagem', em, aoVivo: true, roteiro: { para: 'montagem', preludio: 10 } });
  await act(() => api.salvarAgenda({ ...agenda, indicacoesFecham: em + 3_600_000 }));
  await esperar();
  expect(cena()).toBeNull();
  expect(viradasVistas('bia')).toEqual([]);
});

it('quem pula logo depois do zero, antes de a fase trocar, não vê a virada começar de novo', async () => {
  await buscarTela();
  await irPara('indicacoes');
  localStorage.setItem('demo:rpga:fase-vista:bia', 'indicacoes');
  abrir('/ceu');
  await esperar();
  const agenda = { ...agendaDeExemplo('indicacoes', armazemDemo()!.agora()), indicacoesFecham: armazemDemo()!.agora() + 9000 };
  await act(() => api.salvarAgenda(agenda));
  await act(async () => useFinal.setState({ faltam: 9 }));
  // O zero já passou para a cena; o site ainda não refez a conta da fase.
  const em = armazemDemo()!.agora() - 100;
  await act(async () => useCena.setState({ cena: { ...cena()!, em } }));
  await act(async () => void window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' })));
  expect(cena()).toBeNull();
  await act(() => api.salvarAgenda({ ...agenda, indicacoesFecham: em }));
  await esperar();
  expect(cena()).toBeNull();
  expect(screen.getByRole('button', { name: 'Ver a virada' })).toBeTruthy();
});

it('no mapa a troca abre a cena; sem canvas ela cai na frase simples, que fecha com o botão', async () => {
  canvas.mockReturnValue(null);
  const mudo = vi.spyOn(console, 'error').mockImplementation(() => {});
  await irPara('indicacoes');
  localStorage.setItem('demo:rpga:fase-vista:bia', 'indicacoes');
  abrir('/ceu');
  await esperar();
  await act(() => irPara('montagem'));
  await esperar();
  expect(cena()).toMatchObject({ aoVivo: true, roteiro: { de: 'indicacoes', para: 'montagem' } });
  await vi.waitFor(() => expect(screen.getByRole('heading', { name: 'Caiu a noite' })).toBeTruthy(), { timeout: 9000, interval: 100 });
  await act(async () => screen.getByRole('button', { name: 'Ver o céu' }).click());
  expect(cena()).toBeNull();
  mudo.mockRestore();
}, 15_000);
