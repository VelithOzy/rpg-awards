import type { Efeito, OpcoesEfeito } from '../contrato';
import { criarSorteio } from '../musica/sorteio';
import type { NomeInst } from '../musica/partitura';
import { classe, classesDoAcorde, classesSeguras, maisPerto, notaDeEfeito, notasNaFaixa } from '../musica/teoria';
import type { Receita } from '../sintese/oficina';
import { URGENCIA } from './acervo';
import type { Harmonia } from './cena';
import { ESTEREO, type Estudio, type Voz } from './estudio';
import { receitaDaNota } from './instrumentos';

type NomeFoley = Extract<Receita, { feitio: 'foley' }>['nome'];

/** Quantas versões de cada som, para dois toques seguidos nunca serem iguais. */
const VARIANTES: Partial<Record<NomeFoley, number>> = {
  madeira: 4, virar: 4, distribuir: 4, embaralhar: 3, sussurro: 2, chama: 1, carimbo: 2, sopro: 1, batida: 2, gongo: 1, impacto: 1, prato: 1,
};
type Reserva = { foley: readonly NomeFoley[]; notas: readonly (readonly [NomeInst, number, number])[] };
/** O que cada situação precisa ter pronto. Quem só anota indicações no celular nunca paga pela fanfarra. */
const RESERVA = {
  primeiros: { foley: ['madeira', 'virar', 'distribuir'], notas: [['harpa', 66, 80]] },
  cotidiano: {
    foley: ['sopro', 'chama', 'carimbo', 'sussurro', 'embaralhar'],
    notas: [['vidro', 72, 100], ['harpa', 50, 93], ['armonica', 60, 78], ['celesta', 72, 104], ['sino', 51, 82]],
  },
  cerimonia: {
    foley: ['batida', 'gongo', 'impacto', 'prato'],
    notas: [['timpano', 32, 52], ['metal', 51, 78], ['cordas', 48, 80], ['coro', 48, 80]],
  },
} as const satisfies Record<string, Reserva>;
/** Intervalo mínimo em segundos: passar o dedo por vinte cartas não vira metralhadora. */
const PAUSA: Partial<Record<Efeito, number>> = {
  passar: 0.05, faisca: 0.045, toque: 0.03, virar: 0.03, distribuir: 0.03, acender: 0.05, embaralhar: 0.12, chegada: 0.15, erro: 0.25, viagem: 0.3,
  batida: 0.2, gongo: 0.5, revelacao: 0.5, fanfarra: 1,
};

const PADRAO: Harmonia = { tonica: 62, modo: 'dorico', acorde: { r: 0, t: [0, 2, 4, 8], c: 1 } };

/** Se a tela esquecer de soltar, a chama se apaga sozinha. */
const PRESSAO_MAXIMA = 12;

interface Pressao {
  vozes: Voz[];
  afinacao: AudioParam[];
  quando: number;
}

export class Efeitos {
  private s: ReturnType<typeof criarSorteio>;
  private ultimo = new Map<Efeito, number>();
  private anterior = new Map<NomeFoley, number>();
  private pressao: Pressao | null = null;
  private seco: GainNode;
  private sala: GainNode;

  constructor(private est: Estudio, private harmonia: () => Harmonia | null, semente = Math.random() * 1e9) {
    this.s = criarSorteio(semente);
    this.seco = new GainNode(est.ctx, { gain: 1 });
    this.sala = new GainNode(est.ctx, { gain: 1 });
    this.seco.connect(est.efeitosSecos);
    this.sala.connect(est.efeitosSala);
  }

  /** Sintetiza antes o que uma situação pede. Repetir não custa nada. */
  async aquecer(quais: keyof typeof RESERVA) {
    const { foley, notas }: Reserva = RESERVA[quais];
    const urgencia = quais === 'primeiros' ? URGENCIA.toque : URGENCIA.reserva;
    const pedir = (r: Receita) => this.est.acervo.pedir(r, urgencia, true);
    await Promise.all([
      ...foley.flatMap((nome) => Array.from({ length: VARIANTES[nome] ?? 1 }, (_, variante) => pedir({ feitio: 'foley', nome, variante }))),
      ...notas.flatMap(([inst, de, ate]) => Array.from({ length: ate - de + 1 }, (_, i) => pedir(receitaDaNota(inst, de + i).receita))),
    ]);
  }

