import { MUNDO } from '@/dados/constelacao';

/**
 * De mundo para tela, e a volta. É a única fórmula: o céu, o mapa em DOM/SVG
 * e quem mais precisar mirar uma estrela usam estas funções.
 *
 *   escala = min((largura - 2·lados - direita) / 1600, (altura - topo - base) / 1000) · zoom
 *   tela   = centro da área útil + (ponto - camera) · escala
 *   mundo  = camera + (tela - centro da área útil) / escala
 *
 * Com zoom 1 e câmera em (800, 500), o mundo inteiro cabe na área útil, seja
 * qual for a janela. Num celular em pé isso deixa o mapa pequeno (a largura
 * manda), então comece por `zoomInicial(viewport)`, que dá 1 em telas deitadas
 * e perto de 1.9 num celular de 390x844.
 */
export interface Camera {
  x: number;
  y: number;
  zoom: number;
}
export interface Ponto {
  x: number;
  y: number;
}
/** Espaço reservado para a interface, em px de tela. */
export interface Margens {
  topo: number;
  base: number;
  lados: number;
  /** Além de `lados`, o que a interface ocupa à direita. O mapa passa a caber no que sobra. */
  direita?: number;
}
export interface Viewport {
  largura: number;
  altura: number;
  margens?: Margens;
}

export const MARGENS_PADRAO: Margens = { topo: 72, base: 104, lados: 20, direita: 0 };
export const CAMERA_PADRAO: Camera = { x: MUNDO.largura / 2, y: MUNDO.altura / 2, zoom: 1 };

const util = ({ largura, altura, margens: m = MARGENS_PADRAO }: Viewport) => ({
  // Janela menor que as margens não pode virar escala negativa.
  largura: Math.max(40, largura - 2 * m.lados - (m.direita ?? 0)),
  altura: Math.max(40, altura - m.topo - m.base),
});

/** Quantos px de tela vale uma unidade de mundo. */
export function escalaDe(viewport: Viewport, zoom = 1): number {
  const u = util(viewport);
  return Math.min(u.largura / MUNDO.largura, u.altura / MUNDO.altura) * zoom;
}

/** O ponto da tela onde a câmera cai: o meio da área útil, não o meio da janela. */
export function centroUtil({ largura, altura, margens: m = MARGENS_PADRAO }: Viewport): Ponto {
  return { x: (largura - (m.direita ?? 0)) / 2, y: (m.topo + altura - m.base) / 2 };
}

export function paraTela(camera: Camera, viewport: Viewport, ponto: Ponto): Ponto {
  const e = escalaDe(viewport, camera.zoom);
  const c = centroUtil(viewport);
  return { x: c.x + (ponto.x - camera.x) * e, y: c.y + (ponto.y - camera.y) * e };
}

export function paraMundo(camera: Camera, viewport: Viewport, tela: Ponto): Ponto {
  const e = escalaDe(viewport, camera.zoom);
  const c = centroUtil(viewport);
  return { x: camera.x + (tela.x - c.x) / e, y: camera.y + (tela.y - c.y) / e };
}

/**
 * A mesma conta numa `transform` só, para um contêiner desenhado em unidades de
 * mundo com `transform-origin: 0 0`: mover uma camada custa menos que mover 22 estrelas.
 */
export function transformDoMundo(camera: Camera, viewport: Viewport): string {
  const o = paraTela(camera, viewport, { x: 0, y: 0 });
  return `translate3d(${o.x.toFixed(2)}px, ${o.y.toFixed(2)}px, 0) scale(${escalaDe(viewport, camera.zoom).toFixed(5)})`;
}

/** Zoom em que o mundo cobre a área útil inteira, sem sobra. Nunca menor que 1. */
export function zoomQueCobre(viewport: Viewport): number {
  const u = util(viewport);
  return Math.max(u.largura / MUNDO.largura, u.altura / MUNDO.altura) / escalaDe(viewport);
}

/**
 * Zoom para abrir o mapa. Em tela deitada é 1. Em pé, fica entre "cabe tudo" (0)
 * e "cobre a altura" (1), conforme `preenchimento`.
 */
export function zoomInicial(viewport: Viewport, preenchimento = 0.58): number {
  if (viewport.largura >= viewport.altura) return 1;
  return zoomQueCobre(viewport) ** preenchimento;
}

/**
 * Segura a câmera para o mundo não fugir da área útil ao arrastar. `folga` é
 * quanto se pode passar da borda, em fração da área útil.
 */
export function limitarCamera(camera: Camera, viewport: Viewport, folga = 0.12): Camera {
  const u = util(viewport);
  const e = escalaDe(viewport, camera.zoom);
  const eixo = (v: number, tamanho: number, visivel: number) => {
    const alcance = Math.max(0, (tamanho - visivel) / 2) + visivel * folga;
    return Math.min(tamanho / 2 + alcance, Math.max(tamanho / 2 - alcance, v));
  };
  return {
    x: eixo(camera.x, MUNDO.largura, u.largura / e),
    y: eixo(camera.y, MUNDO.altura, u.altura / e),
    zoom: camera.zoom,
  };
}
