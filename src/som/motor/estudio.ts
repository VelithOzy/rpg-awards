import type { NomeInst } from '../musica/partitura';
import { Acervo, URGENCIA } from './acervo';
import { Fader } from './fader';
import { INSTRUMENTOS, receitaDaNota } from './instrumentos';

export interface Volumes {
  geral: number;
  musica: number;
  efeitos: number;
}
/** Os controles deslizantes no padrão valem 1; o ouvido percebe volume em curva, não em linha. */
const PADRAO: Volumes = { geral: 0.8, musica: 0.6, efeitos: 0.8 };
export const ganhoDe = (qual: keyof Volumes, v: number) => (Math.max(0, Math.min(1, v)) / PADRAO[qual]) ** 1.6;

/** Fixa dois canais: o panorama usa leis diferentes para mono e estéreo, e isso mudaria o volume. */
export const ESTEREO = { channelCount: 2, channelCountMode: 'explicit' } as const;

export type Fonte = AudioBufferSourceNode | OscillatorNode;
export interface Voz {
  fonte: Fonte;
  ganho: GainNode;
  fim: number;
  sustenta: boolean;
  /** Já mandada embora: não conta para o limite. */
  calada: boolean;
  /** Fora da conta e da poda da música. */
  visita: boolean;
  /** Baixa a voz e desliga. */
  calar(em: number, queda: number): void;
}

const curva = (n: number, f: (x: number) => number) => Float32Array.from({ length: n }, (_, i) => f((i / (n - 1)) * 2 - 1));

/** Mesa de som: uma entrada para a música, outra para os efeitos, duas salas e o limitador no fim. */
export class Estudio {
  readonly acervo: Acervo;
  readonly movel: boolean;
  /** Música antes do volume. */
  readonly musicaSeca: GainNode;
  readonly musicaSala: GainNode;
  /** A virada já vem gravada com sala e fita: entra direto no volume da música. */
  readonly virada: GainNode;
  readonly efeitosSecos: GainNode;
  readonly efeitosSala: GainNode;
  private volGeral: Fader;
  private volMusica: Fader;
  private volEfeitos: Fader;
  private recuo: Fader;
  private portao: Fader;
  readonly saida: AudioNode;
  private vozes = new Set<Voz>();

  constructor(readonly ctx: BaseAudioContext, opcoes: { movel?: boolean; direto?: boolean; volumes?: Volumes } = {}) {
    this.movel = opcoes.movel ?? false;
    this.acervo = new Acervo(ctx, (this.movel ? 32 : 72) * 1e6, opcoes.direto, this.movel ? 1 : 2);
    const v = opcoes.volumes ?? PADRAO;
    const no = (g = 1) => new GainNode(ctx, { gain: g });

    this.musicaSeca = no();
    this.musicaSala = no();
    this.virada = no();
    this.efeitosSecos = no();
    this.efeitosSala = no();

    // Saturação de fita: arredonda picos e cola as camadas. Quase nada em volume baixo.
    const fita = new WaveShaperNode(ctx, { curve: curva(2049, (x) => Math.tanh(2.2 * x) / 2.2) });
    const ar = new BiquadFilterNode(ctx, { type: 'highshelf', frequency: 3000, gain: 5 });
    const recuo = no();
    const volMusica = no();
    this.musicaSeca.connect(ar).connect(fita).connect(recuo).connect(volMusica);
    this.virada.connect(volMusica);

    const salaMusica = new ConvolverNode(ctx, { disableNormalization: true });
    const salaEfeitos = new ConvolverNode(ctx, { disableNormalization: true });
    this.musicaSala.connect(salaMusica).connect(recuo);
    const volEfeitos = no();
    this.efeitosSecos.connect(volEfeitos);
    this.efeitosSala.connect(salaEfeitos).connect(volEfeitos);
    this.salas = [salaMusica, salaEfeitos];
    this.destinoDaSala = volEfeitos;

    const geral = no();
    const portao = no(0);
    volMusica.connect(geral);
    volEfeitos.connect(geral);
    const limitador = new DynamicsCompressorNode(ctx, { threshold: -9, knee: 5, ratio: 14, attack: 0.003, release: 0.22 });
    // O nó aplica um ganho de compensação próprio que não dá para desligar; este desfaz.
    const desfaz = no(COMPENSA);
    // Rede de segurança: reta até 0.65 e nunca acima de 0.87 (-1.2 dBFS).
    const teto = new WaveShaperNode(ctx, {
      curve: curva(4097, (x) => (Math.abs(x) < 0.65 ? x : Math.sign(x) * (0.65 + 0.22 * Math.tanh((Math.abs(x) - 0.65) / 0.22)))),
    });
    geral.connect(portao).connect(limitador).connect(desfaz).connect(teto).connect(ctx.destination);
    this.saida = teto;

    this.volGeral = new Fader(geral.gain, ganhoDe('geral', v.geral));
    this.volMusica = new Fader(volMusica.gain, ganhoDe('musica', v.musica));
    this.volEfeitos = new Fader(volEfeitos.gain, ganhoDe('efeitos', v.efeitos));
    this.recuo = new Fader(recuo.gain, 1);
    this.portao = new Fader(portao.gain, 0);
  }

