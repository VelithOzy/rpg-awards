import type { Ambiente, Efeito, LugarNaFrase, OpcoesEfeito } from '../contrato';
import { classesDaEstrela } from '../musica/afinacao';
import { acordeEm, Cansaco, criarSaco, Fraseado, notasDaFrase } from '../musica/frases';
import type { NomeInst } from '../musica/partitura';
import { criarSorteio, semear, type Sorteio } from '../musica/sorteio';
import { classe, classesDoAcorde, classesSeguras, hz, maisPerto, notaDeEfeito, notasNaFaixa } from '../musica/teoria';
import { BATE } from '../sintese/foley';
import type { Receita } from '../sintese/oficina';
import { URGENCIA } from './acervo';
import type { Harmonia } from './cena';
import { ESTEREO, type Estudio, type Voz } from './estudio';
import { receitaDaNota } from './instrumentos';

type NomeFoley = Extract<Receita, { feitio: 'foley' }>['nome'];

/** Quantas versões de cada som, para dois toques seguidos nunca serem iguais. */
const VARIANTES: Partial<Record<NomeFoley, number>> = {
  madeira: 6, virar: 8, virarLento: 5, estalo: 5, distribuir: 8, pousar: 5, embaralhar: 4, sussurro: 3, chama: 1, carimbo: 2, sopro: 3, batida: 2, gongo: 1, impacto: 1, prato: 1,
};
type Reserva = { foley: readonly (readonly [NomeFoley, number?])[]; notas: readonly (readonly [NomeInst, number, number])[] };
/** O que cada situação precisa ter pronto. Quem só anota indicações no celular nunca paga pela fanfarra. */
const RESERVA = {
  // Só as primeiras versões: o resto vem com calma, e o saco sorteia entre as que já chegaram.
  primeiros: { foley: [['madeira', 4], ['virar', 4], ['distribuir', 4]], notas: [['harpa', 66, 80]] },
  cotidiano: {
    foley: [['sopro'], ['chama'], ['carimbo'], ['sussurro'], ['embaralhar'], ['madeira'], ['virar'], ['distribuir'], ['pousar'], ['estalo'], ['virarLento']],
    notas: [['vidro', 72, 100], ['harpa', 50, 93], ['armonica', 60, 78], ['celesta', 72, 104], ['sino', 51, 82]],
  },
  cerimonia: {
    foley: [['batida'], ['gongo'], ['impacto'], ['prato']],
    notas: [['timpano', 32, 52], ['metal', 51, 78], ['cordas', 48, 80], ['coro', 48, 80]],
  },
} as const satisfies Record<string, Reserva>;
/** Intervalo mínimo em segundos: passar o dedo por vinte cartas não vira metralhadora. */
const PAUSA: Partial<Record<Efeito, number>> = {
  passar: 0.05, faisca: 0.045, toque: 0.03, virar: 0.03, distribuir: 0.03, pousar: 0.03, acender: 0.05, embaralhar: 0.12, chegada: 0.15, erro: 0.25, viagem: 0.3,
  batida: 0.2, gongo: 0.5, revelacao: 0.5, fanfarra: 1,
};

const PADRAO: Harmonia = { tonica: 62, modo: 'dorico', acorde: { r: 0, t: [0, 2, 4, 8], c: 1 } };

