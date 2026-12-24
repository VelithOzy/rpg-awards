import { Agendador, type EventoMarcado } from '../musica/agendador';
import { criarCompositor } from '../musica/compositor';
import type { Canal, NomeInst, Partitura } from '../musica/partitura';
import type { Acorde, Modo } from '../musica/teoria';
import { URGENCIA } from './acervo';
import { ESTEREO, type Estudio, type Voz } from './estudio';
import { Fader } from './fader';
import { receitaDaNota } from './instrumentos';

/** O que os efeitos precisam saber para soar afinados com a música. */
export interface Harmonia {
  tonica: number;
  modo: Modo;
  acorde: Acorde;
  /** Para quem toca junto, no relógio do áudio: começo do compasso, meia batida, fim deste acorde e o que vem. */
  grade?: { inicio: number; passo: number; ate: number; depois: Acorde };
}
export interface CenaViva {
  /** Resolve quando há som suficiente para começar. */
  preparar(): Promise<void>;
  entrar(segundos: number): void;
  sair(segundos: number): void;
  tique(): void;
  encerrar(): void;
  harmonia(): Harmonia | null;
}

/** Tempo entre a decisão e o primeiro som, para nada nascer atrasado. */
const FOLGA = 0.12;
/** Quanto a composição anda à frente do relógio. */
const DIANTEIRA = 11;

export class CenaGenerativa implements CenaViva {
  private agenda: Agendador;
  private canais = new Map<NomeInst, GainNode>();
  private nos: AudioNode[] = [];
  private osciladores: (OscillatorNode | AudioBufferSourceNode)[] = [];
  private vozes = new Set<Voz>();
  private faders: Fader[] = [];
  private saidas: GainNode[] = [];
  private base = 0;
  private morta = false;

  constructor(private est: Estudio, readonly partitura: Partitura, semente: number) {
    // Compõe em tempo próprio, que começa em zero; `base` leva ao relógio do áudio.
    this.agenda = new Agendador(criarCompositor(partitura, semente), 0);
  }

  async preparar() {
    const novos = this.agenda.compor(DIANTEIRA);
    const pedidos = this.pedir(novos, URGENCIA.preparo);
    if (this.partitura.vento) pedidos.push(this.est.acervo.pedir({ feitio: 'foley', nome: 'vento', variante: 0 }, URGENCIA.preparo));
    await Promise.all(pedidos);
  }
  private pedir(eventos: EventoMarcado[], urgencia: (typeof URGENCIA)['preparo' | 'musica']) {
    return eventos.map((e) => this.est.acervo.pedir(receitaDaNota(e.inst, e.nota).receita, urgencia));
  }

  private montar(t: number) {
    const { est, partitura: p } = this;
    const { ctx } = est;
    const seco = new GainNode(ctx, { gain: 0 });
    const molhado = new GainNode(ctx, { gain: 0 });
    seco.connect(est.musicaSeca);
    molhado.connect(est.musicaSala);
    this.saidas = [seco, molhado];
    this.faders = [new Fader(seco.gain, 0), new Fader(molhado.gain, 0)];

    // Eco que vai de um lado ao outro no tempo da música.
    const ecoEntra = new GainNode(ctx);
    const passo = Math.min(1.1, (60 / p.bpm) * (p.bpm > 70 ? 1.5 : 0.75));
    const a = new DelayNode(ctx, { delayTime: passo, maxDelayTime: 1.2 });
    const b = new DelayNode(ctx, { delayTime: passo, maxDelayTime: 1.2 });
    const escuro = new BiquadFilterNode(ctx, { type: 'lowpass', frequency: 2300, Q: 0.3 });
    const volta = new GainNode(ctx, { gain: 0.36 });
    const pe = new StereoPannerNode(ctx, { pan: -0.7, ...ESTEREO });
    const pd = new StereoPannerNode(ctx, { pan: 0.7, ...ESTEREO });
    ecoEntra.connect(escuro).connect(a);
    a.connect(pe).connect(seco);
    a.connect(b).connect(pd).connect(seco);
    b.connect(volta).connect(escuro);
    pe.connect(molhado);
    pd.connect(molhado);
    this.nos.push(ecoEntra, a, b, escuro, volta, pe, pd, seco, molhado);

    for (const [inst, canal] of Object.entries(p.orquestra) as [NomeInst, Canal][]) {
      const entrada = new GainNode(ctx, { gain: canal.ganho * p.nivel });
      this.canais.set(inst, entrada);
      this.nos.push(entrada);
      let ponta: AudioNode = entrada;
      if (canal.filtro) {
        const [min, max, periodo] = canal.filtro;
        const f = new BiquadFilterNode(ctx, { type: 'lowpass', frequency: Math.sqrt(min * max), Q: 0.4 });
        this.onda(1 / periodo, 600 * Math.log2(max / min), f.detune, t);
        ponta = ponta.connect(f);
        this.nos.push(f);
      }
      if (canal.tremolo) {
        const [freq, prof] = canal.tremolo;
        const g = new GainNode(ctx, { gain: 1 - prof / 2 });
        this.onda(freq, prof / 2, g.gain, t);
        ponta = ponta.connect(g);
        this.nos.push(g);
      }
      if (canal.lado) {
        const pan = new StereoPannerNode(ctx, { pan: canal.lado, ...ESTEREO });
        ponta = ponta.connect(pan);
        this.nos.push(pan);
      }
      ponta.connect(seco);
      const sala = new GainNode(ctx, { gain: canal.sala });
      ponta.connect(sala).connect(molhado);
      this.nos.push(sala);
      if (canal.eco) {
        const eco = new GainNode(ctx, { gain: canal.eco });
        ponta.connect(eco).connect(ecoEntra);
        this.nos.push(eco);
      }
    }
    if (p.vento) this.ventar(p.vento, seco, molhado, t);
  }