  private salas: [ConvolverNode, ConvolverNode];
  /** As salas chegam depois, sem segurar o primeiro som. */
  async montarSalas() {
    const [m, e] = await Promise.all([
      this.acervo.pedir({ feitio: 'sala', segundos: this.movel ? 2.8 : 4.6, escuro: 8000 }, URGENCIA.musica, true),
      this.acervo.pedir({ feitio: 'sala', segundos: this.movel ? 1 : 1.8, escuro: 8000 }, URGENCIA.musica, true),
    ]);
    this.salas[0].buffer = m;
    this.salas[1].buffer = e;
  }

  /** O eco dos efeitos, para quem precisa medir como ele responde. */
  get ecoDosEfeitos(): AudioBuffer | null {
    return this.salas[1].buffer;
  }
  private destinoDaSala: AudioNode;
  private repouso: ReturnType<typeof setTimeout> | undefined;
  /** Uma reverberação gasta o mesmo tocando ou calada. A dos efeitos só fica ligada perto de quando há efeito. */
  usarSalaDeEfeitos() {
    if (!(this.ctx instanceof AudioContext)) return;
    if (this.repouso === undefined) this.salas[1].connect(this.destinoDaSala);
    clearTimeout(this.repouso);
    this.repouso = setTimeout(() => {
      this.repouso = undefined;
      this.salas[1].disconnect();
    }, 18_000);
  }

  volumes(v: Volumes) {
    const t = this.ctx.currentTime;
    this.volGeral.ir(ganhoDe('geral', v.geral), t, 0.12);
    this.volMusica.ir(ganhoDe('musica', v.musica), t, 0.12);
    this.volEfeitos.ir(ganhoDe('efeitos', v.efeitos), t, 0.12);
  }
  abrir(dur: number) {
    this.portao.ir(1, this.ctx.currentTime, dur);
  }
  fechar(dur: number) {
    this.portao.ir(0, this.ctx.currentTime, dur);
  }
  /** A música dá licença a um efeito grande e volta sozinha. */
  recuar(ate: number, segundos: number, volta = 2.5, em = this.ctx.currentTime) {
    this.recuo.ir(ate, em, 0.18);
    clearTimeout(this.voltaRecuo);
    if (this.ctx instanceof AudioContext) {
      this.voltaRecuo = setTimeout(() => this.recuo.ir(1, this.ctx.currentTime, volta), segundos * 1000);
    }
  }
  private voltaRecuo: ReturnType<typeof setTimeout> | undefined;

  get vozesVivas() {
    let n = 0;
    for (const v of this.vozes) if (!v.calada) n++;
    return n;
  }

  /** O som da nota ou, enquanto ele não fica pronto, o de uma vizinha tocada mais rápido ou mais devagar. */
  private achar(inst: NomeInst, nota: number): { buffer: AudioBuffer; ritmo: number } | null {
    const { passo } = INSTRUMENTOS[inst];
    for (const d of [0, passo, -passo, 2 * passo, -2 * passo]) {
      const { receita, ritmo } = receitaDaNota(inst, nota + d);
      const buffer = this.acervo.pronto(receita);
      if (buffer) return { buffer, ritmo: ritmo * 2 ** (-d / 12) };
      if (d === 0) void this.acervo.pedir(receita);
    }
    return null;
  }

