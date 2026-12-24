import './virada.css';
import { motion, useIsPresent } from 'motion/react';
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { agora } from '@/casca/prazo';
import { ceu, useCeu } from '@/ceu/contrato';
import { useArcanos } from '@/nucleo/dados';
import { som, useSom } from '@/som';
import { Botao, Icone, useMovimentoReduzido } from '@/ui';
import { encenar } from './encenar';
import { enquadrar, type Posse, tomarOCeu } from './enquadre';
import { type Cena, relogioDaCena, useCena } from './estado';
import { cantar, FALAS, tituloDe } from './falas';
import type { Roteiro } from './roteiro';

export interface PropsDaVirada {
  cena: Cena;
  /** A fase do evento já é a nova: até o zero, quem segura a hora antiga no céu é a virada. */
  jaTrocou: boolean;
  /** Entra no lugar do texto e segura a tela até a pessoa fechar. */
  perda: string | null;
  /** O que o botão diz. */
  acao: string;
  /** Segundo botão, quando a cena espera resposta. */
  recusa: string | null;
  /** Não se desfaz sozinha. */
  espera: boolean;
  /** `aceitou`: foi o botão principal. */
  aoFechar: (aceitou: boolean) => void;
  aoTestemunhar: () => void;
  /** Hora calma para trocar a sala por trás. */
  aoPousar: () => void;
  aoFalhar: (erro: unknown) => void;
}

/** Quanto se espera pela música antes de começar sem ela. */
const PACIENCIA = 2600;
/** A chegada mostra um instante a hora que a pessoa deixou. */
const RESPIRO = 700;
/** O relógio do site se acerta com o servidor no meio do caminho; abaixo disto ninguém percebe. */
const DERIVA = 60;
/** Tempo de ler, mesmo que a peça acabe antes. */
const LEITURA = 7;
/** Quanto depois de abrir se arma a legenda, em ms: passada a cortina e longe do zero. */
const ARMAR = 1500;
/** Segundos em que a camada se desfaz no mapa. */
const SAIDA = 1.2;

type Momento = 'preludio' | 'ato' | 'titulo' | 'texto' | 'botao' | 'calma' | 'fim';
const MOMENTOS: [Momento, (r: Roteiro) => number][] = [
  ['ato', () => 0], ['titulo', (r) => r.titulo - 0.05], ['texto', (r) => r.texto], ['botao', (r) => r.botao], ['calma', (r) => r.fim], ['fim', (r) => Math.max(r.fim, r.texto + LEITURA)],
];

