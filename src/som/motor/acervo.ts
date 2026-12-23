import type { Amostra } from '../sintese/base';
import { chaveDe, fabricar, type Receita } from '../sintese/oficina';

interface Item {
  buffer: AudioBuffer | null;
  promessa: Promise<AudioBuffer>;
  uso: number;
  bytes: number;
}

/** Guarda os sons já sintetizados. O trabalho pesado vai para um Worker; sem ele, faz em fatias aqui mesmo. */
export class Acervo {
  private itens = new Map<string, Item>();
  private operario: Worker | null = null;
  private espera = new Map<number, { feito: (a: Amostra) => void; receita: Receita }>();
  private seq = 0;
  private bytes = 0;

  constructor(private ctx: BaseAudioContext, private teto: number, private direto = false) {
    if (direto || typeof Worker === 'undefined') return;
    try {
      this.operario = new Worker(new URL('../sintese/oficina.worker.ts', import.meta.url), { type: 'module' });
      this.operario.onmessage = (e: MessageEvent<Amostra & { id: number }>) => {
        this.espera.get(e.data.id)?.feito(e.data);
        this.espera.delete(e.data.id);
      };
      this.operario.onerror = () => this.dispensar();
    } catch {
      this.operario = null;
    }
  }

  /** O Worker falhou: o que estava na fila é feito aqui. */
  private dispensar() {
    this.operario?.terminate();
    this.operario = null;
    for (const { feito, receita } of this.espera.values()) this.local(receita).then(feito);
    this.espera.clear();
  }
  private fila: Promise<unknown> = Promise.resolve();
  private local(r: Receita): Promise<Amostra> {
    if (this.direto) return Promise.resolve(fabricar(r, this.ctx.sampleRate));
    const vez = this.fila.then(() => new Promise<Amostra>((ok) => setTimeout(() => ok(fabricar(r, this.ctx.sampleRate)), 0)));
    this.fila = vez;
    return vez;
  }

  pedir(r: Receita): Promise<AudioBuffer> {
    const chave = chaveDe(r);
    const ja = this.itens.get(chave);
    if (ja) {
      ja.uso = this.ctx.currentTime;
      return ja.promessa;
    }
    const amostra = this.operario
      ? new Promise<Amostra>((feito) => {
          const id = this.seq++;
          this.espera.set(id, { feito, receita: r });
          this.operario!.postMessage({ id, receita: r, taxa: this.ctx.sampleRate });
        })
      : this.local(r);
    const item: Item = { buffer: null, uso: this.ctx.currentTime, bytes: 0, promessa: null! };
    item.promessa = amostra.then((a) => {
      const b = this.ctx.createBuffer(a.canais.length, a.canais[0]!.length, a.taxa);
      a.canais.forEach((c, i) => b.copyToChannel(c, i));
      item.buffer = b;
      item.bytes = b.length * b.numberOfChannels * 4;
      this.bytes += item.bytes;
      this.limpar();
      return b;
    });
    this.itens.set(chave, item);
    return item.promessa;
  }

  /** Só devolve o que já está pronto. */
  pronto(r: Receita): AudioBuffer | null {
    const i = this.itens.get(chaveDe(r));
    if (!i) return null;
    i.uso = this.ctx.currentTime;
    return i.buffer;
  }

  private limpar() {
    if (this.bytes <= this.teto) return;
    const velhos = [...this.itens].filter(([, i]) => i.buffer && this.ctx.currentTime - i.uso > 40).sort((a, b) => a[1].uso - b[1].uso);
    for (const [chave, i] of velhos) {
      if (this.bytes <= this.teto * 0.8) break;
      this.itens.delete(chave);
      this.bytes -= i.bytes;
    }
  }
  get tamanho() {
    return { itens: this.itens.size, bytes: this.bytes };
  }
}
