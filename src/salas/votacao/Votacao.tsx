/*
 * A leitura: a carta da categoria vira maço, os indicados caem na mesa, um vem à frente e é selado.
 * Na segunda visita as cartas já estão abertas; a cerimônia da entrada é só para quem chega.
 */
import { animate, AnimatePresence, motion } from 'motion/react';
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { Carta, LequeDeCartas, SegurarParaSelar } from '@/carta';
import { agora, dataLonga, estadoDoPrazo } from '@/casca/prazo';
import { useViagem } from '@/casca/viagem';
import { ceu } from '@/ceu/contrato';
import { preCarregarArte } from '@/dados/arte';
import { api } from '@/nucleo/api';
import { useArcanos, useConfig, useIndicados, useMeusVotos, useMidia, useTodosIndicados } from '@/nucleo/dados';
import { useSessao } from '@/nucleo/sessao';
import type { Arcano, Indicado } from '@/nucleo/tipos';
import { som } from '@/som';
import { Botao, Carregando, Icone, useMovimentoReduzido } from '@/ui';
import { EstrelaDaSala } from '../indicacao/EstrelaDaSala';
import { atalhoLivre, mensagemDe, useMidiaCss, vestir } from '../indicacao/util';
import { Vizinhas } from '../indicacao/Vizinhas';
import { ASeguir } from './ASeguir';
import { Fim } from './Fim';
import { marcarVista, mesasVistas, pendentes, votoVale } from './pendentes';
import './votacao.css';

const REPOUSO = 0.15;
const centro = (el: Element | null | undefined) => {
  const r = el?.getBoundingClientRect();
  return r ? { x: r.left + r.width / 2, y: r.top + r.height / 2 } : null;
};

