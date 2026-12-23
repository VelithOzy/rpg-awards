import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ceu, type QuadroCeu, useCeu } from './contrato';
import { criarHora } from './hora';
import { copiar, misturar, PALETAS } from './paletas';

let fila: Map<number, FrameRequestCallback>;
let agora = 0;
/** Anda o relógio em passos de 1/60 s. */
function andar(quadros: number) {
  for (let i = 0; i < quadros; i++) {
    agora += 1000 / 60;
    const vez = [...fila.values()];
    fila.clear();
    vez.forEach((f) => f(agora));
  }
}

beforeEach(() => {
  fila = new Map();
  let id = 0;
  vi.stubGlobal('requestAnimationFrame', (f: FrameRequestCallback) => (fila.set(++id, f), id));
  vi.stubGlobal('cancelAnimationFrame', (i: number) => void fila.delete(i));
  vi.stubGlobal('matchMedia', () => ({ matches: false, addEventListener() {}, removeEventListener() {} }));
  ceu.mirar(800, 500, 1, 'corte');
});
afterEach(() => vi.unstubAllGlobals());

describe('câmera por quadro', () => {
  it('avisa na hora de assinar, viaja com mola e para de avisar mudança ao chegar', () => {
    const vistos: Pick<QuadroCeu, 'mudou'>[] = [];
    let x = 0;
    const parar = ceu.aoQuadro((q) => {
      vistos.push({ mudou: q.mudou });
      x = q.camera.x;
    });
    expect(vistos).toEqual([{ mudou: true }]);
    ceu.mirar(1200, 300, 3);
    andar(12);
    expect(x).toBeGreaterThan(800);
    expect(x).toBeLessThan(1200);
    andar(400);
    expect(ceu.cameraAtual()).toEqual({ x: 1200, y: 300, zoom: 3 });
    expect(vistos.at(-1)).toEqual({ mudou: false });
    parar();
    expect(fila.size).toBe(0);
  });

  it('o dedo cola e o corte chega no quadro seguinte', () => {
    const parar = ceu.aoQuadro(() => {});
    ceu.mirar(900, 500, 1, 'dedo');
    andar(9);
    expect(Math.abs(ceu.cameraAtual().x - 900)).toBeLessThan(8);
    ceu.mirar(100, 100, 2, 'corte');
    andar(1);
    expect(ceu.cameraAtual()).toEqual({ x: 100, y: 100, zoom: 2 });
    parar();
  });
});

it('acalmar devolve o repouso sem mexer na câmera nem nas margens', () => {
  const margens = { topo: 1, base: 2, lados: 3 };
  ceu.ajustar({ eclipse: 1, veu: 0.4, horaForcada: 'dia', margens, eclipseEm: { x: 0, y: 0, raio: 0.3 } });
  ceu.acalmar();
  expect(useCeu.getState()).toMatchObject({ eclipse: 0, veu: 0, energia: 0.15, horaForcada: null, eclipseEm: null, margens });
  expect(useCeu.getState().camera.x).toBe(800);
});

it('misturar horas passa por dentro e termina exatamente na segunda', () => {
  const saida = copiar(PALETAS.aurora);
  misturar(PALETAS.aurora, PALETAS.dia, 0.5, saida);
  expect(saida.papel).toBe(0.5);
  misturar(PALETAS.aurora, PALETAS.dia, 1, saida);
  expect(saida.zenite[0]).toBeCloseTo(PALETAS.dia.zenite[0], 9);
  expect(PALETAS.aurora.papel).toBe(0); // Não estraga a origem.
});

describe('a hora anda para a seguinte', () => {
  const vermelho = (h: ReturnType<typeof criarHora>) => h.tinta.horizonte[0];
  const entre = (a: keyof typeof PALETAS, b: keyof typeof PALETAS, t: number) => PALETAS[a].horizonte[0] + (PALETAS[b].horizonte[0] - PALETAS[a].horizonte[0]) * t;
  const correr = (h: ReturnType<typeof criarHora>, s: number, estado: Parameters<typeof h.andar>[1]) => {
    for (let i = 0; i < s * 30; i++) h.andar(1 / 30, estado, 1);
  };
  it('quem chega já encontra o céu no ponto, e dali ele anda devagar', () => {
    const h = criarHora('crepusculo');
    h.andar(1 / 60, { horaForcada: null, caminho: { para: 'noite', quanto: 0.5 } }, 1);
    expect(vermelho(h)).toBeCloseTo(entre('crepusculo', 'noite', 0.5), 5);
    h.andar(1 / 60, { horaForcada: null, caminho: { para: 'noite', quanto: 0.6 } }, 1);
    expect(vermelho(h)).toBeGreaterThan(entre('crepusculo', 'noite', 0.52));
    correr(h, 30, { horaForcada: null, caminho: { para: 'noite', quanto: 0.6 } });
    expect(vermelho(h)).toBeCloseTo(entre('crepusculo', 'noite', 0.6), 4);
  });
  it('a virada parte do que está na tela, sem salto', () => {
    const h = criarHora('crepusculo');
    h.andar(0, { horaForcada: null, caminho: { para: 'noite', quanto: 0.9 } }, 1);
    const antes = vermelho(h);
    h.mudar('noite');
    h.andar(1 / 60, { horaForcada: null, caminho: { para: 'meianoite', quanto: 0 } }, 1);
    expect(Math.abs(vermelho(h) - antes)).toBeLessThan(0.01);
    correr(h, 5, { horaForcada: null, caminho: null });
    expect(vermelho(h)).toBeCloseTo(PALETAS.noite.horizonte[0], 5);
  });
  it('hora forçada pela cena não anda', () => {
    const h = criarHora('aurora');
    h.andar(0, { horaForcada: 'aurora', caminho: { para: 'dia', quanto: 0.5 } }, 1);
    expect(vermelho(h)).toBeCloseTo(PALETAS.aurora.horizonte[0], 6);
  });
});
