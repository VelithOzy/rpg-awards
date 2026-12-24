import type { Ambiente, Efeito, Harmonia, OpcoesEfeito, Som } from './contrato';
import type { Motor } from './motor/motor';
import { gravarPreferencias, lerPreferencias, limitar } from './preferencias';

export type { Ambiente, Efeito, GestoDeEstrela, Harmonia, LugarNaFrase, OpcoesEfeito, OpcoesEstrela, Som } from './contrato';
export { useSom, type EstadoSom } from './useSom';

/**
 * No iPhone e no iPad o som do site obedece ao modo silencioso, e a página não tem como saber:
 * para ela tudo parece tocar. O iPad se apresenta como Mac, mas com tela de toque.
 */
export const obedeceAoSilencioso = () => /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);

/** Um efeito atrasado é pior que nenhum: fora deste prazo, a fila o esquece. */
const VALIDADE = 700;

const ouvintes = new Set<() => void>();
const avisar = () => ouvintes.forEach((o) => o());
const ouvintesDoAcorde = new Set<(h: Harmonia) => void>();

let preferencias = lerPreferencias();
let ctx: AudioContext | null = null;
let motor: Motor | null = null;
let ligando: Promise<void> | null = null;
let desejado: Ambiente | null = null;
let fila: { qual: Efeito; opcoes?: OpcoesEfeito; em: number }[] = [];

const carregar = () => import('./motor/motor');

/**
 * Placas de som em 96 ou 192 kHz fariam a reverberação custar um núcleo inteiro do processador
 * sem ninguém ouvir diferença. Acima de 48 kHz, quem converte é o navegador.
 */
function criarContexto(): AudioContext {
  const latencyHint = matchMedia('(pointer: coarse)').matches ? 'balanced' : 'interactive';
  const nativo = new AudioContext({ latencyHint });
  if (nativo.sampleRate <= 48000) return nativo;
  try {
    const contido = new AudioContext({ latencyHint, sampleRate: 48000 });
    void nativo.close();
    return contido;
  } catch {
    return nativo;
  }
}

async function ligar(): Promise<void> {
  // O contexto nasce e acorda dentro do gesto, antes de qualquer espera: o iOS exige.
  ctx ??= criarContexto();
  const acordar = ctx.resume();
  const mudo = new AudioBufferSourceNode(ctx, { buffer: ctx.createBuffer(1, 1, ctx.sampleRate) });
  mudo.connect(ctx.destination);
  mudo.start();

  const { Motor } = await carregar();
  if (!motor) {
    motor = new Motor(ctx, { volumes: preferencias.volume, mudo: preferencias.mudo }, avisar, (h) => ouvintesDoAcorde.forEach((o) => o(h)));
    if (desejado) motor.ambiente(desejado);
    const agora = performance.now();
    // Dá um instante para os primeiros sons ficarem prontos antes de esvaziar a fila.
    if (fila.length) {
      setTimeout(() => {
        for (const f of fila) if (agora - f.em < VALIDADE) motor?.tocar(f.qual, f.opcoes);
        fila = [];
      }, 120);
    }
  }
  await acordar.catch(() => {});
  avisar();
}

export const som: Som = {
  iniciar() {
    if (typeof AudioContext === 'undefined' || preferencias.mudo) return Promise.resolve();
    // Encostar o dedo não vale como gesto; soltar vale. O pedido precisa ser refeito a cada tentativa, e na hora.
    if (ctx && ctx.state !== 'running') ctx.resume().catch(() => {});
    if (motor && ctx) {
      // Já ligado, mas o sistema pode ter interrompido (ligação, fone desconectado).
      if (ctx.state !== 'running') motor.acertar(0.6);
      return Promise.resolve();
    }
    ligando ??= ligar().catch((e: unknown) => {
      console.warn('O som não ligou:', e);
      ligando = null;
    });
    return ligando;
  },
  ambiente(qual) {
    desejado = qual;
    motor?.ambiente(qual);
  },
  tocar(qual, opcoes) {
    if (preferencias.mudo) return;
    if (motor) return motor.tocar(qual, opcoes);
    // Antes do primeiro gesto o navegador não deixa tocar; depois, a fila cobre o carregamento.
    if (fila.length > 11) fila.shift();
    fila.push({ qual, opcoes, em: performance.now() });
  },
  estrela(gesto, opcoes) {
    // Quem ficou mudo com uma nota presa ainda precisa soltá-la.
    if (gesto === 'sair' || !preferencias.mudo) motor?.estrela(gesto, opcoes);
  },
  harmonia: () => motor?.harmonia() ?? null,
  aoMudarAcorde(o) {
    ouvintesDoAcorde.add(o);
    return () => void ouvintesDoAcorde.delete(o);
  },
  prepararVirada: (r) => (preferencias.mudo ? undefined : motor?.prepararVirada(r)) ?? Promise.resolve(),
  virada: (r, zero) => motor?.virada(r, zero) ?? (() => {}),
  get volume() {
    return preferencias.volume;
  },
  definirVolume(parte) {
    const v = preferencias.volume;
    preferencias = {
      ...preferencias,
      volume: { geral: limitar(parte.geral, v.geral), musica: limitar(parte.musica, v.musica), efeitos: limitar(parte.efeitos, v.efeitos) },
    };
    gravarPreferencias(preferencias);
    motor?.volumes(preferencias.volume);
    avisar();
  },
  get mudo() {
    return preferencias.mudo;
  },
  definirMudo(m) {
    if (m === preferencias.mudo) return;
    preferencias = { ...preferencias, mudo: m };
    gravarPreferencias(preferencias);
    motor?.definirMudo(m);
    // Tirar do mudo é sempre um toque da pessoa: serve de primeiro gesto.
    if (!m) void som.iniciar();
    avisar();
  },
  assinar(o) {
    ouvintes.add(o);
    return () => void ouvintes.delete(o);
  },
  get ativo() {
    return motor?.ativo ?? false;
  },
};

/** Toque na tela só conta como gesto ao soltar; mouse e teclado, ao apertar. Por isso a lista. */
const GESTOS = ['pointerdown', 'pointerup', 'touchend', 'keydown', 'click'] as const;
let escutando: (() => void) | null = null;

/**
 * Chame uma vez na entrada do site. Liga o som no primeiro gesto e continua de olho
 * para religar se o sistema interromper. Chamar de novo não duplica nada.
 */
export function ligarSomNoPrimeiroGesto(): () => void {
  if (escutando) return escutando;
  const aoGesto = () => {
    if (!preferencias.mudo && !som.ativo) void som.iniciar();
  };
  for (const g of GESTOS) window.addEventListener(g, aoGesto, { capture: true, passive: true });

  // Traz o motor no tempo ocioso, para a música entrar já no primeiro toque.
  const economiza = (navigator as Navigator & { connection?: { saveData?: boolean } }).connection?.saveData;
  const adiantar = () => void carregar().catch(() => {});
  if (!preferencias.mudo && !economiza && typeof AudioContext !== 'undefined') {
    if ('requestIdleCallback' in window) requestIdleCallback(adiantar, { timeout: 4000 });
    else setTimeout(adiantar, 2500);
  }
  escutando = () => {
    for (const g of GESTOS) window.removeEventListener(g, aoGesto, { capture: true });
    escutando = null;
  };
  return escutando;
}

/** Só para diagnóstico: o que o motor está fazendo agora. */
export const medirSom = () => motor?.medidas() ?? null;

// Em desenvolvimento, trocar este módulo a quente deixaria duas músicas tocando juntas.
if (import.meta.hot) import.meta.hot.accept(() => location.reload());
