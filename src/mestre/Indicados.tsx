import { AnimatePresence, motion } from 'motion/react';
import { useMemo, useState } from 'react';
import { Link } from 'wouter';
import { Carta } from '@/carta';
import { antesDaVotacao } from '@/nucleo/agenda';
import { api, LIMITES } from '@/nucleo/api';
import { useConfig, useElenco, useIndicados, useJogadores, useMidia, useTodosArcanos, useTodosIndicados, useTodosVotos } from '@/nucleo/dados';
import { campanhasDe, CARTAS, DEFINIDOS, jaDefinida } from '@/nucleo/regras';
import type { Arcano, Indicado, ItemElenco } from '@/nucleo/tipos';
import { parecidos } from '@/oraculo/semelhanca';
import { comAMesa } from '@/salas/indicacao/modelo';
import { AreaTexto, Botao, BotaoIcone, BuscaElenco, Campo, confirmar, Folha, Icone, Selecao, useMovimentoReduzido } from '@/ui';
import { acompanham, imagemDaFigura, noIndicado, ondeMais, orfas, semContar, usosDeImagem } from './alvos';
import { EditorDoElenco } from './Elenco';
import { CartaEditavel, ControlesDaImagem, largarMidias, useEnquadrar } from './enquadrar';
import { TituloDaCategoria } from './Indicacoes';
import { Cabeca, conta, temVoto, Trilho, useCategoriaAberta, useGravar, Vazio } from './pecas';
import { VariasImagens } from './VariasImagens';
import './cadastros.css';
import './escolher.css';

const cabem = (n: number) => n >= CARTAS.minimo && n <= CARTAS.maximo;

export default function Indicados() {
  const arcanos = useTodosArcanos().filter((a) => a.ativo);
  const todos = useTodosIndicados();
  const { fase } = useConfig();
  const [arcanoId, abrir] = useCategoriaAberta('indicados', arcanos);
  const arcano = arcanos.find((a) => a.id === arcanoId);
  const total = arcanos.reduce((s, a) => s + (todos[a.id]?.length ?? 0), 0);
  const prontas = arcanos.filter((a) => cabem(todos[a.id]?.length ?? 0)).length;
  const noAr = !antesDaVotacao(fase);
  const [varias, setVarias] = useState(false);
  const semImagem = arcanos.reduce((s, a) => s + (todos[a.id]?.filter((i) => !i.midiaId).length ?? 0), 0);
  return (
    <>
      <Cabeca titulo="Indicados" acoes={total > 0 && <Botao icone="imagem" onClick={() => setVarias(true)}>Várias imagens</Botao>}>
        {conta(total, 'carta', 'cartas')} na mesa. {prontas === arcanos.length ? 'Todas as categorias estão prontas' : `${conta(prontas, 'categoria pronta', 'categorias prontas')} de ${arcanos.length}`}, com {CARTAS.minimo} a {CARTAS.maximo} cartas cada. {semImagem > 0 && `${conta(semImagem, 'está', 'estão')} sem imagem. `}{noAr ? 'A votação já abriu: o que você mudar aqui aparece na hora para todos.' : 'Só você vê até a votação abrir.'}
      </Cabeca>
      <div className="mestre-duas">
        <Trilho arcanos={arcanos} atual={arcanoId} aoMudar={abrir} marca={(a) => {
          const n = todos[a.id]?.length ?? 0;
          return { texto: n, alerta: !cabem(n), rotulo: n < CARTAS.minimo ? 'indicados, faltam opções' : n > CARTAS.maximo ? 'indicados, passou do limite' : 'indicados' };
        }} />
        {arcano && <Mao key={arcano.id} arcano={arcano} noAr={noAr} />}
      </div>
      <VariasImagens aberta={varias} aoFechar={() => setVarias(false)} arcanos={arcanos} />
    </>
  );
}

