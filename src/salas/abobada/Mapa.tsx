import { AnimatePresence, motion } from 'motion/react';
import { memo, type RefObject, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { ceu, medidas as medidasDoCeu, paraMundo, paraTela, transformDoMundo } from '@/ceu/contrato';
import { ESTRELAS } from '@/dados/constelacao';
import type { Arcano, Fase, Revelado } from '@/nucleo/tipos';
import { som } from '@/som';
import { pertenceAoAcorde, RESPOSTA } from '@/som/musica/afinacao';
import { useMovimentoReduzido } from '@/ui';
import { folego } from '@/ui/folego';
import { useCoberta } from '@/virada/estado';
import { alturaNoCeu, cantar } from './canto';
import { CartaDaEstrela, estadoDaEstrela, NomesVencedores } from './CartaDaEstrela';
import { vigiarCores } from './cores';
import { trechosDoDragao } from './desenho';
import { DesenhoDaEstrela } from './Estrela';
import { criarGravura } from './gravura';
import { criarLinhas } from './linhas';
import { criarLuzes, raioDe } from './luzes';
import { arrumarRotulos, type Caixa, type Lado, type PedidoDeRotulo } from './rotulos';
import { useCordas } from './useCordas';
import { useSegredo } from './useSegredo';

export interface MapaProps {
  arcanos: Arcano[];
  fase: Fase;
  /** As que já aparecem acesas (a celebração segura as novas por um instante). */
  acesas: ReadonlySet<string>;
  quantas: (id: string) => number;
  revelados: Record<string, Revelado>;
  nascendo: ReadonlySet<string>;
  /** 0 a 1: o dragão inteiro, além do que as estrelas mostram. */
  inteira: number;
  /** Troca de valor: todas ardem numa onda da cauda à cabeça. */
  onda: number;
  chama: string | null;
  escolhida: string | null;
  /** Onde o foco do teclado entra no mapa. */
  entrada: string | null;
  /** Clique, toque ou Enter. `direto` é mouse ou teclado; com o dedo, o primeiro toque só escolhe. */
  aoTocar: (arcano: Arcano, direto: boolean) => void;
}

/** Tamanho da tela em que as estrelas têm o desenho em tamanho natural. */
const ESCALA_NATURAL = 0.8;
/** Enquanto o zoom anda, a rosa e o nome mudam de tamanho em degraus deste tanto, que o olho não separa. */
const DEGRAU = 0.03;
/** Tanto tempo sem um degrau, em ms, e o zoom já parou aos olhos: o fim da mola leva uns dois segundos, com o alvo do tamanho errado. */
const ZOOM_PARADO = 250;
/** Folga entre a estrela e o nome, em px. */
const VAO_DO_NOME = { baixo: 3, cima: 3, direita: 5, esquerda: 5 } as const;
/** De quanto em quanto, em ms, o mapa parado se repinta, por fôlego do aparelho. O que respira leva segundos para ir e voltar. */
const PASSO_PARADO = [66, 50, 33] as const;
const DPR_MAXIMO = [1.25, 1.5, 2] as const;
/** Do aparelho mais forte ao mais fraco, o motor do céu desce de nível. A partir daqui, nada de enfeite. */
const NIVEL_SEM_ENFEITE = 2;
/** O mouse precisa pousar este tanto, em ms, para a carta abrir: quem corre pelas estrelas está tocando, não lendo. */
const ASSENTA = 90;
/** Raio em px em que o dedo que passeia alcança a estrela. */
const DEDO = 20;
/** Comprimentos, em unidades de mundo, da corda mais aguda e da mais grave. */
const CORDAS = [70, 260] as const;
const agudeza = (l: number) => 1 - Math.max(0, Math.min(1, Math.log(l / CORDAS[0]) / Math.log(CORDAS[1] / CORDAS[0])));
const lerpar = (a: number, b: number, t: number) => a + (b - a) * t;

/** O que o laço de quadros mexe em cada estrela, achado uma vez. */
interface Item { li: HTMLLIElement; botao: HTMLElement; tamanho: HTMLElement; lugar: HTMLElement; texto: HTMLElement }
interface Foco { id: string; lado: 'direita' | 'esquerda'; dy: number; k: number }
/** O que uma estrela conta ao mapa. Vive numa ref: a estrela só se refaz quando ela mesma muda. */
interface Acoes {
  guardar(id: string, li: HTMLLIElement | null): void;
  apertar(e: React.PointerEvent): void;
  entrar(a: Arcano, e: React.PointerEvent): void;
  sair(a: Arcano): void;
  focar(a: Arcano, el: HTMLElement): void;
  clicar(a: Arcano, e: React.MouseEvent): void;
}

export function Mapa(p: MapaProps) {
  const { arcanos, fase, acesas, quantas, revelados, nascendo, chama, escolhida } = p;
  const reduzido = useMovimentoReduzido();
  const caixa = useRef<HTMLDivElement>(null);
  const mundo = useRef<HTMLDivElement>(null);
  const telaGravura = useRef<HTMLCanvasElement>(null);
  const telaLinhas = useRef<HTMLCanvasElement>(null);
  const itens = useRef(new Map<string, Item>());
  const [foco, setFoco] = useState<Foco | null>(null);
  const [cursor, setCursor] = useState<string | null>(null);
  const ponteiro = useRef('mouse');
  const sobODedo = useRef<string | null>(null);
  const carta = useRef(0);
  const trechos = useMemo(() => trechosDoDragao(arcanos), [arcanos]);

  // O laço de quadros lê daqui; não re-assina a cada render.
  const coberta = useCoberta();
  const vivo = useRef({ ...p, reduzido, coberta });
  vivo.current = { ...p, reduzido, coberta };
  const pecas = useRef<{ linhas: ReturnType<typeof criarLinhas>; luzes: ReturnType<typeof criarLuzes>; rearrumar: (outras?: boolean) => void; tamanho: () => number } | null>(null);

  // ---------- canto ----------
  /** Um sopro de luz na estrela, no ataque da nota. */
  const brilhar = useCallback((id: string, forca: number, atraso = 0, dura = 900, tamanho = 1) => {
    pecas.current?.luzes.soprar(id, forca, performance.now() + atraso, dura, tamanho);
  }, []);
  const segredo = useSegredo((em) => {
    const { linhas } = pecas.current ?? {};
    const { arcanos: lista } = vivo.current;
    // A onda parte da cauda com a primeira nota e chega ao olho com a última.
    const viagem = RESPOSTA.at(-1)! * 1000;
    lista.forEach((a, i) => brilhar(a.id, 0.95, (viagem * i) / Math.max(1, lista.length - 1), 1700));
    for (let i = 0; linhas && i < linhas.quantas; i++) linhas.vibrar(i, 0.85, em + (viagem * Math.min(i, lista.length - 1)) / Math.max(1, lista.length - 1));
    return { viagem, aoChegar: () => linhas?.clarear() };
  }, (linhas) => pecas.current?.linhas.inscrever(linhas));
  const cantando = useRef<string | null>(null);
  /** Uma nota nova: canta, acende e, se durar, conta para o segredo. */
  const entoar = useCallback((a: Arcano) => {
    cantar('passar', a.lugar);
    brilhar(a.id, 0.9);
    if (cantando.current && cantando.current !== a.id) pecas.current?.luzes.cantar(cantando.current, false, performance.now());
    cantando.current = a.id;
    pecas.current?.luzes.cantar(a.id, true, performance.now());
    segredo.segurar(a);
  }, [brilhar, segredo]);
  const calar = useCallback((id: string) => {
    if (cantando.current !== id) return;
    cantando.current = null;
    pecas.current?.luzes.cantar(id, false, performance.now());
    som.estrela('sair', { altura: 0 });
    segredo.largar();
  }, [segredo]);
  useEffect(() => () => {
    clearTimeout(carta.current);
    som.estrela('sair', { altura: 0 });
  }, []);
  // Muda o acorde, e as estrelas cujas notas moram nele respiram uma vez, da cauda à cabeça.
  useEffect(() => som.aoMudarAcorde((h) => {
    const v = vivo.current;
    if (v.reduzido || document.hidden || medidasDoCeu.nivel >= NIVEL_SEM_ENFEITE || !som.volume.musica) return;
    for (const a of v.arcanos) if (pertenceAoAcorde(h, alturaNoCeu(a.lugar))) brilhar(a.id, 0.6, a.lugar * 26, 2000, 0.55);
  }), [brilhar]);

  useLayoutEffect(() => {
    const luzes = criarLuzes();
    const linhas = criarLinhas(telaLinhas.current!, luzes);
    const gravura = criarGravura(telaGravura.current!);
    const paleta = vigiarCores();
    const lados = new Map<string, Lado>();
    const medidas = new Map<string, { largura: number; altura: number }>();
    const forcas = new Map<string, number>();
    /** Tamanho posto na tela. O do canvas acompanha a câmera; este anda em degraus. */
    let k = 0;
    let surgir = vivo.current.reduzido ? 1 : 0;
    let inteira = 0;
    let arrumadoEm = -1e9;
    let pendente = true;
    let alvosVelhos = true;
    let cresceuEm = 0;
    let obstaculos: Caixa[] | null = null;
    /** Do que a gravura na tela foi feita, e quando. */
    let gravada: { acesas: unknown; inteira: number; cor: string } | null = null;
    let gravadaEm = 0;

    const medir = () => {
      medidas.clear();
      pendente = true;
    };
    void document.fonts.ready.then(medir);

    /** Mede o texto, não a caixa: com `text-wrap: balance` a caixa sobra para os lados. */
    const medida = (id: string) => {
      let m = medidas.get(id);
      if (m) return m;
      const r = itens.current.get(id)?.texto.getBoundingClientRect();
      m = { largura: (r?.width ?? 120) + 4, altura: (r?.height ?? 20) + 2 };
      if (r?.width) medidas.set(id, m);
      return m;
    };
    /** O nome encosta na borda da estrela, em px inteiros da tela. */
    const encostar = (a: Arcano) => {
      const lado = lados.get(a.id);
      const el = itens.current.get(a.id);
      if (!lado || !el) return;
      const dpr = window.devicePixelRatio || 1;
      const longe = Math.round((raioDe(a.lugar, k) + VAO_DO_NOME[lado]) * dpr) / dpr;
      const [x, y] = { baixo: [0, longe], cima: [0, -longe], direita: [longe, 0], esquerda: [-longe, 0] }[lado];
      el.lugar.style.transform = `translate(${x}px, ${y}px)`;
    };

    const arrumar = (camera: Parameters<typeof paraTela>[0], viewport: Parameters<typeof paraTela>[1], parou: boolean) => {
      const v = vivo.current;
      const centro = { x: viewport.largura / 2, y: viewport.altura / 2 };
      const alcance = Math.hypot(centro.x, centro.y);
      const pedidos: PedidoDeRotulo[] = v.arcanos.map((a) => {
        const t = paraTela(camera, viewport, ESTRELAS[a.lugar]!);
        const perto = 1 - Math.hypot(t.x - centro.x, t.y - centro.y) / alcance;
        return {
          id: a.id, ...t, raio: raioDe(a.lugar, k) + 3, ...medida(a.id), antes: lados.get(a.id),
          peso: (a.id === v.escolhida ? 50 : 0) + (a.id === v.chama ? 20 : 0) + (lados.has(a.id) ? 0.35 : 0) + perto + ESTRELAS[a.lugar]!.brilho * 0.4,
        };
      });
      // Medir no meio do voo obrigaria o navegador a refazer o leiaute ali mesmo. Os controles quase nunca andam: vale a última medida, e a boa é a da chegada.
      if (parou || !obstaculos)
        obstaculos = [...document.querySelectorAll('[data-obstaculo], .casca-canto > *')].map((el) => el.getBoundingClientRect())
          .filter((r) => r.width).map((r) => ({ x: r.left - 6, y: r.top - 4, l: r.width + 12, a: r.height + 8 }));
      const novos = arrumarRotulos(pedidos, { x: 8, y: 8, l: viewport.largura - 16, a: viewport.altura - 16 }, obstaculos);
      for (const a of v.arcanos) {
        const lado = novos.get(a.id);
        const el = itens.current.get(a.id);
        if (!el) continue;
        if (lado) {
          if (lados.get(a.id) !== lado || el.li.dataset.nome !== lado) {
            lados.set(a.id, lado);
            el.li.dataset.lado = el.li.dataset.nome = lado;
            encostar(a);
          }
        } else if (lados.delete(a.id)) delete el.li.dataset.nome;
      }
    };

    const gravar = (agora: number, cor: string) => {
      if (!gravura) return;
      const v = vivo.current;
      const assentada = gravada && gravada.acesas === v.acesas && gravada.inteira === v.inteira && gravada.cor === cor;
      // A luz entra devagar: trinta passos por segundo bastam para uma imagem de 1600 px.
      if (assentada || agora - gravadaEm < (folego() ? 30 : 60)) return;
      const dt = Math.min(0.1, (agora - gravadaEm) / 1000);
      gravadaEm = agora;
      const passo = v.reduzido ? 1 : 1 - Math.exp(-dt * 1.5);
      let andando = surgir < 1;
      const chegar = (de: number, alvo: number, p: number, folga: number) => {
        const f = lerpar(de, alvo, p);
        if (Math.abs(f - alvo) < folga) return alvo;
        andando = true;
        return f;
      };
      const luz = v.arcanos.map((a) => {
        const f = chegar(forcas.get(a.id) ?? 0, v.acesas.has(a.id) ? 1 : 0, passo, 0.004);
        forcas.set(a.id, f);
        return { ...ESTRELAS[a.lugar]!, forca: f * Math.min(1, surgir * 1.4) };
      });
      inteira = chegar(inteira, v.inteira, passo * 0.8, 0.003);
      if (gravura.desenhar(luz.filter((l) => l.forca > 0), inteira, cor) && !andando) gravada = { acesas: v.acesas, inteira: v.inteira, cor };
    };

    const soltar = ceu.aoQuadro((q) => {
      const v = vivo.current;
      const forte = folego();
      const cores = paleta.ler(q.agora);
      if (surgir < 1) surgir = Math.min(1, surgir + q.dt / 1.5);
      const exato = Math.min(1.75, Math.max(0.74, Math.sqrt(q.escala / ESCALA_NATURAL)));
      const mexeu = q.mudou || pendente;
      if (mexeu) {
        mundo.current!.style.transform = transformDoMundo(q.camera, q.viewport);
        const cresceu = Math.abs(exato - k) > (q.mudou ? DEGRAU : 1e-4);
        if (cresceu) [k, cresceuEm] = [exato, q.agora];
        for (const a of v.arcanos) {
          const el = itens.current.get(a.id);
          if (!el) continue;
          const t = paraTela(q.camera, q.viewport, ESTRELAS[a.lugar]!);
          el.li.style.transform = `translate3d(${t.x.toFixed(2)}px, ${t.y.toFixed(2)}px, 0)`;
          if (cresceu) {
            el.tamanho.style.transform = `scale(${k.toFixed(4)})`;
            encostar(a);
            el.li.querySelector<HTMLElement>('.abobada-ficha')?.style.setProperty('--k', k.toFixed(3));
          }
        }
        alvosVelhos ||= cresceu;
      }
      if (q.mudou) pendente = true;
      // Enquanto anda, revê os nomes poucas vezes por segundo; ao parar, uma última.
      if (pendente && (q.agora - arrumadoEm > 170 || !q.mudou)) {
        arrumar(q.camera, q.viewport, !q.mudou);
        arrumadoEm = q.agora;
        pendente = q.mudou;
      } else if (alvosVelhos && (!q.mudou || q.agora - cresceuEm > ZOOM_PARADO)) {
        // O alvo do toque é medida de verdade: espera o zoom parar, num quadro sem mais nada.
        alvosVelhos = false;
        for (const a of v.arcanos) {
          const b = itens.current.get(a.id)?.botao;
          if (b) b.style.width = b.style.height = `max(2.75rem, ${(raioDe(a.lugar, k) * 2.3).toFixed(1)}px)`;
        }
      }

      linhas.desenhar(q, {
        surgir, vagar: !v.reduzido && forte > 0, quieto: v.reduzido, coberto: v.coberta, fantasmas: medidasDoCeu.nivel < NIVEL_SEM_ENFEITE && forte > 1,
        k: exato, cores, passo: PASSO_PARADO[forte], dprMaximo: DPR_MAXIMO[forte],
      });
      gravar(q.agora, cores.texto);
    });
    window.addEventListener('resize', medir);
    pecas.current = { linhas, luzes, rearrumar(outras) {
      pendente = true;
      // Estrela que acabou de entrar no mapa ainda não tem lugar nem tamanho.
      if (outras) k = 0;
    }, tamanho: () => k };
    return () => {
      soltar();
      paleta.parar();
      window.removeEventListener('resize', medir);
      pecas.current = null;
    };
  }, []);

  useLayoutEffect(() => pecas.current?.luzes.mudar({ arcanos, acesas, quantas, nascendo, chama, escolhida }, performance.now()), [arcanos, acesas, quantas, nascendo, chama, escolhida]);
  useLayoutEffect(() => pecas.current?.linhas.definirTrechos(trechos), [trechos]);
  useLayoutEffect(() => pecas.current?.linhas.acender(acesas), [acesas, trechos]);
  useLayoutEffect(() => pecas.current?.rearrumar(true), [arcanos]);
  useEffect(() => pecas.current?.rearrumar(), [chama, escolhida]);
  useEffect(() => {
    if (p.onda) pecas.current?.linhas.clarear();
  }, [p.onda]);

  // ---------- foco e ponteiro ----------
  /** `canta` é falso quando foi o céu que andou sob um ponteiro parado: mostra a carta, mas não é gesto de ninguém. */
  const mostrar = (a: Arcano, canta = true, espera = 0) => {
    if (canta) entoar(a);
    clearTimeout(carta.current);
    carta.current = window.setTimeout(() => abrirFicha(a), espera);
  };
  const abrirFicha = (a: Arcano) => {
    const vp = ceu.viewport();
    const t = paraTela(ceu.cameraAtual(), vp, ESTRELAS[a.lugar]!);
    const alto = Math.min(410, vp.altura - 90) / 2;
    const y = Math.min(vp.altura - alto - 16, Math.max(alto + 68, t.y));
    setFoco({ id: a.id, lado: t.x > vp.largura * 0.62 ? 'esquerda' : 'direita', dy: y - t.y, k: pecas.current?.tamanho() ?? 1 });
  };
  const esconder = (a: Arcano) => {
    clearTimeout(carta.current);
    calar(a.id);
    setFoco((f) => (f?.id === a.id ? null : f));
  };
  const cordas = useCordas(caixa, {
    dedilhar(de, ate, px, manso) {
      const { linhas } = pecas.current ?? {};
      if (!linhas) return;
      const vp = ceu.viewport();
      const camera = ceu.cameraAtual();
      const [o, u] = [paraMundo(camera, vp, { x: 0, y: 0 }), paraMundo(camera, vp, { x: 1, y: 0 })];
      const agora = performance.now();
      for (const { i, l, toque } of linhas.cruzadas(de, ate, 1 / (u.x - o.x))) {
        if (!cordas.livre(i, agora)) continue;
        const forca = Math.min(1, Math.max(0.12, Math.log2(px / 120) / 5)) * (manso ? 0.45 : 1);
        linhas.vibrar(i, forca, agora, toque);
        som.estrela('corda', { altura: agudeza(l), lado: Math.max(-1, Math.min(1, (paraTela(camera, vp, ate).x / vp.largura) * 2 - 1)), forca });
      }
    },
    /** A estrela sob o dedo que toca. */
    passar(tela) {
      const v = vivo.current;
      const vp = ceu.viewport();
      const camera = ceu.cameraAtual();
      const a = tela && v.arcanos.find((x) => {
        const t = paraTela(camera, vp, ESTRELAS[x.lugar]!);
        return Math.hypot(t.x - tela.x, t.y - tela.y) < DEDO;
      });
      if (a?.id === sobODedo.current) return;
      if (sobODedo.current) calar(sobODedo.current);
      sobODedo.current = a ? a.id : null;
      if (a) entoar(a);
    },
  });
  const naEntrada = cursor && arcanos.some((a) => a.id === cursor) ? cursor : (p.entrada ?? arcanos[0]?.id);

  const andar = (e: React.KeyboardEvent) => {
    const i = arcanos.findIndex((a) => a.id === (cursor ?? naEntrada));
    const passo = { ArrowRight: 1, ArrowUp: 1, ArrowLeft: -1, ArrowDown: -1 }[e.key];
    const alvo = passo ? (i + passo + arcanos.length) % arcanos.length : e.key === 'Home' ? 0 : e.key === 'End' ? arcanos.length - 1 : -1;
    const a = arcanos[alvo];
    if (!a) return;
    e.preventDefault();
    itens.current.get(a.id)?.botao.focus({ preventScroll: true });
  };
  const aoFocar = (a: Arcano, el: HTMLElement) => {
    setCursor(a.id);
    if (!el.matches(':focus-visible')) return;
    // Perto demais da borda, o mapa vem buscar a estrela.
    const vp = ceu.viewport();
    const e = ESTRELAS[a.lugar]!;
    const c = ceu.cameraAtual();
    const t = paraTela(c, vp, e);
    if (t.x < 60 || t.x > vp.largura - 60 || t.y < 90 || t.y > vp.altura - 90) ceu.mirar(e.x, e.y, c.zoom);
    mostrar(a);
  };

  const acoes = useRef<Acoes>(null!);
  acoes.current = {
    guardar(id, li) {
      if (!li) return void itens.current.delete(id);
      const achar = (classe: string) => li.querySelector<HTMLElement>(classe)!;
      itens.current.set(id, { li, botao: achar('.abobada-estrela'), tamanho: achar('.abobada-tamanho'), lugar: achar('.abobada-lugar'), texto: achar('.abobada-nome > span') });
    },
    apertar: (e) => void (ponteiro.current = e.pointerType),
    entrar: (a, e) => void (e.pointerType === 'mouse' && !e.buttons && mostrar(a, cordas.mexeu(e), ASSENTA)),
    sair: esconder,
    focar: aoFocar,
    clicar(a, e) {
      brilhar(a.id, 1, 0, 1400);
      segredo.tocar(a);
      // `detail` 0 é teclado ou leitor de tela.
      p.aoTocar(a, e.detail === 0 || ponteiro.current === 'mouse');
    },
  };

  return (
    <div ref={caixa} className="abobada-mapa" data-fase={fase} data-inteira={p.inteira === 1 || undefined}>
      <div ref={mundo} className="abobada-mundo" aria-hidden="true"><canvas ref={telaGravura} /></div>
      <canvas ref={telaLinhas} className="abobada-linhas" aria-hidden="true" />
      <ol className="abobada-estrelas" data-foco={foco ? '' : undefined} aria-label="Categorias, da cauda à cabeça do dragão" onKeyDown={andar}>
        {arcanos.map((a, i) => {
          const n = quantas(a.id);
          const revelado = fase === 'cerimonia' || fase === 'encerrado' ? revelados[a.id] : undefined;
          return (
            <EstrelaDoMapa key={a.id} arcano={a} i={i} n={n} acesa={acesas.has(a.id)} revelado={revelado} estado={estadoDaEstrela(a, fase, n, !!revelado)} foco={foco?.id === a.id ? foco : null}
              escolhida={escolhida === a.id} naEntrada={a.id === naEntrada} nascendo={nascendo.has(a.id)} onda={p.onda} pulsa={fase === 'apuracao' && !coberta} reduzido={reduzido} acoes={acoes} />
          );
        })}
      </ol>
    </div>
  );
}

interface EstrelaDoMapaProps {
  arcano: Arcano;
  i: number;
  n: number;
  acesa: boolean;
  revelado: Revelado | undefined;
  /** O que a pessoa já fez aqui, por extenso. */
  estado: string;
  foco: Foco | null;
  escolhida: boolean;
  naEntrada: boolean;
  nascendo: boolean;
  onda: number;
  pulsa: boolean;
  reduzido: boolean;
  acoes: RefObject<Acoes>;
}

/** Uma estrela: o botão, o nome e a carta que nasce dela. Memorizada, para o mouse que passa por uma não refazer as 22. */
const EstrelaDoMapa = memo(function EstrelaDoMapa({ arcano: a, i, n, acesa, revelado, estado, foco, escolhida, naEntrada, nascendo, onda, pulsa, reduzido, acoes }: EstrelaDoMapaProps) {
  const guardar = useCallback((li: HTMLLIElement | null) => acoes.current.guardar(a.id, li), [acoes, a.id]);
  return (
    <li ref={guardar} data-acesa={acesa || undefined} data-foco={!!foco || undefined} data-escolhida={escolhida || undefined} data-onda={onda % 2 || undefined}>
      <div className="abobada-corpo" style={{ '--i': i, '--b': ESTRELAS[a.lugar]!.brilho, '--papel': a.tintas.papel, '--tinta': a.tintas.tinta, '--n': Math.min(6, n) } as React.CSSProperties}>
        <button type="button" className="abobada-estrela" tabIndex={naEntrada ? 0 : -1} aria-label={`${a.titulo}, ${a.nome}. ${estado}.`} aria-current={escolhida || undefined}
          onPointerDown={(e) => acoes.current.apertar(e)} onPointerEnter={(e) => acoes.current.entrar(a, e)} onPointerLeave={() => acoes.current.sair(a)}
          onFocus={(e) => acoes.current.focar(a, e.currentTarget)} onBlur={() => acoes.current.sair(a)} onClick={(e) => acoes.current.clicar(a, e)}>
          <DesenhoDaEstrela i={i} nascendo={nascendo} pulsa={pulsa} />
        </button>
        <span className="abobada-lugar" aria-hidden="true"><span className="abobada-nome"><span>{a.titulo}</span></span></span>
        <AnimatePresence>
          {foco && !escolhida && (
            <motion.div className="abobada-ficha" data-lado={foco.lado} aria-hidden="true" style={{ '--k': foco.k } as React.CSSProperties}
              initial={reduzido ? { opacity: 0, y: foco.dy } : { opacity: 0, scale: 0.25, y: foco.dy * 0.2, rotate: foco.lado === 'direita' ? -14 : 14 }}
              animate={{ opacity: 1, scale: 1, y: foco.dy, rotate: 0 }}
              exit={{ opacity: 0, scale: reduzido ? 1 : 0.6, transition: { duration: 0.13 } }} transition={{ type: 'spring', stiffness: 330, damping: 25, mass: 0.8 }}>
              <CartaDaEstrela arcano={a} revelado={revelado} largura="9.75rem" prioridade />
              <div className="abobada-ficha-texto ui-chapa">
                <strong>{a.titulo}</strong>
                <span>{revelado ? <NomesVencedores arcanoId={a.id} revelado={revelado} /> : estado}</span>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </li>
  );
});