export default function SalaVotacao({ arcano }: { arcano: Arcano }) {
  const jogadorId = useSessao((s) => s.jogadorId);
  const { valor: indicados, carregando } = useIndicados(arcano.id);
  const { valor: votos, carregando: lendoVotos } = useMeusVotos();
  const todos = useTodosIndicados();
  const arcanos = useArcanos();
  const { fase, prazos } = useConfig();
  const { irPara, voltarAoCeu } = useViagem();
  const reduzido = useMovimentoReduzido();
  const amplo = useMidiaCss('(min-width: 60rem) and (min-height: 34rem)');

  const [vistas] = useState(mesasVistas);
  const jaVista = useRef(vistas.includes(arcano.id));
  const [cena, setCena] = useState<'chegada' | 'mesa'>(jaVista.current || reduzido ? 'mesa' : 'chegada');
  const [saindo, setSaindo] = useState(false);
  const [pronta, setPronta] = useState(jaVista.current);
  const [abrirTudo, setAbrirTudo] = useState(false);
  const [frente, setFrente] = useState<string | null>(null);
  const [voo, setVoo] = useState<DOMRect | null>(null);
  const [ocupado, setOcupado] = useState(false);
  const [falha, setFalha] = useState('');
  const [pulso, setPulso] = useState(0);
  /** Depois de selar: conta sozinho no voto novo, espera a pessoa quando foi troca. */
  const [segue, setSegue] = useState<'nao' | 'conta' | 'espera'>('nao');
  const [fim, setFim] = useState(false);
  const [imagens, setImagens] = useState<Record<string, string>>({});
  const raiz = useRef<HTMLDivElement>(null);
  const mesa = useRef<HTMLDivElement>(null);
  const grande = useRef<HTMLDivElement>(null);
  const estrela = useRef<HTMLSpanElement>(null);
  const vivo = useRef({ fase, ocupado });
  vivo.current = { fase, ocupado };

  const n = indicados.length;
  const voto = votoVale(votos[arcano.id], indicados) ? votos[arcano.id]!.indicadoId : null;
  const faltam = useMemo(() => pendentes(arcanos, todos, votos, arcano.id), [arcanos, todos, votos, arcano.id]);
  const proxima = faltam[0] ?? null;
  const escolhido = indicados.find((i) => i.id === frente) ?? null;
  const cartas = useMemo(
    () => indicados.map((i) => ({ id: i.id, nome: i.nome, origem: i.origem, imagem: i.midiaId ? (imagens[i.midiaId] ?? null) : null })),
    [indicados, imagens],
  );
  const receber = useCallback((id: string, v: string) => setImagens((a) => (a[id] === v ? a : { ...a, [id]: v })), []);

  useEffect(() => {
    ceu.ajustar({ veu: 0.62 });
    return () => ceu.ajustar({ veu: 0, energia: REPOUSO });
  }, []);
  useEffect(() => {
    if (proxima) preCarregarArte(proxima.id);
  }, [proxima]);

  // ---------- a chegada ----------
  const carregado = !carregando && !lendoVotos;
  useEffect(() => {
    if (cena !== 'chegada' || !carregado || !n) return;
    const t = setTimeout(() => setCena('mesa'), vistas.length < 3 ? 1500 : 750);
    return () => clearTimeout(t);
  }, [cena, carregado, n, vistas]);
  useLayoutEffect(() => {
    if (cena !== 'mesa' || jaVista.current || reduzido) return;
    setSaindo(true);
    const t = setTimeout(() => setSaindo(false), 460);
    return () => clearTimeout(t);
  }, [cena, reduzido]);
  // Quem volta encontra o próprio voto à frente.
  const pousou = useRef(false);
  useEffect(() => {
    if (!pronta || !carregado || !n || pousou.current) return;
    pousou.current = true;
    if (voto) setFrente(voto);
    else if (n === 1 || !amplo) setFrente(indicados[0]!.id);
  }, [pronta, carregado, n, voto, amplo, indicados]);
  // No celular sempre há uma carta no centro do carrossel.
  useEffect(() => {
    if (pousou.current && !amplo && !escolhido && n) setFrente((f) => (f && indicados.some((i) => i.id === f) ? f : indicados[0]!.id));
  }, [amplo, escolhido, n, indicados]);
  const terminar = () => {
    marcarVista(arcano.id);
    jaVista.current = true;
    setPronta(true);
  };

  // ---------- escolher ----------
  const escolher = (id: string) => {
    if (vivo.current.ocupado || id === frente) return;
    const i = indicados.findIndex((x) => x.id === id);
    setVoo(mesa.current?.querySelectorAll('.leque-carta')[i]?.getBoundingClientRect() ?? null);
    setFalha('');
    setSegue('nao');
    setFrente(id);
  };
  const recolher = () => {
    if (vivo.current.ocupado) return;
    setFrente(null);
    setSegue('nao');
    setFalha('');
    const i = indicados.findIndex((x) => x.id === frente);
    setTimeout(() => mesa.current?.querySelectorAll('button')[i]?.focus({ preventScroll: true }), 30);
  };
  // O foco acompanha a carta que veio à frente: Enter escolhe, segurar Enter sela.
  useEffect(() => {
    if (!frente || !amplo || !voo) return;
    const t = setTimeout(() => raiz.current?.querySelector<HTMLElement>('.leitura-acao button')?.focus({ preventScroll: true }), 40);
    return () => clearTimeout(t);
  }, [frente, amplo, voo]);
  const teclas = useRef<(e: KeyboardEvent) => void>(() => {});
  teclas.current = (e) => {
    if (fim || !n) return;
    if (cena === 'chegada' && atalhoLivre(e) && (e.key === 'Enter' || e.key === ' ')) {
      e.preventDefault();
      return setCena('mesa');
    }
    if (!pronta || !atalhoLivre(e)) return;
    if (e.key === 'Escape') {
      if (segue === 'conta') setSegue('espera');
      else if (amplo && frente && n > 1 && !ocupado) recolher();
      else return;
      e.preventDefault();
      return;
    }
    // Com todas na mesa, as setas partem do voto dado.
    const i = indicados.findIndex((x) => x.id === (frente ?? voto));
    const para = e.key === 'ArrowRight' ? Math.min(n - 1, i + 1) : e.key === 'ArrowLeft' ? Math.max(0, i - 1) : /^[1-9]$/.test(e.key) ? +e.key - 1 : -1;
    if (!indicados[para]) return;
    e.preventDefault();
    e.stopPropagation();
    if (indicados[para].id === frente || ocupado) return;
    som.tocar('toque', { grau: para });
    escolher(indicados[para].id);
  };
  useEffect(() => {
    const ouvir = (e: KeyboardEvent) => teclas.current(e);
    window.addEventListener('keydown', ouvir, true);
    return () => window.removeEventListener('keydown', ouvir, true);
  }, []);

  // ---------- selar ----------
  const progredir = (p: number) => {
    if (vivo.current.ocupado) return;
    raiz.current?.style.setProperty('--pressao', p.toFixed(3));
    ceu.ajustar({ energia: REPOUSO + p * 0.75 });
  };
  const selar = async () => {
    const alvo = escolhido;
    if (!alvo || !jogadorId) return;
    const troca = !!voto;
    setOcupado(true);
    setFalha('');
    try {
      if (vivo.current.fase !== 'votacao') throw new Error('A votação fechou. Este voto não foi gravado.');
      await api.votar(jogadorId, arcano.id, alvo.id);
    } catch (erro) {
      setOcupado(false);
      ceu.ajustar({ energia: REPOUSO });
      setFalha(`${mensagemDe(erro)}${voto ? ' O voto anterior continua valendo.' : ''}`);
      throw erro;
    }
    const de = centro(grande.current ?? [...(mesa.current?.querySelectorAll('.leque-carta') ?? [])][indicados.indexOf(alvo)]);
    const para = centro(estrela.current);
    if (de && para && !reduzido) {
      ceu.efeito({ tipo: 'explosao', ...de, cor: arcano.tintas.papel, forca: 0.8 });
      ceu.efeito({ tipo: 'cometa', de, para, cor: arcano.tintas.papel, ms: 760 });
    }
    animate(1, 0, { duration: 0.7, ease: 'easeOut', onUpdate: (p) => raiz.current?.style.setProperty('--pressao', p.toFixed(3)) });
    const ultima = !troca && !faltam.length;
    setTimeout(() => {
      som.tocar('acender', { grau: arcano.numero });
      setPulso((p) => p + 1);
      const onde = centro(estrela.current);
      if (onde && !reduzido) ceu.efeito({ tipo: 'explosao', ...onde, cor: arcano.tintas.papel, forca: 1 });
      ceu.ajustar({ energia: REPOUSO });
    }, reduzido ? 60 : 780);
    // O botão mostra "Selado" antes de dar lugar ao próximo passo.
    setTimeout(() => {
      setOcupado(false);
      if (ultima) setFim(true);
      else if (faltam.length) setSegue(troca ? 'espera' : 'conta');
    }, 1650);
  };

  const mes = estadoDoPrazo(prazos?.votacao, agora());
  const cabeca = (
    <header className="leitura-cabeca" data-longo={arcano.titulo.length > 26 || undefined}>
      <EstrelaDaSala ref={estrela} className="leitura-estrela" arcano={arcano} quantas={voto && !(ocupado && !pulso) ? 1 : 0} pulso={pulso} />
      <div>
        <h1>{arcano.titulo}</h1>
        <p className="leitura-sub">{arcano.subtitulo ?? arcano.convite}</p>
      </div>
    </header>
  );
  const fechamento = mes.tipo === 'calmo' ? `Votação aberta até ${mes.data}.` : mes.tipo === 'perto' ? `A votação fecha em ${dataLonga(mes.ate)}.` : '';
  const restam = faltam.length + (voto || !n ? 0 : 1);
  const conta = (
    <p className="leitura-conta">{restam ? `${restam === 1 ? 'Falta 1 voto seu' : `Faltam ${restam} votos seus`}.` : 'Todos os seus votos estão selados.'} {fechamento}</p>
  );

  if (fim) return <Fim arcanos={arcanos} indicados={todos} votos={votos} ate={prazos?.votacao} aoVoltar={voltarAoCeu} aoFicar={() => setFim(false)} />;
  if (!carregado) return <div className="leitura leitura-vazia"><Carregando texto="Embaralhando" /></div>;
  if (!n)
    return (
      <div className="leitura leitura-vazia" style={vestir(arcano.tintas)}>
        <Carta arcano={arcano} largura="min(13rem, 30dvh)" prioridade interativa />
        <div className="leitura-aviso">
          <h1>{arcano.titulo}</h1>
          <p>Ninguém chegou à mesa nesta categoria. Se o mestre puser cartas aqui, elas aparecem na hora.</p>
          {proxima ? <Botao variante="principal" onClick={() => irPara(proxima.id)}>Ir para {proxima.titulo}</Botao> : <Botao variante="principal" onClick={voltarAoCeu}>Voltar ao mapa</Botao>}
        </div>
        <Vizinhas arcanoId={arcano.id} setas />
      </div>
    );

  const minha = !!frente && frente === voto && !ocupado;
  const emVotoNovo = segue !== 'nao' && proxima;
  const lequeRecuado = amplo && !!escolhido;
  return (
    <div ref={raiz} className="leitura" data-amplo={amplo || undefined} data-frente={!!escolhido || undefined} style={vestir(arcano.tintas)}>
      {indicados.map((i) => i.midiaId && <Midia key={i.midiaId} id={i.midiaId} aoTer={receber} />)}
      {proxima && pronta && todos[proxima.id]?.map((i) => i.midiaId && <Midia key={i.midiaId} id={i.midiaId} />)}
      {cabeca}
      <div className="leitura-palco" onClick={() => cena === 'chegada' && setCena('mesa')}>
        {(cena === 'chegada' || saindo) && <Chegada arcano={arcano} largura={amplo ? 'min(19rem, 34dvh)' : 'min(52vw, 25dvh)'} virando={saindo} mesa={mesa} />}
        {cena === 'mesa' && (
          <motion.div ref={mesa} className="leitura-mesa" data-recuada={lequeRecuado || undefined} initial={false}
            animate={lequeRecuado ? { scale: 0.4, y: '4.5rem' } : { scale: 1, y: 0 }} transition={reduzido ? { duration: 0 } : { type: 'spring', stiffness: 170, damping: 22 }}>
            <LequeDeCartas key={indicados.map((i) => i.id).join()} arcano={arcano} cartas={cartas} distribuir={!jaVista.current} reveladas={jaVista.current || abrirTudo ? true : 'sequencia'}
              intervalo={vistas.length < 3 ? 430 : 260} selecionada={frente} aoSelecionar={escolher} aoAbrir={amplo ? recolher : undefined} selada={voto} aoTerminar={terminar}
              rotulo={`Indicados em ${arcano.titulo}`} />
          </motion.div>
        )}
        {amplo && (
          <AnimatePresence>
            {escolhido && (
              <motion.div key={escolhido.id} className="leitura-frente" exit={reduzido ? { opacity: 0, transition: { duration: 0.12 } } : { y: '46vh', scale: 0.35, opacity: 0, transition: { duration: 0.24, ease: [0.5, 0, 0.9, 0.5] } }}>
                <CartaNaFrente ref={grande} de={voo} arcano={arcano} indicado={escolhido} imagem={escolhido.midiaId ? imagens[escolhido.midiaId] : null} selada={voto === escolhido.id} />
              </motion.div>
            )}
          </AnimatePresence>
        )}
      </div>

      <div className="leitura-painel">
        {!pronta ? (
          cena === 'mesa' && n > 1 && !abrirTudo && <Botao className="leitura-virar" variante="sutil" icone="olho" onClick={() => setAbrirTudo(true)}>Virar todas</Botao>
        ) : !escolhido ? (
          <div className="leitura-dica">
            <p>Escolha uma carta para ler de perto.</p>
            {conta}
          </div>
        ) : (
          <>
            <div className="leitura-texto" aria-live="polite">
              <motion.div key={escolhido.id} initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 0.18, delay: amplo && !reduzido ? 0.08 : 0 }}>
                <h2 data-longo={escolhido.nome.length > 34 || undefined}>{escolhido.nome}</h2>
                {escolhido.origem && <p className="leitura-origem">{escolhido.origem}</p>}
                {escolhido.detalhe && <p className="leitura-detalhe" data-longo={escolhido.detalhe.length > 130 || undefined}>{escolhido.detalhe}</p>}
                {n === 1 && !voto && <p className="leitura-nota">Só uma carta chegou até aqui. O seu lacre conta do mesmo jeito.</p>}
              </motion.div>
            </div>
            <div className="leitura-acao">
              {falha && <p className="leitura-falha" role="alert"><Icone nome="alerta" />{falha}</p>}
              {minha ? (
                <>
                  <p className="leitura-meu" role="status"><span aria-hidden="true" />O seu voto está nesta carta.</p>
                  {emVotoNovo ? (
                    <ASeguir arcano={proxima} faltam={faltam.length} conta={segue === 'conta'} aoIr={() => irPara(proxima.id)} aoFicar={() => setSegue('espera')} />
                  ) : (
                    <div className="leitura-botoes">
                      {proxima ? <Botao variante="principal" onClick={() => irPara(proxima.id)}>Ir para {proxima.titulo}</Botao> : <Botao variante="principal" onClick={voltarAoCeu}>Voltar ao mapa</Botao>}
                      {amplo && n > 1 && <Botao icone="voltar" onClick={recolher}>Trocar voto</Botao>}
                    </div>
                  )}
                  {!amplo && n > 1 && !emVotoNovo && <p className="leitura-nota">Para trocar, deslize até outra carta e sele.</p>}
                </>
              ) : !jogadorId ? <p className="leitura-nota">Você entrou como mestre, sem carta própria. Só os jogadores selam votos.</p> : (
                <>
                  <SegurarParaSelar key={escolhido.id} className="leitura-selar" rotulo={voto && !ocupado ? 'Segurar para trocar o voto' : 'Segurar para selar'} aoProgredir={progredir} aoSelar={selar} />
                  {amplo && n > 1 && !ocupado && <Botao variante="sutil" icone="esquerda" onClick={recolher}>Ver todas na mesa</Botao>}
                </>
              )}
            </div>
            {amplo && !(minha && emVotoNovo) && conta}
          </>
        )}
      </div>
      {!amplo && pronta && !(minha && emVotoNovo) && conta}
      {(amplo || pronta) && <Vizinhas arcanoId={arcano.id} />}
    </div>
  );
}

