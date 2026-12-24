import type { Ambiente, GestoDeEstrela, OpcoesEstrela } from '../contrato';
import { abrirMao, classesDaEstrela, conduzirNota, escolherNota, FAIXA_DO_CEU, notasDaResposta, RESPOSTA, RESPOSTA_DURA } from '../musica/afinacao';
import type { NomeInst } from '../musica/partitura';
import { criarSorteio } from '../musica/sorteio';
import { classe, hz } from '../musica/teoria';
import { URGENCIA } from './acervo';
import type { Harmonia } from './cena';
import { ESTEREO, type Estudio, type Voz } from './estudio';
import { receitaDaNota } from './instrumentos';

interface Timbre {
  /** Quem dá o toque. */
  ataque: NomeInst;
  /** Harmônicos da voz que fica enquanto o ponteiro fica: o parentesco com a orquestra da hora mora aqui. */
  corpo: readonly number[];
  /** Medido: põe o passar uns 9 dB abaixo dos trechos fortes da música daquela hora. */
  nivel: number;
}
const FLAUTA = [1, 0.34, 0.13, 0.04];
const ARCO = [1, 0.5, 0.33, 0.2, 0.12, 0.07, 0.04];
const TACA = [1, 0.15, 0.08, 0.02];
const TIMBRES: Record<Exclude<Ambiente, 'silencio'>, Timbre> = {
  vespera: { ataque: 'harmonico', corpo: FLAUTA, nivel: 0.2 },
  crepusculo: { ataque: 'harpa', corpo: ARCO, nivel: 0.19 },
  noite: { ataque: 'caixinha', corpo: TACA, nivel: 0.21 },
  meianoite: { ataque: 'vidro', corpo: TACA, nivel: 0.145 },
  // Só harmônicos ímpares: oco, como quem sopra num osso.
  lobo: { ataque: 'sininho', corpo: [1, 0.04, 0.2, 0.02, 0.07], nivel: 0.145 },
  aurora: { ataque: 'harpa', corpo: ARCO, nivel: 0.2 },
  dia: { ataque: 'celesta', corpo: FLAUTA, nivel: 0.165 },
  suspense: { ataque: 'vidro', corpo: TACA, nivel: 0.16 },
  triunfo: { ataque: 'harpa', corpo: ARCO, nivel: 0.22 },
};
/** O clique fala mais alto que o passar; as cordas, igual. */
const NIVEL_DA_MAO = 2.3;
/** Volume da voz que sustenta, antes do nível da hora. */
const VOZ = 0.05;
const FAIXA_DAS_CORDAS = [57, 91] as const;

/** Mais perto que isto da próxima subdivisão, a nota espera por ela. Mais longe, responde já. */
const ENCOSTO = 0.06;
/** Depois disto a mesma estrela pode repetir a mesma nota. */
const ESQUECE = 2.5;
/** Estrelas a menos disto uma da outra são um glissando. */
const CORRIDA = 0.16;
const PORTAMENTO = 0.14;
/** A nota presa respira de novo a cada acorde, até cansar. */
const FOLEGOS = 6;
/** Segundos até um fôlego se apagar sozinho. */
const SEGURA = 12;
const PAUSA: Partial<Record<GestoDeEstrela, number>> = { passar: 0.035, tocar: 0.09, corda: 0.026, segredo: 6 };
/** Notas pinçadas que continuam soando depois do gesto. */
const CAUDAS = { computador: 14, movel: 8 };
/** O voo da câmera entre duas estrelas: o acorde anda do lado da estrela até o meio da tela. */
const VOO = 1.5;

interface Presa {
  nota: number;
  ataque: Voz | null;
  corpo: Voz;
  folego: AudioParam;
  h: Harmonia;
  desafina: AudioParam[];
  /** Quanto já escorregou desde a nota de origem, em cents. */
  cents: number;
  folegos: number;
  previsto: { em: number; nota: number } | null;
}
interface Mesa {
  entrada: GainNode;
  vozes: Set<Voz>;
  soltar(): void;
}