  private foley(nome: NomeFoley, o: { ganho: number; quando?: number; ritmo?: number; lado?: number; sala?: number; corte?: number; laco?: readonly [number, number] }): { voz: Voz; fonte: AudioBufferSourceNode } | null {
    const n = VARIANTES[nome] ?? 1;
    let variante = this.s.inteiro(0, n - 1);
    if (n > 1 && variante === this.anterior.get(nome)) variante = (variante + 1) % n;
    this.anterior.set(nome, variante);
    const buffer = this.est.acervo.pronto({ feitio: 'foley', nome, variante });
    if (!buffer) return null;
    const { ctx } = this.est;
    const quando = o.quando ?? ctx.currentTime;
    const ritmo = (o.ritmo ?? 1) * (1 + this.s.sino() * 0.035);
    const [loopStart, loopEnd] = o.laco ?? [0, 0];
    const fonte = new AudioBufferSourceNode(ctx, { buffer, playbackRate: ritmo, loop: !!o.laco, loopStart, loopEnd });
    const corte = new BiquadFilterNode(ctx, { type: 'lowpass', frequency: (o.corte ?? 9000) * this.s.entre(0.88, 1.12), Q: 0.3 });
    const ganho = new GainNode(ctx, { gain: o.ganho * this.s.entre(0.88, 1.1) });
    const pan = new StereoPannerNode(ctx, { pan: Math.max(-1, Math.min(1, o.lado ?? 0)), ...ESTEREO });
    const sala = new GainNode(ctx, { gain: o.sala ?? 0.18 });
    fonte.connect(corte).connect(ganho).connect(pan);
    pan.connect(this.seco);
    pan.connect(sala).connect(this.sala);
    fonte.start(quando);
    const voz = this.est.registrar(fonte, ganho, o.laco ? Infinity : quando + buffer.duration / ritmo, !!o.laco, () => [corte, ganho, pan, sala].forEach((x) => x.disconnect()));
    return { voz, fonte };
  }

  private nota(inst: NomeInst, nota: number, quando: number, segundos: number, vel: number, lado = 0, sala = 0.5): Voz | null {
    const { ctx } = this.est;
    const entrada = new GainNode(ctx, { gain: 1, ...ESTEREO });
    const envio = new GainNode(ctx, { gain: sala });
    entrada.connect(this.seco);
    entrada.connect(envio).connect(this.sala);
    const voz = this.est.nota(inst, nota, entrada, quando, segundos, vel, lado);
    const soltar = () => {
      entrada.disconnect();
      envio.disconnect();
    };
    if (voz) voz.fonte.addEventListener('ended', soltar);
    else soltar();
    return voz;
  }

