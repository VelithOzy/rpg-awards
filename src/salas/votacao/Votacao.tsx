/*
 * A leitura: a carta da categoria vira maço, os indicados caem na mesa, dois vão para os assentos
 * (1ª e 2ª escolha) e um lacre só grava os dois. Sem o lacre, a escolha fica guardada nesta aba.
 * Na segunda visita as cartas já estão abertas; a cerimônia da entrada é só para quem chega.
 */
import { animate, AnimatePresence, motion, type PanInfo } from 'motion/react';
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { Carta, LequeDeCartas, ORDINAL, SegurarParaSelar } from '@/carta';
import { Vigilia } from '@/casca/Vigilia';
import { useViagem } from '@/casca/viagem';
import { ceu } from '@/ceu/contrato';
import { preCarregarArte } from '@/dados/arte';
import { api } from '@/nucleo/api';
import { escolhasPedidas, useArcanos, useConfig, useIndicados, useMeusVotos, useMidia, useTodosIndicados, votoInteiro } from '@/nucleo/dados';
import { useSessao } from '@/nucleo/sessao';
import type { Arcano, Escolha, Indicado } from '@/nucleo/tipos';
import { som } from '@/som';
import { avisar, Botao, Carregando, Icone, useMovimentoReduzido } from '@/ui';
import { Marca } from '@/ui/marca';
import { EstrelaDaSala } from '../indicacao/EstrelaDaSala';
import { atalhoLivre, mensagemDe, useMidiaCss, vestir } from '../indicacao/util';
import { Vizinhas } from '../indicacao/Vizinhas';
import { ASeguir } from './ASeguir';
import { type AcaoDaCarta, acoesDaCarta, acompanharEnvio, type Assentos as Lugares, avisoDaMesa, conferirRascunho, depoisDaFalha, type Envio, guardarRascunho, inverter, largarEnvio, lerEnvio, lerRascunho, lugarDe, podar, proximoVazio, sentar, tirar, vazio } from './escolhas';
import { Assentos, CartaEmVoo, lugarNaTela, type Voo } from './Assentos';
import { Fim } from './Fim';
import { marcarVista, mesasVistas, pendentes } from './pendentes';
import './votacao.css';

const REPOUSO = 0.15;
const TECLA: Record<Escolha, string> = { primeira: 'P', segunda: 'S' };
const CERA: Record<Escolha, string> = { primeira: '#f4c14f', segunda: '#dfe7f7' };
function rotuloDaAcao({ escolha, tipo }: AcaoDaCarta) {
  const n = ORDINAL[escolha];
  return { por: `Pôr em ${n}`, trocar: `Trocar a ${n}`, passar: `Passar para ${n}`, inverter: `Inverter com a ${n}`, tirar: `Tirar da ${n}` }[tipo];
}
const centro = (el: Element | null | undefined) => {
  const r = el?.getBoundingClientRect();
  return r ? { x: r.left + r.width / 2, y: r.top + r.height / 2 } : null;
};

/** A tela cede junto com o lacre. Só quem se mexe recebe a pressão: na raiz, ela refaria o estilo da sala a cada quadro. */
const apertar = (raiz: HTMLElement | null, p: number) =>
  raiz?.querySelectorAll<HTMLElement>('.leitura-aperto, .leitura-voto > *').forEach((el) => el.style.setProperty('--pressao', p.toFixed(3)));