function Mao({ arcano, noAr }: { arcano: Arcano; noAr: boolean }) {
  const { valor: lista } = useIndicados(arcano.id);
  const elenco = useElenco();
  const definido = jaDefinida(arcano) ? arcano.alvo : null;
  const fala = definido && DEFINIDOS[definido];
  const cheia = lista.length >= CARTAS.maximo;
  const reduzido = useMovimentoReduzido();
  const [, gravar] = useGravar();
  const [aberto, setAberto] = useState<Partial<Indicado> | null>(null);
  const [ultimo, setUltimo] = useState<Partial<Indicado>>({});
  /** Na categoria já definida a carta é a própria campanha ou o próprio grupo, e se edita no Elenco. */
  const [doElenco, setDoElenco] = useState<Partial<ItemElenco> | null>(null);
  const [ultimoDoElenco, setUltimoDoElenco] = useState<Partial<ItemElenco>>({});
  const [vez, setVez] = useState(0);
  const [arrastada, setArrastada] = useState<string | null>(null);
  /** Ordem durante o arrasto ou enquanto o banco não devolve a nova. */
  const [provisoria, setProvisoria] = useState<string[] | null>(null);
  const cartas = provisoria ? provisoria.flatMap((id) => lista.find((i) => i.id === id) ?? []) : lista;
  const abrirDoElenco = (e: Partial<ItemElenco>) => { setDoElenco(e); setUltimoDoElenco(e); setVez((v) => v + 1); };
  const abrir = (i: Partial<Indicado>) => {
    const dono = definido && elenco.find((e) => e.id === i.id);
    if (dono) return abrirDoElenco(dono);
    setAberto(i);
    setUltimo(i);
    setVez((v) => v + 1);
  };
  const nova = () => (definido ? abrirDoElenco({ tipo: definido }) : abrir({}));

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
        {!definido && <Link href="/mestre/oraculo" className="ir-ao-oraculo"><Icone nome="olho" />Trazer do Oráculo</Link>}
        {!cheia && <Botao variante="principal" tamanho="p" icone="mais" onClick={nova}>{fala ? fala.novo : 'Novo indicado'}</Botao>}
      </>}>{definido ? `Aqui ninguém indica: cada ${definido} do Elenco já é uma carta.` : arcano.pergunta}</TituloDaCategoria>
      {!cartas.length ? (
        fala ? (
          <Vazio icone={definido!} titulo={`${fala.nenhum} no Elenco`} acao={<Botao variante="principal" onClick={nova}>Cadastrar {fala.primeiro}</Botao>}>
            {definido === 'campanha' ? 'Cadastre as campanhas do ano. Cada uma vira uma carta aqui e serve de origem para os outros indicados.' : 'Cadastre os grupos do ano, cada um com a sua campanha: todos viram carta aqui.'} Para pôr todos de uma vez, <Link href={`/mestre/elenco/${definido}`}>cole a lista no Elenco</Link>.
          </Vazio>
        ) : (
          <Vazio icone="imagem" titulo="Nenhuma carta nesta categoria" acao={<Botao variante="principal" onClick={nova}>Criar o primeiro indicado</Botao>}>
            Promova os grupos do Oráculo ou escreva os indicados à mão. Cada categoria leva de {CARTAS.minimo} a {CARTAS.maximo}.
          </Vazio>
        )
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
      {cartas.length === 1 && <p className="mestre-nota mao-aviso"><Icone nome="alerta" />Com {fala ? fala.um : 'um indicado'} só, não há o que votar. O mínimo são {CARTAS.minimo}: {fala ? `cadastre ${fala.mais}` : 'crie mais um'} ou desligue a categoria.</p>}
      {cartas.length > CARTAS.maximo && <p className="mestre-nota mao-aviso"><Icone nome="alerta" />São {cartas.length} cartas, e o máximo é {CARTAS.maximo}. Apague {conta(cartas.length - CARTAS.maximo, 'carta', 'cartas')} antes de abrir a votação.</p>}
      {cartas.length === CARTAS.maximo && !definido && <p className="mestre-nota mao-aviso">Categoria cheia: {CARTAS.maximo} cartas é o máximo. Para trocar um indicado, abra a carta e mude ou apague.</p>}
      {cartas.length > 1 && <p className="mestre-nota mao-aviso">Esta é a ordem em que as cartas saem do maço na votação e na cerimônia. Arraste ou use as setas.</p>}
      <Editor key={`${arcano.id}-${ultimo.id ?? 'novo'}-${vez}`} arcano={arcano} indicado={ultimo} outros={lista} noAr={noAr}
        aberta={aberto !== null} aoFechar={() => setAberto(null)} />
      <EditorDoElenco key={`elenco-${ultimoDoElenco.id ?? 'novo'}-${vez}`} item={ultimoDoElenco} campanhas={campanhasDe(elenco)} aberta={doElenco !== null} aoFechar={() => setDoElenco(null)} />
    </div>
  );
}