  tocar(qual: Efeito, o: OpcoesEfeito = {}, t = this.est.ctx.currentTime) {
    const espera = PAUSA[qual] ?? 0;
    if (t - (this.ultimo.get(qual) ?? -9) < espera) return;
    this.ultimo.set(qual, t);
    this.est.usarSalaDeEfeitos();

    const h = this.harmonia() ?? PADRAO;
    const { s } = this;
    const v = Math.max(0, Math.min(1.5, o.volume ?? 1));
    const lado = o.lado ?? 0;
    const doAcorde = classesDoAcorde(h.tonica, h.modo, h.acorde);
    const soltas = classesSeguras(h.tonica, h.modo, h.acorde);
    const grau = (base = 67) => notaDeEfeito(o.grau == null ? doAcorde : soltas, o.grau ?? s.inteiro(0, 4), base);
    const raiz = (perto: number) => maisPerto(classe(h.tonica), perto);

    switch (qual) {
      case 'toque':
        this.foley('madeira', { ganho: 0.5 * v, lado, sala: 0.12, corte: 5200 });
        this.nota('harpa', grau(67), t + 0.004, 0.25, 0.36 * v, lado, 0.35);
        break;
      case 'passar':
        this.nota('vidro', grau(72), t, 0.15, 0.115 * v, lado, 0.5);
        break;
      case 'virar':
        this.foley('virar', { ganho: 0.75 * v, lado, sala: 0.16, corte: 7500 });
        if (o.grau != null) this.nota('harpa', grau(67), t + 0.13, 0.5, 0.44 * v, lado, 0.5);
        break;
      case 'distribuir':
        this.foley('distribuir', { ganho: 0.7 * v, lado, sala: 0.14, corte: 5500 });
        if (o.grau != null) this.nota('harpa', grau(60), t + 0.09, 0.3, 0.3 * v, lado, 0.4);
        break;
      case 'embaralhar':
        this.foley('embaralhar', { ganho: 0.62 * v, lado, sala: 0.14, ritmo: s.entre(0.94, 1.08), corte: 6000 });
        break;
      case 'sussurro': {
        this.foley('sussurro', { ganho: 0.5 * v, lado, sala: 0.45, corte: 5000 });
        const g0 = o.grau ?? s.inteiro(1, 3);
        [0, 2, 3].forEach((d, i) => this.nota('vidro', notaDeEfeito(soltas, g0 + d, 72), t + 0.42 + i * 0.13 + s.entre(0, 0.02), 1, (0.32 + i * 0.05) * v, lado + (i - 1) * 0.25, 0.8));
        break;
      }
      case 'segurar':
        this.apertar(t, v, lado, raiz);
        break;
      case 'soltar':
        this.largar(t, v, lado, raiz);
        break;
      case 'selar': {
        this.resolver(t, 0.09);
        this.foley('carimbo', { ganho: 0.95 * v, lado, sala: 0.22, corte: 5200 });
        this.nota('sino', raiz(57), t + 0.012, 2.4, 0.5 * v, lado, 0.5);
        const subida = notasNaFaixa(doAcorde, [60, 84]);
        [0, 1, 2, 4].forEach((i, k) => this.nota('harpa', subida[Math.min(i, subida.length - 1)]!, t + 0.05 + k * 0.045, 1.4, (0.52 - k * 0.05) * v, lado + (k - 1.5) * 0.12, 0.5));
        break;
      }
      case 'acender': {
        const n = grau(72);
        this.nota('vidro', n, t, 1.6, 0.52 * v, lado, 0.7);
        this.nota('celesta', maisPerto(doAcorde[2] ?? doAcorde[0]!, n + 7), t + 0.085, 1, 0.3 * v, lado + 0.2, 0.8);
        this.nota('vidro', n + 12, t + 0.17, 1.4, 0.26 * v, lado - 0.2, 0.9);
        break;
      }
      case 'viagem': {
        this.foley('sopro', { ganho: 0.42 * v, lado, sala: 0.35, ritmo: s.entre(0.92, 1.08), corte: 4200 });
        const escada = notasNaFaixa(soltas, [60, 91]);
        const de = s.inteiro(0, 2);
        for (let i = 0; i < 10; i++) {
          const n = escada[de + i];
          if (n) this.nota('harpa', n, t + 0.14 + i * 0.062 + 0.0022 * i * i, 0.8, (0.2 + 0.025 * i) * v, -0.5 + i * 0.11, 0.7);
        }
        break;
      }
      case 'erro':
        // Nada de buzina: madeira oca e duas notas que não combinam, baixinho.
        this.foley('madeira', { ganho: 0.95 * v, lado, ritmo: 0.5, corte: 2000 });
        this.foley('madeira', { ganho: 0.75 * v, lado, ritmo: 0.44, corte: 1800, quando: t + 0.13 });
        this.nota('harpa', raiz(55) + 1, t + 0.005, 0.15, 0.4 * v, lado - 0.1, 0.25)?.calar(t + 0.12, 0.1);
        this.nota('harpa', raiz(55), t + 0.135, 0.4, 0.42 * v, lado + 0.1, 0.3)?.calar(t + 0.4, 0.35);
        break;
      case 'chegada': {
        const base = o.grau == null ? s.inteiro(0, 3) : o.grau;
        this.nota('sino', notaDeEfeito(soltas, base, 62), t, 1.2, 0.34 * v, lado, 0.6);
        this.nota('vidro', notaDeEfeito(soltas, base + 2, 74), t + 0.16, 1.4, 0.36 * v, lado + 0.15, 0.7);
        break;
      }
      case 'gongo':
        this.est.recuar(0.6, 2.2);
        this.foley('gongo', { ganho: 0.9 * v, lado, sala: 0.3, ritmo: 2 ** ((raiz(38) - 38) / 12), corte: 6500 });
        this.nota('timpano', raiz(38), t, 1.5, 0.7 * v, lado, 0.4);
        break;
      case 'batida':
        this.foley('batida', { ganho: 0.85 * v, lado, sala: 0.12, corte: 2600 });
        break;
      case 'revelacao': {
        this.resolver(t, 0.05);
        this.est.recuar(0.3, 2.4);
        this.foley('impacto', { ganho: 0.95 * v, sala: 0.35, corte: 5500 });
        this.foley('gongo', { ganho: 0.34 * v, sala: 0.4, ritmo: 2 ** ((raiz(38) - 38) / 12), corte: 4200 });
        this.nota('timpano', raiz(38), t, 2, 0.8 * v, 0, 0.4);
        const r = raiz(62);
        // Quinta vazia de propósito: a terça, e com ela a alegria, fica para a fanfarra.
        [r - 12, r - 5, r, r + 7].forEach((n, i) => this.nota('coro', n, t + 0.02, 1.6, 0.8 * v, (i - 1.5) * 0.3, 0.6));
        [r - 12, r, r + 7].forEach((n, i) => this.nota('cordas', n, t + 0.02, 1.5, 0.6 * v, (1 - i) * 0.4, 0.5));
        [0, 7, 12, 19, 24].forEach((d, i) => this.nota('vidro', r + 12 + d, t + 0.1 + i * 0.075, 1.6, (0.4 - i * 0.04) * v, (i - 2) * 0.3, 0.8));
        break;
      }
      case 'fanfarra':
        this.fanfarra(t, v, raiz(62));
        break;
      case 'faisca':
        this.nota('celesta', notaDeEfeito(soltas, o.grau ?? s.inteiro(0, 8), 79), t, 0.25, s.entre(0.2, 0.3) * v, o.lado ?? s.entre(-0.7, 0.7), 0.5);
        this.foley('madeira', { ganho: 0.11 * v, lado, ritmo: s.entre(2.2, 2.9), corte: 7000 });
        break;
    }
  }

