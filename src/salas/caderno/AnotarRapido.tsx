/*
 * Depois da sessão, no celular, com sono: escreve primeiro, escolhe a categoria depois.
 */
import { useDeferredValue, useEffect, useMemo, useRef, useState } from 'react';
import { ceu } from '@/ceu/contrato';
import { api, LIMITES } from '@/nucleo/api';
import { useArcanos, useCitados, useConfig, useElenco, useMinhasIndicacoes } from '@/nucleo/dados';
import { campanhasDe, jaDefinida } from '@/nucleo/regras';
import { useSessao } from '@/nucleo/sessao';
import type { Arcano, NovaIndicacao } from '@/nucleo/tipos';
import { som } from '@/som';
import { AreaTexto, Botao, Folha, Icone, Selecao, semAcento, useMovimentoReduzido } from '@/ui';
import { esperar, usePresas } from '../indicacao/aCaminho';
import { useSemApagadas } from '../indicacao/apagar';
import { EstrelaDaSala } from '../indicacao/EstrelaDaSala';
import { comoTexto, daCategoria, deduzirCampanha, faltaCampanha, juntarNomes, mesmaCoisa } from '../indicacao/modelo';
import { useRascunho } from '../indicacao/rascunho';
import { copiar, mensagemDe, useTeclado } from '../indicacao/util';
import { palpitar } from './palpites';
import { Selo } from './Selo';
import '../indicacao/papel.css';
import './anotar.css';

export interface AnotarRapidoProps {
  aberto: boolean;
  aoFechar: () => void;
  /** Já abre com a categoria escolhida. */
  arcanoId?: string;
}

export function AnotarRapido({ aberto, aoFechar, arcanoId }: AnotarRapidoProps) {
  const jogadorId = useSessao((s) => s.jogadorId);
  // Guarda a última abertura enquanto a folha sai.
  const [vez, setVez] = useState(0);
  const antes = useRef(aberto);
  if (aberto !== antes.current) {
    antes.current = aberto;
    if (aberto) setVez((v) => v + 1);
  }
  if (!jogadorId) return null;
  return <Anotacao key={vez} jogadorId={jogadorId} aberto={aberto} aoFechar={aoFechar} arcanoId={arcanoId} />;
}

const NO_TOPO = 4;

