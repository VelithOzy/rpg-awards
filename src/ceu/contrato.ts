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

/** Um anel de luz que corre pelo céu e entorta o que está atrás. `raio` em alturas de janela; `forca` 0 a 1. */
export interface Onda { x: number; y: number; raio: number; forca: number }

/**
 * A hora nova tomando o lugar da antiga: numa onda a partir de um ponto, subindo do horizonte, descendo do alto,
 * ou fechando das bordas para o centro.
 */
export type ModoDeVirar = 'onda' | 'sobe' | 'desce' | 'fecha';
export interface Vira {
  para: Hora;
  modo: ModoDeVirar;
  /** Centro de `onda` e `fecha`, em fração da janela. */
  x: number;
  y: number;
  /**
   * 0 a 1. Quando a virada aparece, o motor fotografa o céu de agora; atrás da foto a hora `para` já está inteira,
   * e a foto se consome conforme `quanto`, com a borda em brasa. Em 1, só a hora nova.
   */
  quanto: number;
}

/**
 * O polo celeste, em fração da janela: as estrelas giram em torno dele, no sentido horário de quem olha para o
 * sul, e o astrolábio inteiro se centra nele. Um pouco acima do meio, para o anel caber sem encostar na serra.
 */
export const POLO = { x: 0.5, y: 0.42 } as const;

/**
 * Onde fica o anel do zodíaco com `astrolabio` em 1, em px. A casa `n` (0 a 11, a do alto primeiro, em sentido
 * horário) vai de `n * 30` a `n * 30 + 30` graus a partir do alto, mais `anel` e `volta`.
 */
export function anelDoZodiaco(largura: number, altura: number) {
  const fora = Math.min(altura * 0.375, largura * 0.46);
  return { x: POLO.x * largura, y: POLO.y * altura, dentro: fora * 0.85, fora };
}

/**
 * O que só a virada de fase pede ao céu, quadro a quadro. Fica fora do estado: muda sessenta vezes por
 * segundo e ninguém no React precisa saber. O motor lê o valor cru, sem mola: quem rege faz a curva.
 * Tudo em zero é o céu de sempre.
 */
export interface Regencia {
  /** 0 a 1: rastro das estrelas em torno do polo, como foto de longa exposição (1 = arcos de uns 70 graus). */
  rastro: number;
  /** Volta do céu inteiro em torno do `POLO`, em radianos, somada à deriva: estrelas, via láctea e carta juntas. Positivo é horário. */
  volta: number;
  /** 0 a 1: presença do astrolábio (círculos, graus, zodíaco), por cima do pouco que a hora já mostra. */
  astrolabio: number;
  /** Volta própria do anel do zodíaco, em radianos. Com 0, a divisa entre duas casas fica no alto. */
  anel: number;
  /** 0 a 12: casas do zodíaco acesas, da do alto em sentido horário. A fração acende a seguinte aos poucos. */
  casas: number;
  /** 0 a 1: apaga a paisagem e as nuvens; sobram os astros e o que estiver aceso. */
  sombra: number;
  /** 0 a 1.5: clarão que nasce de `luzEm` e lava a tela na cor de luz da hora. */
  clarao: number;
  /** 0 a 1: feixes de luz longos saindo de `luzEm`. */
  feixes: number;
  /** De onde vêm o clarão e os feixes, em fração da janela. */
  luzEm: { x: number; y: number };
  /** Quanto o sol e a lua descem, em alturas de janela. Negativo sobe. */
  desce: number;
  /** Vezes o tamanho do sol e da lua. 1 é o de sempre. */
  tamanho: number;
  /** Até três ao mesmo tempo. */
  ondas: readonly Onda[];
  /** Enquanto existir, manda na hora do céu, acima da fase e da hora forçada. */
  vira: Vira | null;
}
export const REPOUSO: Readonly<Regencia> = {
  rastro: 0, volta: 0, astrolabio: 0, anel: 0, casas: 0, sombra: 0, clarao: 0, feixes: 0, luzEm: { x: 0.5, y: 0.85 }, desce: 0, tamanho: 1, ondas: [], vira: null,
};
/** Lida pelo motor a cada quadro. Só `ceu.reger` escreve. */
export let regencia: Readonly<Regencia> = REPOUSO;
const regidos = new Set<() => void>();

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

/**
 * Medição ao vivo do motor, para diagnóstico. `gpuMs` é 0 onde o navegador não mede.
 * `horizonte` é onde a serra se apoia no último quadro, em fração da altura: ela anda um fio com a câmera e o ponteiro.
 */
export const medidas = { msQuadro: 0, gpuMs: 0, nivel: 0, dpr: 1, horizonte: 0.9 };

const ouvintes = new Set<(e: EfeitoCeu) => void>();
const relogio = criarRelogio(() => useCeu.getState(), () => regencia !== REPOUSO);
/** Enquanto a virada tem o céu, os pedidos das salas vão para ela. */
let dono: ((pedido: Partial<EstadoCeu>) => void) | null = null;
const pedir = (p: Partial<EstadoCeu>) => (dono ? dono(p) : useCeu.setState(p));

export const ceu = {
  /**
   * Manda a câmera a um ponto do mundo. `passo` diz como: 'voo' (padrão) viaja com mola longa,
   * 'estrela' recua, atravessa e mergulha,
   * 'dedo' cola no gesto (arrastar, pinçar, inércia), 'corte' chega já.
   */
  mirar: (x: number, y: number, zoom = 1, passo: Passo = 'voo') => {
    if (!dono) relogio.definirPasso(passo);
    pedir({ camera: { x, y, zoom } });
  },
  ajustar: (parte: Partial<Omit<EstadoCeu, 'camera'>>) => pedir(parte),
  /** Volta tudo ao repouso. Chamar ao sair de uma cena. O caminho da hora continua: ele é do relógio, não da cena. */
  acalmar: () => pedir({ horaForcada: null, eclipse: 0, energia: 0.15, veu: 0, eclipseEm: null, astroEm: null }),
  efeito: (e: EfeitoCeu) => ouvintes.forEach((o) => o(e)),
  /**
   * Rege o céu durante a virada. O que faltar em `parte` fica em repouso. `null` devolve o céu de sempre:
   * o que ainda estiver aceso se recolhe em pouco mais de um segundo, então pode parar no meio.
   */
  reger: (parte: Partial<Regencia> | null) => {
    regencia = parte ? { ...REPOUSO, ...parte } : REPOUSO;
    regidos.forEach((o) => o());
  },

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

  /** Só para a virada: recebe os pedidos das salas até a função devolvida ser chamada. Quem pede não percebe. */
  tomar(receber: (pedido: Partial<EstadoCeu>) => void): () => void {
    dono = receber;
    return () => {
      if (dono === receber) dono = null;
    };
  },
  /** Uso interno do motor: o aparelho está sem folga, e `aoQuadro` passa a chamar menos vezes. */
  poupar: (sim: boolean) => relogio.poupar(sim),
  /** Uso interno do motor: o ritmo da tela, quadro a quadro, enquanto houver quem assine `aoQuadro`. */
  vigiar: relogio.vigiar,
  /** Uso interno do motor: acorda quem dorme quando não há o que mover. */
  aoReger(o: () => void) {
    regidos.add(o);
    return () => void regidos.delete(o);
  },
  /** Uso interno do motor. */
  aoEfeito(o: (e: EfeitoCeu) => void) {
    ouvintes.add(o);
    return () => void ouvintes.delete(o);
  },
};
