import './abobada.css';
import { AnimatePresence, motion } from 'motion/react';
import { Suspense, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { useLocation } from 'wouter';
import { emPe, enquadreDoMapa, estrelaDe, lembrarCamera, voarAteEstrela } from '@/casca/camera';
import { sala } from '@/casca/carregar';
import { useViagem } from '@/casca/viagem';
import { ceu, useCeu } from '@/ceu/contrato';
import { preCarregarArte } from '@/dados/arte';
import { antesDaVotacao } from '@/nucleo/agenda';
import { C } from '@/nucleo/caminhos';
import { useArcanos, useConfig, useMeusVotos, useMinhasIndicacoes, useRevelados } from '@/nucleo/dados';
import { jaDefinida } from '@/nucleo/regras';
import { useSessao } from '@/nucleo/sessao';
import type { Arcano } from '@/nucleo/tipos';
import { useNo } from '@/nucleo/useNo';
import { CartaDoDia } from '@/sorte/CartaDoDia';
import { BotaoIcone, useMovimentoReduzido } from '@/ui';
import { cantar } from './canto';
import { aproximar, useGestos, ZOOM } from './gestos';
import { Mapa } from './Mapa';
import { lerRascunhos } from '../indicacao/rascunho';
import { falaDaFase, Painel } from './Painel';
import { useCelebracao } from './useCelebracao';

const AnotarRapido = sala(() => import('../caderno/AnotarRapido').then((m) => ({ default: m.AnotarRapido })));

/** Última estrela visitada nesta visita ao site: para onde o mapa volta e de onde a votação continua. */
let ultimaVisitada: string | undefined;

export default function Abobada() {
  const config = useConfig();
  const { fase } = config;
  const arcanos = useArcanos();
  const viagem = useViagem();
  const { irPara, quantas, proximaPendente } = viagem;
  const jogadorId = useSessao((s) => s.jogadorId);
  const indicacoes = useMinhasIndicacoes();
  const votos = useMeusVotos();
  const revelados = useRevelados();
  const esperaRevelados = useNo(C.revelados).carregando;
  // Sem as cartas na mão não dá para saber se o voto está inteiro, e a estrela acenderia à toa.
  const esperaMesas = useNo(fase === 'votacao' || fase === 'apuracao' ? C.todosIndicados : null).carregando;
  const reduzido = useMovimentoReduzido();
  const [, navegar] = useLocation();

  const [escolhidaId, setEscolhida] = useState<string | null>(null);
  const [anotando, setAnotando] = useState(false);
  const palco = useRef<HTMLDivElement>(null);
  const painel = useRef<HTMLElement>(null);
  /** O que pousa sobre o painel no celular em pé. A altura dele fica só aqui: no mapa inteiro, refaria o estilo de tudo. */
  const beira = useRef<HTMLDivElement>(null);

  // Da cerimônia em diante, quem acende as estrelas é a revelação, para todos ao mesmo tempo.
  const daNoite = fase === 'cerimonia' || fase === 'encerrado';
  const luzes = useMemo<ReadonlySet<string>>(
    () => (daNoite ? new Set(arcanos.filter((a) => revelados[a.id]).map((a) => a.id)) : viagem.acesas),
    [daNoite, arcanos, revelados, viagem.acesas],
  );
  const conta = useCallback((id: string) => (daNoite ? Number(luzes.has(id)) : quantas(id)), [daNoite, luzes, quantas]);
  const pronto = !config.carregando && (daNoite ? !esperaRevelados : !jogadorId || (!(antesDaVotacao(fase) ? indicacoes : votos).carregando && !esperaMesas));
  const { mostradas, nascendo, onda, acordou } = useCelebracao(`${jogadorId ?? 'mestre'}:${fase}`, arcanos, luzes, conta, pronto, reduzido);
  const todas = arcanos.length > 0 && mostradas.size === arcanos.length;

  const proxima = fase === 'votacao' && jogadorId ? proximaPendente(ultimaVisitada) : null;
  const ultima = arcanos.find((a) => a.id === ultimaVisitada) ?? arcanos[0] ?? null;
  const escolhida = arcanos.find((a) => a.id === escolhidaId) ?? null;

  // ---------- câmera ----------
  useLayoutEffect(() => {
    const el = painel.current;
    if (!el) return;
    /**
     * Em pé o painel ocupa a base inteira, com a lente em cima dele. Deitado, o painel fica no canto que a
     * gravura deixa livre; no celular deitado esse canto não existe, e o mapa cabe entre a lente e ele.
     */
    const medir = () => {
      const { width, height } = el.getBoundingClientRect();
      beira.current?.style.setProperty('--chao', `${Math.round(height)}px`);
      const m = emPe() ? { topo: 68, base: Math.round(height) + 4, lados: 14, direita: 0 }
        : window.innerHeight <= 520 ? { topo: 58, base: 34, lados: 60, direita: Math.round(width) - 78 } : { topo: 58, base: 34, lados: 30, direita: 0 };
      const atual = useCeu.getState().margens;
      if (m.topo !== atual.topo || m.base !== atual.base || m.lados !== atual.lados || m.direita !== atual.direita) ceu.ajustar({ margens: m });
    };
    medir();
    const vigia = new ResizeObserver(medir);
    vigia.observe(el);
    window.addEventListener('resize', medir);
    return () => {
      vigia.disconnect();
      window.removeEventListener('resize', medir);
    };
  }, []);

  // No celular em pé, o mapa abre perto do que interessa. Quem volta de uma estrela já está perto dela.
  const enquadrado = useRef(false);
  useEffect(() => {
    if (!pronto || enquadrado.current) return;
    enquadrado.current = true;
    const { x, y } = useCeu.getState().camera;
    const noMeio = Math.abs(x - 800) < 330 && Math.abs(y - 500) < 200;
    const interesse = estrelaDe(proxima?.id ?? ultimaVisitada ?? (fase === 'indicacoes' ? proximaPendente()?.id : undefined)) ?? estrelaDe('hierofante');
    const c = enquadreDoMapa(emPe() && noMeio ? interesse : { x, y });
    ceu.mirar(c.x, c.y, c.zoom);
  }, [pronto, proxima, fase, proximaPendente]);
  useEffect(() => {
    // O céu acalma um pouco para as estrelas do jogo serem as mais claras.
    ceu.ajustar({ veu: fase === 'encerrado' ? 0.12 : 0.3, astroEm: emPe() ? { x: 0.27, y: 0.18 } : { x: 0.36, y: 0.2 } });
    let quadro = 0;
    // O giro chega antes do `resize` que refaz as margens: com as de deitado numa tela em pé, o zoom passaria de 13.
    const girar = () => {
      cancelAnimationFrame(quadro);
      quadro = requestAnimationFrame(() => {
        const c = enquadreDoMapa(estrelaDe(ultimaVisitada));
        ceu.mirar(c.x, c.y, c.zoom);
      });
    };
    screen.orientation?.addEventListener?.('change', girar);
    return () => {
      cancelAnimationFrame(quadro);
      screen.orientation?.removeEventListener?.('change', girar);
      lembrarCamera(useCeu.getState().camera);
    };
  }, [fase]);

  // ---------- escolher e entrar ----------
  const podeEntrar = (fase === 'indicacoes' || fase === 'votacao') && !!jogadorId;
  const entrar = (a: Arcano) => {
    ultimaVisitada = a.id;
    if (podeEntrar) irPara(a.id);
    else if (fase === 'encerrado') navegar('/salao');
  };
  const escolher = (a: Arcano) => {
    ultimaVisitada = a.id;
    setEscolhida(a.id);
    cantar('tocar', a.lugar);
    const e = estrelaDe(a.id)!;
    voarAteEstrela(e, Math.max(useCeu.getState().camera.zoom, emPe() ? 2.5 : 1.7));
  };
  const largar = useCallback(() => setEscolhida(null), []);
  const aoTocar = (a: Arcano, direto: boolean) => {
    if (escolhidaId !== a.id && !(podeEntrar && direto)) return escolher(a);
    cantar('tocar', a.lugar);
    if (podeEntrar) entrar(a);
    else largar();
  };
  const andar = (passo: 1 | -1) => {
    const i = arcanos.findIndex((a) => a.id === escolhidaId);
    const a = arcanos[(i + passo + arcanos.length) % arcanos.length];
    if (a) escolher(a);
  };
  useGestos(palco, { aoToqueVazio: largar });

  useEffect(() => {
    if (proxima) preCarregarArte(proxima.id);
  }, [proxima]);
  useEffect(() => {
    const tecla = (e: KeyboardEvent) => {
      if (e.defaultPrevented || e.ctrlKey || e.metaKey || e.altKey || document.documentElement.dataset.folha) return;
      const solto = !document.activeElement || document.activeElement === document.body || document.activeElement.matches('.casca-sala');
      if (e.key === 'Escape' && escolhidaId) largar();
      else if (solto && e.key.startsWith('Arrow')) {
        e.preventDefault();
        palco.current?.querySelector<HTMLElement>('.abobada-estrela[tabindex="0"]')?.focus({ preventScroll: true });
      } else if (!(e.target as Element).closest?.('input, textarea, select')) {
        if (e.key === '+' || e.key === '=') aproximar(1.35);
        else if (e.key === '-') aproximar(1 / 1.35);
        else if (e.key === '0') verTudo();
      }
    };
    window.addEventListener('keydown', tecla);
    return () => window.removeEventListener('keydown', tecla);
  }, [escolhidaId, largar]);

  const total = fase === 'indicacoes' || fase === 'montagem' ? arcanos.reduce((s, a) => s + (jaDefinida(a) ? 0 : quantas(a.id)), 0) : 0;
  const presas = useMemo(() => (fase === 'montagem' && jogadorId ? Object.keys(lerRascunhos(jogadorId)).length : 0), [fase, jogadorId]);
  const fala = falaDaFase({
    config, arcanos, mestreSemCarta: !jogadorId, total, acesas: viagem.acesas.size, faltam: viagem.faltam, proxima, ultima, revelados, presas, navegar,
    aoAnotar: () => setAnotando(true),
    irPara: (id) => {
      ultimaVisitada = id;
      irPara(id);
    },
  });

  return (
    <div ref={palco} className="abobada" data-fase={fase} data-acordou={acordou || undefined}>
      <Mapa arcanos={arcanos} fase={fase} acesas={mostradas} quantas={conta} revelados={revelados} nascendo={nascendo} inteira={todas ? 1 : 0} onda={onda}
        chama={proxima?.id ?? null} escolhida={escolhidaId} entrada={proxima?.id ?? ultimaVisitada ?? null} aoTocar={aoTocar} />
      {!config.carregando && (
        <Painel caixa={painel} fala={fala} escolhida={escolhida && {
          arcano: escolhida, config, quantas: conta(escolhida.id), revelado: daNoite ? revelados[escolhida.id] : undefined,
          aoEntrar: () => entrar(escolhida), aoFechar: largar, aoAndar: andar,
        }} />
      )}
      <div ref={beira} className="abobada-beira">
        <Lente />
        <CartaDoDia quem={jogadorId ?? 'mestre'} aoEntrar={podeEntrar ? viagem.irPara : null} />
      </div>
      <AnimatePresence>
        {acordou && (
          <motion.p className="abobada-acordou" role="status" initial={reduzido ? { opacity: 0 } : { opacity: 0, scale: 0.86 }} animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, transition: { duration: 0.8 } }} transition={{ delay: reduzido ? 0 : 1.6, type: 'spring', stiffness: 70, damping: 15 }}>
            O dragão acordou
          </motion.p>
        )}
      </AnimatePresence>
      {(fase === 'indicacoes' || anotando) && (
        <Suspense fallback={null}><AnotarRapido aberto={anotando} aoFechar={() => setAnotando(false)} /></Suspense>
      )}
    </div>
  );
}

function verTudo() {
  const c = enquadreDoMapa();
  ceu.mirar(c.x, c.y, emPe() ? 1 : c.zoom);
}

/** Zoom sem pinça nem roda. */
function Lente() {
  const noFim = useCeu((s) => s.camera.zoom >= ZOOM.max - 0.01);
  return (
    <div className="abobada-lente" data-obstaculo="" data-sem-arrasto="" role="group" aria-label="Aproximação do mapa">
      <BotaoIcone icone="aproximar" rotulo="Aproximar" dica="direita" comFundo disabled={noFim} onClick={() => aproximar(1.5)} />
      <BotaoIcone icone="olho" rotulo="Ver o dragão inteiro" dica="direita" comFundo onClick={verTudo} />
    </div>
  );
}
