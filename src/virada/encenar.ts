import { ceu, medidas, paraTela, type QuadroCeu, type Regencia, REPOUSO } from '@/ceu/contrato';
import { ESTRELAS } from '@/dados/constelacao';
import { folego } from '@/ui/folego';
import { type Ato, largarPinceis, lerpar, passo, type PalcoDoAto } from './ato';
import { ATOS } from './atos';
import { desenharContagem } from './contagem';
import { enquadrar, medirTela } from './enquadre';
import { criarMedidor } from './medidor';
import type { Roteiro } from './roteiro';

export interface OpcoesDaCena {
  /** Segundos desde a troca de fase; negativo antes. É só daqui que a cena tira o tempo. */
  relogio: () => number;
  lugares: ReadonlySet<number>;
  /** Desenha os números do prelúdio. */
  contagem?: boolean;
  /** Menos movimento: a hora se dissolve na outra e o ato aparece já no quadro final, parado. */
  quieto?: boolean;
  /** De 0 a 1, enquanto a camada se desfaz: o céu volta ao repouso no mesmo compasso, sem tranco. */
  desfeito?: () => number;
  /** Um ato que falha solta o céu e avisa uma vez. */
  aoFalhar?: (erro: unknown) => void;
}

/** Quanto a cor da hora leva para virar a outra no canvas, e o passo da passagem, para os pincéis tingidos não se refazerem a cada quadro. */
const PASSAGEM = 1600;
const PASSO_DA_COR = 200;
/** O menor tempo entre dois desenhos, em ms: o mesmo passo do motor do céu. Numa tela de 120 Hz, o celular pagaria tudo em dobro. */
const CADENCIA = 10.5;
/** Quanto depois do fim, em segundos, já não há nada em movimento no canvas. */
const ASSENTA = 1;
/** Quanto se espera para largar os pincéis, em ms: quem vê duas viradas seguidas não os refaz. */
const DESPEDIDA = 5000;
let despedida: ReturnType<typeof setTimeout> | undefined;

/** Liga um ato à tela e ao céu, quadro a quadro. Devolve como parar; ao parar, o céu volta ao repouso. */
export function encenar(tela: HTMLCanvasElement, r: Roteiro, op: OpcoesDaCena): () => void {
  const g = tela.getContext('2d');
  if (!g) {
    op.aoFalhar?.(new Error('Sem canvas 2D.'));
    return () => {};
  }
  clearTimeout(despedida);
  const ato: Ato = ATOS[r.ato](r);
  const fonte = getComputedStyle(document.documentElement).getPropertyValue('--fonte-titulo').trim() || 'serif';
  const tinta = passarCores();
  let parado = false, assentou = false;
  const estrela = (n: number) => paraTela(q.camera, q.viewport, ESTRELAS[n]!);
  // O mesmo objeto a cada quadro: num celular, o que se aloca aqui vira engasgo.
  const palco: PalcoDoAto = { g, largura: 0, altura: 0, leve: false, cores: tinta.cores, estrela, escala: 1, lugares: op.lugares, miolo: { x: 0, y: 0, l: 0, a: 0 } };
  const medidor = criarMedidor();
  let q: QuadroCeu;
  let ultimo = -Infinity;

  const desenhar = (quadro: QuadroCeu) => {
    q = quadro;
    const t = op.relogio();
    const { largura, altura } = q.viewport;
    const { dpr, leve } = medidor.andar(q.agora - ultimo, devicePixelRatio || 1, folego(), medidas.nivel);
    ultimo = q.agora;
    const [l, a] = [Math.round(largura * dpr), Math.round(altura * dpr)];
    const mudouDeTamanho = tela.width !== l || tela.height !== a;
    const reler = tinta.andar(q.agora);
    medirTela(largura, altura, dpr);
    if (op.quieto) tela.style.opacity = String(t < 0 ? 1 : passo(t, 0.9, 2.6));
    else reger(t, op.desfeito?.() ?? 0);
    // Parado, só redesenha quando algo mudou de fato.
    const parada = t > (op.quieto ? 1 : r.fim + ASSENTA);
    if (parada && assentou && !mudouDeTamanho && !reler && !q.mudou) return;
    assentou = parada;
    if (mudouDeTamanho) [tela.width, tela.height] = [l, a];
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.clearRect(0, 0, l, a);
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    palco.largura = largura;
    palco.altura = altura;
    palco.leve = leve;
    palco.cores = tinta.cores;
    palco.escala = q.escala;
    palco.miolo = enquadrar(largura, altura).legenda;
    limpar();
    if (!op.quieto) ato.desenhar(t, palco);
    else if (t >= 0.9) ato.desenhar(r.botao, palco);
    if (!op.contagem) return;
    limpar();
    desenharContagem(t, palco, { preludio: r.preludio, batida: r.batida, quieto: !!op.quieto, fonte, dpr });
  };
  const limpar = () => {
    g.globalAlpha = 1;
    g.globalCompositeOperation = 'source-over';
  };
  const reger = (t: number, desfeito: number) => {
    const { modo, x, y, ms } = ato.virar;
    const quanto = passo(t, 0, ms / 1000);
    const regencia: Partial<Regencia> = { ...ato.reger(t), vira: t < 0 ? null : { para: r.hora, modo, x, y, quanto: lerpar(quanto, 1, desfeito) } };
    ceu.reger(desfeito ? acalmar(regencia, desfeito) : regencia);
  };
  const parar = () => {
    if (parado) return;
    parado = true;
    // O primeiro quadro roda dentro da própria assinatura, quando `soltar` ainda não existe.
    queueMicrotask(() => soltar());
    ceu.reger(null);
    medirTela(0, 0, 1);
    tela.style.opacity = '';
    // Sem tamanho, a tela devolve a memória na hora, sem esperar o coletor.
    tela.width = tela.height = 0;
    despedida = setTimeout(largarPinceis, DESPEDIDA);
  };
  const soltar = ceu.aoQuadro((quadro) => {
    if (parado || (quadro.dt && quadro.agora - ultimo < CADENCIA)) return;
    try {
      desenhar(quadro);
    } catch (erro) {
      parar();
      op.aoFalhar?.(erro);
    }
  });
  return parar;
}