/** As estrelas do mapa como instrumento, afinadas no acorde do momento. */
export class Estrelas {
  private s = criarSorteio(Math.random() * 2 ** 32);
  private ultimo = new Map<GestoDeEstrela, number>();
  private antes = new Map<'passar' | 'corda', { nota: number; altura: number; em: number }>();
  private presa: Presa | null = null;
  private caudas: { voz: Voz; nota: number }[] = [];
  private mao: Mesa | null = null;
  private maoAnterior: number[] = [];
  private ondas = new Map<readonly number[], PeriodicWave>();
  private aquecida: Ambiente | null = null;
  private dedo: GainNode;
  private cordas: GainNode;

  constructor(private est: Estudio, private harmonia: () => Harmonia | null, private onde: () => Ambiente | null) {
    this.dedo = this.mesa(0.75);
    this.cordas = this.mesa(0.55);
  }

  /** Uma entrada ligada ao som seco e, em parte, à sala. */
  private mesa(sala: number): GainNode {
    const { ctx } = this.est;
    const entrada = new GainNode(ctx, { gain: 1, ...ESTEREO });
    entrada.connect(this.est.efeitosSecos);
    entrada.connect(new GainNode(ctx, { gain: sala })).connect(this.est.efeitosSala);
    return entrada;
  }
  private get timbre(): Timbre {
    const onde = this.onde();
    return TIMBRES[onde && onde !== 'silencio' ? onde : 'vespera'];
  }
  /** Pede com calma os sons da hora. Enquanto não chegam, a harpa e o vidro da reserva cobrem. */
  private aquecer() {
    const onde = this.onde();
    if (!onde || onde === this.aquecida) return;
    this.aquecida = onde;
    for (const g of [this.dedo, this.cordas]) g.gain.setTargetAtTime(this.timbre.nivel, this.est.ctx.currentTime, 0.05);
    const pedir = (inst: NomeInst, [de, ate]: readonly [number, number]) => {
      for (let n = de; n <= ate; n++) void this.est.acervo.pedir(receitaDaNota(inst, n).receita, URGENCIA.reserva, true);
    };
    pedir(this.timbre.ataque, FAIXA_DO_CEU);
    pedir('lira', FAIXA_DAS_CORDAS);
    pedir('harpa', [38, 60]);
  }

  tocar(gesto: GestoDeEstrela, o: OpcoesEstrela) {
    const t = this.est.ctx.currentTime;
    if (gesto === 'sair') return this.sair(t);
    const h = this.harmonia();
    if (!h || t - (this.ultimo.get(gesto) ?? -99) < (PAUSA[gesto] ?? 0)) return;
    this.ultimo.set(gesto, t);
    this.aquecer();
    this.est.usarSalaDeEfeitos();
    this.est.comoVisita(() => {
      if (gesto === 'passar') this.passar(h, o, t);
      else if (gesto === 'tocar') this.dedilhar(h, o, t);
      else if (gesto === 'corda') this.cruzar(h, o, t);
      else this.responder(h, t);
    });
  }

  /** A nota presa escorrega para o acorde novo, e o que ainda soa do antigo se recolhe. */
  aoMudarAcorde(h: Harmonia) {
    this.aquecer();
    const t = this.est.ctx.currentTime;
    const cs = classesDaEstrela(h.tonica, h.modo, h.acorde);
    for (const c of this.caudas) if (!cs.includes(classe(c.nota))) c.voz.calar(t, 0.7);
    const p = this.presa;
    if (!p) return;
    if (p.previsto && p.previsto.em <= t) {
      p.nota = p.previsto.nota;
      p.previsto = null;
    }
    this.desmarcar(p, t);
    this.escorregar(p, conduzirNota(p.nota, cs), t);
    this.prever(p, h);
  }

