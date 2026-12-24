import type { Amostra } from '../sintese/base';
import { chaveDe, fabricar, type Receita } from '../sintese/oficina';

/** Quem passa na frente na fila da síntese. Menor é mais urgente. */
export const URGENCIA = { toque: 0, musica: 1, virada: 2, preparo: 3, reserva: 4, desistido: 5 } as const;
type Urgencia = (typeof URGENCIA)[keyof typeof URGENCIA];

interface Item {
  buffer: AudioBuffer | null;
  promessa: Promise<AudioBuffer>;
  uso: number;
  bytes: number;
  /** Sons dos efeitos: nunca são descartados, porque ninguém avisa antes de tocar. */
  fixo: boolean;
}
interface Encomenda {
  receita: Receita;
  taxa: number;
  urgencia: Urgencia;
  feito: (a: Amostra) => void;
}
interface Operario {
  fazer(e: Encomenda): void;
  livre: boolean;
}

function emBuffer({ canais, taxa }: Amostra): AudioBuffer {
  const b = new AudioBuffer({ numberOfChannels: canais.length, length: canais[0]!.length, sampleRate: taxa });
  canais.forEach((c, i) => b.copyToChannel(c, i));
  return b;
}

/** Guarda os sons já sintetizados. O trabalho pesado vai para Workers; sem eles, faz em fatias aqui mesmo. */
export class Acervo {
  private itens = new Map<string, Item>();
  private fila = new Map<string, Encomenda>();
  private operarios: Operario[] = [];
  private bytes = 0;

  constructor(private ctx: BaseAudioContext, private teto: number, private direto = false, quantos = 1) {
    if (direto) return;
    for (let i = 0; i < quantos; i++) this.operarios.push(this.contratar());
  }

  private contratar(): Operario {
    let w: Worker | null = null;
    let atual: Encomenda | null = null;
    const entregar = (a: Amostra) => {
      const feito = atual?.feito;
      atual = null;
      eu.livre = true;
      feito?.(a);
      this.girar();
    };
    const aqui = () => setTimeout(() => atual && entregar(fabricar(atual.receita, atual.taxa)), 0);
    const eu: Operario = {
      livre: true,
      fazer: (e) => {
        atual = e;
        eu.livre = false;
        if (w) w.postMessage({ receita: e.receita, taxa: e.taxa });
        else aqui();
      },
    };
    try {
      if (typeof Worker === 'undefined') return eu;
      w = new Worker(new URL('../sintese/oficina.worker.ts', import.meta.url), { type: 'module' });
      w.onmessage = (e: MessageEvent<Amostra>) => entregar(e.data);
      w.onerror = () => {
        // O Worker não abriu: o que ele devia é feito aqui.
        w?.terminate();
        w = null;
        if (atual) aqui();
      };
    } catch {
      w = null;
    }
    return eu;
  }
  private girar() {
    for (const o of this.operarios) {
      if (!o.livre) continue;
      let vez: string | null = null;
      let menor = Infinity;
      for (const [chave, e] of this.fila) if (e.urgencia < menor) [vez, menor] = [chave, e.urgencia];
      if (vez == null) return;
      const e = this.fila.get(vez)!;
      this.fila.delete(vez);
      o.fazer(e);
    }
  }

  pedir(r: Receita, urgencia: Urgencia = URGENCIA.musica, fixo = false): Promise<AudioBuffer> {
    const chave = chaveDe(r);
    const ja = this.itens.get(chave);
    if (ja) {
      ja.uso = this.ctx.currentTime;
      if (fixo && !ja.fixo) {
        ja.fixo = true;
        this.bytes -= ja.bytes;
      }
      const espera = this.fila.get(chave);
      if (espera && urgencia < espera.urgencia) espera.urgencia = urgencia;
      return ja.promessa;
    }
    const item: Item = { buffer: null, uso: this.ctx.currentTime, bytes: 0, promessa: null!, fixo };
    const amostra = this.direto
      ? Promise.resolve(fabricar(r, this.ctx.sampleRate))
      : new Promise<Amostra>((feito) => this.fila.set(chave, { receita: r, taxa: this.ctx.sampleRate, urgencia, feito }));
    item.promessa = amostra.then((a) => {
      const b = emBuffer(a);
      item.buffer = b;
      item.bytes = b.length * b.numberOfChannels * 4;
      item.uso = this.ctx.currentTime;
      if (!item.fixo) this.bytes += item.bytes;
      this.limpar();
      return b;
    });
    this.itens.set(chave, item);
    this.girar();
    return item.promessa;
  }

  /**
   * Fabrica sem guardar: a virada usa uns 70 MB de sons uma vez só, e quem pediu os solta ao terminar.
   * O que a casa já tem pronto na mesma taxa é aproveitado.
   */
  encomendar(receita: Receita, taxa: number): Promise<AudioBuffer> {
    const pronto = taxa === this.ctx.sampleRate && this.itens.get(chaveDe(receita))?.buffer;
    if (pronto) return Promise.resolve(pronto);
    if (this.direto) return Promise.resolve(emBuffer(fabricar(receita, taxa)));
    return new Promise((ok) => {
      this.fila.set(`avulso ${++this.avulsos}`, { receita, taxa, urgencia: URGENCIA.virada, feito: (a) => ok(emBuffer(a)) });
      this.girar();
    });
  }
  private avulsos = 0;

  /** O ambiente que se preparava não é mais desejado: o que falta dele vai para o fim da fila. */
  desistirDoPreparo() {
    for (const e of this.fila.values()) if (e.urgencia === URGENCIA.preparo) e.urgencia = URGENCIA.desistido;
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
    const velhos = [...this.itens]
      .filter(([, i]) => i.buffer && !i.fixo && this.ctx.currentTime - i.uso > 40)
      .sort((a, b) => a[1].uso - b[1].uso);
    for (const [chave, i] of velhos) {
      if (this.bytes <= this.teto * 0.8) break;
      this.itens.delete(chave);
      this.bytes -= i.bytes;
    }
  }
  get tamanho() {
    let total = 0;
    for (const i of this.itens.values()) total += i.buffer ? i.buffer.length * i.buffer.numberOfChannels * 4 : 0;
    return { itens: this.itens.size, mb: Math.round(total / 1e5) / 10, naFila: this.fila.size };
  }
}
