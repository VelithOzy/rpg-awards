import { criarSorteio } from '../musica/sorteio';
import type { Receita } from '../sintese/oficina';
import { ESTEREO } from '../motor/estudio';
import { amostraDaNota, criarOndas, type Fim, ORQUESTRA, type Palco, soar } from './orquestra';
import type { Corte, Nota, Peca, Ruido } from './pauta';

/** Uma parte da peça já gravada. Várias soam somadas, cada uma no seu lugar. */
export interface Parte {
  buffer: AudioBuffer;
  /** Segundo da peça em que o buffer começa. */
  em: number;
}
export interface OpcoesDaGravacao {
  taxa: number;
  movel: boolean;
  /** Quem fabrica as amostras: o acervo, pelos Workers. */
  pedir: (r: Receita) => Promise<AudioBuffer>;
  /** Só estes naipes, para medir cada um. */
  so?: readonly string[];
}

/** Silêncio antes da primeira nota: ninguém nasce em cima do começo do buffer. */
const MARGEM = 0.06;
/** De quanto em quanto tempo, em segundos da peça, a gravação para e troca as partituras nas estantes. */
const PAGINA = 0.5;
/** Quanto a cauda de uma parte ainda soa por baixo da seguinte. */
const CAUDA = 5;
const PUXADA = 2.4;
const AR: Receita = { feitio: 'foley', nome: 'vento', variante: 0 };

/** A puxada é escrita pelo fim: `em` é onde ela estoura. */
const inicioDoRuido = (n: Ruido) => n.em - (n.som === 'puxada' ? PUXADA / (n.ritmo ?? 1) : 0);
const receitaDoRuido = (n: Ruido): Receita => ({ feitio: 'foley', nome: n.som, variante: n.variante ?? 0 });

interface Folha {
  notas: Nota[];
  ruidos: Ruido[];
  corte?: Corte;
  /** Onde ela se cala de todo. */
  ate: number;
}
/**
 * Divide a peça onde ela respira: nos cortes e na entrada do motivo. As folhas são gravadas ao mesmo tempo,
 * uma em cada linha de processamento, e a primeira já pode tocar enquanto a última ainda está sendo escrita.
 */
function dividir(peca: Peca, notas: Nota[], ruidos: Ruido[]): Folha[] {
  const cortes = [...peca.cortes].sort((a, b) => a.em - b.em);
  const limites: { em: number; corte?: Corte }[] = cortes.map((corte) => ({ em: corte.em, corte }));
  if (cortes.length === 1) limites.push({ em: peca.r.titulo });
  const folhaDe = (em: number, atravessa?: boolean) => {
    const i = limites.findIndex((l) => em < l.em - 0.02);
    return Math.min(limites.length, (i < 0 ? limites.length : i) + (atravessa ? 1 : 0));
  };
  return Array.from({ length: limites.length + 1 }, (_, i): Folha => {
    const l = limites[i];
    return {
      notas: notas.filter((n) => folhaDe(n.em, n.atravessa) === i), ruidos: ruidos.filter((n) => folhaDe(n.em, n.atravessa) === i), corte: l?.corte,
      ate: l ? (l.corte ? l.em + l.corte.queda + (l.corte.sobra ? 2 : 0) : Math.min(peca.r.fim, l.em + CAUDA)) : peca.r.fim,
    };
  }).filter((f) => f.notas.length + f.ruidos.length > 0);
}

/** Toca a peça fora da tela, mais depressa que o tempo. Cada parte resolve quando fica pronta. */
export function gravar(peca: Peca, o: OpcoesDaGravacao): Promise<Parte>[] {
  const ouvir = (nome: string) => !o.so || o.so.includes(nome);
  const notas = peca.notas.filter((n) => ouvir(n.voz) && !(o.movel && n.dobra));
  const pedidos = new Map<string, Promise<AudioBuffer>>();
  const pedir = (x: Receita) => {
    const k = JSON.stringify(x);
    let p = pedidos.get(k);
    if (!p) pedidos.set(k, (p = o.pedir(x)));
    return p;
  };
  let anterior: Promise<unknown> = Promise.resolve();
  return dividir(peca, notas, peca.ruidos.filter((n) => ouvir(n.som))).map((f, i) => {
    // No celular vai uma de cada vez, pela ordem em que vão tocar: três juntas tirariam o fôlego da música que está no ar.
    const vez = o.movel ? anterior : Promise.resolve();
    const parte = vez.then(() => gravarFolha(peca, f, i, o, pedir));
    anterior = parte.catch(() => {});
    return parte;
  });
}