  // ---------- onde e quando ----------
  /** O instante do ataque e as notas que valem nele. */
  private encostar(h: Harmonia, t: number): { em: number; classes: number[]; h: Harmonia } {
    const g = h.grade;
    let em = t;
    let acorde = h.acorde;
    if (g && g.ate > t) {
      const batida = g.inicio + Math.ceil((t - g.inicio) / g.passo) * g.passo;
      if (batida - t < ENCOSTO) em = batida;
      if (em > g.ate - 0.02) acorde = g.depois;
    }
    // No acorde que vem, ainda não se sabe até quando ele dura.
    return { em, classes: classesDaEstrela(h.tonica, h.modo, acorde), h: acorde === h.acorde ? h : { ...h, acorde, grade: undefined } };
  }
  private escolher(quem: 'passar' | 'corda', classes: number[], faixa: readonly [number, number], altura: number, t: number): number {
    const antes = this.antes.get(quem);
    const nota = escolherNota(classes, faixa, altura, antes && t - antes.em < ESQUECE ? antes : null);
    this.antes.set(quem, { nota, altura, em: t });
    return nota;
  }

  // ---------- polifonia ----------
  private get teto() {
    return this.est.movel ? CAUDAS.movel : CAUDAS.computador;
  }
  /** Abre lugar para `n` notas entre as próprias caudas, da mais velha para a mais nova. */
  private lugar(n: number, t: number) {
    this.caudas = this.caudas.filter((c) => !c.voz.calada && c.voz.fim > t);
    while (this.caudas.length && this.caudas.length + n > this.teto) this.caudas.shift()!.voz.calar(t, 0.16);
  }
  /** O que não couber no acorde seguinte se apaga junto com este. */
  private morrerCom(h: Harmonia, voz: Voz, nota: number) {
    const g = h.grade;
    if (!g || voz.fim < g.ate || g.ate < this.est.ctx.currentTime || classesDaEstrela(h.tonica, h.modo, g.depois).includes(classe(nota))) return;
    voz.ganho.gain.setTargetAtTime(0, g.ate - 0.04, 0.14);
  }
  private pincar(inst: NomeInst, nota: number, destino: AudioNode, em: number, segundos: number, vel: number, lado = 0): Voz | null {
    return this.est.nota(inst, nota, destino, em, segundos, vel, lado) ?? this.est.nota('harpa', nota, destino, em, segundos, vel, lado);
  }

  // ---------- passar ----------
  private passar(h: Harmonia, o: OpcoesEstrela, t: number) {
    this.sair(t);
    const { em, classes } = this.encostar(h, t);
    // Em corrida as notas se somam: cada uma vem mais leve.
    const leve = t - (this.antes.get('passar')?.em ?? -9) < CORRIDA ? 0.7 : 1;
    const nota = this.escolher('passar', classes, FAIXA_DO_CEU, o.altura, t);
    const lado = (o.lado ?? 0) * 0.7;
    const T = this.timbre;
    this.lugar(1, t);
    const ataque = this.pincar(T.ataque, nota, this.dedo, em, 2.4, (0.42 + 0.16 * (o.forca ?? 0.5)) * leve, lado);
    if (ataque) this.caudas.push({ voz: ataque, nota });
    const canto = this.cantar(nota, em, VOZ * leve, 0.07, this.dedo, lado);
    this.presa = {
      nota, ataque, corpo: canto.voz, folego: canto.folego,
      desafina: [...canto.desafina, ...(ataque ? [ataque.fonte.detune] : [])], h, cents: 0, folegos: 1, previsto: null,
    };
    this.prever(this.presa, h);
  }

