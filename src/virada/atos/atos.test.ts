import { afterAll, beforeAll, expect, it, vi } from 'vitest';
import { paraTela } from '@/ceu/contrato';
import { ESTRELAS } from '@/dados/constelacao';
import { type Fase, FASES } from '@/nucleo/tipos';
import type { PalcoDoAto } from '../ato';
import { enquadrar } from '../enquadre';
import { escreverRoteiro } from '../roteiro';

/**
 * Um ato que lança um erro é trocado na hora pela frase quieta, e ninguém vê a virada. Aqui cada um roda inteiro, em falso,
 * com um canvas que reclama do que o de verdade recusa (raio negativo) ou engole calado (número que não é número).
 */
const RAIOS: Record<string, readonly number[]> = { arc: [2], ellipse: [2, 3], createRadialGradient: [2, 5] };
/** O que cada pincelada recebeu, para comparar um quadro com outro. */
let pinceladas: number[] | null = null;
function canvasQueReclama() {
  const nada = { addColorStop: () => {} };
  const conferir = (nome: string, args: unknown[]) => {
    for (const v of args) {
      if (typeof v !== 'number') continue;
      if (!Number.isFinite(v)) throw new Error(`${nome}(${args.join(', ')})`);
      pinceladas?.push(v);
    }
    for (const i of RAIOS[nome] ?? []) if ((args[i] as number) < 0) throw new Error(`${nome}: raio negativo, ${args.join(', ')}`);
  };
  return new Proxy({} as Record<string, unknown>, {
    get: (dono, nome: string) => dono[nome] ?? ((...args: unknown[]) => {
      conferir(nome, args);
      if (nome === 'getTransform') return { a: 1 };
      return nome === 'measureText' ? { width: 10, actualBoundingBoxAscent: 8, actualBoundingBoxDescent: 2 } : nada;
    }),
    set: (dono, nome: string, valor) => {
      conferir(nome, [valor]);
      dono[nome] = valor;
      return true;
    },
  }) as unknown as CanvasRenderingContext2D;
}

// O relevo do lacre é gravado ponto a ponto, e este canvas não tem pontos.
vi.mock('./cera', async (original) => {
  const tela = document.createElement('canvas');
  return { ...(await original<typeof import('./cera')>()), prepararLacre: async () => {}, lacre: () => ({ poca: tela, quente: tela, fria: tela }) };
});
let ATOS: typeof import('.')['ATOS'];
beforeAll(async () => {
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockImplementation((() => canvasQueReclama()) as never);
  vi.stubGlobal('Path2D', class { addPath() {} moveTo() {} lineTo() {} arc() {} closePath() {} quadraticCurveTo() {} bezierCurveTo() {} ellipse() {} rect() {} });
  vi.stubGlobal('Image', class { src = ''; complete = true; naturalWidth = 900; naturalHeight = 547; width = 900; height = 547; decode = () => Promise.resolve(); });
  // Só agora: os atos já gravam pincéis ao carregar.
  ({ ATOS } = await import('.'));
});
afterAll(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

const TELAS = [[1440, 900, false], [390, 844, true], [844, 390, false]] as const;
it.each(FASES.map((para, i) => [FASES[Math.max(0, i - 1)]!, para] as const).slice(1).concat([['votacao', 'indicacoes']] as [Fase, Fase][]))('de %s a %s, do prelúdio ao fim, sem erro', async (de, para) => {
  for (const [largura, altura, leve] of TELAS) {
    vi.stubGlobal('innerWidth', largura);
    vi.stubGlobal('innerHeight', altura);
    const r = escreverRoteiro(de, para), ato = ATOS[r.ato](r), g = canvasQueReclama();
    // As imagens chegam depois de o ato nascer.
    await Promise.resolve();
    const { camera, margens } = enquadrar(largura, altura).ceu;
    const viewport = { largura, altura, margens }, estrela = (n: number) => paraTela(camera, viewport, ESTRELAS[n]!);
    const [a, b] = [estrela(0), estrela(22)];
    const palco: PalcoDoAto = {
      g, largura, altura, leve, estrela, escala: (b.x - a.x) / (ESTRELAS[22]!.x - ESTRELAS[0]!.x), miolo: enquadrar(largura, altura).legenda,
      lugares: new Set(ESTRELAS.map((_, n) => n).filter((n) => n !== 17)), cores: { luz: '#ffffff', metal: '#eeb45c', texto: '#ffffff', fundo: '#000000' },
    };
    for (let t = -r.preludio; t <= r.fim + 1; t += 1 / 12) {
      expect(() => { ato.reger(t); ato.desenhar(t, palco); }, `${r.ato} em ${t.toFixed(2)} s, ${largura}x${altura}`).not.toThrow();
    }
    // Um segundo depois do fim nada mais se mexe: é o que deixa `encenar` parar de desenhar.
    const [antes, depois] = [1, 1.6].map((passou) => {
      const vistas: number[] = pinceladas = [];
      ato.desenhar(r.fim + passou, palco);
      pinceladas = null;
      return vistas;
    });
    expect(depois!.length).toBe(antes!.length);
    expect(Math.max(...antes!.map((v, i) => Math.abs(v - depois![i]!)))).toBeLessThan(0.01);
  }
});