async function gravarFolha(peca: Peca, folha: Folha, indice: number, o: OpcoesDaGravacao, pedir: (r: Receita) => Promise<AudioBuffer>): Promise<Parte> {
  const { notas, ruidos, corte } = folha;
  const sala = pedir({ feitio: 'sala', segundos: o.movel ? 2.8 : peca.sala, escuro: 8000 });
  const ar = notas.some((n) => n.voz === 'violoncelo' || n.voz === 'uivo') ? pedir(AR) : null;
  const daNota = await Promise.all(notas.map((n) => {
    const a = amostraDaNota(n.voz, n.n);
    return a && pedir(a.receita).then((buffer) => ({ buffer, cents: a.cents }));
  }));
  const doRuido = await Promise.all(ruidos.map((n) => pedir(receitaDoRuido(n))));

  const inicio = Math.min(...notas.map((n) => n.em), ...ruidos.map(inicioDoRuido)) - MARGEM;
  const total = folha.ate + 0.25 - inicio;
  const ctx = new OfflineAudioContext(2, Math.ceil(total * o.taxa), o.taxa);
  const relogio = (em: number) => em - inicio;
  const acaso = criarSorteio(4242 + indice);

  // Mesa: tudo soma, ganha um ar de agudos e passa por uma fita que só arredonda o topo dos golpes.
  const mesa = new GainNode(ctx, { gain: peca.nivel });
  const chao = new BiquadFilterNode(ctx, { type: 'highpass', frequency: 24, Q: 0.5 });
  const brilho = new BiquadFilterNode(ctx, { type: 'highshelf', frequency: 3600, gain: 2.5 });
  const fita = new WaveShaperNode(ctx, { curve: JOELHO });
  const porta = new GainNode(ctx, { gain: 1 });
  mesa.connect(chao).connect(brilho).connect(fita).connect(porta).connect(ctx.destination);
  porta.gain.setValueAtTime(1, relogio(folha.ate - (corte ? 0.4 : 1.6)));
  porta.gain.linearRampToValueAtTime(0, relogio(folha.ate + 0.2));

  const seco = new GainNode(ctx);
  const envio = new GainNode(ctx);
  const volta = new GainNode(ctx);
  seco.connect(mesa);
  envio.connect(new ConvolverNode(ctx, { disableNormalization: true, buffer: await sala })).connect(volta).connect(mesa);
  if (corte) {
    for (const [g, resto] of [[seco.gain, 0], [volta.gain, corte.sobra]] as const) {
      g.setValueAtTime(1, relogio(corte.em));
      g.linearRampToValueAtTime(resto, relogio(corte.em + corte.queda));
    }
  }
  const canais = new Map<string, AudioNode>();
  const canal = (chave: string, ganho: number, molhado: number, lado: number) => {
    const ja = canais.get(chave);
    if (ja) return ja;
    const entrada = new GainNode(ctx, { gain: ganho });
    const ponta = lado ? entrada.connect(new StereoPannerNode(ctx, { pan: lado, ...ESTEREO })) : entrada;
    ponta.connect(seco);
    ponta.connect(new GainNode(ctx, { gain: molhado })).connect(envio);
    canais.set(chave, entrada);
    return entrada;
  };
  const vibratos = [4.9, 5.3, 5.8].map((frequency) => {
    const v = new OscillatorNode(ctx, { frequency });
    v.start();
    return v;
  });
  const palco: Palco = { ctx, ondas: criarOndas(ctx), ar: ar && (await ar), vibratos, acaso, movel: o.movel };

  const tocarNota = (n: Nota, i: number): Fim | null => {
    const t = ORQUESTRA[n.voz];
    const a = daNota[i];
    const longe = n.longe ?? 0;
    const destino = canal(`${n.voz}:${longe}`, t.ganho * (1 - longe * 0.45), t.sala * (1 + longe * 3), t.lado * (1 - longe));
    return soar(palco, n, relogio(n.em), a?.buffer ?? null, a?.cents ?? 0, destino);
  };
  const tocarRuido = (n: Ruido, i: number): Fim => {
    const buffer = doRuido[i]!;
    const ritmo = n.ritmo ?? 1;
    const quando = relogio(inicioDoRuido(n));
    const fonte = new AudioBufferSourceNode(ctx, { buffer, playbackRate: ritmo });
    const filtro = new BiquadFilterNode(ctx, { type: 'lowpass', frequency: n.corte ?? 9000, Q: 0.3 });
    const ganho = new GainNode(ctx, { gain: n.v });
    if (n.dur) {
      ganho.gain.setValueAtTime(n.v, quando + n.dur * 0.7);
      ganho.gain.linearRampToValueAtTime(0, quando + n.dur);
    }
    const no = new StereoPannerNode(ctx, { pan: n.lado ?? 0, ...ESTEREO });
    fonte.connect(filtro).connect(ganho).connect(no).connect(canal(`ruido:${n.sala ?? 0.3}`, 1, n.sala ?? 0.3, 0));
    fonte.start(quando);
    if (n.dur) fonte.stop(quando + n.dur);
    return { no, em: quando + (n.dur ?? buffer.duration / ritmo) };
  };
  const fila = [
    ...notas.map((n, i) => ({ em: relogio(n.em), tocar: () => tocarNota(n, i) })),
    ...ruidos.map((n, i) => ({ em: relogio(inicioDoRuido(n)), tocar: () => tocarRuido(n, i) })),
  ].sort((a, b) => a.em - b.em);

  // Centenas de notas ligadas do começo ao fim custam mais que o tempo real, porque cada nó é visitado a cada instante, soando ou não.
  // A gravação para de página em página: liga quem vai entrar e desliga quem já se calou.
  let vez = 0;
  let soando: Fim[] = [];
  const virarPagina = (ate: number) => {
    for (; vez < fila.length && fila[vez]!.em < ate; vez++) {
      const f = fila[vez]!.tocar();
      if (f) soando.push(f);
    }
    soando = soando.filter((f) => {
      if (f.em > ate - 2 * PAGINA) return true;
      f.no.disconnect();
      return false;
    });
  };
  if ('suspend' in ctx) {
    virarPagina(2 * PAGINA);
    for (let t = PAGINA; t < total - PAGINA; t += PAGINA) {
      void ctx.suspend(t).then(() => {
        virarPagina(t + 2 * PAGINA);
        return ctx.resume();
      });
    }
  } else {
    // O Firefox não para no meio: tudo ligado de uma vez, mais lento e igual.
    for (const f of fila) f.tocar();
  }
  return { buffer: await ctx.startRendering(), em: inicio };
}

/** Reta até 0,55; daí em diante arredonda sem nunca passar de 0,87. */
const JOELHO = Float32Array.from({ length: 4097 }, (_, i) => {
  const x = i / 2048 - 1;
  const a = Math.abs(x);
  return a < 0.55 ? x : Math.sign(x) * (0.55 + 0.32 * Math.tanh((a - 0.55) / 0.32));
});