function CartaDoIndicado({ arcano, indicado, aoTocar }: { arcano: Arcano; indicado: Indicado; aoTocar: () => void }) {
  const imagem = useMidia(indicado.midiaId, 'leve');
  return <Carta arcano={arcano} indicado={{ nome: indicado.nome, origem: indicado.origem, imagem }} largura="100%" sizes="190px" interativa aoTocar={aoTocar} rotulo={`Editar ${indicado.nome}`} />;
}

function Editor({ arcano, indicado, outros, noAr, aberta, aoFechar }: {
  arcano: Arcano; indicado: Partial<Indicado>; outros: Indicado[]; noAr: boolean; aberta: boolean; aoFechar: () => void;
}) {
  const elenco = useElenco();
  const { fase } = useConfig();
  const todos = useTodosIndicados();
  const votos = useTodosVotos();
  const arcanos = useTodosArcanos();
  const [nome, setNome] = useState(indicado.nome ?? '');
  const [detalhe, setDetalhe] = useState(indicado.detalhe ?? '');
  const [origem, setOrigem] = useState(indicado.origem ?? '');
  const [semOrigem, setSemOrigem] = useState(false);
  /** A da carta, ou a que veio do Elenco: a mesma mídia, sem gravar de novo. */
  const [escolhida, setEscolhida] = useState(indicado.midiaId);
  const [gravando, gravar] = useGravar();
  const usos = useMemo(() => usosDeImagem(elenco, todos), [elenco, todos]);
  // Carta nova de quem já tem imagem em outra categoria nasce com ela.
  const midiaId = escolhida ?? (indicado.id ? undefined : imagemDaFigura(usos, nome, origem));
  const ed = useEnquadrar({ midiaId, ativa: aberta });
  const guardada = useMidia(midiaId);
  const mostrada = ed.tirada ? null : guardada;
  const caminho = indicado.id && noIndicado(arcano.id, indicado.id);
  /** Onde mais esta figura aparece sem imagem própria: recebem a nova junto. */
  const juntos = ed.nova ? semContar(acompanham(usos, { nome, origem, caminho, antiga: indicado.midiaId }), fase) : [];
  // Todo indicado vem de uma campanha do grupo. A própria campanha não tem de onde vir.
  const campanhas = arcano.alvo === 'campanha' ? [] : campanhasDe(elenco);
  const igual = nome.trim() ? outros.find((o) => o.id !== indicado.id && parecidos(o.nome, nome) > 0.84) : undefined;
  const mudou = nome !== (indicado.nome ?? '') || detalhe !== (indicado.detalhe ?? '') || origem !== (indicado.origem ?? '') || ed.mudou || midiaId !== indicado.midiaId;

  const jogadores = useJogadores();
  const puxaveis = useMemo(() => comAMesa(elenco, jogadores), [elenco, jogadores]);
  const puxar = (item: ItemElenco) => {
    const campanha = item.tipo === 'campanha' ? item : elenco.find((e) => e.id === item.campanhaId);
    // Numa dupla, o segundo nome se soma ao primeiro.
    const um = nome.trim();
    setNome((arcano.alvo === 'dupla' && um && !um.includes(' e ') ? `${um} e ${item.nome}` : item.nome).slice(0, LIMITES.nome));
    if (!detalhe) setDetalhe(item.detalhe ?? '');
    if (campanha) { setOrigem(campanha.nome); setSemOrigem(false); }
    if (item.midiaId) { setEscolhida(item.midiaId); ed.limpar(); }
  };
  const guardar = async () => {
    if (campanhas.length && !origem) return setSemOrigem(true);
    const ok = await gravar(async () => {
      const nova = ed.nova ? await ed.salvar(juntos.map((u) => u.caminho)) : ed.tirada ? undefined : midiaId;
      await api.salvarIndicado({ id: indicado.id, arcanoId: arcano.id, nome, detalhe, origem, midiaId: nova, ordem: indicado.ordem ?? Math.max(-1, ...outros.map((o) => o.ordem ?? 0)) + 1 });
      if (caminho && nova !== indicado.midiaId) await largarMidias(orfas(usos, [caminho, ...juntos.map((u) => u.caminho)]));
    }, indicado.id ? 'Carta guardada' : `${nome.trim()} entrou na categoria`);
    if (ok) aoFechar();
  };
  const apagar = async () => {
    const temVotos = temVoto(votos, arcano.id, indicado.id!);
    if (!(await confirmar({
      titulo: `Apagar ${indicado.nome}?`, acao: 'Apagar indicado', digitar: temVotos ? 'apagar' : undefined,
      texto: temVotos ? 'Esta carta já recebeu votos. Quem a escolheu precisa escolher outra e selar de novo; a outra escolha da pessoa continua valendo. Se a votação já fechou, os pontos dela se perdem.'
        : noAr ? 'A votação está aberta: a carta some da mesa de todos na hora.' : 'Ninguém votou nesta carta.',
    }))) return;
    if (await gravar(async () => {
      await api.apagarIndicado(arcano.id, indicado.id!, votos);
      await largarMidias(orfas(usos, [caminho!]));
    }, `${indicado.nome} saiu da categoria`)) aoFechar();
  };
  return (
    <Folha aberta={aberta} aoFechar={aoFechar} titulo={indicado.id ? 'Editar indicado' : 'Novo indicado'} tamanho="g" presa={mudou}
      rodape={<>
        {indicado.id && <BotaoIcone icone="lixeira" rotulo="Apagar indicado" perigo dica="cima" onClick={() => void apagar()} />}
        <Botao variante="principal" disabled={!nome.trim() || !mudou} gravando={gravando} onClick={() => void guardar()}>{indicado.id ? 'Guardar carta' : 'Pôr na categoria'}</Botao>
      </>}>
      <div className="editor">
        <div className="editor-carta">
          <CartaEditavel ed={ed} arcano={arcano} indicado={{ nome: nome.trim() || 'Nome do indicado', origem: origem.trim() || undefined, imagem: mostrada }} largura="16rem" prioridade />
          <ControlesDaImagem ed={ed} atual={Boolean(midiaId) && !ed.tirada} />
          {juntos.length > 0 && <p className="mestre-nota">A imagem também vai para {ondeMais(juntos, arcanos)}, onde o nome é o mesmo.</p>}
          {!mostrada && !ed.img && !ed.abrindo && <p className="mestre-nota">Sem imagem, a carta usa um detalhe da gravura de {arcano.nome} e o nome grande.</p>}
        </div>
        <div className="editor-campos">
          {!indicado.id && elenco.length > 0 && (
            <BuscaElenco rotulo="Puxar do Elenco" opcional ajuda={arcano.alvo === 'dupla' ? 'Puxe um e depois o outro.' : 'Preenche nome, descrição, campanha e imagem.'} itens={puxaveis} escolhas={[]} aceitaLivre={false} placeholder="Buscar personagem, NPC ou campanha"
              aoMudar={([e]) => { const item = puxaveis.find((x) => x.id === e?.id); if (item) puxar(item); }} />
          )}
          <Campo rotulo="Nome na carta" valor={nome} aoMudar={setNome} maxLength={LIMITES.nome}
            ajuda={igual ? <span className="alerta-suave"><Icone nome="alerta" />Já existe "{igual.nome}" nesta categoria.</span> : undefined} />
          <AreaTexto rotulo="Por que está aqui" opcional ajuda="Uma ou duas frases, para lembrar a cena a quem vota." valor={detalhe} aoMudar={setDetalhe} maxLength={LIMITES.detalhe} />
          {campanhas.length > 0 ? (
            <Selecao rotulo="De qual campanha" vazio="Escolha a campanha" valor={origem} aoMudar={(v) => { setOrigem(v); setSemOrigem(false); }} erro={semOrigem ? 'Todo indicado vem de uma das campanhas.' : null}
              opcoes={[...new Set([...campanhas.map((c) => c.nome), ...(indicado.origem ? [indicado.origem] : [])])].map((n) => ({ valor: n, rotulo: n }))} />
          ) : arcano.alvo !== 'campanha' && (
            <Campo rotulo="De qual campanha" opcional valor={origem} aoMudar={setOrigem} maxLength={LIMITES.quem} ajuda={<>Com as campanhas no <Link href="/mestre/elenco">Elenco</Link>, aqui é só escolher.</>} />
          )}
        </div>
      </div>
    </Folha>
  );
}
