import { LATENCIA_DO_LIMITADOR } from '../motor/estudio';
import type { Parte } from './gravar';

/** Diferença entre som e imagem que ainda passa por junto, em segundos. Acima disto a peça se realinha. */
const DERIVA = 0.045;
/** Uma leitura tão longe das outras não é tremor: a aba dormiu ou a saída de som mudou. */
const SALTO = 0.25;
/** Quem entra no meio de uma frase sobe em vez de estalar. */
const CHEGADA_SUAVE = 0.25;
/** O menor aviso que a placa aceita sem atrasar a nota. */
const AVISO = 0.02;

/** Traduz `performance.now()` para o relógio do áudio, contando com o caminho até o alto-falante. */
export class Relogio {
  private leituras: number[] = [];
  constructor(private ctx: AudioContext) {}

  /** Quanto somar a um instante da página, em segundos, para ter o do áudio. A mediana tira o tremor de cada leitura. */
  diferenca(): number {
    const nova = this.ler();
    if (this.leituras.length && Math.abs(nova - this.mediana()) > SALTO) this.leituras = [];
    this.leituras.push(nova);
    if (this.leituras.length > 9) this.leituras.shift();
    return this.mediana();
  }
  private mediana() {
    const v = [...this.leituras].sort((a, b) => a - b);
    return v[v.length >> 1]!;
  }
  private ler(): number {
    const { ctx } = this;
    const calculada = ctx.currentTime - (ctx.outputLatency || ctx.baseLatency || 0) - performance.now() / 1000;
    const marca = ctx.getOutputTimestamp?.();
    if (!marca?.performanceTime || marca.contextTime == null) return calculada;
    const medida = marca.contextTime - marca.performanceTime / 1000;
    // Nos primeiros instantes, e em alguns navegadores, a marca vem zerada ou noutra unidade.
    return Math.abs(medida - calculada) < SALTO ? medida : calculada;
  }
}

/** Uma execução da peça gravada: cada parte no seu lugar, presa ao relógio da página. */
export class Recital {
  private saida: GainNode;
  private relogio: Relogio;
  private partes: Parte[] = [];
  private soando = new Map<Parte, { fonte: AudioBufferSourceNode; ganho: GainNode }>();
  /** O segundo 0 da peça no relógio do áudio. */
  private inicio: number;
  private acabou = false;

  constructor(private ctx: AudioContext, destino: AudioNode, private zero: number, partes: readonly Promise<Parte>[]) {
    this.saida = new GainNode(ctx);
    this.saida.connect(destino);
    this.relogio = new Relogio(ctx);
    this.inicio = this.ondeCaiOZero();
    // As que faltam entram quando ficarem prontas, já no ponto certo.
    for (const p of partes) {
      p.then((parte) => {
        if (this.acabou) return;
        this.partes.push(parte);
        this.tocar(parte);
      }, () => {});
    }
  }
  private ondeCaiOZero() {
    return this.zero / 1000 + this.relogio.diferenca() - LATENCIA_DO_LIMITADOR;
  }

  /** Há música gravada para este segundo da peça? */
  cobre(t: number) {
    return this.partes.some((p) => p.em <= t && t < p.em + p.buffer.duration);
  }

  private tocar(parte: Parte) {
    const agora = this.ctx.currentTime + AVISO;
    const quando = this.inicio + parte.em;
    const perdido = Math.max(0, agora - quando);
    if (perdido >= parte.buffer.duration - CHEGADA_SUAVE) return;
    const fonte = new AudioBufferSourceNode(this.ctx, { buffer: parte.buffer });
    const ganho = new GainNode(this.ctx);
    if (perdido) {
      ganho.gain.setValueAtTime(0, agora);
      ganho.gain.linearRampToValueAtTime(1, agora + CHEGADA_SUAVE);
    }
    fonte.connect(ganho).connect(this.saida);
    fonte.start(Math.max(agora, quando), perdido);
    fonte.onended = () => {
      ganho.disconnect();
      if (this.soando.get(parte)?.fonte === fonte) this.soando.delete(parte);
    };
    this.soando.set(parte, { fonte, ganho });
  }

  /** De vez em quando: o áudio para quando a aba dorme, o relógio da página não. */
  conferir() {
    if (this.acabou || this.ctx.state !== 'running') return;
    const certo = this.ondeCaiOZero();
    if (Math.abs(certo - this.inicio) < DERIVA) return;
    this.inicio = certo;
    const t = this.ctx.currentTime;
    for (const { fonte, ganho } of this.soando.values()) {
      ganho.gain.cancelScheduledValues(t);
      ganho.gain.setTargetAtTime(0, t, 0.04);
      fonte.stop(t + 0.25);
    }
    this.soando.clear();
    for (const p of this.partes) this.tocar(p);
  }
  /** Erro atual entre a peça e o relógio da página, em ms. Para medir. */
  get erro() {
    return (this.inicio - this.ondeCaiOZero()) * 1000;
  }

  /** Some em `segundos` e larga a memória. */
  parar(segundos: number) {
    if (this.acabou) return;
    this.acabou = true;
    const t = this.ctx.currentTime;
    this.saida.gain.setValueAtTime(1, t);
    this.saida.gain.setTargetAtTime(0, t, segundos / 4);
    for (const { fonte } of this.soando.values()) fonte.stop(t + segundos * 1.5);
    this.partes = [];
    this.soando.clear();
    setTimeout(() => this.saida.disconnect(), segundos * 1500 + 200);
  }
}