  /** A voz que sustenta: dois tons quase iguais, para respirar, e um vibrato que só chega depois. */
  private cantar(nota: number, em: number, vel: number, ataque: number, destino: AudioNode, lado: number, dura = SEGURA) {
    const { ctx } = this.est;
    const { corpo } = this.timbre;
    let onda = this.ondas.get(corpo);
    if (!onda) this.ondas.set(corpo, (onda = new PeriodicWave(ctx, { imag: [0, ...corpo], real: new Array<number>(corpo.length + 1).fill(0) })));
    const folego = new GainNode(ctx, { gain: 0 });
    const ganho = new GainNode(ctx, { gain: 1 });
    const pan = new StereoPannerNode(ctx, { pan: Math.max(-1, Math.min(1, lado)), ...ESTEREO });
    const vib = new OscillatorNode(ctx, { frequency: 4.6 + this.s() * 0.8 });
    const prof = new GainNode(ctx, { gain: 0 });
    prof.gain.setValueAtTime(0, em + 0.45);
    prof.gain.linearRampToValueAtTime(8, em + 1.8);
    vib.connect(prof);
    const tons = [-1, 1].map((d) => {
      const tom = new OscillatorNode(ctx, { frequency: hz(nota) * 2 ** ((d * 2.5) / 1200), periodicWave: onda });
      prof.connect(tom.detune);
      tom.connect(folego);
      tom.start(em);
      return tom;
    }) as [OscillatorNode, OscillatorNode];
    vib.start(em);
    folego.gain.setTargetAtTime(vel, em, ataque);
    folego.gain.setTargetAtTime(0, em + ataque * 5 + 0.3, dura / 6);
    folego.connect(ganho).connect(pan).connect(destino);
    const voz = this.est.registrar(tons[0], ganho, em + dura, true, () => {
      tons[1].stop();
      vib.stop();
      for (const n of [tons[1], vib, prof, folego, ganho, pan]) n.disconnect();
    });
    tons[0].stop(voz.fim);
    return { voz, folego: folego.gain, desafina: tons.map((x) => x.detune) };
  }

  /** Marca já, no relógio do áudio, o escorregão para o acorde que vem. */
  private prever(p: Presa, h: Harmonia) {
    p.h = h;
    const g = h.grade;
    const t = this.est.ctx.currentTime;
    if (!g || g.ate < t + 0.01) return;
    const nota = conduzirNota(p.nota, classesDaEstrela(h.tonica, h.modo, g.depois));
    p.previsto = { em: g.ate, nota };
    this.escorregar(p, nota, g.ate, false);
  }
  private desmarcar(p: Presa, t: number) {
    if (!p.previsto || p.previsto.em < t) return;
    for (const d of p.desafina) d.cancelScheduledValues(t);
    p.cents += (p.nota - p.previsto.nota) * 100;
    p.previsto = null;
  }
  private escorregar(p: Presa, nota: number, em: number, agora = true) {
    const de = p.cents;
    p.cents += (nota - p.nota) * 100;
    if (agora) p.nota = nota;
    else if (p.folegos < FOLEGOS) {
      // Cada acorde novo é um arco novo, um pouco mais leve.
      const vel = VOZ * 0.82 ** p.folegos++;
      p.folego.setTargetAtTime(vel, em, 0.16);
      p.folego.setTargetAtTime(0, em + 1, SEGURA / 6);
      p.corpo.fim = em + SEGURA;
      p.corpo.fonte.stop(p.corpo.fim);
    }
    if (p.cents === de) return;
    for (const d of p.desafina) {
      d.setValueAtTime(de, em);
      d.linearRampToValueAtTime(p.cents, em + PORTAMENTO);
    }
  }
  private sair(t: number) {
    const p = this.presa;
    if (!p) return;
    this.presa = null;
    this.desmarcar(p, t);
    p.corpo.calar(t, 0.55);
    if (p.ataque) this.morrerCom(p.h, p.ataque, p.nota);
  }

  // ---------- corda ----------
  private cruzar(h: Harmonia, o: OpcoesEstrela, t: number) {
    this.lugar(1, t);
    const nota = this.escolher('corda', classesDaEstrela(h.tonica, h.modo, h.acorde), FAIXA_DAS_CORDAS, o.altura, t);
    const voz = this.pincar('lira', nota, this.cordas, t, 1.1, 0.16 + 0.34 * (o.forca ?? 0.5), (o.lado ?? 0) * 0.8);
    if (!voz) return;
    this.caudas.push({ voz, nota });
    this.morrerCom(h, voz, nota);
  }

