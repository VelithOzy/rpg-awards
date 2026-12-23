import { AnimatePresence, motion } from 'motion/react';
import { useMemo, useState } from 'react';
import { Link } from 'wouter';
import { Carta } from '@/carta';
import { api, LIMITES } from '@/nucleo/api';
import { useConfig, useElenco, useIndicados, useMidia, useTodosArcanos, useTodosIndicados, useTodosVotos } from '@/nucleo/dados';
import type { Arcano, Indicado, ItemElenco } from '@/nucleo/tipos';
import { parecidos } from '@/oraculo/semelhanca';
import { AreaTexto, Botao, BotaoIcone, BuscaElenco, Campo, confirmar, Folha, Icone, useMovimentoReduzido } from '@/ui';
import { EditorImagem } from './EditorImagem';
import { TituloDaCategoria } from './Indicacoes';
import { Cabeca, conta, Trilho, useCategoriaAberta, useGravar, Vazio } from './pecas';
import './cadastros.css';
import './escolher.css';

/** Quem votou em cada indicado. Só para soltar os votos ao apagar; a tela nunca diz quantos nem quem. */
function useEleitores(arcanoId: string) {
  const votos = useTodosVotos();
  return useMemo(() => {
    const m = new Map<string, string[]>();
    for (const [jogador, v] of Object.entries(votos)) {
      const id = v[arcanoId]?.indicadoId;
      if (id) m.set(id, [...(m.get(id) ?? []), jogador]);
    }
    return m;
  }, [votos, arcanoId]);
}

export default function Indicados() {
  const arcanos = useTodosArcanos().filter((a) => a.ativo);
  const todos = useTodosIndicados();
  const { fase } = useConfig();
  const [arcanoId, abrir] = useCategoriaAberta('indicados', arcanos);
  const arcano = arcanos.find((a) => a.id === arcanoId);
  const total = arcanos.reduce((s, a) => s + (todos[a.id]?.length ?? 0), 0);
  const prontas = arcanos.filter((a) => (todos[a.id]?.length ?? 0) > 1).length;
  const noAr = fase !== 'vespera' && fase !== 'indicacoes';
  return (
    <>
      <Cabeca titulo="Indicados">
        {conta(total, 'carta', 'cartas')} em {prontas} de {conta(arcanos.length, 'categoria', 'categorias')}. {noAr ? 'A votação já abriu: o que você mudar aqui aparece na hora para todos.' : 'Só você vê até a votação abrir.'}
      </Cabeca>
      <div className="mestre-duas">
        <Trilho arcanos={arcanos} atual={arcanoId} aoMudar={abrir} marca={(a) => {
          const n = todos[a.id]?.length ?? 0;
          return { texto: n, alerta: n < 2, rotulo: n < 2 ? 'indicados, faltam opções' : 'indicados' };
        }} />
        {arcano && <Mao key={arcano.id} arcano={arcano} noAr={noAr} />}
      </div>
    </>
  );
}