  /** Pressão no lacre: chama que cresce e uma quinta que sobe até a afinação. Sustenta enquanto a mão ficar. */
  private apertar(t: number, v: number, lado: number, raiz: (n: number) => number) {
    this.resolver(t, 0.06);
    const p: Pressao = { vozes: [], afinacao: [], quando: t };
    const chama = this.foley('chama', { ganho: 0.6 * v, lado, sala: 0.15, corte: 6000, laco: [1.4, 3.6] });
    if (chama) {
      p.vozes.push(chama.voz);
      chama.voz.ganho.gain.setTargetAtTime(0, t + PRESSAO_MAXIMA, 0.4);
      chama.voz.fim = t + PRESSAO_MAXIMA + 3;
      chama.fonte.stop(chama.voz.fim);
    }
    for (const [n, vel] of [[raiz(62), 0.5], [raiz(62) + 7, 0.36], [raiz(74), 0.24]] as const) {
      const voz = this.nota('armonica', n, t, PRESSAO_MAXIMA, vel * v, lado, 0.35);
      if (!voz) continue;
      const g = voz.ganho.gain;
      g.cancelScheduledValues(t);
      g.setValueAtTime(0, t);
      g.linearRampToValueAtTime(vel * v * 0.3, t + 0.4);
      g.linearRampToValueAtTime(vel * v, t + 1.1);
      g.setTargetAtTime(0, t + PRESSAO_MAXIMA, 0.4);
      const d = voz.fonte.detune;
      d.setValueAtTime(-500, t);
      d.setTargetAtTime(0, t, 0.42);
      p.vozes.push(voz);
      p.afinacao.push(d);
    }
    this.pressao = p;
  }
  private resolver(t: number, queda: number) {
    for (const voz of this.pressao?.vozes ?? []) voz.calar(t, queda);
    const havia = this.pressao;
    this.pressao = null;
    return havia;
  }
  private largar(t: number, v: number, lado: number, raiz: (n: number) => number) {
    const p = this.pressao;
    if (!p) return;
    for (const d of p.afinacao) {
      if (d.cancelAndHoldAtTime) d.cancelAndHoldAtTime(t);
      else {
        const agora = d.value;
        d.cancelScheduledValues(t);
        d.setValueAtTime(agora, t);
      }
      d.setTargetAtTime(-700, t, 0.16);
    }
    this.resolver(t, 0.42);
    // Só suspira se a pressão chegou a ser ouvida.
    const forca = Math.min(1, (t - p.quando) / 0.8);
    if (forca > 0.35) this.nota('harpa', raiz(55), t + 0.05, 0.5, 0.36 * forca * v, lado, 0.5);
  }

