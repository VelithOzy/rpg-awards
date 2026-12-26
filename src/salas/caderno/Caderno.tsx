/*
 * O caderno de campo: tudo o que a pessoa anotou no período. É a tela de quem volta.
 * No desktop é um livro aberto, com a página da direita rolando; no celular, uma página só.
 */
import { AnimatePresence, motion } from 'motion/react';
import { memo, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import { useLocation } from 'wouter';
import { gravar, ler } from '@/casca/guardado';
import { dataLonga } from '@/casca/prazo';
import { ceu } from '@/ceu/contrato';
import { useConfig, useElenco, useEu, useMinhasIndicacoes, useTodosArcanos } from '@/nucleo/dados';
import { jaDefinida } from '@/nucleo/regras';
import { useSessao } from '@/nucleo/sessao';
import type { Arcano, Indicacao, ItemElenco } from '@/nucleo/tipos';
import { som } from '@/som';
import { Abas, Botao, BotaoIcone, Carregando, Icone, semAcento, Sigilo, useMovimentoReduzido } from '@/ui';
import { Marca } from '@/ui/marca';
import { useAosPoucos } from '../aosPoucos';
import { apagarComVolta, consumarApagadas, useSemApagadas } from '../indicacao/apagar';
import { apoioDe, Data } from '../indicacao/Bilhete';
import { Edicao } from '../indicacao/Edicao';
import { Prazo } from '../indicacao/Indicacao';
import { useAgora } from '../indicacao/useAgora';
import { comoTexto, formaDoAlvo, paraNova } from '../indicacao/modelo';
import { nomeDoDia } from '../indicacao/quando';
import { apagarRascunho, lerRascunhos } from '../indicacao/rascunho';
import { copiar, useMidiaCss, useTeclado } from '../indicacao/util';
import { AnotarRapido } from './AnotarRapido';
import { Selo } from './Selo';
import '../indicacao/indicacao.css';
import './caderno.css';

type Modo = 'categoria' | 'data';
const CHAVE_MODO = 'rpga:caderno:modo';
const CHAVE_ABERTO = 'rpga:caderno:aberto';
const MUITAS = 8;
const plural = (n: number, um: string, varios: string) => (n === 1 ? um : `${n} ${varios}`);

export default function Caderno() {
  const jogadorId = useSessao((s) => s.jogadorId);
  const eu = useEu();
  const { valor, carregando } = useMinhasIndicacoes();
  const minhas = useSemApagadas(valor);
  const todosArcanos = useTodosArcanos();
  const elenco = useElenco();
  const { fase, maxIndicacoes } = useConfig();
  const aberta = fase === 'indicacoes';
  const agora = useAgora();
  const reduzido = useMovimentoReduzido();
  const livro = useMidiaCss('(min-width: 60rem) and (min-height: 34rem)');
  const [, navegar] = useLocation();
  const [modo, setModo] = useState<Modo>(() => (ler(CHAVE_MODO, 'aba') === 'data' ? 'data' : 'categoria'));
  const [busca, setBusca] = useState('');
  const [anotando, setAnotando] = useState<{ arcanoId?: string } | null>(null);
  const [folhas, setFolhas] = useState(0);
  const [viradas, setViradas] = useState(0);
  const [abrindo, setAbrindo] = useState(() => !reduzido && !ler(CHAVE_ABERTO, 'aba'));
  const pagina = useRef<HTMLDivElement>(null);
  useTeclado();

  useEffect(() => {
    ceu.ajustar({ veu: 0.5 });
    return () => {
      ceu.ajustar({ veu: 0 });
      consumarApagadas();
    };
  }, []);

  const terminarAbertura = () => {
    gravar(CHAVE_ABERTO, 'sim', 'aba');
    setAbrindo(false);
  };

  const porId = useMemo(() => new Map(todosArcanos.map((a) => [a.id, a])), [todosArcanos]);
  const alvo = semAcento(busca.trim());
  const achadas = useMemo(() => {
    if (!alvo) return minhas;
    const palavras = alvo.split(/\s+/);
    return minhas.filter((i) => {
      const a = porId.get(i.arcanoId);
      const tudo = semAcento([i.texto, i.motivo, i.quem, elenco.find((e) => e.id === i.campanhaId)?.nome, a?.titulo, a?.nome].filter(Boolean).join(' '));
      return palavras.every((p) => tudo.includes(p));
    });
  }, [alvo, minhas, porId, elenco]);

  const mudarModo = (m: Modo) => {
    gravar(CHAVE_MODO, m, 'aba');
    setModo(m);
    setFolhas((n) => n + 1);
    som.tocar('virar', { volume: 0.5 });
    pagina.current?.scrollTo({ top: 0 });
  };
  const porArcano = useMemo(() => {
    const m = new Map<string, Indicacao[]>();
    for (const i of achadas) m.set(i.arcanoId, [...(m.get(i.arcanoId) ?? []), i]);
    return m;
  }, [achadas]);
  const dias = useMemo(() => (modo === 'data' ? porDia(achadas, agora) : []), [modo, achadas, agora]);
  const comAlgo = useMemo(() => todosArcanos.filter((a) => porArcano.has(a.id)), [todosArcanos, porArcano]);
  const ativos = useMemo(() => todosArcanos.filter((a) => a.ativo && !jaDefinida(a)), [todosArcanos]);
  // Um caderno cheio são centenas de linhas: a primeira tela abre já, e o resto entra nas folgas seguintes.
  const [pagTrechos, todosOsTrechos] = useAosPoucos(Math.max(todosArcanos.length, dias.length), 1, 2, modo);
  const [pagSelos] = useAosPoucos(ativos.length, 0, 6);
  const irAoTrecho = useCallback((id: string) => {
    flushSync(todosOsTrechos);
    const el = document.getElementById(`trecho-${id}`);
    el?.scrollIntoView({ block: 'start', behavior: reduzido ? 'auto' : 'smooth' });
    el?.focus({ preventScroll: true });
  }, [reduzido, todosOsTrechos]);
  const abrirSala = useCallback((id: string) => navegar(`/arcano/${id}`), [navegar]);
  const somar = useCallback((arcanoId: string) => setAnotando({ arcanoId }), []);

  if (!jogadorId)
    return (
      <div className="caderno caderno-vazio">
        <Marca nome="papel" />
        <h1>Este caderno é dos jogadores</h1>
        <p>Você entrou como mestre, sem carta própria. As indicações do grupo estão na sua mesa.</p>
        <Botao variante="principal" onClick={() => navegar('/mestre/indicacoes')}>Ver as indicações do grupo</Botao>
      </div>
    );
  if (carregando) return <div className="caderno caderno-vazio"><Marca nome="papel" /><Carregando texto="Abrindo o caderno" /></div>;

  const contas = new Map<string, number>();
  for (const i of minhas) contas.set(i.arcanoId, (contas.get(i.arcanoId) ?? 0) + 1);
  const vazias = ativos.filter((a) => !contas.has(a.id));
  const nome = eu?.nome.split(' ')[0] ?? 'Meu';
  const primeira = minhas[0]?.em;

  return (
    <div className="caderno" data-livro={livro || undefined} data-abrindo={(abrindo && livro) || undefined}>
      <Marca nome="papel" />
      {livro && <Marca nome="livro" />}
      <div className="caderno-capa">
        <div className="caderno-tampa">
        <section className="caderno-pagina caderno-rosto papel" aria-label="Folha de rosto">
          <div className="caderno-dragao" aria-hidden="true" />
          <header>
            {eu && <Sigilo indice={eu.sigilo} tamanho="4rem" />}
            <h1>Caderno de {nome}</h1>
          </header>
          <p className="caderno-resumo">
            {!minhas.length ? (aberta ? 'Ainda em branco. O que a mesa viveu este ano?' : fase === 'vespera' ? 'Em branco, por enquanto. As indicações ainda não abriram.' : 'Este caderno ficou em branco.')
              : `${plural(minhas.length, 'Uma indicação', 'indicações')}${minhas.length > 1 ? `, desde ${dataLonga(primeira!)}` : ' até aqui'}. ${aberta ? 'Aconteceu algo desde a última sessão?' : 'As indicações fecharam; o caderno ficou para reler.'}`}
          </p>
          {aberta && <Botao className="caderno-anotar" variante="principal" tamanho="g" icone="editar" onClick={() => setAnotando({})}>Anotar uma indicação</Botao>}
          <Prazo aberta={aberta} leitor="Só o mestre lê o que você anota, com o seu nome. Nomes novos aparecem para todos na busca da categoria, sem dizer de quem vieram." />
          <Metades jogadorId={jogadorId} arcanos={ativos} elenco={elenco} aberta={aberta} aoAbrir={(id) => (id === 'rapida' ? setAnotando({}) : navegar(`/arcano/${id}`))} />
          {livro && (
            <nav className="caderno-selos" aria-label="Categorias">
              {ativos.slice(0, pagSelos).map((a) => {
                const n = contas.get(a.id) ?? 0;
                return (
                  <button key={a.id} type="button" title={a.titulo} aria-label={`${a.titulo}: ${n ? plural(n, 'uma indicação', 'indicações') : 'em branco'}`}
                    onClick={() => {
                      som.tocar('toque', { grau: a.lugar });
                      if (modo === 'data' || alvo) {
                        setBusca('');
                        if (modo === 'data') mudarModo('categoria');
                        setTimeout(() => irAoTrecho(n ? a.id : 'brancas'), 60);
                      } else irAoTrecho(n ? a.id : 'brancas');
                    }}>
                    <Selo arcano={a} vazio={!n} tamanho="100%" />
                    {n > 1 && <span className="caderno-selo-conta">{n}</span>}
                  </button>
                );
              })}
            </nav>
          )}
        </section>
        </div>

        <div className="caderno-tampa">
        <section className="caderno-pagina caderno-folhas papel" aria-label="Minhas indicações">
          <span className="caderno-fita" aria-hidden="true" />
          {minhas.length > 0 && (
            <div className="caderno-topo">
              <Abas rotulo="Ordem do caderno" atual={modo} aoMudar={(m) => m !== modo && mudarModo(m)} abas={[{ id: 'categoria', rotulo: 'Por categoria' }, { id: 'data', rotulo: 'Por data' }]} />
              {minhas.length > MUITAS && (
                <div className="ui-caixa caderno-busca">
                  <Icone nome="busca" />
                  <input type="search" value={busca} onChange={(e) => setBusca(e.target.value)} data-nao-guardar="" placeholder="Buscar no caderno" aria-label="Buscar no caderno" autoComplete="off" />
                </div>
              )}
            </div>
          )}
          <div ref={pagina} className="caderno-rolo" tabIndex={livro ? 0 : undefined} role={livro ? 'region' : undefined} aria-label={livro ? 'Página do caderno' : undefined}>
            <p className="so-leitor" role="status">{alvo && `${achadas.length} encontradas`}</p>
            {alvo && !achadas.length && <p className="caderno-nada">Nada com “{busca.trim()}” no caderno.</p>}
            {modo === 'categoria' ? (
              <>
                {comAlgo.slice(0, pagTrechos).map((a) => <Trecho key={a.id} arcano={a} itens={porArcano.get(a.id)!} elenco={elenco} agora={agora} aberta={aberta && a.ativo} cheia={maxIndicacoes > 0 && (contas.get(a.id) ?? 0) >= maxIndicacoes} aoAbrirSala={abrirSala} aoSomar={somar} />)}
                {aberta && !alvo && vazias.length > 0 && pagTrechos > comAlgo.length && (
                  <section id="trecho-brancas" className="caderno-brancas" tabIndex={-1} aria-labelledby="caderno-brancas-t">
                    <h2 id="caderno-brancas-t">{minhas.length ? 'Páginas em branco' : 'Por onde começar'}</h2>
                    <ul>
                      {vazias.slice(0, (pagTrechos - comAlgo.length) * 2).map((a) => (
                        <li key={a.id}>
                          <button type="button" onClick={() => navegar(`/arcano/${a.id}`)}>
                            <Selo arcano={a} vazio tamanho="2.5rem" />
                            <span><strong>{a.titulo}</strong><span>{a.convite}</span></span>
                          </button>
                        </li>
                      ))}
                    </ul>
                  </section>
                )}
              </>
            ) : dias.slice(0, pagTrechos).map(([dia, itens]) => (
              <section key={dia} className="caderno-trecho caderno-dia" aria-label={dia}>
                <h2>{dia}</h2>
                <ul><AnimatePresence initial={false}>{itens.map((i) => <Linha key={i.id} i={i} arcano={porId.get(i.arcanoId)!} elenco={elenco} agora={agora} aberta={aberta && !!porId.get(i.arcanoId)?.ativo} comData={false} aoAbrirSala={abrirSala} />)}</AnimatePresence></ul>
              </section>
            ))}
          </div>
          {livro && !reduzido && folhas > 0 && viradas < folhas && <span key={folhas} className="caderno-virada" aria-hidden="true" onAnimationEnd={() => setViradas(folhas)} />}
        </section>
        </div>
        {abrindo && livro && <div className="caderno-frente" aria-hidden="true" onAnimationEnd={terminarAbertura}><span /></div>}
      </div>
      <AnotarRapido aberto={!!anotando} arcanoId={anotando?.arcanoId} aoFechar={() => setAnotando(null)} />
    </div>
  );
}

/** Mais recente primeiro: quem volta quer ver onde parou. */
function porDia(lista: Indicacao[], agora: number): [string, Indicacao[]][] {
  const dias = new Map<string, Indicacao[]>();
  for (const i of [...lista].sort((a, b) => b.em - a.em)) {
    const d = nomeDoDia(i.em, agora);
    dias.set(d, [...(dias.get(d) ?? []), i]);
  }
  return [...dias];
}

interface DaLinha { arcano: Arcano; elenco: ItemElenco[]; agora: number; aberta: boolean; aoAbrirSala: (arcanoId: string) => void }

const Trecho = memo(function Trecho({ arcano: a, itens, aberta, cheia, aoAbrirSala, aoSomar, ...resto }: DaLinha & { itens: Indicacao[]; cheia: boolean; aoSomar: (arcanoId: string) => void }) {
  return (
    <section id={`trecho-${a.id}`} className="caderno-trecho" tabIndex={-1} aria-label={a.titulo}>
      <header>
        <Selo arcano={a} tamanho="3.25rem" />
        <div>
          <h2>{aberta ? <button type="button" onClick={() => aoAbrirSala(a.id)}>{a.titulo}</button> : a.titulo}</h2>
          <p>{a.ativo ? a.convite : 'O mestre tirou esta categoria do jogo.'}</p>
        </div>
        {aberta && !cheia && <BotaoIcone icone="mais" rotulo="Somar outra" aria-label={`Somar outra em ${a.titulo}`} dica="esquerda" onClick={() => aoSomar(a.id)} />}
      </header>
      <ul><AnimatePresence initial={false}>{itens.map((i) => <Linha key={i.id} i={i} arcano={a} aberta={aberta} comData aoAbrirSala={aoAbrirSala} {...resto} />)}</AnimatePresence></ul>
    </section>
  );
});

const Linha = memo(function Linha({ i, arcano, elenco, agora, aberta, comData, aoAbrirSala }: DaLinha & { i: Indicacao; comData: boolean }) {
  const [editando, setEditando] = useState(false);
  const reduzido = useMovimentoReduzido();
  const apoio = apoioDe(i, elenco);
  return (
    <motion.li className="caderno-linha" data-editando={editando || undefined} initial={{ opacity: 0 }} animate={{ opacity: 1 }}
      exit={reduzido ? { opacity: 0, transition: { duration: 0.1 } } : { opacity: 0, x: -30, transition: { duration: 0.18 } }}>
      {editando ? <Edicao indicacao={i} arcano={arcano} elenco={elenco} aoFechar={() => setEditando(false)} /> : (
        <>
          <div className="caderno-margem">{comData ? <Data i={i} agora={agora} /> : <Selo arcano={arcano} tamanho="2.25rem" />}</div>
          <div className="caderno-escrito">
            {!comData && (aberta ? <button type="button" className="caderno-de" onClick={() => aoAbrirSala(arcano.id)}>{arcano.titulo}</button> : <span className="caderno-de">{arcano.titulo}</span>)}
            <p className="caderno-texto">{i.texto}</p>
            {i.motivo && <p className="caderno-motivo">{i.motivo}</p>}
            {apoio && <p className="caderno-apoio">{apoio}</p>}
          </div>
          {aberta && (
            <div className="caderno-acoes">
              <BotaoIcone icone="editar" rotulo="Editar" dica="cima" aria-label={`Editar: ${i.texto}`} onClick={() => setEditando(true)} />
              <BotaoIcone icone="lixeira" rotulo="Apagar" dica="cima" aria-label={`Apagar: ${i.texto}`} onClick={() => apagarComVolta(i)} />
            </div>
          )}
        </>
      )}
    </motion.li>
  );
});

/** Bilhetes que ficaram pela metade neste aparelho. */
function Metades({ jogadorId, arcanos, elenco, aberta, aoAbrir }: { jogadorId: string; arcanos: Arcano[]; elenco: ItemElenco[]; aberta: boolean; aoAbrir: (qual: string) => void }) {
  const [rascunhos, setRascunhos] = useState(() => lerRascunhos(jogadorId));
  // Outra folha pode ter terminado ou começado um deles.
  useEffect(() => {
    const t = setInterval(() => setRascunhos((antes) => {
      const novos = lerRascunhos(jogadorId);
      return JSON.stringify(novos) === JSON.stringify(antes) ? antes : novos;
    }), 1500);
    return () => clearInterval(t);
  }, [jogadorId]);
  const itens = Object.entries(rascunhos).flatMap(([qual, r]) => {
    const a = arcanos.find((x) => x.id === qual);
    if (!a && qual !== 'rapida') return [];
    const nova = paraNova(r.escrita, a ? formaDoAlvo(a.alvo) : 'momento', elenco);
    return [{ qual, titulo: a?.titulo ?? 'Sem categoria', texto: nova.texto || nova.motivo || 'Sem texto ainda', nova }];
  });
  if (!itens.length) return null;
  return (
    <div className="caderno-metades">
      <h2>{aberta ? 'Pela metade' : 'Não chegou a ser enviado'}</h2>
      <ul>
        {itens.map(({ qual, titulo, texto, nova }) => (
          <li key={qual}>
            {aberta ? <button type="button" onClick={() => aoAbrir(qual)}><strong>{titulo}</strong> <span>{texto}</span></button> : <p><strong>{titulo}</strong> <span>{texto}</span></p>}
            {aberta ? <BotaoIcone icone="fechar" rotulo="Descartar" dica="esquerda" aria-label={`Descartar o rascunho de ${titulo}`} onClick={() => { apagarRascunho(jogadorId, qual); setRascunhos(lerRascunhos(jogadorId)); }} />
              : <BotaoIcone icone="copiar" rotulo="Copiar" dica="esquerda" aria-label={`Copiar o rascunho de ${titulo}`} onClick={() => void copiar(comoTexto(nova, titulo))} />}
          </li>
        ))}
      </ul>
    </div>
  );
}