function Mao({ arcano, noAr }: { arcano: Arcano; noAr: boolean }) {
  const { valor: lista } = useIndicados(arcano.id);
  const eleitores = useEleitores(arcano.id);
  const reduzido = useMovimentoReduzido();
  const [, gravar] = useGravar();
  const [aberto, setAberto] = useState<Partial<Indicado> | null>(null);
  const [ultimo, setUltimo] = useState<Partial<Indicado>>({});
  const [vez, setVez] = useState(0);
  const [arrastada, setArrastada] = useState<string | null>(null);
  /** Ordem durante o arrasto ou enquanto o banco não devolve a nova. */
  const [provisoria, setProvisoria] = useState<string[] | null>(null);
  const cartas = provisoria ? provisoria.flatMap((id) => lista.find((i) => i.id === id) ?? []) : lista;
  const abrir = (i: Partial<Indicado>) => { setAberto(i); setUltimo(i); setVez((v) => v + 1); };

  const guardarOrdem = async (ids: string[]) => {
    setProvisoria(ids);
    const mudaram = ids.flatMap((id, ordem) => { const i = lista.find((x) => x.id === id); return i && i.ordem !== ordem ? [{ ...i, ordem }] : []; });
    if (mudaram.length) await gravar(() => Promise.all(mudaram.map((i) => api.salvarIndicado(i))));
    setProvisoria(null);
  };
  const trocar = (id: string, passo: number) => {
    const ids = cartas.map((c) => c.id);
    const i = ids.indexOf(id), j = i + passo;
    if (j < 0 || j >= ids.length) return;
    [ids[i], ids[j]] = [ids[j]!, ids[i]!];
    void guardarOrdem(ids);
  };
  const sobre = (id: string) => {
    if (!arrastada || arrastada === id) return;
    const ids = cartas.map((c) => c.id).filter((x) => x !== arrastada);
    const antes = cartas.findIndex((c) => c.id === arrastada) < cartas.findIndex((c) => c.id === id);
    ids.splice(ids.indexOf(id) + (antes ? 1 : 0), 0, arrastada);
    setProvisoria(ids);
  };
  return (
    <div>
      <TituloDaCategoria arcano={arcano} acoes={<>
        <Link href="/mestre/oraculo" className="ir-ao-oraculo"><Icone nome="olho" />Trazer do Oráculo</Link>
        <Botao variante="principal" tamanho="p" icone="mais" onClick={() => abrir({})}>Novo indicado</Botao>
      </>}>{arcano.pergunta}</TituloDaCategoria>
      {!cartas.length ? (
        <Vazio icone="imagem" titulo="Nenhuma carta nesta categoria" acao={<Botao variante="principal" onClick={() => abrir({})}>Criar o primeiro indicado</Botao>}>
          Promova os grupos do Oráculo ou escreva os indicados à mão. De três a seis por categoria rende uma boa votação.
        </Vazio>
      ) : (
        <ul className="mao">
          <AnimatePresence initial={false}>
            {cartas.map((i, k) => (
              <motion.li key={i.id} layout={!reduzido} data-arrastada={arrastada === i.id || undefined}
                exit={{ opacity: 0, scale: 0.85 }} transition={{ type: 'spring', stiffness: 380, damping: 34 }}>
                <div draggable className="mao-carta"
                  onDragStart={(e) => { e.dataTransfer.effectAllowed = 'move'; e.dataTransfer.setData('text/plain', i.nome); setArrastada(i.id); }}
                  onDragOver={(e) => { if (arrastada) e.preventDefault(); }} onDragEnter={() => sobre(i.id)}
                  onDrop={(e) => e.preventDefault()}
                  onDragEnd={() => { setArrastada(null); if (provisoria) void guardarOrdem(provisoria); }}>
                  <CartaDoIndicado arcano={arcano} indicado={i} aoTocar={() => abrir(i)} />
                </div>
                <div className="mao-pe">
                  <BotaoIcone icone="esquerda" rotulo={`Mover ${i.nome} para antes`} dica="nenhuma" disabled={!k} onClick={() => trocar(i.id, -1)} />
                  <span>{k + 1}º</span>
                  <BotaoIcone icone="direita" rotulo={`Mover ${i.nome} para depois`} dica="nenhuma" disabled={k === cartas.length - 1} onClick={() => trocar(i.id, 1)} />
                </div>
                {i.origem && <strong>{i.origem}</strong>}
                <p>{i.detalhe ?? <em>Sem descrição. Uma frase ajuda quem não estava na mesa.</em>}</p>
              </motion.li>
            ))}
          </AnimatePresence>
        </ul>
      )}
      {cartas.length === 1 && <p className="mestre-nota mao-aviso"><Icone nome="alerta" />Com um indicado só, não há o que votar. Crie mais um ou desligue a categoria.</p>}
      {cartas.length > 1 && <p className="mestre-nota mao-aviso">Esta é a ordem em que as cartas saem do maço na votação e na cerimônia. Arraste ou use as setas.</p>}
      <Editor key={`${arcano.id}-${ultimo.id ?? 'novo'}-${vez}`} arcano={arcano} indicado={ultimo} outros={lista} eleitores={ultimo.id ? (eleitores.get(ultimo.id) ?? []) : []} noAr={noAr}
        aberta={aberto !== null} aoFechar={() => setAberto(null)} />
    </div>
  );
}

function CartaDoIndicado({ arcano, indicado, aoTocar }: { arcano: Arcano; indicado: Indicado; aoTocar: () => void }) {
  const imagem = useMidia(indicado.midiaId);
  return <Carta arcano={arcano} indicado={{ nome: indicado.nome, origem: indicado.origem, imagem }} largura="100%" sizes="190px" interativa aoTocar={aoTocar} rotulo={`Editar ${indicado.nome}`} />;
}