  /** O motivo do prêmio, enfim com a sexta nota. Tudo sobre um pedal de tônica, para pousar em cima do triunfo. */
  private fanfarra(t: number, v: number, r: number) {
    this.est.recuar(0.42, 5.6, 3);
    const b = 0.5;
    const metais: [batida: number, dur: number, notas: number[], vel: number][] = [
      [0, 1.4, [r, r - 5, r - 8], 0.62],
      [1.5, 0.45, [r + 7, r, r - 5], 0.62],
      [2, 0.95, [r + 5, r, r - 3], 0.66],
      [3, 0.95, [r + 9, r + 5, r], 0.74],
      [4, 1.9, [r + 7, r + 2, r - 1], 0.74],
      [6, 6, [r + 12, r + 7, r + 4, r], 0.9],
    ];
    for (const [em, dur, notas, vel] of metais) {
      notas.forEach((n, i) => {
        const lado = [0, -0.4, 0.4, -0.15][i]!;
        this.nota('metal', n, t + em * b + this.s.entre(0, 0.012), dur * b, vel * (i ? 0.62 : 1) * v, lado, 0.5);
      });
    }
    for (const [em, n, vel] of [[0, r - 24, 0.7], [1.5, r - 24, 0.4], [2, r - 24, 0.5], [3, r - 24, 0.55], [4, r - 29, 0.6], [6, r - 24, 0.95]] as const) {
      this.nota('timpano', n, t + em * b, 1.4, vel * v, 0.1, 0.4);
    }
    // Rufo que empurra para a nota final.
    for (let i = 0; i < 9; i++) this.nota('timpano', r - 29, t + (5 + i / 9) * b, 0.1, (0.16 + 0.045 * i) * v, 0.1, 0.35);
    this.foley('prato', { ganho: 0.6 * v, quando: t + 6 * b - 1.15, sala: 0.35, ritmo: 1, corte: 6000 });
    const fim = t + 6 * b;
    [r - 12, r - 5, r, r + 4, r + 7, r + 12].forEach((n, i) => {
      this.nota('coro', n, fim - 0.9, 3.4, 0.62 * v, (i - 2.5) * 0.25, 0.6);
      this.nota('cordas', n, fim - 0.7, 3.2, 0.52 * v, (2.5 - i) * 0.25, 0.5);
    });
    [12, 16, 19, 24, 28, 31, 36].forEach((d, i) => this.nota('celesta', r + d, fim + i * 0.07, 1.4, (0.5 - i * 0.035) * v, (i - 3) * 0.2, 0.7));
    this.nota('sino', r, fim, 3.5, 0.6 * v, 0, 0.6);
  }
}