  private onda(freq: number, prof: number, alvo: AudioParam, t: number) {
    const { ctx } = this.est;
    const o = new OscillatorNode(ctx, { frequency: freq });
    const g = new GainNode(ctx, { gain: prof });
    o.connect(g).connect(alvo);
    o.start(t);
    this.osciladores.push(o);
    this.nos.push(g);
  }

  /** Duas correntes de ar em alturas diferentes, com rajadas que nunca coincidem. */
  private ventar([nivel, min, max]: readonly [number, number, number], seco: AudioNode, molhado: AudioNode, t: number) {
    const { ctx, acervo } = this.est;
    const buffer = acervo.pronto({ feitio: 'foley', nome: 'vento', variante: 0 });
    if (!buffer) return;
    for (const [i, corte] of [min, max].entries()) {
      const fonte = new AudioBufferSourceNode(ctx, { buffer, loop: true, playbackRate: i ? 0.83 : 1 });
      const f = new BiquadFilterNode(ctx, { type: 'bandpass', frequency: corte, Q: i ? 2.4 : 1.1 });
      const g = new GainNode(ctx, { gain: nivel * (i ? 0.34 : 0.6) * this.partitura.nivel });
      this.onda(i ? 0.043 : 0.031, 700, f.detune, t);
      this.onda(i ? 0.071 : 0.023, nivel * (i ? 0.26 : 0.32) * this.partitura.nivel, g.gain, t);
      fonte.connect(f).connect(g).connect(seco);
      const sala = new GainNode(ctx, { gain: 0.4 });
      g.connect(sala).connect(molhado);
      fonte.start(t, i * 2.3);
      this.osciladores.push(fonte);
      this.nos.push(f, g, sala);
    }
  }

  entrar(segundos: number) {
    const t = this.est.ctx.currentTime;
    this.montar(t);
    this.base = t + FOLGA;
    for (const f of this.faders) f.ir(1, t, segundos);
    this.tique();
  }

  sair(segundos: number) {
    const t = this.est.ctx.currentTime;
    for (const f of this.faders) f.ir(0, t, segundos);
  }

  /** Agenda o que falta até a janela. `horizonte` maior quando a aba está escondida e os relógios rareiam. */
  tique(horizonte = document.hidden ? 2.6 : 0.9) {
    if (this.morta || !this.saidas.length) return;
    const agora = this.est.ctx.currentTime - this.base;
    const atraso = agora - this.agenda.proximo;
    if (atraso > 0.35) this.agenda.empurrar(atraso + FOLGA);
    this.pedir(this.agenda.compor(agora + DIANTEIRA + horizonte), URGENCIA.musica);
    for (const e of this.agenda.colher(agora + horizonte)) this.tocar(e);
  }
  private tocar(e: EventoMarcado) {
    const canal = this.canais.get(e.inst);
    if (!canal) return;
    const quando = Math.max(this.est.ctx.currentTime, this.base + e.quando);
    const voz = this.est.nota(e.inst, e.nota, canal, quando, e.segundos, e.vel, e.lado);
    if (!voz) return;
    this.vozes.add(voz);
    if (this.vozes.size > 90) for (const v of this.vozes) if (v.fim < this.est.ctx.currentTime) this.vozes.delete(v);
  }

  harmonia(): Harmonia | null {
    const agora = this.est.ctx.currentTime - this.base;
    const c = this.agenda.compassoEm(agora);
    if (!c) return null;
    const g = this.agenda.gradeEm(agora);
    return {
      tonica: this.partitura.tonica, modo: this.partitura.modo, acorde: c.acorde,
      grade: g ? { ...g, inicio: g.inicio + this.base, ate: g.ate + this.base } : undefined,
    };
  }

  encerrar() {
    if (this.morta) return;
    this.morta = true;
    for (const o of this.osciladores) {
      o.stop();
      o.disconnect();
    }
    for (const v of this.vozes) v.calar(this.est.ctx.currentTime, 0.02);
    for (const n of this.nos) n.disconnect();
    this.vozes.clear();
    this.nos = [];
    this.osciladores = [];
    this.saidas = [];
  }
}
