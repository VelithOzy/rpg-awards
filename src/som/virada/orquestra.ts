import { hz } from '../musica/teoria';
import { ESTEREO } from '../motor/estudio';
import type { Receita } from '../sintese/oficina';
import type { Nota } from './pauta';

type NomeDaReceita = Extract<Receita, { feitio: 'nota' }>['nome'];

interface Comum {
  /** Acerto de volume do naipe. */
  ganho: number;
  /** Quanto vai para a sala. */
  sala: number;
  /** Cadeira no palco, -1 esquerda a 1 direita. */
  lado: number;
  ataque: number;
  solta: number;
  /** Corte do filtro, do toque mais fraco ao mais forte: intensidade é brilho, não só volume. */
  corte: readonly [number, number];
  /** Cents de vibrato. */
  vibrato?: number;
}
type Timbre = Comum &
  (
    | { tipo: 'textura'; receita: NomeDaReceita; passo: number }
    | { tipo: 'golpe'; receita: NomeDaReceita; passo: number }
    /** Osciladores: metais e solistas, que precisam de brilho, portamento e crescendo de verdade. */
    | { tipo: 'onda'; onda: 'metal' | 'arco' | 'voz'; vozes: number; corpo: readonly (readonly [hz: number, q: number, db: number])[]; ar?: number }
    | { tipo: 'sub' }
  );

