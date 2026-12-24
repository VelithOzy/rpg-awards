import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { anelDoZodiaco, ceu, POLO, type QuadroCeu, REPOUSO, regencia, useCeu } from './contrato';
import { criarHora } from './hora';
import { copiar, misturar, PALETAS } from './paletas';
import { tracarVoo } from './relogio';
import { ANEL } from './sombrasRegidas';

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

  it('parado e sem ninguém contando quadros, cochila entre dois; um gesto o acorda já', () => {
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
    ceu.vigiar(() => false);
    const parar = ceu.aoQuadro(() => {});
    andar(3);
    expect(fila.size).toBe(0);
    vi.advanceTimersByTime(8);
    expect(fila.size).toBe(1);
    andar(1);
    ceu.mirar(900, 500, 1, 'dedo');
    expect(fila.size).toBe(1);
    andar(3);
    expect(fila.size).toBe(1);
    parar();
    ceu.vigiar(null);
    vi.useRealTimers();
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
  it('a virada toma a hora de uma vez, e devolver a mesma hora não mexe em nada', () => {
    const h = criarHora('crepusculo');
    h.tomar('noite');
    expect(vermelho(h)).toBe(PALETAS.noite.horizonte[0]);
    h.mudar('noite'); // A fase chega por baixo, no meio da virada.
    h.devolver();
    expect(h.andar(1 / 60, { horaForcada: null, caminho: null }, 1)).toBe(false);
    expect(vermelho(h)).toBe(PALETAS.noite.horizonte[0]);
  });
  it('se pediram outra hora durante a virada, ela vem depois, aos poucos', () => {
    const h = criarHora('crepusculo');
    h.tomar('noite');
    h.mudar('dia');
    expect(vermelho(h)).toBe(PALETAS.noite.horizonte[0]);
    h.devolver();
    expect(h.andar(1 / 60, { horaForcada: null, caminho: null }, 1)).toBe(true);
    expect(Math.abs(vermelho(h) - PALETAS.noite.horizonte[0])).toBeLessThan(0.01);
  });
  it('hora forçada pela cena não anda', () => {
    const h = criarHora('aurora');
    h.andar(0, { horaForcada: 'aurora', caminho: { para: 'dia', quanto: 0.5 } }, 1);
    expect(vermelho(h)).toBeCloseTo(PALETAS.aurora.horizonte[0], 6);
  });
});

describe('voo de estrela a estrela', () => {
  const visivel = 1600;
  it('sai de onde está, chega onde mandaram e recua no meio do caminho longo', () => {
    const de = { x: 204, y: 931, zoom: 3 }, para = { x: 1110, y: 114, zoom: 3 };
    const v = tracarVoo(de, para, visivel);
    expect(v.em(0).x).toBeCloseTo(de.x, 3);
    expect(v.em(0).zoom).toBeCloseTo(3, 3);
    expect(v.em(1)).toEqual(para);
    expect(v.em(0.999).x).toBeCloseTo(para.x, 0);
    expect(v.em(0.5).zoom).toBeLessThan(2);
    expect(v.segundos).toBeLessThanOrEqual(2.1);
  });
  it('entre vizinhas quase não recua, e só aproximar não anda', () => {
    const perto = tracarVoo({ x: 648, y: 443, zoom: 2 }, { x: 754, y: 405, zoom: 2 }, visivel);
    expect(perto.em(0.5).zoom).toBeGreaterThan(1.9);
    const zoom = tracarVoo({ x: 800, y: 500, zoom: 1 }, { x: 800, y: 500, zoom: 3 }, visivel).em(0.5);
    expect(zoom.x).toBe(800);
    expect(zoom.zoom).toBeGreaterThan(1.2);
  });
  it('mudar de ideia no meio não dá tranco', () => {
    const parar = ceu.aoQuadro(() => {});
    ceu.mirar(1200, 300, 2, 'estrela');
    andar(30);
    const antes = ceu.cameraAtual();
    ceu.mirar(300, 800, 2, 'estrela');
    andar(1);
    expect(Math.abs(ceu.cameraAtual().x - antes.x)).toBeLessThan(30);
    andar(300);
    expect(ceu.cameraAtual().x).toBeCloseTo(300, 0);
    parar();
  });
});

describe('regência', () => {
  it('o que falta em `parte` fica em repouso, e null volta ao próprio repouso', () => {
    const vezes = vi.fn(), parar = ceu.aoReger(vezes);
    ceu.reger({ rastro: 0.5 });
    expect(regencia).toEqual({ ...REPOUSO, rastro: 0.5 });
    ceu.reger(null);
    expect(regencia).toBe(REPOUSO);
    expect(vezes).toHaveBeenCalledTimes(2);
    parar();
  });
  it.each([[1440, 900], [390, 844], [844, 390], [2560, 1080]])('o anel do zodíaco cabe inteiro em %i por %i, acima da mata', (l, a) => {
    const { x, y, dentro, fora } = anelDoZodiaco(l, a);
    expect(x - fora).toBeGreaterThan(0);
    expect(x + fora).toBeLessThan(l);
    expect(y - fora).toBeGreaterThan(0);
    expect(y + fora).toBeLessThan(a * 0.86);
    expect([x / l, y / a]).toEqual([POLO.x, POLO.y].map((v) => expect.closeTo(v, 9)));
    // O shader desenha com estas mesmas proporções.
    expect(dentro / fora).toBeCloseTo(ANEL.dentro / ANEL.fora, 2);
  });
});
