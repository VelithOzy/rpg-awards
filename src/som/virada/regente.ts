import type { Hora } from '@/nucleo/tipos';
import type { Roteiro } from '@/virada/roteiro';
import type { Estudio } from '../motor/estudio';
import { compor } from './compor';
import { gravar, type Parte } from './gravar';
import { Recital } from './recital';

/** O que a virada pede à música da casa. */
export interface Casa {
  /** Cala o que estiver tocando. Repetir não custa nada. */
  calar(segundos: number): void;
  /** Compõe a música da hora nova sem tocá-la. */
  aprontar(hora: Hora): void;
  /** A música da hora nova entra por baixo da cauda. */
  entrar(hora: Hora, segundos: number): void;
  /** Volta ao ambiente que o site pede agora, se já não for o que toca. */
  voltar(): void;
  /** Nada ficou pronto a tempo: um golpe da casa marca o zero. */
  socorrer(): void;
}

/** Quem pede a música espera no máximo isto depois que a primeira parte já pode tocar, em ms. */
const PRESSA = 2200;
/** Segundos em que a música da casa se cala no começo do prelúdio. */
const RETIRADA = 2.4;
const RETIRADA_CURTA = 1.4;
/** Segundos em que a da hora nova sobe por baixo da cauda. */
const ENTRADA = 5;
const INTERRUPCAO = 0.6;
/** Interromper e recomeçar logo (o relógio do site se acertou) não chama a música da casa de volta. */
const HESITACAO = 350;
/** Num ensaio a fase não muda: passado este tempo do fim, a casa volta à hora de verdade. */
const RESSACA = 8;
/** Uma peça que ninguém tocou não fica na memória, em ms. */
const VALIDADE = 150_000;
/** No celular, taxa menor: metade da conta, e o alto-falante dele não mostra a diferença. */
const TAXA_MOVEL = 32000;

interface Gravada {
  chave: string;
  partes: Promise<Parte>[];
  pronta: Promise<void>;
}

const chaveDe = (r: Roteiro) => [r.ato, r.horaDe, r.hora, r.preludio].join(':');
const esperar = (ms: number) => new Promise<void>((ok) => setTimeout(ok, ms));

/** Grava a peça da virada, toca-a no relógio da página e combina entradas e saídas com a música da casa. */
export class Regente {
  private gravada: Gravada | null = null;
  private validade: ReturnType<typeof setTimeout> | undefined;
  private volta: ReturnType<typeof setTimeout> | undefined;
  private recital: Recital | null = null;
  private parar: ((semVolta?: boolean) => void) | null = null;
  /** O roteiro em cena, do pedido até a música da hora nova entrar. */
  emCena: { r: Roteiro; zero: number } | null = null;

  constructor(private est: Estudio, private casa: Casa) {}

  preparar(r: Roteiro): Promise<void> {
    return this.buscar(r).pronta;
  }
  private buscar(r: Roteiro): Gravada {
    const chave = chaveDe(r);
    if (this.gravada?.chave !== chave) {
      const { movel, ctx, acervo } = this.est;
      const taxa = movel ? Math.min(TAXA_MOVEL, ctx.sampleRate) : ctx.sampleRate;
      const partes = gravar(compor(r), { taxa, movel, pedir: (x) => acervo.encomendar(x, taxa) });
      const nova: Gravada = {
        chave, partes,
        pronta: Promise.race([
          Promise.allSettled(partes).then((fins) => {
            if (fins.every((f) => f.status === 'fulfilled')) return;
            console.warn('A música da virada não ficou inteira.', fins);
            // Outra tentativa pode dar certo.
            if (this.gravada === nova) this.gravada = null;
          }),
          Promise.all([Promise.any(partes), esperar(PRESSA)]).then(() => {}, () => new Promise<void>(() => {})),
        ]),
      };
      this.gravada = nova;
    }
    this.esquecerEm(VALIDADE);
    return this.gravada!;
  }
  private esquecerEm(ms: number) {
    clearTimeout(this.validade);
    this.validade = setTimeout(() => (this.gravada = null), ms);
  }

  tocar(r: Roteiro, zero: number): () => void {
    const t = () => (performance.now() - zero) / 1000;
    // Tarde demais: a casa já toca a hora nova.
    if (t() >= r.musica) return () => {};
    this.parar?.(true);
    clearTimeout(this.volta);
    const { partes } = this.buscar(r);
    clearTimeout(this.validade);
    const recital = new Recital(this.est.ctx as AudioContext, this.est.virada, zero, partes);
    this.recital = recital;
    this.emCena = { r, zero };

    const relogios: ReturnType<typeof setTimeout>[] = [];
    const em = (segundo: number, f: () => void) => relogios.push(setTimeout(f, Math.max(0, (segundo - t()) * 1000)));
    const calar = () => this.casa.calar(r.preludio >= 5 ? RETIRADA : RETIRADA_CURTA);
    // A casa só se cala quando há o que pôr no lugar; no zero, de qualquer jeito.
    em(-r.preludio, () => void Promise.any(partes).then(() => this.recital === recital && this.emCena && calar(), () => {}));
    em(0, () => {
      calar();
      if (t() < 0.4 && !recital.cobre(0.1)) this.casa.socorrer();
      this.casa.aprontar(r.hora);
    });
    em(r.musica, () => {
      this.emCena = null;
      this.casa.entrar(r.hora, ENTRADA);
    });
    em(r.fim, () => {
      recital.parar(0.1);
      this.recital = this.parar = null;
      this.esquecerEm(0);
      this.volta = setTimeout(() => this.casa.voltar(), RESSACA * 1000);
    });

    let parou = false;
    const parar = (semVolta = false) => {
      if (parou || this.recital !== recital) return;
      parou = true;
      relogios.forEach(clearTimeout);
      recital.parar(INTERRUPCAO);
      this.recital = this.parar = null;
      this.esquecerEm(VALIDADE / 30);
      const casaCalada = this.emCena !== null;
      this.emCena = null;
      if (!semVolta) this.volta = setTimeout(() => this.casa.voltar(), casaCalada ? HESITACAO : RESSACA * 1000);
    };
    this.parar = parar;
    return () => parar();
  }

  tique() {
    this.recital?.conferir();
  }
  medidas() {
    return { erro: this.recital?.erro ?? null, emCena: this.emCena?.r.ato ?? null, gravada: this.gravada?.chave ?? null };
  }
  desligar() {
    this.parar?.(true);
    clearTimeout(this.validade);
    clearTimeout(this.volta);
  }
}