/** Quem canta a frase das cartas. O halo dobra a nota noutra oitava, bem mais fraco. */
interface Traje { inst: NomeInst; nivel: number; halo?: readonly [NomeInst, acima: number, vel: number] }
const HARPA: Traje = { inst: 'harpa', nivel: 1 };
const HARPA_DE_VIDRO: Traje = { inst: 'harpa', nivel: 0.86, halo: ['vidro', 12, 0.3] };
const LIRA: Traje = { inst: 'lira', nivel: 0.62 };
const VIDRO: Traje = { inst: 'vidro', nivel: 0.62, halo: ['harpa', -12, 0.5] };
const CELESTA: Traje = { inst: 'celesta', nivel: 0.66, halo: ['harpa', -12, 0.45] };
/** Só instrumentos que a reserva ou as estrelas da hora já deixaram prontos: variar aqui não custa memória. */
const TRAJES: Record<Exclude<Ambiente, 'silencio'>, readonly Traje[]> = {
  vespera: [{ inst: 'harmonico', nivel: 0.8 }, HARPA, CELESTA],
  crepusculo: [HARPA_DE_VIDRO, LIRA, HARPA],
  noite: [{ inst: 'caixinha', nivel: 0.6, halo: ['harpa', -12, 0.45] }, HARPA, VIDRO],
  meianoite: [HARPA_DE_VIDRO, VIDRO, LIRA],
  lobo: [{ inst: 'sininho', nivel: 0.6, halo: ['harpa', -12, 0.4] }, HARPA, LIRA],
  aurora: [HARPA, HARPA_DE_VIDRO, CELESTA],
  dia: [CELESTA, HARPA, LIRA],
  suspense: [VIDRO, HARPA],
  triunfo: [HARPA_DE_VIDRO, CELESTA],
};
/** No palco a voz é grave: harpa no registro do peito, sozinha, com um sino por baixo ou com vidro muito acima. */
const TRAJES_DO_PALCO: readonly Traje[] = [
  { inst: 'harpa', nivel: 1.05 }, { inst: 'harpa', nivel: 0.95, halo: ['sino', -12, 0.2] }, { inst: 'harpa', nivel: 0.95, halo: ['vidro', 24, 0.2] },
];

/** Como uma viagem chega. Quem folheia ouve uma de cada antes de repetir. */
const CHEGADAS = ['largas', 'harmonicos', 'cordas', 'sino', 'duas'] as const;
/** Segundos que o sopro leva para sair da lembrança. Uma viagem a cada três segundos chega ao mínimo na quinta. */
const MEMORIA_DA_VIAGEM = 14;

/** Se a tela esquecer de soltar, a chama se apaga sozinha. */
const PRESSAO_MAXIMA = 12;

interface Pressao {
  vozes: Voz[];
  afinacao: AudioParam[];
  quando: number;
}

/** Cartas em rajada somam papel: cada uma vem mais leve. */
const aperto = ({ passo = 1 }: LugarNaFrase) => Math.min(1, passo / 0.16) ** 0.6;

/** Quanto a sala pode engordar uma nota: cerca de 4 dB, a média do que ela já faz. */
const TETO_DO_ECO = 1.6;
/** Ganho do eco numa frequência só (Goertzel). O começo basta: dali em diante ele já caiu 24 dB. */
function ressonancia(eco: AudioBuffer, f: number): number {
  const k = 2 * Math.cos((2 * Math.PI * f) / eco.sampleRate);
  const ate = Math.floor(eco.length * 0.4);
  let energia = 0;
  for (let c = 0; c < eco.numberOfChannels; c++) {
    let a = 0;
    let b = 0;
    const x = eco.getChannelData(c);
    for (let i = 0; i < ate; i++) {
      const y = x[i]! + k * a - b;
      b = a;
      a = y;
    }
    energia += a * a + b * b - k * a * b;
  }
  return Math.sqrt(energia / eco.numberOfChannels);
}

interface OpcoesFoley {
  ganho: number;
  quando?: number;
  ritmo?: number;
  lado?: number;
  /** Para onde o som vai enquanto toca: [lado, segundos]. */
  ate?: readonly [number, number];
  sala?: number;
  corte?: number;
  laco?: readonly [number, number];
  /** No palco a versão e os desvios não são sorteados aqui: saem da mesma conta em todo aparelho. */
  conta?: number;
}

export class Efeitos {
  private s: Sorteio;
  private ultimo = new Map<Efeito, number>();
  private sacos = new Map<string, () => number>();
  private pressao: Pressao | null = null;
  private seco: GainNode;
  private sala: GainNode;
  private cartas: Fraseado;
  private estrelas: Fraseado;
  private chegadas;
  private folego = new Cansaco(MEMORIA_DA_VIAGEM);
  private enxurrada = new Cansaco(0.9);
  /** As notas da viagem em curso: a próxima as recolhe. */
  private viajando: Voz[] = [];
  private notaDoToque = 69;
  private mansas = new Map<number, number>();