const ARCOS = { tipo: 'textura', receita: 'arcos', passo: 3, ataque: 0.22, solta: 0.4, sala: 0.42, corte: [700, 9000], vibrato: 5 } as const;
/** O palco, como o público o vê: primeiros à esquerda, baixos à direita, madeiras no meio, metais e percussão ao fundo. */
export const ORQUESTRA = {
  violinos: { ...ARCOS, ganho: 0.63, lado: -0.38 },
  violas: { ...ARCOS, ganho: 0.56, lado: 0.12, corte: [600, 6500] },
  celos: { ...ARCOS, ganho: 0.64, lado: 0.36, corte: [500, 5200] },
  baixos: { ...ARCOS, ganho: 1.05, lado: 0.42, sala: 0.24, corte: [260, 2600] },
  /** Arco curto, quase percussão. */
  saltado: { ...ARCOS, ganho: 0.95, lado: -0.08, ataque: 0.008, solta: 0.09, sala: 0.3, corte: [900, 6000], vibrato: 0 },
  coro: { tipo: 'textura', receita: 'coro', passo: 3, ganho: 0.66, sala: 0.62, lado: 0, ataque: 0.35, solta: 0.7, corte: [380, 4200], vibrato: 6 },
  coroA: { tipo: 'textura', receita: 'coroA', passo: 3, ganho: 0.62, sala: 0.6, lado: 0, ataque: 0.12, solta: 0.7, corte: [700, 8000], vibrato: 7 },
  flauta: { tipo: 'textura', receita: 'flauta', passo: 4, ganho: 0.55, sala: 0.5, lado: -0.12, ataque: 0.06, solta: 0.2, corte: [1200, 7500], vibrato: 9 },
  armonica: { tipo: 'textura', receita: 'armonica', passo: 4, ganho: 0.4, sala: 0.8, lado: 0.1, ataque: 0.5, solta: 1.4, corte: [2500, 9000], vibrato: 3 },
  bordao: { tipo: 'textura', receita: 'bordao', passo: 3, ganho: 0.55, sala: 0.15, lado: 0, ataque: 0.4, solta: 1, corte: [250, 2000] },

  trompa: { tipo: 'onda', onda: 'metal', vozes: 3, ganho: 0.11, sala: 0.55, lado: -0.24, ataque: 0.05, solta: 0.22, corte: [260, 2500], vibrato: 3, corpo: [[440, 1.2, 5], [900, 1.5, 2]] },
  trompete: { tipo: 'onda', onda: 'metal', vozes: 3, ganho: 0.14, sala: 0.5, lado: 0.2, ataque: 0.03, solta: 0.16, corte: [500, 6200], vibrato: 4, corpo: [[1150, 1.3, 5], [2300, 1.6, 4]] },
  trombone: { tipo: 'onda', onda: 'metal', vozes: 3, ganho: 0.16, sala: 0.45, lado: 0.34, ataque: 0.04, solta: 0.2, corte: [220, 3000], corpo: [[520, 1.2, 4], [1500, 1.6, 3]] },
  violoncelo: {
    tipo: 'onda', onda: 'arco', vozes: 1, ganho: 0.11, sala: 0.5, lado: 0.22, ataque: 0.13, solta: 0.3, corte: [700, 4600], vibrato: 17, ar: 0.05,
    corpo: [[215, 3, 5], [410, 3.5, 4], [980, 2, 3], [2400, 2, 4]],
  },
  /** Garganta que não é de gente nem de bicho: só ela uiva. */
  uivo: { tipo: 'onda', onda: 'voz', vozes: 2, ganho: 0.045, sala: 0.9, lado: -0.1, ataque: 0.5, solta: 0.7, corte: [600, 2600], vibrato: 22, ar: 0.09, corpo: [[430, 3, 9], [900, 3, 5], [2700, 3, 4]] },

  harpa: { tipo: 'golpe', receita: 'harpa', passo: 2, ganho: 0.58, sala: 0.45, lado: -0.45, ataque: 0, solta: 2.4, corte: [1300, 10000] },
  pizz: { tipo: 'golpe', receita: 'pizz', passo: 3, ganho: 0.95, sala: 0.35, lado: 0.2, ataque: 0, solta: 1, corte: [900, 7000] },
  feltro: { tipo: 'golpe', receita: 'feltro', passo: 2, ganho: 0.85, sala: 0.4, lado: 0, ataque: 0, solta: 1.6, corte: [900, 6500] },
  vidro: { tipo: 'golpe', receita: 'vidro', passo: 4, ganho: 0.62, sala: 0.75, lado: 0.05, ataque: 0, solta: 4, corte: [3000, 12000] },
  celesta: { tipo: 'golpe', receita: 'celesta', passo: 4, ganho: 0.6, sala: 0.6, lado: -0.2, ataque: 0, solta: 3, corte: [2800, 11000] },
  caixinha: { tipo: 'golpe', receita: 'caixinha', passo: 4, ganho: 0.6, sala: 0.4, lado: 0, ataque: 0, solta: 3, corte: [3500, 12000] },
  sino: { tipo: 'golpe', receita: 'sino', passo: 4, ganho: 0.6, sala: 0.6, lado: 0.15, ataque: 0, solta: 7, corte: [900, 5500] },
  catedral: { tipo: 'golpe', receita: 'catedral', passo: 4, ganho: 1.15, sala: 0.6, lado: 0, ataque: 0, solta: 9, corte: [900, 9000] },
  catedralMaior: { tipo: 'golpe', receita: 'catedralMaior', passo: 4, ganho: 1.15, sala: 0.6, lado: 0, ataque: 0, solta: 9, corte: [900, 9000] },
  timpano: { tipo: 'golpe', receita: 'timpano', passo: 5, ganho: 1.1, sala: 0.45, lado: 0.08, ataque: 0, solta: 2.4, corte: [420, 4200] },
  pulso: { tipo: 'golpe', receita: 'pulso', passo: 5, ganho: 0.8, sala: 0.15, lado: 0, ataque: 0, solta: 1, corte: [300, 2500] },
  sub: { tipo: 'sub', ganho: 0.36, sala: 0, lado: 0, ataque: 0.004, solta: 0.5, corte: [200, 200] },
} as const satisfies Record<string, Timbre>;
export type NomeDaVoz = keyof typeof ORQUESTRA;
/** Quem segura a nota, para o verificador de dissonâncias. */
export const sustenta = (v: NomeDaVoz) => !(['golpe', 'sub'] as string[]).includes(ORQUESTRA[v].tipo);
const timbreDe = (v: NomeDaVoz): Timbre => ORQUESTRA[v];

/** A amostra que serve à nota, e o quanto ela sobe ou desce para chegar lá, em cents. */
export function amostraDaNota(voz: NomeDaVoz, n: number): { receita: Receita; cents: number } | null {
  const t = timbreDe(voz);
  if (t.tipo !== 'textura' && t.tipo !== 'golpe') return null;
  const midi = 60 + Math.round((n - 60) / t.passo) * t.passo;
  return { receita: { feitio: 'nota', nome: t.receita, midi }, cents: (n - midi) * 100 };
}

/** Espectros dos osciladores. Fases alinhadas: é o pulso do lábio que dá o corte do metal. */
const ESPECTROS = {
  metal: (n: number) => n ** -0.72,
  arco: (n: number) => n ** -1.02 * (1 - 0.45 * Math.cos((Math.PI * 2 * n) / 7)),
  voz: (n: number) => n ** -1.35,
};
export function criarOndas(ctx: BaseAudioContext) {
  const fazer = (f: (n: number) => number, harmonicos: number) => {
    const imag = Float32Array.from({ length: harmonicos + 1 }, (_, n) => (n ? f(n) : 0));
    return new PeriodicWave(ctx, { imag, real: new Float32Array(harmonicos + 1) });
  };
  return { metal: fazer(ESPECTROS.metal, 40), arco: fazer(ESPECTROS.arco, 44), voz: fazer(ESPECTROS.voz, 24) };
}
export type Ondas = ReturnType<typeof criarOndas>;