export function Virada(p: PropsDaVirada) {
  const { cena, jaTrocou, perda, espera } = p;
  const r = cena.roteiro;
  const quieto = useMovimentoReduzido();
  const arcanos = useArcanos();
  const caixa = useRef<HTMLDivElement>(null);
  const tela = useRef<HTMLCanvasElement>(null);
  const principal = useRef<HTMLButtonElement>(null);
  const vivo = useRef(p);
  vivo.current = p;

  const zero = useZero(cena);
  const pronto = zero !== null;
  const t = () => (zero === null ? -Infinity : (performance.now() - zero) / 1000);
  const relogio = useRef(t);
  relogio.current = t;
  const momento = useMomento(r, zero);
  const [enquadre, setEnquadre] = useState(enquadrar);
  // O texto muda de tamanho (a frase de perda é longa, o celular é estreito) e o título cede o que ele precisar.
  const [pe, setPe] = useState(0);
  const medirPe = useCallback((no: HTMLDivElement | null) => {
    if (!no) return;
    const medir = () => setPe(no.offsetHeight);
    medir();
    const olho = new ResizeObserver(medir);
    olho.observe(no);
    return () => olho.disconnect();
  }, []);
  // Montar o título no meio do ato travava o celular por um terço de segundo: ele fica armado e trancado desde o prelúdio.
  const [armada, setArmada] = useState(false);
  useEffect(() => {
    const espera = setTimeout(() => setArmada(true), ARMAR);
    return () => clearTimeout(espera);
  }, []);
  const [viu, setViu] = useState(false);
  /** Quando a camada começou a se desfazer, em `performance.now()`. */
  const saindo = useRef<number | null>(null);

  // ---------- o céu é dela ----------
  const posse = useRef<Posse | null>(null);
  /** Interrompida, ensaiada ou vista por quem tem um texto aberto, a sala volta como estava. */
  const soltar = () => posse.current?.soltar(t() < 0 || cena.modo === 'ensaio' || !!cena.ficar);
  const largar = useRef(soltar);
  largar.current = soltar;
  useLayoutEffect(() => {
    relogioDaCena.t = () => relogio.current();
    posse.current = tomarOCeu();
    return () => {
      largar.current();
      delete document.documentElement.dataset.virada;
    };
  }, [cena.id]);
  // Funda, a sala nem se calcula. No pouso ela troca ainda trancada, e só sobe quando o desenho para: é a conta mais cara de todas.
  const calma = momento === 'calma' || momento === 'fim', pousou = momento === 'botao' || calma;
  useLayoutEffect(() => void (document.documentElement.dataset.virada = calma ? '' : 'funda'), [cena.id, calma]);
  const antes = momento === 'preludio';
  useLayoutEffect(() => {
    posse.current?.hora(cena.modo === 'ensaio' ? (antes ? r.horaDe : r.hora) : antes && jaTrocou ? r.horaDe : null);
  }, [cena.id, cena.modo, r, antes, jaTrocou]);

  // ---------- o ato ----------
  useEffect(() => {
    if (!pronto) return;
    const lugares = new Set(arcanos.map((a) => a.lugar));
    return encenar(tela.current!, r, {
      relogio: () => relogio.current(), lugares, contagem: true, quieto,
      desfeito: () => (saindo.current === null ? 0 : Math.min(1, (performance.now() - saindo.current) / (SAIDA * 900))),
      aoFalhar: (erro) => vivo.current.aoFalhar(erro),
    });
  }, [pronto, r, quieto, arcanos]);

  // ---------- a música ----------
  const calar = useMusica(r, zero, saindo);

  // ---------- as passagens ----------
  useEffect(() => {
    const el = caixa.current!;
    const girar = () => setEnquadre(enquadrar());
    addEventListener('resize', girar);
    // Sem foco dentro dela, o Tab procuraria a sala apagada.
    if (!el.contains(document.activeElement)) el.focus({ preventScroll: true });
    return () => removeEventListener('resize', girar);
  }, []);
  const { ativo } = useSom();
  // O convite do som some ao ser tocado, e o foco cairia fora da camada.
  useEffect(() => {
    if (ativo && (!document.activeElement || document.activeElement === document.body)) caixa.current?.focus({ preventScroll: true });
  }, [ativo]);
  useEffect(() => {
    if (momento === 'ato' && relogio.current() < 1.5 && guarda && document.visibilityState !== 'hidden') {
      setViu(true);
      vivo.current.aoTestemunhar();
    }
    if (momento === 'botao') principal.current?.focus({ preventScroll: true });
    if (pousou) vivo.current.aoPousar();
  }, [momento, pousou, cena.id]);
  // `espera` pode cair depois do fim: aí ninguém fica preso.
  useEffect(() => {
    if (momento === 'fim' && !espera) fechar.current(false);
  }, [espera, momento]);

  const falou = momento !== 'preludio' && momento !== 'ato';
  /** Com uma perda a contar, pular leva a ela; só o segundo gesto fecha. */
  const [contou, setContou] = useState(false);
  const mostraPe = momento === 'texto' || pousou || contou;
  const soa = falou || contou;
  // O mestre desfazendo uma fase não é virada que se guarde. Até o título soar o selo já ocupa o lugar, para ele nascer do tamanho certo.
  const guarda = cena.aoVivo && r.ato !== 'voltar';
  const sair = () => {
    if (saindo.current !== null) return false;
    saindo.current = performance.now();
    calar();
    soltar();
    return true;
  };
  const fechar = useRef((_aceitou: boolean) => {});
  fechar.current = (aceitou) => {
    if (perda && !mostraPe && t() >= 0) return setContou(true);
    if (sair()) p.aoFechar(aceitou);
  };
  // Fechada por fora: a agenda mudou, ou outra fase tomou o lugar desta.
  const presente = useIsPresent();
  useLayoutEffect(() => {
    if (presente) return;
    sair();
    const outra = useCena.getState().cena;
    if (!outra || outra.id === cena.id) return;
    // A que vem começa na hora de onde parte: sem isto o céu e a música iriam à hora nova e voltariam enquanto esta se desfaz.
    const { horaForcada } = useCeu.getState();
    ceu.ajustar({ horaForcada: outra.roteiro.horaDe });
    return () => ceu.ajustar({ horaForcada });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [presente]);
  useEffect(() => {
    if (contou) principal.current?.focus({ preventScroll: true });
  }, [contou]);
  useEffect(() => {
    const tecla = (e: KeyboardEvent) => {
      if (e.key !== 'Escape' || saindo.current !== null) return;
      // Só a virada ouve este Esc: a sala por trás também tem o dela.
      e.preventDefault();
      e.stopImmediatePropagation();
      fechar.current(false);
    };
    addEventListener('keydown', tecla, true);
    return () => removeEventListener('keydown', tecla, true);
  }, []);
  // Desfeita, o foco volta para onde estava; se a sala mudou, para a nova.
  const { foco } = cena;
  useEffect(() => () => {
    setTimeout(() => {
      const solto = !document.activeElement || document.activeElement === document.body;
      if (solto) (foco?.isConnected && foco !== document.body ? foco : document.querySelector<HTMLElement>('.casca-sala'))?.focus({ preventScroll: true });
    });
  }, [foco]);

  const fala = FALAS[cena.roteiro.para];
  const titulo = tituloDe(cena.roteiro.para);
  const { x, y, l, a } = enquadre.legenda;
  return (
    <motion.div ref={caixa} className="virada" role="alertdialog" aria-modal="true" aria-label={soa ? undefined : 'A hora está mudando'}
      aria-labelledby={soa ? 'virada-t' : undefined} aria-describedby={mostraPe ? 'virada-d' : undefined} tabIndex={-1}
      exit={{ opacity: 0, transition: { duration: quieto ? 0.4 : SAIDA, ease: [0.4, 0, 0.6, 1] } }}>
      <canvas ref={tela} className="virada-tela" aria-hidden="true" />
      {(armada || soa) && (
        <motion.div className="virada-legenda" data-deitado={enquadre.deitado || undefined} data-soa={soa || undefined} style={{ left: x, top: y, width: l, height: a }}
          // As palavras saem antes do desenho: as da sala chegam no mesmo lugar, e texto sobre texto não se lê.
          exit={{ opacity: 0, transition: { duration: 0.32, ease: 'easeOut' } }}>
          <Titulo canto={fala.canto} titulo={titulo} notas={r.marcas.filter((m) => m.tipo === 'motivo').map((m) => m.em)} caixa={enquadre.legenda} pe={pe} relogio={() => relogio.current()} soa={soa} deUmaVez={quieto || contou} />
          {/* Já ocupa o lugar desde a primeira letra: o título não se mexe quando o texto chega. */}
          <div ref={medirPe} className="virada-pe">
            <p id="virada-d" data-visivel={mostraPe || undefined}>{perda ?? fala.texto}</p>
            <div className="virada-botoes" data-visivel={pousou || contou || undefined}>
              <Botao ref={principal} variante="principal" tamanho="g" onClick={() => fechar.current(true)}>{p.acao}</Botao>
              {p.recusa && <Botao variante="sutil" onClick={() => fechar.current(false)}>{p.recusa}</Botao>}
              {(viu || (guarda && !soa)) && <p className="virada-testemunha"><Icone nome="estrela" />Você viu acontecer</p>}
            </div>
          </div>
        </motion.div>
      )}
      {!ativo && !mostraPe && <button type="button" className="virada-som" onClick={ligarSom}><Icone nome="mudo" />Ligue o som</button>}
      {!mostraPe && <button type="button" className="virada-pular" onClick={() => fechar.current(false)}>Pular</button>}
    </motion.div>
  );
}

/** Um toque liga: tira do mudo, ou dá ao navegador o gesto que ele pede. */
const ligarSom = () => (som.mudo ? som.definirMudo(false) : void som.iniciar());

/** As letras caem com as notas. O tempo delas é o do CSS, ancorado no relógio da cena na hora em que ele começa a soar. */
function Titulo({ canto, titulo, notas, caixa, pe, relogio, soa, deUmaVez }: {
  canto: string; titulo: string; notas: number[]; caixa: { l: number; a: number }; pe: number; relogio: () => number; soa: boolean; deUmaVez: boolean;
}) {
  const palavras = useMemo(() => cantar(canto, notas), [canto, notas.join()]);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const t0 = useMemo(relogio, [soa]);
  const corpo = useMemo(() => caberNaLegenda(titulo.split(' '), caixa, pe), [titulo, caixa.l, caixa.a, pe]);
  return (
    <h2 id="virada-t" className="virada-titulo" aria-label={titulo} data-de-uma-vez={deUmaVez || undefined} style={{ fontSize: corpo }}>
      {palavras.map((p, i) => (
        <span key={i} className="virada-palavra" aria-hidden="true">
          {p.map(({ letra, em }, j) => (
            <span key={j} className="virada-letra" data-letra={letra}><span data-letra={letra} style={deUmaVez || !soa ? undefined : { animationDelay: `${(em - t0).toFixed(3)}s` }}>{letra}</span></span>
          ))}
        </span>
      ))}
    </h2>
  );
}

let pincel: CanvasRenderingContext2D | null = null;
/** Largura em corpos, com folga para as hastes que passam da caixa. */
function larguraDe(linha: string): number {
  pincel ??= document.createElement('canvas').getContext('2d')!;
  pincel.font = `440 100px ${getComputedStyle(document.documentElement).getPropertyValue('--fonte-titulo')}`;
  return (pincel.measureText(linha).width / 100) * 1.04 + (linha.split(' ').length - 1) * 0.08;
}
/** O vão entre o título e o texto, no máximo que o CSS usa. */
const VAO = 28;
/** O maior corpo que cabe numa linha, ou em duas e três se a legenda é estreita, no que sobra acima do texto e do botão. */
function caberNaLegenda(palavras: string[], { l, a }: { l: number; a: number }, pe: number): number {
  const altura = Math.min(a * 0.5, a - pe - VAO);
  const corpos = [1, 2, 3].map((linhas) => Math.min(l / Math.max(...repartirLinhas(palavras, linhas).map(larguraDe)), altura / (linhas * 0.86)));
  return Math.min(208, Math.max(40, ...corpos));
}
/** As quebras mais equilibradas que o navegador faria com `text-wrap: balance`. */
function repartirLinhas(palavras: string[], linhas: number): string[] {
  if (linhas === 1 || palavras.length < 2) return [palavras.join(' ')];
  let melhor = [palavras.join(' ')];
  for (let i = 1; i < palavras.length; i++) {
    const tentativa = [palavras.slice(0, i).join(' '), ...repartirLinhas(palavras.slice(i), linhas - 1)];
    if (Math.max(...tentativa.map((x) => x.length)) < Math.max(...melhor.map((x) => x.length))) melhor = tentativa;
  }
  return melhor;
}

/**
 * O zero em `performance.now()`. Com hora marcada, sai do relógio do site e se acerta com ele se o servidor corrigir;
 * sem ela, nasce quando a música ficar pronta.
 */
function useZero(cena: Cena): number | null {
  const { em, roteiro } = cena;
  const doSite = () => performance.now() + (em! - agora());
  const [zero, setZero] = useState<number | null>(() => (em === undefined ? null : doSite()));
  useEffect(() => {
    let vivo = true;
    if (em === undefined) {
      const respiro = new Promise((ok) => setTimeout(ok, cena.modo === 'chegada' ? RESPIRO : 120));
      const musica = Promise.race([som.prepararVirada(roteiro).catch(() => {}), new Promise((ok) => setTimeout(ok, PACIENCIA))]);
      void Promise.all([respiro, musica]).then(() => vivo && setZero(performance.now() + roteiro.preludio * 1000));
      return () => void (vivo = false);
    }
    const acertar = () => setZero((z) => {
      const novo = doSite();
      return z === null || Math.abs(novo - z) > DERIVA ? novo : z;
    });
    acertar();
    const i = setInterval(acertar, 1000);
    return () => clearInterval(i);
  }, [cena, em, roteiro]);
  return zero;
}

/** Em que passagem a cena está. Acorda só nas trocas, e pelo relógio: aba escondida não atrasa nada. */
function useMomento(r: Roteiro, zero: number | null): Momento {
  const ver = (): Momento => {
    if (zero === null) return 'preludio';
    const t = (performance.now() - zero) / 1000 + 0.004;
    return MOMENTOS.findLast(([, em]) => em(r) <= t)?.[0] ?? 'preludio';
  };
  const [momento, setMomento] = useState(ver);
  useEffect(() => {
    if (zero === null) return setMomento('preludio');
    let espera: ReturnType<typeof setTimeout>;
    const bater = () => {
      clearTimeout(espera);
      setMomento(ver());
      const t = (performance.now() - zero) / 1000;
      const proximo = MOMENTOS.find(([, em]) => em(r) > t);
      if (proximo) espera = setTimeout(bater, (proximo[1](r) - t) * 1000 + 2);
    };
    bater();
    document.addEventListener('visibilitychange', bater);
    return () => {
      clearTimeout(espera);
      document.removeEventListener('visibilitychange', bater);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [r, zero]);
  return momento;
}

/** A peça entra no ponto certo quando o som estiver de pé, mesmo no meio, e sai com elegância se a cena for interrompida. */
function useMusica(r: Roteiro, zero: number | null, saindo: React.RefObject<number | null>): () => void {
  const { ativo } = useSom();
  const tocando = useRef<(() => void) | null>(null);
  const calar = () => {
    // Depois que a música da hora nova entrou, o fim da peça ressoa sozinho.
    if (zero !== null && (performance.now() - zero) / 1000 < r.musica) tocando.current?.();
    tocando.current = null;
  };
  useEffect(() => {
    if (zero === null || !ativo || saindo.current !== null) return;
    // Sem esperar a gravação: num aparelho lento é ela, e não a tela, que sabe calar a casa e marcar o zero mesmo assim.
    tocando.current = som.virada(r, zero);
    return calar;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [r, zero, ativo, saindo]);
  return calar;
}

/** A música leva uns segundos para ser gravada: quem espera no site a encontra pronta. */
export const prepararMusica = (r: Roteiro) => void som.prepararVirada(r).catch(() => {});