export default function SalaVotacao({ arcano }: { arcano: Arcano }) {
  const jogadorId = useSessao((s) => s.jogadorId);
  const { valor: indicados, carregando } = useIndicados(arcano.id);
  const { valor: votos, carregando: lendoVotos } = useMeusVotos();
  const todos = useTodosIndicados();
  const arcanos = useArcanos();
  const { fase, agenda } = useConfig();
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
  /** De onde a carta à frente saiu da mesa. */
  const [origem, setOrigem] = useState<DOMRect | null>(null);
  /** O que a pessoa escolheu e ainda não selou. `null` acompanha o voto gravado. */
  const [rascunho, setRascunho] = useState(() => lerRascunho(jogadorId, arcano.id));
  const [voo, setVoo] = useState<Voo | null>(null);
  const [sobre, setSobre] = useState<Escolha | null>(null);
  const [arrastando, setArrastando] = useState(false);
  const [lacre, setLacre] = useState<'livre' | 'gravando' | 'impresso'>('livre');
  const ocupado = lacre !== 'livre';
  /** Voto que saiu sem resposta: a conexão caiu, e o banco ainda pode aceitar ou recusar. */
  const [aCaminho, setACaminho] = useState(() => lerEnvio(jogadorId, arcano.id));
  const [falha, setFalha] = useState(aCaminho ? depoisDaFalha('conexao-caiu', false) : '');
  const [anuncio, setAnuncio] = useState('');
  const [pulso, setPulso] = useState(0);
  /** Depois de selar um voto novo, a próxima estrela é oferecida com contagem. */
  const [segue, setSegue] = useState(false);
  const [fim, setFim] = useState(false);
  const [imagens, setImagens] = useState<Record<string, string>>({});
  const raiz = useRef<HTMLDivElement>(null);
  const mesa = useRef<HTMLDivElement>(null);
  const grande = useRef<HTMLDivElement>(null);
  const estrela = useRef<HTMLSpanElement>(null);

  const n = indicados.length;
  const pedidas = escolhasPedidas(indicados);
  const voto = votos[arcano.id];
  const vivo = useRef({ fase, ocupado, voto });
  vivo.current = { fase, ocupado, voto };
  const inteiro = votoInteiro(voto, indicados);
  const carregado = !carregando && !lendoVotos;
  const valendo = useMemo(() => (carregado ? conferirRascunho(rascunho, voto, indicados) : rascunho), [carregado, rascunho, voto, indicados]);
  const assentos = useMemo(() => podar(valendo ?? voto, indicados), [valendo, voto, indicados]);
  const proximoAssento = proximoVazio(assentos, pedidas);
  const completo = n > 0 && !proximoAssento;
  // Só depois da resposta do banco: a cera não aparece num voto que ainda pode ser recusado.
  const selado = inteiro && !valendo && !aCaminho && lacre !== 'gravando';
  const faltam = useMemo(() => pendentes(arcanos, todos, votos, arcano.id), [arcanos, todos, votos, arcano.id]);
  const proxima = faltam[0] ?? null;
  const escolhido = indicados.find((i) => i.id === frente) ?? null;
  // No celular o painel nasce com o tamanho final: os assentos não mudam de lugar quando as cartas chegam.
  const naVez = escolhido ?? (amplo ? null : (indicados[0] ?? null));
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

  // Rascunho que já virou voto, ou que perdeu a carta, não fica para assombrar a próxima visita.
  // Com o voto a caminho ele fica: só este aparelho o vê gravado, e o banco ainda pode recusar.
  useEffect(() => {
    if (!carregado || !n || lacre === 'gravando' || aCaminho || valendo === rascunho) return;
    setRascunho(valendo);
    guardarRascunho(jogadorId, arcano.id, valendo);
  }, [carregado, n, lacre, aCaminho, valendo, rascunho, jogadorId, arcano.id]);

  // ---------- a chegada ----------
  /** As duas mudanças juntas: com um quadro entre elas, a carta que chegou sumiria e outra nasceria já de costas. */
  const porMesa = useCallback(() => {
    setCena('mesa');
    setSaindo(true);
  }, []);
  useEffect(() => {
    if (cena !== 'chegada' || !carregado || !n) return;
    const t = setTimeout(porMesa, vistas.length < 3 ? 1500 : 500);
    return () => clearTimeout(t);
  }, [cena, carregado, n, vistas, porMesa]);
  useEffect(() => {
    if (!saindo) return;
    const t = setTimeout(() => setSaindo(false), 460);
    return () => clearTimeout(t);
  }, [saindo]);
  // Quem volta encontra as escolhas nos assentos; no celular, a carta que ainda falta decidir vem ao centro.
  const pousou = useRef(false);
  useEffect(() => {
    if (!pronta || !carregado || !n || pousou.current) return;
    pousou.current = true;
    if (n > 1 && amplo) return;
    const livre = indicados.find((i) => !lugarDe(assentos, i.id));
    setFrente(completo ? assentos.primeira! : (livre ?? indicados[0]!).id);
  }, [pronta, carregado, n, amplo, indicados, assentos, completo]);
  // No celular sempre há uma carta no centro do carrossel.
  useEffect(() => {
    if (pousou.current && !amplo && !escolhido && n) setFrente((f) => (f && indicados.some((i) => i.id === f) ? f : indicados[0]!.id));
  }, [amplo, escolhido, n, indicados]);
  /** Um toque no palco: a categoria dá lugar à mesa, ou todas as cartas viram de uma vez. */
  const adiantar = () => (cena === 'chegada' ? porMesa() : setAbrirTudo(true));
  const terminar = () => {
    marcarVista(arcano.id);
    jaVista.current = true;
    setPronta(true);
  };

  // ---------- escolher ----------
  const naMesa = (id: string | null) => mesa.current?.querySelectorAll<HTMLElement>('.leque-carta')[indicados.findIndex((x) => x.id === id)];
  const escolher = (id: string) => {
    if (vivo.current.ocupado || id === frente) return;
    setOrigem(naMesa(id)?.getBoundingClientRect() ?? null);
    setSegue(false);
    setFrente(id);
  };
  const recolher = () => {
    if (vivo.current.ocupado) return;
    setFrente(null);
    setSegue(false);
    setTimeout(() => naMesa(frente)?.querySelector('button')?.focus({ preventScroll: true }), 30);
  };
  // O foco acompanha a carta que veio à frente: Enter segue a ação principal.
  useEffect(() => {
    if (!frente || !amplo || !origem) return;
    const t = setTimeout(() => (raiz.current?.querySelector<HTMLElement>('.leitura-acoes [data-variante=principal]') ?? raiz.current?.querySelector<HTMLElement>('.leitura-acoes button'))?.focus({ preventScroll: true }), 40);
    return () => clearTimeout(t);
  }, [frente, amplo, origem]);

  // ---------- assentos ----------
  const nomeDe = (id?: string | null) => indicados.find((i) => i.id === id)?.nome ?? '';
  const guardar = (novos: Lugares) => {
    setRascunho(novos);
    guardarRascunho(jogadorId, arcano.id, novos);
    setFalha('');
    setSegue(false);
    const falta = proximoVazio(novos, pedidas);
    setAnuncio(`${(['primeira', 'segunda'] as const).filter((e) => novos[e]).map((e) => `${ORDINAL[e]} escolha: ${nomeDe(novos[e])}. `).join('')}${falta ? `Falta a ${ORDINAL[falta]} escolha.` : conferirRascunho(novos, voto, indicados) ? 'Falta selar.' : 'É o voto que já está selado.'}`);
    return falta;
  };
  const por = (escolha: Escolha, id: string, solta?: DOMRect) => {
    if (!jogadorId || vivo.current.ocupado || lugarDe(assentos, id) === escolha) return;
    // Quem já está no outro assento atravessa de um para o outro; só quem vem da mesa voa.
    const de = lugarDe(assentos, id) ? null : (solta ?? (grande.current ?? naMesa(id))?.getBoundingClientRect());
    const falta = guardar(sentar(assentos, escolha, id));
    sentouEm.current = performance.now();
    if (de && !reduzido) setVoo((v) => ({ id, escolha, de, vez: (v?.vez ?? 0) + 1 }));
    else som.tocar('pousar', { grau: escolha === 'primeira' ? 3 : 1 });
    if (!amplo) return;
    if (n > 1) setFrente(null);
    setTimeout(() => (falta ? indicados.map((i) => i.id).filter((x) => x !== id && !lugarDe(assentos, x)).slice(0, 1).map((x) => naMesa(x)?.querySelector('button'))[0] : raiz.current?.querySelector<HTMLElement>('.leitura-fecho button'))?.focus({ preventScroll: true }), 60);
  };
  const pousar = () => {
    som.tocar('pousar', { grau: voo?.escolha === 'primeira' ? 3 : 1, lado: amplo ? 0.5 : 0 });
    navigator.vibrate?.(12);
    setVoo(null);
  };
  const sentouEm = useRef(0);
  const agir = ({ escolha, tipo }: AcaoDaCarta) => {
    // O botão que pôs a carta vira o que a tira: o segundo toque de um toque duplo não desfaz o primeiro.
    if (!frente || performance.now() - sentouEm.current < 600) return;
    if (tipo !== 'tirar') return por(escolha, frente);
    som.tocar('distribuir', { volume: 0.7 });
    guardar(tirar(assentos, escolha));
  };
  const tocarAssento = (e: Escolha) => {
    const id = assentos[e];
    if (!id) return frente && por(e, frente);
    som.tocar('toque', { grau: indicados.findIndex((i) => i.id === id) });
    if (id !== frente) return escolher(id);
  };
  const desfazer = () => {
    setRascunho(null);
    guardarRascunho(jogadorId, arcano.id, null);
    setFalha('');
    setAnuncio('O voto selado voltou para os assentos.');
  };
  // Arrastar a carta grande até um assento dá no mesmo que o botão.
  /** Os assentos não andam durante o arrasto: medir uma vez poupa um layout por movimento. */
  const alvos = useRef<[Escolha, DOMRect][]>([]);
  const assentoSob = ({ point }: PanInfo): Escolha | null =>
    alvos.current.find(([, r]) => point.x > r.left - 24 && point.x < r.right + 24 && point.y - scrollY > r.top - 24 && point.y - scrollY < r.bottom + 24)?.[0] ?? null;
  const largarCarta = (info: PanInfo) => {
    const e = assentoSob(info);
    setSobre(null);
    setArrastando(false);
    if (e && frente) por(e, frente, grande.current?.getBoundingClientRect());
  };

  const ultima = useRef<string | null>(null);
  if (frente) ultima.current = frente;
  const teclas = useRef<(e: KeyboardEvent) => void>(() => {});
  teclas.current = (e) => {
    if (fim || !n) return;
    if (!pronta && atalhoLivre(e) && (e.key === 'Enter' || e.key === ' ')) {
      e.preventDefault();
      return adiantar();
    }
    if (!pronta || !atalhoLivre(e)) return;
    if (e.key === 'Escape') {
      if (segue) setSegue(false);
      else if (amplo && frente && n > 1 && !ocupado) recolher();
      else return;
      e.preventDefault();
      return;
    }
    const escolha = (['primeira', 'segunda'] as const).slice(0, pedidas).find((x) => TECLA[x].toLowerCase() === e.key.toLowerCase());
    if (escolha && frente) {
      e.preventDefault();
      return por(escolha, frente);
    }
    // Com todas na mesa, as setas partem da última que esteve à frente.
    const i = indicados.findIndex((x) => x.id === (frente ?? ultima.current));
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
    apertar(raiz.current, p);
    ceu.ajustar({ energia: REPOUSO + p * 0.75 });
  };
  const selar = async () => {
    const { primeira, segunda } = assentos;
    if (!primeira || !completo || !jogadorId) return;
    const troca = inteiro;
    setLacre('gravando');
    setFalha('');
    setACaminho(null);
    let envio: Envio | undefined;
    try {
      if (vivo.current.fase !== 'votacao') throw new Error('A votação fechou. Este voto não foi gravado.');
      const pedido = api.votar(jogadorId, arcano.id, primeira, segunda);
      envio = acompanharEnvio(jogadorId, arcano.id, { assentos, troca }, pedido, () =>
        avisar({ tipo: 'erro', chave: `voto-${arcano.id}`, duracao: 0, texto: `O seu voto em ${arcano.titulo} não foi aceito pelo banco. ${troca ? 'Vale o voto anterior.' : 'Se a votação ainda estiver aberta, abra a categoria e sele de novo.'}` }));
      await pedido;
    } catch (erro) {
      setLacre('livre');
      ceu.ajustar({ energia: REPOUSO });
      const { codigo } = erro as { codigo?: string };
      if (codigo === 'conexao-caiu' && envio) setACaminho(envio);
      // Fora da sala, quem conta é o aviso do envio.
      else if (raiz.current) largarEnvio(jogadorId, arcano.id);
      setFalha(`${mensagemDe(erro)} ${depoisDaFalha(codigo, troca)}`);
      throw erro;
    }
    setLacre('impresso');
    setAnuncio('Voto selado.');
    const para = centro(estrela.current);
    (['primeira', 'segunda'] as const).slice(0, pedidas).forEach((e, i) => {
      const de = centro(lugarNaTela(raiz.current, e));
      if (!de || !para || reduzido) return;
      setTimeout(() => {
        ceu.efeito({ tipo: 'explosao', ...de, cor: CERA[e], forca: i ? 0.55 : 0.8 });
        ceu.efeito({ tipo: 'cometa', de, para, cor: CERA[e], ms: 760 });
      }, 180 + i * 170);
    });
    animate(1, 0, { duration: 0.7, ease: 'easeOut', onUpdate: (p) => apertar(raiz.current, p) });
    const foiAUltima = !troca && !faltam.length;
    setTimeout(() => {
      som.tocar('acender', { grau: arcano.lugar });
      setPulso((p) => p + 1);
      const onde = centro(estrela.current);
      if (onde && !reduzido) ceu.efeito({ tipo: 'explosao', ...onde, cor: arcano.tintas.papel, forca: 1 });
      ceu.ajustar({ energia: REPOUSO });
    }, reduzido ? 60 : 1120);
    // O botão mostra "Voto selado" antes de dar lugar ao próximo passo.
    setTimeout(() => {
      setLacre('livre');
      if (foiAUltima) setFim(true);
      else if (faltam.length && !troca) setSegue(true);
    }, vistas.length < 3 ? 1800 : 1250);
  };
  // O voto que ficou a caminho: a resposta do banco pode vir minutos depois.
  useEffect(() => {
    if (!aCaminho) return;
    aCaminho.aoResponder = (chegou) => {
      setACaminho(null);
      setFalha(chegou ? '' : `O envio não foi aceito. ${aCaminho.troca ? 'Vale o voto anterior.' : 'Sele de novo.'}`);
      if (chegou) setAnuncio('Voto selado.');
    };
    return () => void (aCaminho.aoResponder = undefined);
  }, [aCaminho]);

  const cabeca = (
    <header className="leitura-cabeca" data-longo={arcano.titulo.length > 26 || undefined}>
      <EstrelaDaSala ref={estrela} className="leitura-estrela" arcano={arcano} quantas={inteiro && !(ocupado && !pulso) ? 1 : 0} pulso={pulso} />
      <div>
        <h1>{arcano.titulo}</h1>
        <p className="leitura-sub">{arcano.subtitulo || arcano.pergunta}</p>
        <Vigilia forma="linha" />
      </div>
    </header>
  );
  const restam = faltam.length + (inteiro || !n ? 0 : 1);
  const conta = (
    <p className="leitura-conta">{restam ? `${restam === 1 ? 'Falta 1 voto seu' : `Faltam ${restam} votos seus`}.` : 'Todos os seus votos estão selados.'}</p>
  );

  if (fim) return <Fim arcanos={arcanos} indicados={todos} votos={votos} ate={agenda?.votacaoFecha} aoVoltar={voltarAoCeu} aoFicar={() => setFim(false)} />;
  if (!carregado) return <div className="leitura leitura-vazia"><Marca nome="papel" /><Carregando texto="Embaralhando" /></div>;
  if (!n)
    return (
      <div className="leitura leitura-vazia" style={vestir(arcano.tintas)}>
        <Marca nome="papel" />
        <Carta arcano={arcano} largura="min(13rem, 30dvh)" prioridade interativa />
        <div className="leitura-aviso">
          <h1>{arcano.titulo}</h1>
          <p>Ninguém chegou à mesa nesta categoria. Se o mestre puser cartas aqui, elas aparecem na hora.</p>
          {proxima ? <Botao variante="principal" onClick={() => irPara(proxima.id)}>Ir para {proxima.titulo}</Botao> : <Botao variante="principal" onClick={voltarAoCeu}>Voltar ao mapa</Botao>}
        </div>
        <Vizinhas arcanoId={arcano.id} setas />
      </div>
    );

  const lequeRecuado = amplo && !!escolhido;
  const aviso = completo ? null : (avisoDaMesa(voto, indicados) ?? (rascunho && !vazio(rascunho) && vazio(assentos) ? 'A carta que você escolheu saiu da mesa.' : null));
  const acoes = naVez && jogadorId && (
    <div className="leitura-acoes">
      {acoesDaCarta(assentos, naVez.id, pedidas).map((a) => (
        <Botao key={a.escolha} variante={a.principal ? 'principal' : 'secundaria'} data-escolha={a.escolha} comSom={false} disabled={ocupado || !pronta} onClick={() => agir(a)}
          aria-keyshortcuts={a.tipo === 'tirar' ? undefined : TECLA[a.escolha]}>
          {rotuloDaAcao(a)}{amplo && a.tipo !== 'tirar' && <kbd aria-hidden="true">{TECLA[a.escolha]}</kbd>}
        </Botao>
      ))}
    </div>
  );
  const voltar = inteiro && valendo && !ocupado && <Botao className="leitura-desfazer" variante="sutil" aria-label="Desfazer a troca e voltar ao voto selado" onClick={desfazer}>Desfazer</Botao>;
  const recado = !jogadorId || ocupado || segue ? null
    : aviso ? <p className="leitura-recado" data-aviso="" role="status"><Icone nome="alerta" />{aviso}</p>
      : completo && !selado ? <p className="leitura-recado" data-falta=""><span aria-hidden="true" />{inteiro ? 'Falta selar a troca.' : pedidas > 1 ? 'Falta selar as duas.' : 'Falta selar.'}{voltar}</p>
        : selado ? <p className="leitura-recado">Voto selado. Dá para trocar até a votação fechar.</p>
          : inteiro ? <p className="leitura-recado">Vale o voto anterior.{voltar}</p>
            : !amplo && proximoAssento && pedidas > 1 ? (
              <p className="leitura-recado" data-guia="">{vazio(assentos) ? 'Escolha duas cartas. A 1ª vale o dobro.' : lugarDe(assentos, frente) ? `Agora deslize até a sua ${ORDINAL[proximoAssento]} escolha.` : `Falta a sua ${ORDINAL[proximoAssento]} escolha.`}</p>
            ) : null;
  const seguir = proxima ? <Botao variante={selado ? 'principal' : 'secundaria'} onClick={() => irPara(proxima.id)}>Ir para {proxima.titulo}</Botao> : <Botao variante="principal" onClick={voltarAoCeu}>Voltar ao mapa</Botao>;
  const cartaVoando = voo && cartas.find((c) => c.id === voo.id);
  return (
    <div ref={raiz} className="leitura" data-amplo={amplo || undefined} data-frente={!!escolhido || undefined} data-esperando={!pronta || undefined} data-arrastando={arrastando || undefined} style={vestir(arcano.tintas)}>
      <Marca nome="papel" />
      {indicados.map((i) => i.midiaId && <Midia key={i.midiaId} id={i.midiaId} aoTer={receber} />)}
      {proxima && pronta && todos[proxima.id]?.map((i) => i.midiaId && <Midia key={i.midiaId} id={i.midiaId} />)}
      <div className="leitura-tela">
        {cabeca}
        <div className="leitura-palco" onClick={adiantar}>
          {(cena === 'chegada' || saindo) && <Chegada arcano={arcano} largura={amplo ? 'min(19rem, 34dvh)' : 'min(52vw, 25dvh)'} virando={saindo} mesa={mesa} />}
          {cena === 'mesa' && (
            <motion.div ref={mesa} className="leitura-mesa" data-recuada={lequeRecuado || undefined} initial={false}
              animate={lequeRecuado ? { scale: 0.4, y: '4.5rem' } : { scale: 1, y: 0 }} transition={reduzido ? { duration: 0 } : { type: 'spring', stiffness: 170, damping: 22 }}>
              <LequeDeCartas key={indicados.map((i) => i.id).join()} arcano={arcano} cartas={cartas} distribuir={!jaVista.current} reveladas={abrirTudo || 'sequencia'}
                intervalo={vistas.length < 3 ? 430 : 260} selecionada={frente} aoSelecionar={escolher} aoAbrir={amplo ? recolher : undefined} seladas={selado ? assentos : undefined} marcadas={selado ? undefined : assentos}
                aoTerminar={terminar} rotulo={`Indicados em ${arcano.titulo}`} />
            </motion.div>
          )}
          {amplo && (
            <AnimatePresence custom={voo?.id}>
              {escolhido && (
                <motion.div key={escolhido.id} className="leitura-frente" custom={voo?.id} exit="sai"
                  variants={{ sai: (emVoo?: string) => (emVoo === escolhido.id ? { opacity: 0, transition: { duration: 0 } } : reduzido ? { opacity: 0, transition: { duration: 0.12 } } : { y: '46vh', scale: 0.35, opacity: 0, transition: { duration: 0.24, ease: [0.5, 0, 0.9, 0.5] } }) }}>
                  <motion.div className="leitura-arrasto" drag={!reduzido && !!jogadorId && !ocupado} dragSnapToOrigin dragElastic={1} dragMomentum={false} whileDrag={{ scale: 0.62, cursor: 'grabbing' }}
                    onDragStart={() => {
                      alvos.current = (['primeira', 'segunda'] as const).flatMap((e) => {
                        const r = lugarNaTela(raiz.current, e)?.getBoundingClientRect();
                        return r ? [[e, r] as [Escolha, DOMRect]] : [];
                      });
                      setArrastando(true);
                    }} onDrag={(_, i) => setSobre(assentoSob(i))} onDragEnd={(_, i) => largarCarta(i)}>
                    <CartaNaFrente ref={grande} de={origem} arcano={arcano} indicado={escolhido} imagem={escolhido.midiaId ? imagens[escolhido.midiaId] : null} escolha={lugarDe(assentos, escolhido.id)} selada={selado} />
                  </motion.div>
                </motion.div>
              )}
            </AnimatePresence>
          )}
        </div>

        <div className="leitura-painel">
          {!naVez ? (
            <div className="leitura-dica">
              {n > 1 && <ul className="leitura-nomes">{indicados.map((i) => <li key={i.id}><button type="button" onClick={() => escolher(i.id)}>{i.nome}</button></li>)}</ul>}
              <p>{vazio(assentos) ? 'Escolha uma carta para ler de perto.' : proximoAssento ? `Agora, a sua ${ORDINAL[proximoAssento]} escolha.` : 'Abra uma carta para ler ou trocar.'}</p>
              {amplo && conta}
            </div>
          ) : (
            <>
              <div className="leitura-texto" aria-live="polite">
                <motion.div key={naVez.id} initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 0.18, delay: amplo && !reduzido ? 0.08 : 0 }}><Ficha de={naVez} /></motion.div>
                {/* No celular a altura é a da ficha mais longa: a carta não muda de tamanho ao deslizar, e o texto nunca fica embaixo dos assentos. */}
                {!amplo && indicados.map((i) => i.id !== naVez.id && <div key={i.id} className="leitura-molde" aria-hidden="true"><Ficha de={i} /></div>)}
              </div>
              {n === 1 && !inteiro && vazio(assentos) && <p className="leitura-nota">Só uma carta chegou até aqui, então basta a 1ª escolha.</p>}
              {amplo && acoes}
              {amplo && n > 1 && <Botao className="leitura-todas" variante="sutil" icone="esquerda" disabled={ocupado} onClick={recolher}>Ver todas na mesa</Botao>}
            </>
          )}
        </div>

        <section className="leitura-voto" aria-label="O seu voto" data-pronta={pronta || undefined}>
          {!jogadorId ? <p className="leitura-nota">Você entrou como mestre, sem carta própria. Só os jogadores selam votos.</p> : (
            <>
              <Assentos arcano={arcano} cartas={cartas} assentos={assentos} pedidas={pedidas} selado={selado} proximo={pronta ? proximoAssento : null} frente={pronta ? frente : null} chegando={voo?.escolha ?? null}
                sobre={sobre} travado={ocupado || !pronta} aoTocar={tocarAssento} aoInverter={() => guardar(inverter(assentos))} />
              {falha ? <p className="leitura-recado" data-falha="" role="alert"><Icone nome="alerta" />{falha}</p> : recado}
              {!amplo && !segue && acoes}
              {pronta && (completo || ocupado) && (
                <div className="leitura-fecho">
                  {segue && proxima ? <ASeguir arcano={proxima} faltam={faltam.length} aoIr={() => irPara(proxima.id)} aoFicar={() => setSegue(false)} />
                    : ocupado || !selado ? (
                      <SegurarParaSelar className="leitura-selar" lacres={pedidas > 1 ? ['primeira', 'segunda'] : ['primeira']} rotulo={inteiro && !ocupado ? 'Segurar para selar a troca' : 'Segurar para selar'}
                        rotuloSelado="Voto selado" rotuloGravando="Gravando o voto" rotuloFalhou={aCaminho ? 'Esperando a conexão' : undefined} aoProgredir={progredir} aoSelar={selar} />
                    ) : seguir}
                </div>
              )}
            </>
          )}
          {amplo && !segue && escolhido && conta}
          <p className="so-leitor" role="status">{anuncio}</p>
        </section>
      </div>
      {cartaVoando && <CartaEmVoo key={voo.vez} voo={voo} arcano={arcano} carta={cartaVoando} raiz={raiz} aoPousar={pousar} />}
      {!amplo && pronta && conta}
      {(amplo || pronta) && <Vizinhas arcanoId={arcano.id} />}
    </div>
  );
}