  constructor(private est: Estudio, private harmonia: () => Harmonia | null, semente = Math.random() * 1e9, private onde: () => Ambiente | null = () => null) {
    this.s = criarSorteio(semente);
    this.cartas = new Fraseado(this.s);
    this.estrelas = new Fraseado(this.s);
    this.chegadas = criarSaco(CHEGADAS, this.s);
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
      ...foley.flatMap(([nome, quantas = VARIANTES[nome] ?? 1]) => Array.from({ length: quantas }, (_, variante) => pedir({ feitio: 'foley', nome, variante }))),
      ...notas.flatMap(([inst, de, ate]) => Array.from({ length: ate - de + 1 }, (_, i) => pedir(receitaDaNota(inst, de + i).receita))),
    ]);
  }

  /** Um número de 0 a n-1 que não se repete por perto. Cada nome tem o seu saco. */
  private variar(nome: string, n: number, serve?: (i: number) => boolean): number {
    let saco = this.sacos.get(nome) as ReturnType<typeof criarSaco<number>> | undefined;
    if (!saco) this.sacos.set(nome, (saco = criarSaco(Array.from({ length: n }, (_, i) => i), this.s)));
    return saco(serve);
  }

  private foley(nome: NomeFoley, o: OpcoesFoley): { voz: Voz; fonte: AudioBufferSourceNode } | null {
    const n = VARIANTES[nome] ?? 1;
    const achar = (variante: number) => this.est.acervo.pronto({ feitio: 'foley', nome, variante });
    const s = o.conta == null ? this.s : criarSorteio(o.conta);
    const variante = o.conta == null ? this.variar(nome, n, (i) => !!achar(i)) : s.inteiro(0, n - 1);
    const buffer = achar(variante);
    if (!buffer) return null;
    const { ctx } = this.est;
    const quando = o.quando ?? ctx.currentTime;
    const ritmo = (o.ritmo ?? 1) * (1 + s.sino() * 0.035);
    const [loopStart, loopEnd] = o.laco ?? [0, 0];
    const fonte = new AudioBufferSourceNode(ctx, { buffer, playbackRate: ritmo, loop: !!o.laco, loopStart, loopEnd });
    const corte = new BiquadFilterNode(ctx, { type: 'lowpass', frequency: (o.corte ?? 9000) * s.entre(0.88, 1.12), Q: 0.3 });
    const ganho = new GainNode(ctx, { gain: o.ganho * s.entre(0.88, 1.1) });
    const pan = new StereoPannerNode(ctx, { pan: Math.max(-1, Math.min(1, o.lado ?? 0)), ...ESTEREO });
    if (o.ate) {
      pan.pan.setValueAtTime(pan.pan.value, quando);
      pan.pan.linearRampToValueAtTime(o.ate[0], quando + o.ate[1]);
    }
    const sala = new GainNode(ctx, { gain: o.sala ?? 0.18 });
    fonte.connect(corte).connect(ganho).connect(pan);
    pan.connect(this.seco);
    pan.connect(sala).connect(this.sala);
    fonte.start(quando);
    const voz = this.est.registrar(fonte, ganho, o.laco ? Infinity : quando + buffer.duration / ritmo, !!o.laco, () => [corte, ganho, pan, sala].forEach((x) => x.disconnect()));
    return { voz, fonte };
  }

  /**
   * O eco é um ruído sorteado, e algumas notas caem numa ressonância dele: a mesma força soava até 11 dB maior.
   * Cada nota que passa do teto manda menos para a sala. A conta é feita uma vez por nota.
   */
  private amansar(nota: number): number {
    const eco = this.est.ecoDosEfeitos;
    if (!eco) return 1;
    let g = this.mansas.get(nota);
    if (g === undefined) {
      const resposta = ressonancia(eco, hz(nota));
      g = resposta > TETO_DO_ECO ? TETO_DO_ECO / resposta : 1;
      this.mansas.set(nota, g);
    }
    return g;
  }

  /** Com `h`, a cauda que não couber no acorde seguinte se recolhe quando ele chega. */
  private nota(inst: NomeInst, nota: number, quando: number, segundos: number, vel: number, lado = 0, sala = 0.5, h?: Harmonia): Voz | null {
    const { ctx } = this.est;
    const entrada = new GainNode(ctx, { gain: 1, ...ESTEREO });
    const envio = new GainNode(ctx, { gain: sala * this.amansar(nota) });
    entrada.connect(this.seco);
    entrada.connect(envio).connect(this.sala);
    const voz = this.est.nota(inst, nota, entrada, quando, segundos, vel, lado);
    const soltar = () => {
      entrada.disconnect();
      envio.disconnect();
    };
    if (!voz) {
      soltar();
      return null;
    }
    voz.fonte.addEventListener('ended', soltar);
    const g = h?.grade;
    if (h && g && quando < g.ate && voz.fim > g.ate && !classesSeguras(h.tonica, h.modo, g.depois).includes(classe(nota))) voz.ganho.gain.setTargetAtTime(0, g.ate - 0.04, 0.16);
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
        this.encostar(h, t, v, lado, o.grau == null ? null : grau(67));
        break;
      case 'passar':
        this.nota('vidro', grau(72), t, 0.15, 0.115 * v, lado, 0.5);
        break;
      case 'virar':
        if (o.frase) this.virarCarta(h, o.frase, t, v, lado);
        else {
          this.foley('virar', { ganho: 0.32 * v, lado, sala: 0.16, corte: 8000 });
          if (o.grau != null) this.nota('harpa', grau(67), t + BATE.virar, 0.5, 0.4 * v, lado, 0.5, h);
        }
        break;
      case 'distribuir':
        if (o.frase) this.darCarta(o.frase, v, lado);
        else {
          this.foley('distribuir', { ganho: 0.36 * v, lado, sala: 0.14, corte: 6500 });
          if (o.grau != null) this.nota('harpa', grau(60), t + BATE.distribuir, 0.3, 0.27 * v, lado, 0.4, h);
        }
        break;
      case 'pousar':
        this.foley('pousar', { ganho: 0.38 * v, lado, sala: 0.16, corte: 6000 });
        if (o.grau != null) {
          // Carta no lugar é uma decisão: a nota vem com a quinta ou a terça por baixo.
          const n = notaDeEfeito(doAcorde, o.grau, 62);
          this.nota('harpa', n, t + 0.05, 0.7, 0.4 * v, lado, 0.5, h);
          this.nota('harpa', notasNaFaixa(doAcorde, [n - 12, n - 3]).at(-1) ?? n - 12, t + BATE.pousar, 0.7, 0.3 * v, lado, 0.5, h);
        }
        break;
      case 'embaralhar':
        this.foley('embaralhar', { ganho: 0.5 * v, lado, sala: 0.14, ritmo: s.entre(0.94, 1.08), corte: 7000 });
        break;
      case 'sussurro': {
        this.foley('sussurro', { ganho: 0.34 * v, lado, sala: 0.45, corte: 5000 });
        const g0 = o.grau ?? s.inteiro(1, 3);
        const passos = ([[0, 2, 3], [0, 3, 2], [2, 0, 3], [0, 1, 4]] as const)[this.variar('sussurro', 4)]!;
        passos.forEach((d, i) => this.nota('vidro', notaDeEfeito(soltas, g0 + d, 72), t + 0.42 + i * 0.13 + s.entre(0, 0.02), 1, (0.23 + i * 0.035) * v, lado + (i - 1) * 0.25, 0.8, h));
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
        this.foley('carimbo', { ganho: 0.78 * v, lado, sala: 0.22, corte: 5200 });
        this.nota('sino', raiz(57), t + 0.012, 2.4, 0.38 * v, lado, 0.5);
        // São vinte e tantos lacres numa noite: o acorde é o de agora e a mão nunca o abre do mesmo jeito duas vezes.
        const cordas = notasNaFaixa(classesDaEstrela(h.tonica, h.modo, h.acorde), [60, 86]);
        const mao = ([[0, 1, 2, 4], [0, 2, 1, 3], [1, 2, 3, 5], [0, 2, 4, 3], [2, 1, 3, 4]] as const)[this.variar('lacre', 5)]!;
        mao.forEach((i, k) => this.nota('harpa', cordas[Math.min(i, cordas.length - 1)]!, t + 0.05 + k * 0.052, 1.4, (0.4 - k * 0.03) * v, lado + (k - 1.5) * 0.12, 0.5, h));
        break;
      }
      case 'acender':
        if (o.frase) this.acenderNaFrase(h, o.frase, t, v, lado);
        else this.acenderUma(h, grau(72), t, v, lado);
        break;
      case 'viagem':
        this.viajar(h, t, v, lado, Math.max(0.35, Math.min(2.6, o.dura ?? 1.3)), o.frase?.palco);
        break;
      case 'conta':
        this.contar(h, o.frase ?? { i: 0, n: 1 }, t, v, lado);
        break;
      case 'erro':
        // Nada de buzina: madeira oca e duas notas que não combinam, baixinho.
        this.foley('madeira', { ganho: 0.62 * v, lado, ritmo: 0.5, corte: 2000 });
        this.foley('madeira', { ganho: 0.5 * v, lado, ritmo: 0.44, corte: 1800, quando: t + 0.13 });
        this.nota('harpa', raiz(55) + 1, t + 0.005, 0.15, 0.31 * v, lado - 0.1, 0.25)?.calar(t + 0.12, 0.1);
        this.nota('harpa', raiz(55), t + 0.135, 0.4, 0.33 * v, lado + 0.1, 0.3)?.calar(t + 0.4, 0.35);
        break;
      case 'chegada': {
        const base = o.grau == null ? s.inteiro(0, 3) : o.grau;
        const [de, sobe] = ([[62, 2], [57, 4], [62, 3]] as const)[this.variar('porta', 3)]!;
        this.nota('sino', notaDeEfeito(soltas, base, de), t, 1.2, 0.28 * v, lado, 0.6, h);
        this.nota('vidro', notaDeEfeito(soltas, base + sobe, 74), t + 0.19, 1.4, 0.28 * v, lado + 0.15, 0.7, h);
        break;
      }
      case 'gongo':
        this.est.recuar(0.6, 2.2);
        this.foley('gongo', { ganho: 0.76 * v, lado, sala: 0.3, ritmo: 2 ** ((raiz(38) - 38) / 12), corte: 6500 });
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
      case 'faisca': {
        // Numa enxurrada cada faísca pesa menos, e muitas são só um estalinho.
        const c = this.enxurrada.gastar(t);
        const leve = v / (1 + 0.28 * c);
        const onde = o.lado ?? s.entre(-0.7, 0.7);
        if (c < 1.5 || s.chance(0.55)) {
          const g = o.grau ?? this.variar('faisca', 9);
          this.nota(s.chance(0.35) ? 'vidro' : 'celesta', notaDeEfeito(soltas, g, 79), t, 0.25, s.entre(0.17, 0.25) * leve, onde, 0.5);
        }
        this.foley('madeira', { ganho: 0.1 * leve, lado: onde, ritmo: s.entre(2.2, 2.9), corte: 7000 });
        break;
      }
    }
  }

  // ---------- toque ----------
  /** Encostar em alguma coisa: a madeira é sempre outra, e a nota anda para uma vizinha da última em vez de saltar. */
  private encostar(h: Harmonia, t: number, v: number, lado: number, pedida: number | null) {
    this.foley('madeira', { ganho: 0.36 * v, lado, sala: 0.12, corte: 4600 });
    const jeito = pedida == null ? this.variar('toque', 5) : 0;
    // Às vezes é só madeira.
    if (jeito === 4) return;
    const cs = classesDaEstrela(h.tonica, h.modo, h.acorde);
    const perto = notasNaFaixa(cs, [60, 79]).filter((n) => n !== this.notaDoToque).sort((a, b) => Math.abs(a - this.notaDoToque) - Math.abs(b - this.notaDoToque));
    const nota = pedida ?? this.s.um(perto.slice(0, 3));
    this.notaDoToque = nota;
    this.nota('harpa', nota, t + 0.004, 0.2, 0.27 * v, lado, 0.4, h);
    if (jeito === 1) this.nota('vidro', maisPerto(classe(nota), nota + 12), t + 0.012, 0.2, 0.09 * v, lado, 0.7, h);
    if (jeito === 2) this.nota('harpa', maisPerto(cs[2] ?? cs[0]!, nota - 7), t + 0.05, 0.2, 0.15 * v, lado, 0.5, h);
  }

  // ---------- cartas ----------
  /** Uma mesma conta em todo aparelho, para o som de papel do palco. */
  private contaDe(f: LugarNaFrase, qual: string): number | undefined {
    return f.palco == null ? undefined : semear(`${f.semente}${f.palco}${qual}${f.i}`);
  }

  /** Sai do maço, desliza e para no feltro. Só papel: a melodia espera a carta virar. */
  private darCarta(f: LugarNaFrase, v: number, lado: number) {
    const ultima = f.i === f.n - 1;
    const conta = this.contaDe(f, 'dar');
    const s = conta == null ? this.s : criarSorteio(conta);
    const palco = f.palco != null;
    this.foley('distribuir', {
      ganho: (palco ? 0.42 : 0.3) * aperto(f) * (ultima ? 1.15 : s.entre(0.72, 1.05)) * v, lado, sala: palco ? 0.3 : 0.14, corte: palco ? 5600 : 6800,
      // A última pesa: mais lenta e mais grave.
      ritmo: (palco ? 0.86 : 1) * (ultima && f.n > 1 ? 0.9 : s.entre(0.96, 1.12)), conta,
    });
  }

  private trajar(traje: Traje, nota: number, quando: number, segundos: number, vel: number, lado: number, sala: number, h: Harmonia) {
    const forte = vel * traje.nivel;
    if (!this.nota(traje.inst, nota, quando, segundos, forte, lado, sala, h) && traje.inst !== 'harpa') this.nota('harpa', nota, quando, segundos, vel, lado, sala, h);
    if (!traje.halo) return;
    const [inst, acima, quanto] = traje.halo;
    this.nota(inst, nota + acima, quando + 0.008, segundos, vel * quanto, lado, sala * 1.2, h);
  }

  /** Vira no ar e canta a sua parte da frase, quando tem uma. A última vira devagar e resolve. */
  private virarCarta(agora: Harmonia, f: LugarNaFrase, t: number, v: number, lado: number) {
    const { i, n, palco, passo = 0.4 } = f;
    const frase = this.cartas.para(f);
    const ponto = frase.pontos[i];
    if (!ponto) return;
    const noPalco = palco != null;
    const fim = i === n - 1;
    const lenta = noPalco || (fim && passo > 0.2);
    const papel = lenta ? 'virarLento' : ponto.forca > 0.76 ? 'estalo' : 'virar';
    const pousa = t + (lenta ? BATE.virarLento : BATE.virar);
    this.foley(papel, {
      quando: pousa - BATE[papel], ganho: (noPalco ? 0.32 : 0.24) * aperto(f) * (0.62 + 0.45 * ponto.forca) * v, lado, sala: noPalco ? 0.34 : 0.16, corte: 8600, conta: this.contaDe(f, 'virar'),
    });
    const h = acordeEm(agora, pousa);
    const onde = this.onde();
    const guarda = noPalco ? TRAJES_DO_PALCO : TRAJES[onde && onde !== 'silencio' ? onde : 'vespera'];
    const traje = guarda[Math.floor(frase.feitio * guarda.length)]!;
    // O registro também é de cada categoria.
    const base = (noPalco ? 55 : 66) + Math.floor(((frase.feitio * 37) % 1) * 5);
    const notas = notasDaFrase(frase, h, base)[i]!;
    const vel = (noPalco ? 0.56 : 0.5) * ponto.forca * v;
    const rolo = fim ? (noPalco ? 0.085 : 0.05) : 0.012;
    notas.forEach((nota, k) => {
      const canta = k === notas.length - 1;
      this.trajar(canta || !fim ? traje : HARPA, nota, pousa + k * rolo, fim ? 1.8 : noPalco ? 1.6 : 0.6, vel * (canta ? 1 : fim ? 0.62 : 0.55), lado * (fim ? 0.4 : 1), noPalco ? 0.75 : 0.5, h);
    });
  }

  // ---------- estrelas que acendem ----------
  /** Uma só: três luzes do acorde, cada vez noutra ordem. */
  private acenderUma(h: Harmonia, n: number, t: number, v: number, lado: number) {
    const cs = classesDaEstrela(h.tonica, h.modo, h.acorde);
    const terca = maisPerto(cs[1] ?? cs[0]!, n + 4);
    const quinta = maisPerto(cs[2] ?? cs[0]!, n + 7);
    const luzes = ([[n, quinta, n + 12], [n, n + 12, quinta], [quinta, n, terca], [n, terca, quinta]] as const)[this.variar('luz', 4)]!;
    this.nota('vidro', luzes[0], t, 1.6, 0.4 * v, lado, 0.7, h);
    this.nota('celesta', luzes[1], t + 0.095, 1, 0.22 * v, lado + 0.2, 0.8, h);
    this.nota('vidro', luzes[2], t + 0.2, 1.4, 0.19 * v, lado - 0.2, 0.9, h);
  }
  /** Muitas em fila: a mesma arte da mão de cartas, em vidro e celesta, lá em cima. */
  private acenderNaFrase(agora: Harmonia, f: LugarNaFrase, t: number, v: number, lado: number) {
    const frase = this.estrelas.para(f);
    const ponto = frase.pontos[f.i];
    if (!ponto) return;
    const h = acordeEm(agora, t);
    const notas = notasDaFrase(frase, h, 73 + Math.floor(((frase.feitio * 37) % 1) * 4))[f.i]!;
    const fim = f.i === f.n - 1;
    notas.forEach((nota, k) => {
      const canta = k === notas.length - 1;
      const vel = 0.42 * ponto.forca * v * (canta ? 1 : 0.6);
      this.nota(ponto.forte && canta ? 'vidro' : 'celesta', nota, t + k * (fim ? 0.06 : 0.012), fim ? 1.8 : 0.7, vel * (ponto.forte ? 1 : 0.8), lado, 0.75, h);
      if (fim && canta) this.nota('harpa', nota - 24, t, 1.8, 0.3 * v, 0, 0.6, h);
    });
  }

  // ---------- placar ----------
  /** Uma escolha cai na barra. Embaixo, a tônica bate cada vez mais forte; em cima, a linha sobe e volta ao pedal, sem nunca chegar. */
  private contar(h: Harmonia, f: LugarNaFrase, t: number, v: number, lado: number) {
    const tensao = f.n > 1 ? f.i / (f.n - 1) : 0;
    this.foley('pousar', { ganho: (0.2 + 0.16 * tensao) * v, lado, sala: 0.2, corte: 5000 + 2500 * tensao, ritmo: 1 + 0.18 * tensao, conta: this.contaDe(f, 'conta') });
    const linha = notasNaFaixa(classesSeguras(h.tonica, h.modo, h.acorde), [62, 84]);
    const alto = linha[Math.round(tensao * (linha.length - 1))]!;
    const pedal = maisPerto(classe(h.tonica), 57);
    const sobe = f.i % 2 === 0 || tensao === 1;
    this.nota('harpa', sobe ? alto : pedal, t + BATE.pousar, 0.4, (0.24 + 0.2 * tensao) * v, lado, 0.45, h);
    if (sobe && tensao > 0.4) this.nota('celesta', alto + 12, t + BATE.pousar + 0.01, 0.3, 0.14 * tensao * v, lado, 0.6, h);
    this.nota('timpano', pedal - 19 + (sobe ? 0 : 7), t, 0.4, (0.12 + 0.2 * tensao) * v, 0, 0.3);
  }

  // ---------- viagem ----------
  /**
   * Um sopro que passa e um gesto que pousa com a câmera. Quem folheia muitas seguidas ouve cada vez menos:
   * primeiro o acorde vira duas notas, depois uma, depois só o ar.
   */
  private viajar(agora: Harmonia, t: number, v: number, lado: number, dura: number, palco?: number) {
    for (const voz of this.viajando) voz.calar(t, 0.5);
    this.viajando = [];
    // No palco ninguém folheia, e todos ouvem a mesma chegada.
    const cansaco = palco == null ? this.folego.gastar(t) : 0;
    const s = palco == null ? this.s : criarSorteio(palco);
    const leve = v / (1 + 0.3 * cansaco);
    const pousa = t + dura;
    const ritmo = Math.max(0.62, Math.min(2.2, BATE.sopro / (dura * 0.6)));
    // A câmera vai para um lado e o ar passa pelo outro; no pouso, tudo está no centro.
    const ar = this.foley('sopro', { ganho: 0.2 * leve * Math.min(1, 0.55 + dura * 0.3), lado: lado * 0.7, ate: [-lado * 0.25, dura * 1.2], sala: 0.4, ritmo, corte: 2600 });
    if (ar) this.viajando.push(ar.voz);

    const h = acordeEm(agora, pousa);
    const cs = classesDaEstrela(h.tonica, h.modo, h.acorde);
    const perto = (alvo: number, k = 0) => maisPerto(cs[k % cs.length]!, alvo);
    const gesto = palco == null ? this.chegadas() : CHEGADAS[palco % CHEGADAS.length]!;
    /** Quantas notas ainda cabem na paciência de quem ouve. As de chegada são as primeiras da lista. */
    const cabem = cansaco < 1.2 ? 9 : cansaco < 2.6 ? 2 : cansaco < 4.2 ? 1 : 0;
    const lista: [inst: NomeInst, nota: number, em: number, dura: number, vel: number, lado: number, sala: number][] = [];
    const topo = perto(s.inteiro(72, 79), s.inteiro(0, 2));
    switch (gesto) {
      case 'largas':
        lista.push(['harpa', topo, pousa, 2.6, 0.3, 0, 0.8], ['harpa', perto(topo - 9, 1), pousa - 0.17, 2.6, 0.25, lado * 0.2, 0.7], ['harpa', perto(50), pousa - 0.34, 2.8, 0.3, lado * 0.4, 0.6]);
        break;
      case 'harmonicos':
        lista.push(['harmonico', perto(74), pousa, 2.4, 0.3, 0, 0.9], ['harmonico', perto(81, 2), pousa - 0.2 * dura, 2.2, 0.21, lado * 0.3, 0.9], ['harmonico', perto(69, 1), pousa - 0.42 * dura, 2.2, 0.17, lado * 0.6, 0.9]);
        break;
      case 'cordas': {
        this.inchar(h, t, dura, leve * (cabem > 2 ? 1 : 0.6), cabem);
        if (cabem > 2) lista.push(['harpa', perto(76, 1), pousa + 0.04, 2, 0.15, 0, 0.9]);
        break;
      }
      case 'sino':
        lista.push(['sino', perto(62), pousa, 2.6, 0.2, 0, 1], ['vidro', perto(81, 2), pousa + 0.28, 2, 0.12, -lado * 0.3, 1]);
        break;
      case 'duas':
        lista.push(['harpa', perto(71, 2), pousa, 2.4, 0.29, 0, 0.8], ['vidro', perto(83, 2), pousa + 0.01, 1.8, 0.1, 0, 0.9], ['harpa', perto(64), pousa - Math.min(0.36, dura * 0.32), 2.4, 0.26, lado * 0.4, 0.7]);
        break;
    }
    for (const [inst, nota, em, segundos, vel, onde, sala] of lista.slice(0, cabem)) {
      const quando = Math.max(t + 0.02, em);
      // O harmônico não mora na reserva: é pedido na primeira vez e a harpa o cobre até lá.
      const voz = this.nota(inst, nota, quando, segundos, vel * leve, onde, sala, h) ?? this.nota('harpa', nota, quando, segundos, vel * leve, onde, sala, h);
      if (voz) this.viajando.push(voz);
    }
  }
  /** Um acorde de cordas em pianíssimo: nasce com o voo, está cheio no pouso e some. */
  private inchar(h: Harmonia, t: number, dura: number, v: number, cabem: number) {
    const cs = classesDaEstrela(h.tonica, h.modo, h.acorde);
    const notas = [maisPerto(cs[2] ?? cs[0]!, 62), maisPerto(cs[0]!, 67), maisPerto(cs[1] ?? cs[0]!, 74)].slice(0, cabem);
    const inst = (['cordas', 'veu', 'armonica'] as const).find((x) => notas.every((n) => this.est.acervo.pronto(receitaDaNota(x, n).receita))) ?? 'armonica';
    notas.forEach((n, i) => {
      const voz = this.nota(inst, n, t, dura + 2.4, 0.2 * v, (i - 1) * 0.35, 0.8);
      if (!voz) return;
      const g = voz.ganho.gain;
      g.cancelScheduledValues(t);
      g.setValueAtTime(0, t);
      g.setTargetAtTime(0.2 * v, t + dura * 0.2, dura * 0.3);
      g.setTargetAtTime(0, t + dura + 0.15, 0.55);
      this.viajando.push(voz);
    });
  }

  /** Pressão no lacre: chama que cresce e uma quinta que sobe até a afinação. Sustenta enquanto a mão ficar. */
  private apertar(t: number, v: number, lado: number, raiz: (n: number) => number) {
    this.resolver(t, 0.06);
    const p: Pressao = { vozes: [], afinacao: [], quando: t };
    const chama = this.foley('chama', { ganho: 0.42 * v, lado, sala: 0.15, corte: 6000, laco: [1.4, 3.6] });
    if (chama) {
      p.vozes.push(chama.voz);
      chama.voz.ganho.gain.setTargetAtTime(0, t + PRESSAO_MAXIMA, 0.4);
      chama.voz.fim = t + PRESSAO_MAXIMA + 3;
      chama.fonte.stop(chama.voz.fim);
    }
    for (const [n, vel] of [[raiz(62), 0.36], [raiz(62) + 7, 0.26], [raiz(74), 0.17]] as const) {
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