/** As imagens chegam uma a uma e ficam em memória; `aoTer` ausente é só para aquecer a próxima mesa. */
function Midia({ id, aoTer }: { id: string; aoTer?: (id: string, v: string) => void }) {
  const v = useMidia(id);
  useEffect(() => {
    if (v) aoTer?.(id, v);
  }, [id, v, aoTer]);
  return null;
}

/** A carta da categoria se apresenta, vira e encolhe até o maço que já espera embaixo dela. */
function Chegada({ arcano, largura, virando, mesa }: { arcano: Arcano; largura: string; virando: boolean; mesa: React.RefObject<HTMLDivElement | null> }) {
  const corpo = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const a = animate(corpo.current!, { scale: [0.72, 1], y: [50, 0], opacity: [0, 1] }, { type: 'spring', stiffness: 150, damping: 17 });
    return () => a.stop();
  }, []);
  useEffect(() => {
    if (!virando) return;
    const maco = mesa.current?.querySelector('.leque-carta')?.getBoundingClientRect();
    const eu = corpo.current!.getBoundingClientRect();
    animate(corpo.current!, { scale: maco ? maco.width / (eu.width || 1) : 0.8 }, { duration: 0.44, ease: [0.5, 0, 0.2, 1] });
  }, [virando, mesa]);
  return <div className="leitura-chegada" aria-hidden="true"><div ref={corpo}><Carta arcano={arcano} largura={largura} prioridade virada={virando} /></div></div>;
}

function CartaNaFrente({ de, arcano, indicado, imagem, selada, ref }: { de: DOMRect | null; arcano: Arcano; indicado: Indicado; imagem?: string | null; selada: boolean; ref: React.RefObject<HTMLDivElement | null> }) {
  const reduzido = useMovimentoReduzido();
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el || reduzido) return;
    const b = el.getBoundingClientRect();
    const a = de
      ? animate(el, { x: [de.left + de.width / 2 - b.left - b.width / 2, 0], y: [de.top + de.height / 2 - b.top - b.height / 2, 0], scale: [de.width / b.width, 1] }, { type: 'spring', stiffness: 190, damping: 22 })
      : animate(el, { scale: [0.9, 1], opacity: [0, 1] }, { type: 'spring', stiffness: 190, damping: 22 });
    return () => a.stop();
    // Voa uma vez, ao nascer.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  return (
    <div ref={ref} className="leitura-voo">
      <div className="leitura-aperto">
        <Carta arcano={arcano} indicado={{ nome: indicado.nome, origem: indicado.origem, imagem }} largura="var(--grande)" prioridade interativa selada={selada} />
      </div>
    </div>
  );
}