  /** Toca uma nota num canal. Sem som pronto nem por perto, a nota fica de fora: melhor falta que atraso. */
  nota(inst: NomeInst, nota: number, destino: AudioNode, quando: number, segundos: number, vel: number, lado = 0): Voz | null {
    const i = INSTRUMENTOS[inst];
    const achado = this.achar(inst, nota);
    if (!achado) return null;
    const { buffer, ritmo } = achado;
    const { ctx } = this;
    const fonte = new AudioBufferSourceNode(ctx, { buffer, playbackRate: ritmo, loop: i.sustenta && !i.limite });
    const ganho = new GainNode(ctx, { gain: 0 });
    const dur = i.limite ? Math.min(i.limite, segundos) : segundos;
    let fim: number;
    if (i.sustenta) {
      const ataque = Math.min(i.ataque, dur * 0.5);
      const solta = Math.min(i.solta, dur * 0.9 + 0.2);
      ganho.gain.setValueAtTime(0, quando);
      ganho.gain.linearRampToValueAtTime(vel, quando + ataque);
      ganho.gain.setTargetAtTime(0, quando + dur, solta / 3);
      fim = quando + dur + solta * 2.2;
      fonte.start(quando, i.limite ? 0 : Math.random() * buffer.duration);
    } else {
      // A velocidade ao quadrado espalha a dinâmica, como num instrumento.
      const v = vel ** 1.25;
      ganho.gain.setValueAtTime(v, quando);
      const natural = buffer.duration / ritmo;
      const segura = Math.min(natural, Math.max(dur, 0.2) + i.solta);
      if (segura < natural - 0.1) ganho.gain.setTargetAtTime(0, quando + segura * 0.75, segura * 0.12);
      fim = quando + Math.min(natural, segura * 1.65);
      fonte.start(quando);
    }
    fonte.stop(fim);

    let ponta: AudioNode = fonte;
    const extras: AudioNode[] = [];
    if (i.toque) {
      const f = new BiquadFilterNode(ctx, { type: 'lowpass', frequency: i.toque[0] * (i.toque[1] / i.toque[0]) ** Math.min(1, vel), Q: 0.3 });
      ponta = ponta.connect(f);
      extras.push(f);
    }
    let vib: OscillatorNode | null = null;
    if (i.vibrato && dur > 0.7) {
      vib = new OscillatorNode(ctx, { frequency: 4.7 + Math.random() * 0.8 });
      const prof = new GainNode(ctx, { gain: 0 });
      prof.gain.setValueAtTime(0, quando + 0.3);
      prof.gain.linearRampToValueAtTime(i.vibrato, quando + Math.min(1.4, dur));
      vib.connect(prof).connect(fonte.detune);
      vib.start(quando);
      vib.stop(fim);
      extras.push(prof);
    }
    ponta = ponta.connect(ganho);
    extras.push(ganho);
    if (Math.abs(lado) > 0.03) {
      const pan = new StereoPannerNode(ctx, { pan: Math.max(-1, Math.min(1, lado)), ...ESTEREO });
      ponta = ponta.connect(pan);
      extras.push(pan);
    }
    ponta.connect(destino);
    return this.registrar(fonte, ganho, fim, i.sustenta, () => {
      vib?.disconnect();
      for (const x of extras) x.disconnect();
    });
  }

  /** Controla uma fonte já ligada: conta, corta por excesso e desconecta no fim. */
  registrar(fonte: Fonte, ganho: GainNode, fim: number, sustenta: boolean, aoFim: () => void): Voz {
    const voz: Voz = {
      fonte, ganho, fim, sustenta, calada: false, visita: this.visitando,
      calar: (em, queda) => {
        if (em >= voz.fim) return;
        voz.calada = true;
        // Segura o que houver no instante e desce dali.
        const g = ganho.gain;
        if (g.cancelAndHoldAtTime) g.cancelAndHoldAtTime(em);
        else {
          const agora = g.value;
          g.cancelScheduledValues(em);
          g.setValueAtTime(agora, em);
        }
        g.setTargetAtTime(0, em, queda / 4);
        voz.fim = em + queda * 1.8;
        try {
          fonte.stop(voz.fim);
        } catch {
          // Já tinha parado.
        }
      },
    };
    fonte.onended = () => {
      this.vozes.delete(voz);
      fonte.disconnect();
      aoFim();
    };
    this.vozes.add(voz);
    this.podar();
    return voz;
  }

  private visitando = false;
  /** O que tocar aqui dentro não disputa lugar com a música: quem chama cuida da própria polifonia. */
  comoVisita(tocar: () => void) {
    this.visitando = true;
    try {
      tocar();
    } finally {
      this.visitando = false;
    }
  }

  private podar() {
    if (!('close' in this.ctx)) return;
    const limite = this.movel ? 34 : 64;
    let vivas = 0;
    // Rouba a cauda mais perto do fim, nunca um acorde sustentado.
    let vitima: Voz | null = null;
    for (const v of this.vozes) {
      if (v.calada || v.visita) continue;
      vivas++;
      if (!v.sustenta && (!vitima || v.fim < vitima.fim)) vitima = v;
    }
    if (vivas <= limite) return;
    const t = this.ctx.currentTime;
    if (vitima) vitima.calar(t, 0.08);
    // Só acordes, e demais: sai o que começou primeiro, devagar.
    else if (vivas > limite * 2) for (const v of this.vozes) if (!v.calada && !v.visita) return v.calar(t, 0.5);
  }
}

/** Medido no Chrome com um seno a -40 dBFS atravessando o limitador acima. */
export const COMPENSA = 1 / 1.599;
/** O limitador olha 6 ms à frente para segurar o golpe, e atrasa a mesa inteira nisso. Também medido. */
export const LATENCIA_DO_LIMITADOR = 0.006;
