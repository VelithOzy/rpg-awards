import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { escreverRoteiro } from '@/virada/roteiro';
import type { Estudio } from '../motor/estudio';
import type { Parte } from './gravar';
import { Relogio } from './recital';
import { type Casa, Regente } from './regente';

const gravar = vi.hoisted(() => vi.fn());
vi.mock('./gravar', () => ({ gravar }));

const param = () => ({ setValueAtTime: vi.fn(), linearRampToValueAtTime: vi.fn(), setTargetAtTime: vi.fn(), cancelScheduledValues: vi.fn() });
const fontes: { start: ReturnType<typeof vi.fn>; stop: ReturnType<typeof vi.fn> }[] = [];
class No {
  gain = param();
  connect = (d: unknown) => d;
  disconnect = vi.fn();
}
class Fonte extends No {
  start = vi.fn();
  stop = vi.fn();
  constructor() {
    super();
    fontes.push(this);
  }
}
/** Um contexto cujo relógio anda com o da página, adiantado em 5 s e com 40 ms até o alto-falante. */
const criarCtx = () => ({
  state: 'running', sampleRate: 48000, outputLatency: 0.04,
  get currentTime() {
    return performance.now() / 1000 + 5;
  },
});
const parte = (em: number, duration: number) => ({ em, buffer: { duration } }) as Parte;

let casa: { [K in keyof Casa]: ReturnType<typeof vi.fn> };
let regente: Regente;
const r = escreverRoteiro('vespera', 'indicacoes');

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'performance'] });
  vi.stubGlobal('GainNode', No);
  vi.stubGlobal('AudioBufferSourceNode', Fonte);
  fontes.length = 0;
  gravar.mockReset().mockImplementation(() => [Promise.resolve(parte(-10.06, 12)), Promise.resolve(parte(-2.4, 14)), Promise.resolve(parte(9, 9))]);
  casa = { calar: vi.fn(), aprontar: vi.fn(), entrar: vi.fn(), voltar: vi.fn(), socorrer: vi.fn() };
  regente = new Regente({ ctx: criarCtx(), movel: false, virada: new No(), acervo: { encomendar: vi.fn() } } as unknown as Estudio, casa as unknown as Casa);
});
afterEach(() => {
  regente.desligar();
  vi.useRealTimers();
  vi.unstubAllGlobals();
});
const passar = (s: number) => vi.advanceTimersByTimeAsync(s * 1000);

describe('regente da virada', () => {
  it('grava uma vez só por roteiro', async () => {
    await regente.preparar(r);
    await regente.preparar(escreverRoteiro('vespera', 'indicacoes'));
    expect(gravar).toHaveBeenCalledTimes(1);
    void regente.preparar(escreverRoteiro('indicacoes', 'montagem'));
    expect(gravar).toHaveBeenCalledTimes(2);
  });
  it('põe cada parte no lugar, cala a casa no prelúdio e entra com a hora nova na marca dela', async () => {
    await regente.preparar(r);
    const zero = performance.now() + 12_000;
    regente.tocar(r, zero);
    await passar(1.9);
    expect(casa.calar).not.toHaveBeenCalled();
    await passar(0.2);
    expect(casa.calar).toHaveBeenCalledTimes(1);
    // Zero no relógio do áudio: 5 s de adianto, menos os 40 ms da placa e os 6 do limitador.
    expect(fontes[1]!.start.mock.calls[0]![0]).toBeCloseTo(zero / 1000 + 5 - 0.046 - 2.4, 3);
    await passar(10);
    expect(casa.aprontar).toHaveBeenCalledWith('crepusculo');
    expect(casa.socorrer).not.toHaveBeenCalled();
    await passar(r.musica - 0.3);
    expect(casa.entrar).not.toHaveBeenCalled();
    await passar(0.4);
    expect(casa.entrar).toHaveBeenCalledTimes(1);
    expect(regente.emCena).toBeNull();
    await passar(20);
    expect(casa.voltar).toHaveBeenCalledTimes(1);
  });
  it('quem chega no meio entra no ponto certo da gravação', async () => {
    await regente.preparar(r);
    regente.tocar(r, performance.now() - 4000);
    await passar(0.01);
    // A primeira parte já acabou; a do meio começa pelo que falta.
    expect(fontes).toHaveLength(2);
    expect(fontes[0]!.start.mock.calls[0]![1]).toBeCloseTo(4 + 2.4 + 0.066, 2);
    expect(casa.calar).toHaveBeenCalled();
  });
  it('interromper devolve a casa uma vez só, por mais que se peça', async () => {
    await regente.preparar(r);
    const calar = regente.tocar(r, performance.now() + 10_000);
    await passar(3);
    calar();
    calar();
    await passar(30);
    expect(casa.voltar).toHaveBeenCalledTimes(1);
    expect(casa.entrar).not.toHaveBeenCalled();
  });
  it('recomeçar logo, com o zero acertado, não chama a casa no intervalo', async () => {
    await regente.preparar(r);
    regente.tocar(r, performance.now() + 10_000)();
    regente.tocar(r, performance.now() + 9_900);
    await passar(5);
    expect(casa.voltar).not.toHaveBeenCalled();
    expect(gravar).toHaveBeenCalledTimes(1);
  });
  it('sem nada gravado a tempo, um golpe da casa marca o zero e o resto segue', async () => {
    gravar.mockImplementation(() => [new Promise(() => {})]);
    regente.tocar(r, performance.now() + 1000);
    await passar(1.1);
    expect(casa.socorrer).toHaveBeenCalledTimes(1);
    await passar(r.musica);
    expect(casa.entrar).toHaveBeenCalledTimes(1);
  });
  it('tarde demais, não toca nada', () => {
    regente.tocar(r, performance.now() - r.musica * 1000 - 1)();
    expect(gravar).not.toHaveBeenCalled();
    expect(casa.calar).not.toHaveBeenCalled();
  });
});

describe('relógio', () => {
  it('usa a marca da placa quando ela faz sentido, e a conta quando não faz', () => {
    const ctx = { ...criarCtx(), currentTime: performance.now() / 1000 + 5 };
    const marcar = (contextTime: number, performanceTime: number) => new Relogio({ ...ctx, getOutputTimestamp: () => ({ contextTime, performanceTime }) } as unknown as AudioContext);
    vi.setSystemTime(0);
    const agora = performance.now() + 1;
    expect(marcar(agora / 1000 + 4.93, agora).diferenca()).toBeCloseTo(4.93, 3);
    expect(marcar(0, 0).diferenca()).toBeCloseTo(4.96, 2);
    expect(marcar(1, 900_000).diferenca()).toBeCloseTo(4.96, 2);
  });
});