function Anotacao({ jogadorId, aberto, aoFechar, arcanoId }: AnotarRapidoProps & { jogadorId: string }) {
  const todos = useArcanos();
  const arcanos = useMemo(() => todos.filter((a) => !jaDefinida(a)), [todos]);
  const elenco = useElenco();
  const { fase, maxIndicacoes, carregando } = useConfig();
  const minhas = useSemApagadas(useMinhasIndicacoes().valor);
  const { escrita, id, mudar, limpar } = useRascunho(jogadorId, 'rapida');
  const presa = usePresas().has(id);
  const [escolhido, setEscolhido] = useState<string | null>(arcanoId ?? null);
  const [tirados, setTirados] = useState<ReadonlySet<string>>(new Set());
  const [filtro, setFiltro] = useState('');
  const [enviando, setEnviando] = useState(false);
  const [falta, setFalta] = useState<'texto' | 'campanha' | 'categoria' | null>(null);
  const [falha, setFalha] = useState('');
  const [feita, setFeita] = useState<{ arcano: Arcano; texto: string; quantas: number } | null>(null);
  const reduzido = useMovimentoReduzido();
  const texto = useRef<HTMLTextAreaElement>(null);
  const campanha = useRef<HTMLDivElement>(null);
  const categorias = useRef<HTMLFieldSetElement>(null);
  const estrela = useRef<HTMLSpanElement>(null);
  useTeclado();

  const adiado = useDeferredValue(escrita.texto);
  const palpite = useMemo(() => palpitar(adiado, arcanos, elenco), [adiado, arcanos, elenco]);
  const contas = useMemo(() => {
    const c: Record<string, number> = {};
    // A que está nesta folha não conta: depois de uma resposta perdida, ela já pode ter chegado.
    for (const i of minhas) if (i.id !== id) c[i.arcanoId] = (c[i.arcanoId] ?? 0) + 1;
    return c;
  }, [minhas, id]);
  const cheia = (a: Arcano) => maxIndicacoes > 0 && (contas[a.id] ?? 0) >= maxIndicacoes;
  const aberta = fase === 'indicacoes' || carregando;

  const porId = new Map(arcanos.map((a) => [a.id, a]));
  // A que encheu deixa de valer, mesmo escolhida antes ou trazida pelo caderno.
  const marcada = escolhido ? porId.get(escolhido) : undefined;
  const arcano = marcada && !cheia(marcada) ? marcada : undefined;

  // Aparece só quem já foi indicado na categoria escolhida; na cena, ninguém. A campanha sai de todos os que o texto cita.
  const daqui = useCitados(arcano?.id);
  const achados = palpite.citados.filter((c) => !tirados.has(c.id));
  const citados = arcano?.alvo === 'momento' ? [] : daCategoria(achados, daqui);

  const topo = palpite.arcanos.filter((x) => !(maxIndicacoes > 0 && (contas[x] ?? 0) >= maxIndicacoes)).slice(0, NO_TOPO);
  // A escolhida nunca some da vista quando os palpites mudam.
  if (arcano && !topo.includes(arcano.id) && topo.length) topo.splice(NO_TOPO - 1, 1, arcano.id);
  const achou = semAcento(filtro.trim());
  const resto = arcanos.filter((a) => (achou ? semAcento(`${a.titulo} ${a.nome} ${a.subtitulo ?? ''} ${a.convite}`).includes(achou) : !topo.includes(a.id)));

  const campanhas = campanhasDe(elenco);
  const campanhaId = escrita.campanhaTocada ? escrita.campanhaId : deduzirCampanha(achados.map((c) => ({ id: c.id, nome: c.nome })), elenco);

  const montar = (): NovaIndicacao => {
    const quem = juntarNomes(citados.filter((c) => c.tipo !== 'campanha').map((c) => ({ id: c.id, nome: c.nome })));
    return {
      texto: escrita.texto.trim(), ...(quem && { quem }), ...(campanhaId && { campanhaId }),
      ...(citados.length && { elencoIds: Object.fromEntries(citados.map((c) => [c.id, true as const])) }),
    };
  };
  const enviar = async () => {
    if (enviando || presa) return;
    setFalha('');
    if (escrita.texto.trim().length < 2) {
      setFalta('texto');
      som.tocar('erro');
      return texto.current?.focus();
    }
    if (faltaCampanha(campanhaId, elenco)) {
      setFalta('campanha');
      som.tocar('erro');
      return campanha.current?.querySelector('select')?.focus();
    }
    if (!arcano) {
      setFalta('categoria');
      som.tocar('erro');
      categorias.current?.scrollIntoView({ block: 'start', behavior: reduzido ? 'auto' : 'smooth' });
      return categorias.current?.querySelector('input')?.focus({ preventScroll: true });
    }
    const nova = montar();
    const jaLa = minhas.find((i) => i.id === id);
    if (minhas.some((i) => i.id !== id && i.arcanoId === arcano.id && mesmaCoisa(i, nova))) {
      som.tocar('erro');
      return setFalha(`Você já anotou exatamente isto em ${arcano.titulo}.`);
    }
    setEnviando(true);
    const concluir = () => {
      if (arcano.alvo === 'momento') void api.mostrarCena(arcano.id, nova);
      som.tocar('sussurro');
      navigator.vibrate?.(12);
      setFeita({ arcano, texto: nova.texto, quantas: (contas[arcano.id] ?? 0) + 1 });
      limpar();
    };
    const falhou = (erro: unknown) => {
      som.tocar('erro');
      setFalha(`${mensagemDe(erro)} O texto continua aqui.`);
    };
    try {
      if (jaLa && jaLa.arcanoId === arcano.id) await api.editarIndicacao(jaLa, nova);
      else await api.indicar(jogadorId, arcano.id, nova, id);
      concluir();
    } catch (erro) {
      falhou(erro);
      // Só demorou: continua esperando, com o texto à vista.
      await esperar(id, erro)?.then(concluir, falhou);
    }
    setEnviando(false);
  };

  useEffect(() => {
    if (!feita) return;
    const t = setTimeout(() => {
      som.tocar('acender', { grau: feita.quantas });
      const r = estrela.current?.getBoundingClientRect();
      if (r && !reduzido) ceu.efeito({ tipo: 'explosao', x: r.left + r.width / 2, y: r.top + r.height / 2, cor: feita.arcano.tintas.papel, forca: 0.7 });
    }, 320);
    return () => clearTimeout(t);
  }, [feita, reduzido]);

  const outra = () => {
    setFeita(null);
    setEscolhido(arcanoId ?? null);
    setTirados(new Set());
    setFiltro('');
    setFalta(null);
    setTimeout(() => texto.current?.focus());
  };
  const opcao = (a: Arcano) => (
    <label key={a.id} className="anotar-opcao" data-cheia={cheia(a) || undefined}>
      <input type="radio" name="anotar-categoria" value={a.id} checked={arcano?.id === a.id} disabled={cheia(a)}
        onChange={() => { som.tocar('toque', { grau: a.lugar }); setEscolhido(a.id); setFalta(null); }} />
      <Selo arcano={a} tamanho="2.25rem" />
      <span><strong>{a.titulo}</strong>{cheia(a) ? <small>{maxIndicacoes === 1 ? 'Já tem a sua' : `Já tem as suas ${maxIndicacoes}`}</small> : contas[a.id] ? <small>{contas[a.id] === 1 ? 'Uma sua' : `${contas[a.id]} suas`}</small> : null}</span>
    </label>
  );

  if (feita)
    return (
      <Folha aberta={aberto} aoFechar={aoFechar} titulo="Indicação anotada" rodape={
        <>
          <Botao onClick={aoFechar}>Fechar</Botao>
          <Botao variante="principal" icone="editar" ref={(b) => b?.focus()} onClick={outra}>Anotar outra</Botao>
        </>
      }>
        <div className="anotar-feita">
          <EstrelaDaSala ref={estrela} arcano={feita.arcano} quantas={feita.quantas} />
          <p className="anotar-feita-texto">{feita.texto}</p>
          <p>{feita.arcano.titulo}. {feita.quantas === 1 ? 'É a sua primeira aqui.' : `Você já tem ${feita.quantas} aqui.`}</p>
        </div>
      </Folha>
    );
  return (
    <Folha aberta={aberto} aoFechar={aoFechar} titulo="O que aconteceu na mesa?" rodape={
      aberta ? <Botao className="anotar-enviar" variante="principal" icone="editar" gravando={enviando || presa} comSom={false} onClick={() => void enviar()}>{falha ? 'Tentar de novo' : arcano ? `Anotar em ${arcano.titulo}` : 'Anotar'}</Botao>
        : <Botao icone="copiar" onClick={() => void copiar(comoTexto({ texto: escrita.texto }, arcano?.titulo ?? 'Indicação'))}>Copiar texto</Botao>
    }>
      <form className="anotar" noValidate onSubmit={(e) => { e.preventDefault(); void enviar(); }}
        onKeyDown={(e) => {
          if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) {
            e.preventDefault();
            void enviar();
          }
        }}>
        <AreaTexto ref={texto} data-foco-inicial="" rotulo="O que aconteceu na mesa?" semRotulo ajuda="Só o mestre sabe que foi você. Em categoria de cena, o texto aparece para todos na escolha rápida." valor={escrita.texto} aoMudar={(t) => { mudar({ texto: t }); setFalta(null); setFalha(''); }}
          placeholder="Escreva do seu jeito. A categoria vem depois." maxLength={LIMITES.texto} linhas={2} linhasMaximas={6} erro={falta === 'texto' ? 'Conte o que aconteceu, nem que seja em três palavras.' : null} />
        {citados.length > 0 && (
          <div className="anotar-citados">
            <span>Com</span>
            {citados.map((c) => (
              <span key={c.id} className="ui-ficha"><Icone nome={c.tipo} /><span>{c.nome}</span>
                <button type="button" aria-label={`Não é ${c.nome}`} onClick={() => setTirados((s) => new Set(s).add(c.id))}><Icone nome="fechar" tamanho="1rem" /></button></span>
            ))}
          </div>
        )}
        {campanhas.length > 0 && (
          <div ref={campanha}>
            <Selecao rotulo="De qual campanha?" vazio="Escolha a campanha" opcoes={campanhas.map((c) => ({ valor: c.id, rotulo: c.nome }))} valor={campanhaId}
              aoMudar={(v) => { mudar({ campanhaId: v, campanhaTocada: true }); setFalta(null); }} erro={falta === 'campanha' ? 'Escolha de qual campanha é.' : null} />
          </div>
        )}
        {falha && <p className="anotar-falha" role="alert"><Icone nome="alerta" />{falha}</p>}
        {!aberta && <p className="anotar-falha" role="alert"><Icone nome="cadeado" />As indicações fecharam. Copie o texto e fale com o mestre.</p>}
        <fieldset ref={categorias} className="anotar-categorias">
          <legend>{topo.length ? 'Tem cara de' : 'Em qual categoria?'}</legend>
          {falta === 'categoria' && <p className="anotar-falha" role="alert"><Icone nome="alerta" />Escolha a categoria.</p>}
          {topo.length > 0 && !achou && <div className="anotar-grade">{topo.map((x) => porId.get(x)).filter((a): a is Arcano => !!a).map(opcao)}</div>}
          {topo.length > 0 && !achou && <p className="anotar-sub">Ou outra</p>}
          <div className="ui-caixa anotar-busca">
            <Icone nome="busca" />
            <input type="search" aria-label="Buscar categoria" placeholder="Buscar categoria" value={filtro} data-nao-guardar="" autoComplete="off" onChange={(e) => setFiltro(e.target.value)}
              onKeyDown={(e) => {
                if (e.key !== 'Enter' || e.ctrlKey || e.metaKey) return;
                e.preventDefault();
                const unica = resto.find((a) => !cheia(a));
                if (achou && unica) {
                  setEscolhido(unica.id);
                  setFalta(null);
                  som.tocar('toque');
                }
              }} />
          </div>
          <div className="anotar-grade">{resto.map(opcao)}</div>
          {!resto.length && <p className="anotar-sub">Nenhuma categoria com “{filtro.trim()}”.</p>}
        </fieldset>
      </form>
    </Folha>
  );
}