  // ---------- tocar ----------
  private abafar(t: number) {
    const m = this.mao;
    if (!m) return;
    this.mao = null;
    for (const v of m.vozes) v.calar(t, 0.3);
  }
  private novaMao(lado: number, t: number): Mesa {
    const { ctx } = this.est;
    const pan = new StereoPannerNode(ctx, { pan: lado, ...ESTEREO });
    pan.pan.setValueAtTime(lado, t);
    pan.pan.linearRampToValueAtTime(0, t + VOO);
    const entrada = new GainNode(ctx, { gain: this.timbre.nivel * NIVEL_DA_MAO, ...ESTEREO });
    const sala = new GainNode(ctx, { gain: 0.7 });
    entrada.connect(pan).connect(this.est.efeitosSecos);
    pan.connect(sala).connect(this.est.efeitosSala);
    return (this.mao = { entrada, vozes: new Set(), soltar: () => [entrada, pan, sala].forEach((n) => n.disconnect()) });
  }
  private naMao(m: Mesa, v: Voz | null, nota: number, h: Harmonia) {
    if (!v) return;
    this.morrerCom(h, v, nota);
    m.vozes.add(v);
    v.fonte.addEventListener('ended', () => {
      m.vozes.delete(v);
      if (!m.vozes.size) m.soltar();
    });
  }

  /** O acorde inteiro, rolado de baixo para cima até a estrela. A cauda atravessa o céu com a câmera. */
  private dedilhar(h: Harmonia, o: OpcoesEstrela, t: number) {
    this.sair(t);
    this.abafar(t);
    this.lugar(this.teto - 2, t);
    const { em, classes, h: agora } = this.encostar(h, t);
    const topo = escolherNota(classes, FAIXA_DO_CEU, o.altura);
    const { notas } = abrirMao(agora, topo, this.s, this.maoAnterior);
    this.maoAnterior = notas;
    this.antes.set('passar', { nota: topo, altura: o.altura, em: t });
    const T = this.timbre;
    const m = this.novaMao((o.lado ?? 0) * 0.7, t);
    const passo = this.s.entre(0.042, 0.056);
    let quando = em;
    notas.forEach((n, i) => {
      const ultima = i === notas.length - 1;
      const vel = ultima ? 0.62 : 0.4 + 0.1 * (i / notas.length) + this.s.sino() * 0.03;
      this.naMao(m, ultima ? this.pincar(T.ataque, n, m.entrada, quando, 3.4, vel) : this.est.nota('harpa', n, m.entrada, quando, 2.6, vel), n, agora);
      // A mão freia um pouco ao chegar em cima.
      if (!ultima) quando += passo * (1 + i * 0.07);
    });
    // Depois do toque a nota cresce, enquanto a câmera recua e atravessa.
    this.naMao(m, this.cantar(topo, quando + 0.05, VOZ * 0.8, 0.3, m.entrada, 0, 6).voz, topo, agora);
    // Poeira: três notas altas que chegam com o mergulho.
    const alto = Math.min(98, topo + 12);
    [0.52, 0.76, 1].forEach((f, i) => {
      const n = escolherNota(classes, [alto - 12, alto], i === 2 ? 1 : 0.35 + 0.3 * i);
      this.naMao(m, this.est.nota('vidro', n, m.entrada, em + VOO * f, 1.6, 0.13 + 0.05 * i, (i - 1) * -0.4), n, agora);
    });
  }

  // ---------- segredo ----------
  /** O motivo do prêmio em vidro, em aberto. A música abaixa a cabeça para ouvir. */
  private responder(h: Harmonia, t: number) {
    this.sair(t);
    this.abafar(t);
    this.lugar(this.teto, t);
    this.est.recuar(0.42, RESPOSTA_DURA, 3);
    const m = this.novaMao(-0.5, t);
    const notas = notasDaResposta(h);
    notas.forEach((n, i) => {
      const em = t + RESPOSTA[i]!;
      const ultima = i === notas.length - 1;
      this.naMao(m, this.est.nota('vidro', n, m.entrada, em, ultima ? 4 : 2.2, 0.62 + 0.06 * i), n, h);
      this.naMao(m, this.est.nota('harpa', n - 12, m.entrada, em + 0.012, 2, 0.4), n, h);
      if (ultima) this.naMao(m, this.cantar(n, em, VOZ, 0.4, m.entrada, 0, 6).voz, n, h);
    });
  }
}
