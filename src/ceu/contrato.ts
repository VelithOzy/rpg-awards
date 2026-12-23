import { create } from 'zustand';
import type { Hora } from '@/nucleo/tipos';
import { CAMERA_PADRAO, type Camera, MARGENS_PADRAO, type Margens } from './projecao';
import { criarRelogio, type Passo, type QuadroCeu } from './relogio';

export {
  type Camera, centroUtil, escalaDe, limitarCamera, MARGENS_PADRAO, type Margens, paraMundo, paraTela, type Ponto,
  transformDoMundo, type Viewport, zoomInicial, zoomQueCobre,
} from './projecao';
export type { Passo, QuadroCeu } from './relogio';

/**
 * Estado do céu. As telas escrevem; `<Ceu/>` lê a cada quadro e anima com mola.
 * A câmera fica em coordenadas de mundo (ver src/dados/constelacao.ts).
 */
export interface EstadoCeu {
  /** `null` segue a fase do evento. A cerimônia pode forçar outra hora. */
  horaForcada: Hora | null;
  /**
   * O quanto a hora de agora já anda para a seguinte, de 0 a 1. Quem escreve é a vigília (src/casca/Vigilia.tsx);
   * hora forçada ignora.
   */
  caminho: { para: Hora; quanto: number } | null;
  camera: Camera;
  /**
   * 0 céu aberto, 1 eclipse total. Pode saltar direto para 1: o céu leva uns 4 s
   * para chegar (e 1.6 s para voltar). Se a tela animar o valor devagar, ele acompanha.
   */
  eclipse: number;
  /** 0 a 1: agitação das estrelas e da nebulosa. */
  energia: number;
  /** 0 a 1: acalma o céu para dar palco ao que está na frente. Escurece de noite, clareia de dia. */
  veu: number;
  /** Espaço da interface em volta do mapa, em px. Entra na conta de `paraTela`. */
  margens: Margens;
  /**
   * Onde o eclipse acontece: `x` e `y` em fração da janela, `raio` em fração do menor lado.
   * `null` usa { x: 0.5, y: 0.4, raio: 0.15 }. Atrás de uma carta, ponha o centro da carta e
   * um raio maior que a meia largura dela, para a coroa aparecer em volta.
   */
  eclipseEm: { x: number; y: number; raio: number } | null;
  /**
   * Para onde vai a lua ou o sol alto da hora, em fração da janela, quando a tela precisa do
   * lugar dele. `null` deixa onde a hora manda. Astro perto do horizonte não se move.
   */
  astroEm: { x: number; y: number } | null;
}

export const useCeu = create<EstadoCeu>(() => ({
  horaForcada: null,
  caminho: null,
  camera: CAMERA_PADRAO,
  eclipse: 0,
  energia: 0.15,
  veu: 0,
  margens: MARGENS_PADRAO,
  eclipseEm: null,
  astroEm: null,
}));

export type EfeitoCeu =
  /** Explosão de partículas num ponto da tela (px). `forca` 0.3 a 2, padrão 1. */
  | { tipo: 'explosao'; x: number; y: number; cor?: string; forca?: number }
  /** Estrelas esticam como numa viagem. `ms` padrão 1500. */
  | { tipo: 'salto'; ms?: number }
  /** Estrela cadente no fundo, atrás do conteúdo. */
  | { tipo: 'cadente' }
  /** Chuva de ouro na tela inteira. `ms` é o tempo em que caem folhas novas, padrão 5000. */
  | { tipo: 'chuva'; ms?: number; cores?: string[] }
  /** Partícula que sai de um ponto e chega em outro (voto ou bilhete virando estrela). `ms` padrão 1100. */
  | { tipo: 'cometa'; de: { x: number; y: number }; para: { x: number; y: number }; cor?: string; ms?: number }
  /**
   * Sigilo de reação subindo pela tela. `sigilo` é o nome de uma reação
   * ('faisca', 'coracao', 'caveira', 'dado', 'aplauso') ou o atributo `d` de um caminho
   * SVG preenchido (regra evenodd) num quadro de 24x24. `x` em px; sem ele, sorteia.
   */
  | { tipo: 'faisca'; sigilo: string; x?: number; cor?: string };
// Toda `cor` aceita qualquer cor CSS, inclusive 'var(--luz)'.

/** Medição ao vivo do motor, para diagnóstico. `gpuMs` é 0 onde o navegador não mede. */
export const medidas = { msQuadro: 0, gpuMs: 0, nivel: 0, dpr: 1 };

const ouvintes = new Set<(e: EfeitoCeu) => void>();
const relogio = criarRelogio(() => useCeu.getState());

export const ceu = {
  /**
   * Manda a câmera a um ponto do mundo. `passo` diz como: 'voo' (padrão) viaja com mola longa,
   * 'dedo' cola no gesto (arrastar, pinçar, inércia), 'corte' chega já.
   */
  mirar: (x: number, y: number, zoom = 1, passo: Passo = 'voo') => {
    relogio.definirPasso(passo);
    useCeu.setState({ camera: { x, y, zoom } });
  },
  ajustar: (parte: Partial<Omit<EstadoCeu, 'camera'>>) => useCeu.setState(parte),
  /** Volta tudo ao repouso. Chamar ao sair de uma cena. O caminho da hora continua: ele é do relógio, não da cena. */
  acalmar: () => useCeu.setState({ horaForcada: null, eclipse: 0, energia: 0.15, veu: 0, eclipseEm: null, astroEm: null }),
  efeito: (e: EfeitoCeu) => ouvintes.forEach((o) => o(e)),

  /** A câmera como está na tela agora, já suavizada (o estado guarda o destino). */
  cameraAtual: () => relogio.camera(),
  /** Janela e margens em uso, no formato que `paraTela` e `paraMundo` pedem. */
  viewport: () => relogio.viewport(),
  /**
   * Chama `cb` a cada quadro com a câmera suavizada, no mesmo quadro em que o céu é desenhado,
   * e uma vez na hora de assinar. Funciona mesmo sem WebGL. Devolve a função que cancela.
   *
   *   useLayoutEffect(() => ceu.aoQuadro((q) => {
   *     if (q.mudou) mundo.current!.style.transform = transformDoMundo(q.camera, q.viewport);
   *   }), []);
   */
  aoQuadro: (cb: (q: QuadroCeu) => void) => relogio.assinar(cb),

  /** Uso interno do motor. */
  aoEfeito(o: (e: EfeitoCeu) => void) {
    ouvintes.add(o);
    return () => void ouvintes.delete(o);
  },
};
