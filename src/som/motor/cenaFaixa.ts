import type { CenaViva, Harmonia } from './cena';
import type { Estudio } from './estudio';
import { Fader } from './fader';

/** Segundos em que o fim da faixa se funde com o recomeço. */
const EMENDA = 5;
/** Gravação masterizada é bem mais alta que a música gerada. */
const NIVEL = 0.32;

/** Toca um arquivo do mestre em laço. Dois elementos de áudio se revezam, sem carregar a faixa inteira na memória. */
export class CenaFaixa implements CenaViva {
  private lados: { audio: HTMLAudioElement; no: MediaElementAudioSourceNode; fader: Fader; ganho: GainNode }[] = [];
  private saida: GainNode;
  private fader: Fader;
  private vez = 0;
  private morta = false;

  constructor(private est: Estudio, url: string, private afinacao: Harmonia) {
    const ctx = est.ctx as AudioContext;
    this.saida = new GainNode(ctx, { gain: 0 });
    this.fader = new Fader(this.saida.gain, 0);
    this.saida.connect(est.musicaSeca);
    for (let i = 0; i < 2; i++) {
      const audio = new Audio();
      audio.preload = i ? 'none' : 'auto';
      audio.src = url;
      const no = ctx.createMediaElementSource(audio);
      const ganho = new GainNode(ctx, { gain: 0 });
      no.connect(ganho).connect(this.saida);
      this.lados.push({ audio, no, ganho, fader: new Fader(ganho.gain, 0) });
    }
    ctx.addEventListener('statechange', this.aoEstado);
  }

  /** Falha se o arquivo não existe ou o navegador não toca: o motor volta para a música gerada. */
  async preparar() {
    const { audio } = this.lados[0]!;
    await new Promise<void>((ok, falha) => {
      if (audio.readyState >= 3) return ok();
      audio.addEventListener('canplay', () => ok(), { once: true });
      audio.addEventListener('error', () => falha(new Error(`Não consegui tocar ${audio.src}`)), { once: true });
      setTimeout(() => falha(new Error(`Demorou demais para abrir ${audio.src}`)), 12_000);
      audio.load();
    });
    if (this.morta) return;
    await audio.play();
    audio.currentTime = 0;
  }
  entrar(segundos: number) {
    const t = this.est.ctx.currentTime;
    this.lados[0]!.fader.ir(1, t, 0.05);
    this.fader.ir(NIVEL, t, segundos);
  }
  sair(segundos: number) {
    this.fader.ir(0, this.est.ctx.currentTime, segundos);
  }
  tique() {
    const { audio, fader } = this.lados[this.vez]!;
    if (this.morta || audio.loop || !Number.isFinite(audio.duration)) return;
    const emenda = Math.min(EMENDA, audio.duration / 4);
    const falta = audio.duration - audio.currentTime;
    const outro = this.lados[1 - this.vez]!;
    if (falta < emenda + 15) outro.audio.preload = 'auto';
    if (falta > emenda) return;
    this.vez = 1 - this.vez;
    outro.audio.currentTime = 0;
    outro.audio
      .play()
      .then(() => {
        const t = this.est.ctx.currentTime;
        fader.ir(0, t, emenda * 0.9);
        outro.fader.ir(1, t, emenda * 0.9);
      })
      .catch(() => {
        // O iPhone pode recusar o segundo tocador fora de um toque: sem revezamento, repete em emenda seca.
        this.vez = 1 - this.vez;
        audio.loop = true;
        if (audio.ended && !this.morta) audio.play().catch(() => {});
      });
  }
  /** Mudo ou aba escondida: a faixa espera em vez de correr sozinha. */
  private aoEstado = () => {
    const { audio } = this.lados[this.vez]!;
    if (this.est.ctx.state === 'running') audio.play().catch(() => {});
    else for (const l of this.lados) l.audio.pause();
  };
  /** Sem partitura, os efeitos ficam na tônica da hora. */
  harmonia() {
    return this.afinacao;
  }
  encerrar() {
    this.morta = true;
    this.est.ctx.removeEventListener('statechange', this.aoEstado);
    for (const { audio, no, ganho } of this.lados) {
      audio.pause();
      audio.removeAttribute('src');
      audio.load();
      no.disconnect();
      ganho.disconnect();
    }
    this.saida.disconnect();
  }
}