function Ficha({ de }: { de: Indicado }) {
  return (
    <>
      <h2 data-longo={de.nome.length > 34 || undefined}>{de.nome}</h2>
      {de.origem && <p className="leitura-origem">{de.origem}</p>}
      {de.detalhe && <p className="leitura-detalhe" data-longo={de.detalhe.length > 130 || undefined}>{de.detalhe}</p>}
    </>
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

/** O que falta a `eu`, contado de onde nasceu, para cobrir `carta`. A caixa de uma carta girada é maior que ela; a matriz diz o tamanho certo. */
function sobreCarta(carta: HTMLElement, eu: HTMLElement) {
  const { a, b } = new DOMMatrix(getComputedStyle(carta).transform);
  const pai = eu.parentElement!.getBoundingClientRect(), ate = centro(carta)!;
  return { x: ate.x - pai.left - eu.offsetLeft - eu.offsetWidth / 2, y: ate.y - pai.top - eu.offsetTop - eu.offsetHeight / 2, scale: (carta.offsetWidth * Math.hypot(a, b)) / (eu.offsetWidth || 1), rotate: (Math.atan2(b, a) * 180) / Math.PI };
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
    // O maço nasce num quadro e acerta o tamanho no outro; antes disso não há onde pousar.
    let q = requestAnimationFrame(() => (q = requestAnimationFrame(() => {
      const eu = corpo.current!;
      const maco = mesa.current?.querySelector<HTMLElement>('.leque-carta');
      // Pousa na carta de cima, no lugar, no tamanho e no ângulo dela: quando esta some, nada salta.
      const pouso = maco ? sobreCarta(maco, eu) : { scale: 0.8 };
      animate(eu, pouso, { duration: 0.4, ease: [0.5, 0, 0.2, 1] });
    })));
    return () => cancelAnimationFrame(q);
  }, [virando, mesa]);
  return <div className="leitura-chegada" aria-hidden="true"><div ref={corpo}><Carta arcano={arcano} largura={largura} prioridade virada={virando} /></div></div>;
}

function CartaNaFrente({ de, arcano, indicado, imagem, escolha, selada, ref }: { de: DOMRect | null; arcano: Arcano; indicado: Indicado; imagem?: string | null; escolha: Escolha | null; selada: boolean; ref: React.RefObject<HTMLDivElement | null> }) {
  const reduzido = useMovimentoReduzido();
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el || reduzido) return;
    el.style.transform = 'none';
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
        <Carta arcano={arcano} indicado={{ nome: indicado.nome, origem: indicado.origem, imagem }} largura="var(--grande)" prioridade interativa selada={selada && (escolha ?? false)} marcada={escolha ?? undefined} />
      </div>
    </div>
  );
}