function Editor({ arcano, indicado, outros, eleitores, noAr, aberta, aoFechar }: {
  arcano: Arcano; indicado: Partial<Indicado>; outros: Indicado[]; eleitores: string[]; noAr: boolean; aberta: boolean; aoFechar: () => void;
}) {
  const elenco = useElenco();
  const todos = useTodosIndicados();
  const [nome, setNome] = useState(indicado.nome ?? '');
  const [detalhe, setDetalhe] = useState(indicado.detalhe ?? '');
  const [origem, setOrigem] = useState(indicado.origem ?? '');
  /** undefined: não mexeu. */
  const [imagem, setImagem] = useState<string | null | undefined>();
  /** Imagem que veio do Elenco: a mesma mídia, sem gravar de novo. */
  const [midiaId, setMidiaId] = useState(indicado.midiaId);
  const [gravando, gravar] = useGravar();
  const guardada = useMidia(midiaId);
  const mostrada = imagem === undefined ? guardada : imagem;
  const igual = nome.trim() ? outros.find((o) => o.id !== indicado.id && parecidos(o.nome, nome) > 0.84) : undefined;
  const mudou = nome !== (indicado.nome ?? '') || detalhe !== (indicado.detalhe ?? '') || origem !== (indicado.origem ?? '') || imagem !== undefined || midiaId !== indicado.midiaId;

  /** Só apaga a mídia se nenhum outro indicado nem o Elenco a usa. */
  const largarMidia = async (id?: string) => {
    const usada = elenco.some((e) => e.midiaId === id) || Object.values(todos).flat().some((i) => i.id !== indicado.id && i.midiaId === id);
    if (id && !usada) await api.apagarMidia(id);
  };
  const puxar = (item: ItemElenco) => {
    const campanha = elenco.find((e) => e.id === item.campanhaId);
    setNome(item.nome);
    if (!detalhe) setDetalhe(item.detalhe ?? '');
    setOrigem(campanha?.nome ?? item.jogador ?? origem);
    if (item.midiaId) { setMidiaId(item.midiaId); setImagem(undefined); }
  };
  const guardar = async () => {
    const ok = await gravar(async () => {
      const nova = imagem ? await api.salvarMidia(imagem) : imagem === null ? undefined : midiaId;
      await api.salvarIndicado({ id: indicado.id, arcanoId: arcano.id, nome, detalhe, origem, midiaId: nova, ordem: indicado.ordem ?? Math.max(-1, ...outros.map((o) => o.ordem ?? 0)) + 1 });
      if (nova !== indicado.midiaId) await largarMidia(indicado.midiaId);
    }, indicado.id ? 'Carta guardada' : `${nome.trim()} entrou na categoria`);
    if (ok) aoFechar();
  };
  const apagar = async () => {
    const temVotos = eleitores.length > 0;
    if (!(await confirmar({
      titulo: `Apagar ${indicado.nome}?`, acao: 'Apagar indicado', digitar: temVotos ? 'apagar' : undefined,
      texto: temVotos ? 'Esta carta já recebeu votos. Eles se perdem, e quem votou nela precisa escolher outra. Se a votação já fechou, essas pessoas ficam sem voto nesta categoria.'
        : noAr ? 'A votação está aberta: a carta some da mesa de todos na hora.' : 'Ninguém votou nesta carta.',
    }))) return;
    if (await gravar(async () => {
      await api.apagarIndicado(arcano.id, indicado.id!, eleitores);
      await largarMidia(indicado.midiaId);
    }, `${indicado.nome} saiu da categoria`)) aoFechar();
  };
  return (
    <Folha aberta={aberta} aoFechar={aoFechar} titulo={indicado.id ? 'Editar indicado' : 'Novo indicado'} tamanho="g" presa={mudou}
      rodape={<>
        {indicado.id && <BotaoIcone icone="lixeira" rotulo="Apagar indicado" perigo dica="cima" onClick={() => void apagar()} />}
        <Botao variante="principal" disabled={!nome.trim() || !mudou} gravando={gravando} onClick={() => void guardar()}>{indicado.id ? 'Guardar carta' : 'Pôr na categoria'}</Botao>
      </>}>
      <div className="editor">
        <Carta arcano={arcano} indicado={{ nome: nome.trim() || 'Nome do indicado', origem: origem.trim() || undefined, imagem: mostrada }} largura="16rem" interativa prioridade />
        <div className="editor-campos">
          {!indicado.id && elenco.length > 0 && (
            <BuscaElenco rotulo="Puxar do Elenco" opcional ajuda="Preenche nome, descrição, origem e imagem." itens={elenco} escolhas={[]} aceitaLivre={false} placeholder="Buscar personagem, NPC ou campanha"
              aoMudar={([e]) => { const item = elenco.find((x) => x.id === e?.id); if (item) puxar(item); }} />
          )}
          <Campo rotulo="Nome na carta" valor={nome} aoMudar={setNome} maxLength={LIMITES.nome}
            ajuda={igual ? <span className="alerta-suave"><Icone nome="alerta" />Já existe "{igual.nome}" nesta categoria.</span> : undefined} />
          <AreaTexto rotulo="Por que está aqui" opcional ajuda="Uma ou duas frases, para lembrar a cena a quem vota." valor={detalhe} aoMudar={setDetalhe} maxLength={LIMITES.detalhe} />
          <Campo rotulo="De onde vem" opcional valor={origem} aoMudar={setOrigem} maxLength={LIMITES.quem} placeholder="Campanha, ou quem joga" list="origens-do-elenco" />
          <datalist id="origens-do-elenco">{elenco.filter((e) => e.tipo === 'campanha').map((c) => <option key={c.id} value={c.nome} />)}</datalist>
          <EditorImagem atual={mostrada} aoMudar={setImagem} />
          {!mostrada && <p className="mestre-nota">Sem imagem, a carta usa um detalhe da gravura de {arcano.nome} e o nome grande.</p>}
        </div>
      </div>
    </Folha>
  );
}