/** Filtro que se move custa quatro vezes mais se for refeito a cada amostra; a cada 128, ninguém ouve a diferença. */
function filtrar(ctx: BaseAudioContext, frequency: number) {
  const f = new BiquadFilterNode(ctx, { type: 'lowpass', frequency, Q: 0.35 });
  if ('automationRate' in f.frequency) f.frequency.automationRate = 'k-rate';
  return f;
}
const cortar = (c: readonly [number, number], v: number) => c[0] * (c[1] / c[0]) ** Math.min(1, Math.max(0, v));

export interface Palco {
  ctx: BaseAudioContext;
  ondas: Ondas;
  /** Laço de ruído para o ar do arco e da garganta. */
  ar: AudioBuffer | null;
  /** Vibratos lentos compartilhados: três músicos de cada naipe servem a todos. */
  vibratos: readonly AudioNode[];
  acaso: () => number;
  movel: boolean;
}

/** O último nó da nota e quando ele se cala: depois disso, é peso morto na mesa. */
export interface Fim {
  no: AudioNode;
  em: number;
}

/** Liga uma nota ao naipe dela. `t` no relógio do contexto. */
export function soar(p: Palco, nota: Nota, t: number, buffer: AudioBuffer | null, cents: number, destino: AudioNode): Fim | null {
  const { ctx } = p;
  const timbre = timbreDe(nota.voz);
  const { v, dur } = nota;
  const curva = nota.curva ?? [[0, 1], [1, 1]];
  const ganho = new GainNode(ctx, { gain: 0 });
  const sentar = (em: number): Fim => {
    const no = nota.lado ? ganho.connect(new StereoPannerNode(ctx, { pan: Math.max(-1, Math.min(1, nota.lado)), ...ESTEREO })) : ganho;
    no.connect(destino);
    return { no, em };
  };

  if (timbre.tipo === 'sub') {
    // Cai uma sexta em um instante: o peito sente a queda, não a nota.
    const o = new OscillatorNode(ctx, { frequency: hz(nota.n) });
    o.frequency.setValueAtTime(hz(nota.n) * 2.4, t);
    o.frequency.exponentialRampToValueAtTime(hz(nota.n), t + 0.09);
    ganho.gain.setValueAtTime(0, t);
    ganho.gain.linearRampToValueAtTime(v, t + 0.006);
    ganho.gain.setTargetAtTime(0, t + 0.05, dur / 3);
    o.connect(ganho);
    o.start(t);
    o.stop(t + dur * 1.6);
    return sentar(t + dur * 1.6);
  }

  const filtro = filtrar(ctx, cortar(timbre.corte, v));
  if (timbre.tipo === 'golpe') {
    if (!buffer) return null;
    const fonte = new AudioBufferSourceNode(ctx, { buffer, detune: cents });
    const natural = buffer.duration / 2 ** (cents / 1200);
    ganho.gain.setValueAtTime(v ** 1.2, t);
    const segura = Math.min(natural, dur + (nota.solta ?? timbre.solta));
    if (segura < natural - 0.1) ganho.gain.setTargetAtTime(0, t + segura * 0.72, segura * 0.13);
    if (nota.trilha) for (const [x, s] of nota.trilha) fonte.detune.linearRampToValueAtTime(cents + s * 100, t + x * Math.max(0.01, dur));
    const fim = t + Math.min(natural, segura * 1.6);
    fonte.connect(filtro).connect(ganho);
    fonte.start(t);
    fonte.stop(fim);
    return sentar(fim);
  }

  // Quem sustenta: amplitude e brilho sobem e descem juntos, ponto a ponto da curva.
  const ataque = Math.min(nota.ataque ?? timbre.ataque, dur * 0.6);
  const solta = nota.solta ?? timbre.solta;
  const g = ganho.gain;
  const f = filtro.frequency;
  g.setValueAtTime(0, t);
  f.setValueAtTime(cortar(timbre.corte, v * curva[0]![1] * 0.35), t);
  for (const [i, [x, q]] of curva.entries()) {
    const quando = i ? t + Math.max(ataque + 0.001 * i, x * dur) : t + ataque;
    // O ataque passa um pouco do ponto e assenta: é o acento de quem toca forte.
    g.linearRampToValueAtTime(Math.max(1e-4, v * q), quando);
    f.exponentialRampToValueAtTime(cortar(timbre.corte, v * q), quando);
  }
  const ultimo = curva.at(-1)![1];
  const fimDaNota = t + dur;
  g.setTargetAtTime(0, fimDaNota, solta / 3);
  f.setTargetAtTime(cortar(timbre.corte, v * ultimo * 0.3), fimDaNota, solta / 2);
  const fim = fimDaNota + solta * 2;

  const afinar = (d: AudioParam, base: number) => {
    d.setValueAtTime(base, t);
    if (nota.trilha) for (const [x, s] of nota.trilha) d.linearRampToValueAtTime(base + s * 100, t + Math.max(0.001, x * dur));
    else if (nota.de != null) {
      d.setValueAtTime(base + (nota.de - nota.n) * 100, t);
      d.setTargetAtTime(base, t + 0.02, (nota.desliza ?? 0.12) / 3);
    }
  };
  const fontes: (AudioBufferSourceNode | OscillatorNode)[] = [];
  if (timbre.tipo === 'textura') {
    if (!buffer) return null;
    const fonte = new AudioBufferSourceNode(ctx, { buffer, loop: true });
    afinar(fonte.detune, cents);
    fonte.connect(filtro);
    fonte.start(t, p.acaso() * buffer.duration);
    fontes.push(fonte);
    filtro.connect(ganho);
  } else {
    const n = p.movel ? Math.min(2, timbre.vozes) : timbre.vozes;
    // Dois filtros iguais em série: a queda íngreme que separa trompa abafada de trompa aberta.
    const segundo = filtrar(ctx, cortar(timbre.corte, v) * 1.25);
    let ponta: AudioNode = filtro.connect(segundo);
    for (const [freq, Q, gain] of timbre.corpo) ponta = ponta.connect(new BiquadFilterNode(ctx, { type: 'peaking', frequency: freq, Q, gain }));
    ponta.connect(ganho);
    for (let i = 0; i < n; i++) {
      const o = new OscillatorNode(ctx, { type: 'custom', periodicWave: p.ondas[timbre.onda], frequency: hz(nota.n) });
      const desvio = n > 1 ? ((i / (n - 1)) * 2 - 1) * 5 + p.acaso() * 2 : 0;
      afinar(o.detune, desvio);
      // O lábio acha a nota vindo um fio de baixo.
      if (timbre.onda === 'metal' && nota.de == null) {
        o.detune.setValueAtTime(desvio - 32, t);
        o.detune.setTargetAtTime(desvio, t, 0.022);
      }
      o.connect(filtro);
      // Cada músico entra no seu instante: fases diferentes, naipe de verdade.
      o.start(t + i * 0.004 * p.acaso());
      fontes.push(o);
    }
    if (timbre.ar && p.ar) {
      const sopro = new AudioBufferSourceNode(ctx, { buffer: p.ar, loop: true });
      const banda = new BiquadFilterNode(ctx, { type: 'bandpass', frequency: Math.min(3200, hz(nota.n) * 5), Q: 0.7 });
      const nivel = new GainNode(ctx, { gain: timbre.ar * 5 });
      sopro.connect(banda).connect(nivel).connect(ganho);
      sopro.start(t, p.acaso() * 5);
      fontes.push(sopro);
    }
  }
  if (timbre.vibrato && dur > 0.45) {
    const prof = new GainNode(ctx, { gain: 0 });
    prof.gain.setValueAtTime(0, t + 0.18);
    prof.gain.linearRampToValueAtTime(timbre.vibrato, t + Math.min(1.1, dur * 0.8));
    p.vibratos[Math.floor(p.acaso() * p.vibratos.length)]!.connect(prof);
    for (const x of fontes) prof.connect(x.detune);
  }
  if (nota.trilo) {
    const o = new OscillatorNode(ctx, { type: 'square', frequency: 6.6 });
    const prof = new GainNode(ctx, { gain: nota.trilo * 50 });
    const base = new ConstantSourceNode(ctx, { offset: nota.trilo * 50 });
    for (const x of fontes) {
      o.connect(prof).connect(x.detune);
      base.connect(x.detune);
    }
    fontes.push(o as OscillatorNode);
    o.start(t);
    base.start(t);
    base.stop(fim);
  }
  for (const x of fontes) x.stop(fim);
  return sentar(fim);
}