/** Leva a regência ao repouso. A volta do céu procura o lado mais curto: ninguém vê as estrelas rebobinarem. */
function acalmar(r: Partial<Regencia>, k: number): Partial<Regencia> {
  const resto = 1 - k;
  const saida: Partial<Regencia> = { ...r };
  for (const c of ['rastro', 'astrolabio', 'anel', 'casas', 'sombra', 'clarao', 'feixes', 'desce', 'tamanho'] as const) saida[c] = lerpar(r[c] ?? REPOUSO[c], REPOUSO[c], k);
  const volta = r.volta ?? 0;
  saida.volta = (volta - Math.round(volta / (Math.PI * 2)) * Math.PI * 2) * resto;
  saida.ondas = (r.ondas ?? REPOUSO.ondas).map((o) => ({ ...o, forca: o.forca * resto }));
  return saida;
}

/**
 * As cores da hora para o canvas. No CSS elas trocam de uma vez durante a virada (veja `data-virada` em tokens.css):
 * passar aos poucos obrigava o navegador a recalcular o estilo da página inteira em cada quadro, por mais de dois segundos,
 * bem no golpe do zero. Aqui a passagem custa quatro contas.
 */
function passarCores() {
  const raiz = document.documentElement;
  let hora = raiz.dataset.hora, de = lerCores(), para = de, desde = -Infinity, ultimo = 0;
  const tinta = {
    cores: de,
    /** Diz se a cor mudou neste quadro. */
    andar(agora: number) {
      if (raiz.dataset.hora !== hora) [hora, de, para, desde, ultimo] = [raiz.dataset.hora, tinta.cores, lerCores(), agora, agora];
      else if (tinta.cores === para || agora - ultimo < PASSO_DA_COR) return false;
      ultimo = agora;
      const k = passo(agora, desde, desde + PASSAGEM);
      tinta.cores = k >= 1 ? para : { luz: misturar(de.luz, para.luz, k), metal: misturar(de.metal, para.metal, k), texto: misturar(de.texto, para.texto, k), fundo: misturar(de.fundo, para.fundo, k) };
      return true;
    },
  };
  return tinta;
}
const canais = (cor: string) => cor.startsWith('#') ? [1, 3, 5].map((i) => parseInt(cor.slice(i, i + 2), 16)) : (cor.match(/[\d.]+/g) ?? []).slice(0, 3).map(Number);
function misturar(a: string, b: string, k: number): string {
  const x = canais(a), y = canais(b);
  return `rgb(${x.map((v, i) => Math.round(lerpar(v, y[i]!, k))).join(', ')})`;
}

function lerCores(): PalcoDoAto['cores'] {
  const c = getComputedStyle(document.documentElement);
  const v = (n: string) => c.getPropertyValue(n).trim();
  return { luz: v('--luz'), metal: v('--metal'), texto: v('--texto'), fundo: v('--fundo') };
}
