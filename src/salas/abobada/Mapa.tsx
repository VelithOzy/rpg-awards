import { AnimatePresence, motion } from 'motion/react';
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { ceu, medidas as medidasDoCeu, paraMundo, paraTela, transformDoMundo } from '@/ceu/contrato';
import { ESTRELAS } from '@/dados/constelacao';
import type { Arcano, Fase, Revelado } from '@/nucleo/tipos';
import { som } from '@/som';
import { pertenceAoAcorde, RESPOSTA } from '@/som/musica/afinacao';
import { useMovimentoReduzido } from '@/ui';
import { alturaNoCeu, cantar } from './canto';
import { CartaDaEstrela, estadoDaEstrela, NomesVencedores } from './CartaDaEstrela';
import { trechosDoDragao } from './desenho';
import { DesenhoDaEstrela } from './Estrela';
import { criarGravura } from './gravura';
import { criarLinhas } from './linhas';
import { arrumarRotulos, type Lado, type PedidoDeRotulo } from './rotulos';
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
const raioDe = (n: number, k: number) => (13 + ESTRELAS[n]!.brilho * 9) * k;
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

export function Mapa(p: MapaProps) {
  const { arcanos, fase, acesas, quantas, revelados, nascendo, chama, escolhida } = p;
  const reduzido = useMovimentoReduzido();
  const caixa = useRef<HTMLDivElement>(null);
  const mundo = useRef<HTMLDivElement>(null);
  const telaGravura = useRef<HTMLCanvasElement>(null);
  const telaLinhas = useRef<HTMLCanvasElement>(null);
  const itens = useRef(new Map<string, HTMLLIElement>());
  const [foco, setFoco] = useState<{ id: string; lado: 'direita' | 'esquerda'; dy: number } | null>(null);
  const [cursor, setCursor] = useState<string | null>(null);
  const ponteiro = useRef('mouse');
  const sobODedo = useRef<string | null>(null);
  const carta = useRef(0);
  const trechos = useMemo(() => trechosDoDragao(arcanos), [arcanos]);

  // O laço de quadros lê daqui; não re-assina a cada render.
  const vivo = useRef({ ...p, foco: null as string | null, reduzido });
  vivo.current = { ...p, foco: foco?.id ?? null, reduzido };
  const pecas = useRef<{ linhas: ReturnType<typeof criarLinhas>; gravura: ReturnType<typeof criarGravura>; rearrumar: () => void } | null>(null);

  // ---------- canto ----------
  /** Um sopro de luz na estrela, no ataque da nota. */
  const brilhar = useCallback((id: string, forca: number, atraso = 0, dura = 900, tamanho = 1) => {
    const luz = itens.current.get(id)?.querySelector('.abobada-canto');
    if (!luz) return;
    const parada = vivo.current.reduzido;
    const passo = (opacity: number, escala: number, offset?: number): Keyframe => (parada ? { opacity, offset } : { opacity, transform: `scale(${escala})`, offset });
    luz.animate([passo(0, 0.55 * tamanho), passo(forca, tamanho, 0.14), passo(0, 1.3 * tamanho)], { duration: dura, delay: atraso, easing: 'ease-out' });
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
  /** Uma nota nova: canta, acende e, se durar, conta para o segredo. */
  const entoar = useCallback((a: Arcano) => {
    cantar('passar', a.lugar);
    brilhar(a.id, 0.9);
    const el = itens.current.get(a.id);
    if (el) el.dataset.canta = '';
    segredo.segurar(a);
  }, [brilhar, segredo]);
  const calar = useCallback((id: string) => {
    const el = itens.current.get(id);
    if (el?.dataset.canta == null) return;
    delete el.dataset.canta;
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
    const linhas = criarLinhas(telaLinhas.current!);
    const gravura = criarGravura(telaGravura.current!);
    const lados = new Map<string, Lado>();
    const medidas = new Map<string, { largura: number; altura: number }>();
    const forcas = new Map<string, number>();
    let k = 0;
    let surgir = vivo.current.reduzido ? 1 : 0;
    let inteira = 0;
    let arrumadoEm = -1e9;
    let pendente = true;
    let corGravura = '';
    let corEm = -1e9;

    const medir = () => {
      medidas.clear();
      pendente = true;
    };
    void document.fonts.ready.then(medir);

    /** Mede o texto, não a caixa: com `text-wrap: balance` a caixa sobra para os lados. */
    const medida = (id: string) => {
      let m = medidas.get(id);
      if (m) return m;
      const texto = itens.current.get(id)?.querySelector('.abobada-nome > span');
      const r = texto?.getBoundingClientRect();
      m = { largura: (r?.width ?? 120) + 4, altura: (r?.height ?? 20) + 2 };
      if (r?.width) medidas.set(id, m);
      return m;
    };

    const arrumar = (camera: Parameters<typeof paraTela>[0], viewport: Parameters<typeof paraTela>[1]) => {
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
      const obstaculos = [...document.querySelectorAll('[data-obstaculo], .casca-canto > *')].map((el) => el.getBoundingClientRect())
        .filter((r) => r.width).map((r) => ({ x: r.left - 6, y: r.top - 4, l: r.width + 12, a: r.height + 8 }));
      const novos = arrumarRotulos(pedidos, { x: 8, y: 8, l: viewport.largura - 16, a: viewport.altura - 16 }, obstaculos);
      for (const a of v.arcanos) {
        const lado = novos.get(a.id);
        const el = itens.current.get(a.id);
        if (!el) continue;
        if (lado) {
          lados.set(a.id, lado);
          el.dataset.nome = lado;
        } else {
          lados.delete(a.id);
          delete el.dataset.nome;
        }
      }
    };

    const soltar = ceu.aoQuadro((q) => {
      const v = vivo.current;
      if (surgir < 1) surgir = Math.min(1, surgir + q.dt / 1.5);
      const novoK = Math.min(1.75, Math.max(0.74, Math.sqrt(q.escala / ESCALA_NATURAL)));
      if (Math.abs(novoK - k) > 0.012 || !k) {
        k = novoK;
        caixa.current?.style.setProperty('--k', k.toFixed(3));
      }
      if (q.mudou || pendente) {
        mundo.current!.style.transform = transformDoMundo(q.camera, q.viewport);
        for (const a of v.arcanos) {
          const t = paraTela(q.camera, q.viewport, ESTRELAS[a.lugar]!);
          const el = itens.current.get(a.id);
          if (el) el.style.transform = `translate3d(${t.x.toFixed(2)}px, ${t.y.toFixed(2)}px, 0)`;
        }
      }
      if (q.mudou) pendente = true;
      // Enquanto anda, revê os nomes poucas vezes por segundo; ao parar, uma última.
      if (pendente && (q.agora - arrumadoEm > 170 || !q.mudou)) {
        arrumar(q.camera, q.viewport);
        arrumadoEm = q.agora;
        pendente = q.mudou;
      }

      linhas.desenhar(q, { surgir, vagar: !v.reduzido, fantasmas: medidasDoCeu.nivel < NIVEL_SEM_ENFEITE, k });

      if (gravura) {
        if (q.agora - corEm > 400) {
          corGravura = getComputedStyle(document.documentElement).getPropertyValue('--texto').trim();
          corEm = q.agora;
        }
        const passo = v.reduzido ? 1 : 1 - Math.exp(-q.dt * 1.5);
        const luzes = v.arcanos.map((a) => {
          const alvo = v.acesas.has(a.id) ? 1 : 0;
          let f = lerpar(forcas.get(a.id) ?? 0, alvo, passo);
          if (Math.abs(f - alvo) < 0.004) f = alvo;
          forcas.set(a.id, f);
          return { ...ESTRELAS[a.lugar]!, forca: f * Math.min(1, surgir * 1.4) };
        });
        inteira = lerpar(inteira, v.inteira, passo * 0.8);
        if (Math.abs(inteira - v.inteira) < 0.003) inteira = v.inteira;
        gravura.desenhar(luzes.filter((l) => l.forca > 0), inteira, corGravura);
      }
    });
    window.addEventListener('resize', medir);
    pecas.current = { linhas, gravura, rearrumar: () => void (pendente = true) };
    return () => {
      soltar();
      window.removeEventListener('resize', medir);
      pecas.current = null;
    };
  }, []);

  useLayoutEffect(() => pecas.current?.linhas.definirTrechos(trechos), [trechos]);
  useLayoutEffect(() => pecas.current?.linhas.acender(acesas), [acesas, trechos]);
  useEffect(() => pecas.current?.rearrumar(), [arcanos, chama, escolhida]);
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
    setFoco({ id: a.id, lado: t.x > vp.largura * 0.62 ? 'esquerda' : 'direita', dy: y - t.y });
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
    itens.current.get(a.id)?.querySelector('button')?.focus({ preventScroll: true });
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

  return (
    <div ref={caixa} className="abobada-mapa" data-fase={fase} data-inteira={p.inteira === 1 || undefined}>
      <div ref={mundo} className="abobada-mundo" aria-hidden="true"><canvas ref={telaGravura} /></div>
      <canvas ref={telaLinhas} className="abobada-linhas" aria-hidden="true" />
      <ol className="abobada-estrelas" aria-label="Categorias, da cauda à cabeça do dragão" onKeyDown={andar}>
        {arcanos.map((a, i) => {
          const n = quantas(a.id);
          const acesa = acesas.has(a.id);
          const revelado = fase === 'cerimonia' || fase === 'encerrado' ? revelados[a.id] : undefined;
          const estado = estadoDaEstrela(a, fase, n, !!revelado);
          const emFoco = foco?.id === a.id;
          return (
            <li key={a.id} ref={(el) => void (el ? itens.current.set(a.id, el) : itens.current.delete(a.id))}
              data-acesa={acesa || undefined} data-foco={emFoco || undefined} data-escolhida={escolhida === a.id || undefined} data-onda={p.onda % 2 || undefined}
              style={{ '--i': i, '--b': ESTRELAS[a.lugar]!.brilho, '--papel': a.tintas.papel, '--tinta': a.tintas.tinta, '--n': Math.min(6, n) } as React.CSSProperties}>
              <button type="button" className="abobada-estrela" tabIndex={a.id === naEntrada ? 0 : -1}
                aria-label={`${a.titulo}, ${a.nome}. ${estado}.`} aria-current={escolhida === a.id || undefined}
                onPointerDown={(e) => void (ponteiro.current = e.pointerType)}
                onPointerEnter={(e) => e.pointerType === 'mouse' && !e.buttons && mostrar(a, cordas.mexeu(e), ASSENTA)} onPointerLeave={() => esconder(a)}
                onFocus={(e) => aoFocar(a, e.currentTarget)} onBlur={() => esconder(a)}
                // `detail` 0 é teclado ou leitor de tela.
                onClick={(e) => {
                  brilhar(a.id, 1, 0, 1400);
                  segredo.tocar(a);
                  p.aoTocar(a, e.detail === 0 || ponteiro.current === 'mouse');
                }}>
                <DesenhoDaEstrela arcano={a} acesa={acesa} quantas={n} nascendo={nascendo.has(a.id)} chama={chama === a.id} />
              </button>
              <span className="abobada-nome" aria-hidden="true"><span>{a.titulo}</span></span>
              <AnimatePresence>
                {emFoco && escolhida !== a.id && (
                  <motion.div className="abobada-ficha" data-lado={foco.lado} aria-hidden="true"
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
            </li>
          );
        })}
      </ol>
    </div>
  );
}
