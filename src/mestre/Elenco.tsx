import { useMemo, useState } from 'react';
import { useLocation } from 'wouter';
import { api, LIMITES } from '@/nucleo/api';
import { useElenco, useMidia, useTodasIndicacoes, useTodosArcanos, useTodosIndicados, useTodosVotos } from '@/nucleo/dados';
import { enderecoDa } from '@/nucleo/midias';
import { normal } from '@/nucleo/nome';
import { campanhasDe, CARTAS, jaDefinida } from '@/nucleo/regras';
import type { Arcano, ItemElenco, TipoElenco } from '@/nucleo/tipos';
import { Abas, AreaTexto, Botao, BotaoIcone, Campo, confirmar, Folha, Icone, Selecao, semAcento } from '@/ui';
import { acompanham, mesmaFigura, noElenco, noIndicado, ondeMais, orfas, usosDeImagem } from './alvos';
import { CartaEditavel, ControlesDaImagem, largarMidias, useEnquadrar } from './enquadrar';
import { lerLote } from './lote';
import { Cabeca, conta, temVoto, useGravar, Vazio } from './pecas';
import './cadastros.css';

const TIPOS: { id: TipoElenco; rotulo: string; um: string; vazio: string }[] = [
  { id: 'personagem', rotulo: 'Personagens', um: 'personagem', vazio: 'Eles chegam com as indicações: quem escreve um nome novo já o põe aqui, para a mesa toda achar.' },
  { id: 'npc', rotulo: 'NPCs', um: 'NPC', vazio: 'Eles chegam com as indicações: quem escreve um nome novo já o põe aqui, para a mesa toda achar.' },
  { id: 'campanha', rotulo: 'Campanhas', um: 'campanha', vazio: 'Comece por elas: todo personagem, NPC e indicado vem de uma campanha, e elas já concorrem a melhor campanha.' },
  { id: 'grupo', rotulo: 'Grupos', um: 'grupo', vazio: 'Os aventureiros de cada campanha. Cole a lista com um por linha e a campanha entre parênteses: cada grupo já entra na disputa, sem indicação.' },
  { id: 'jogador', rotulo: 'Pessoas', um: 'pessoa', vazio: 'Quem tem convite já aparece na busca dos jogadores, sem estar aqui. Só ponha quem não tem.' },
];

/** Quem é de alguma campanha. */
const temOrigem = (t?: TipoElenco) => t === 'personagem' || t === 'npc' || t === 'grupo';
const feminino = (t?: TipoElenco) => t === 'campanha' || t === 'jogador';

export default function Elenco() {
  const elenco = useElenco();
  const disputas = useTodosArcanos().filter((a) => a.ativo && jaDefinida(a));
  const pedido = useLocation()[0].split('/')[3];
  const [escolhido, setTipo] = useState<TipoElenco | null>(null);
  const [busca, setBusca] = useState('');
  const [lote, setLote] = useState(false);
  const [aberto, setAberto] = useState<Partial<ItemElenco> | null>(null);
  const [ultimo, setUltimo] = useState<Partial<ItemElenco>>({});
  const campanhas = campanhasDe(elenco);
  // Campanhas e grupos são do mestre; o resto chega das indicações.
  const tipo = escolhido ?? TIPOS.find((x) => x.id === pedido)?.id ?? (campanhas.length && elenco.some((e) => e.tipo === 'personagem') ? 'personagem' : 'campanha');
  const indicacoes = useTodasIndicacoes();
  const citas = useMemo(() => {
    const m = new Map<string, number>();
    for (const i of indicacoes) for (const id of Object.keys(i.elencoIds ?? {})) m.set(id, (m.get(id) ?? 0) + 1);
    return m;
  }, [indicacoes]);
  const sobras = elenco.filter((e) => e.tipo === tipo && e.daMesa && !citas.has(e.id));
  const [, gravar] = useGravar();
  const tirarSobras = async () => {
    const uma = sobras.length === 1;
    if (await confirmar({ titulo: `Tirar ${uma ? sobras[0]!.nome : `${sobras.length} nomes`}?`, texto: `${uma ? 'Este nome veio de uma indicação que já foi apagada ou mudada.' : `Vieram de indicações que já foram apagadas ou mudadas: ${sobras.map((e) => e.nome).join(', ')}.`} Nenhuma indicação de agora cita ${uma ? 'ele' : 'eles'}.`, acao: 'Tirar' }))
      await gravar(() => api.apagarElenco(...sobras.map((e) => e.id)), uma ? 'Nome fora do Elenco' : 'Nomes fora do Elenco');
  };
  const abrir = (i: Partial<ItemElenco>) => { setAberto(i); setUltimo(i); setTipo(tipo); };
  const t = TIPOS.find((x) => x.id === tipo)!;
  const grupos = useMemo(() => {
    const b = semAcento(busca);
    const lista = elenco.filter((e) => e.tipo === tipo && semAcento(`${e.nome} ${e.detalhe ?? ''} ${e.jogador ?? ''}`).includes(b));
    if (!temOrigem(tipo)) return [{ nome: '', lista }];
    return [...campanhas.map((c) => ({ nome: c.nome, lista: lista.filter((e) => e.campanhaId === c.id) })),
      { nome: 'Sem campanha', lista: lista.filter((e) => !campanhas.some((c) => c.id === e.campanhaId)) }].filter((g) => g.lista.length);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [elenco, tipo, busca]);
  const nada = !elenco.some((e) => e.tipo === tipo);
  return (
    <>
      <Cabeca titulo="Elenco" acoes={<>
        <Botao icone="mais" onClick={() => abrir({ tipo })}>{feminino(tipo) ? 'Nova' : 'Novo'} {t.um}</Botao>
        <Botao variante="principal" icone="copiar" onClick={() => setLote(true)}>Colar uma lista</Botao>
      </>}>Você cadastra as campanhas e os grupos. Personagens e NPCs chegam sozinhos: cada nome novo que alguém indica entra aqui, e os outros já podem indicar também.</Cabeca>
      <Abas rotulo="Tipos do Elenco" abas={TIPOS.map((x) => ({ id: x.id, rotulo: x.rotulo, conta: elenco.filter((e) => e.tipo === x.id).length }))} atual={tipo} aoMudar={setTipo}>
        {nada ? <Vazio icone={tipo} titulo="Ninguém por aqui ainda" acao={<Botao variante="principal" onClick={() => setLote(true)}>Colar uma lista</Botao>}>{t.vazio}</Vazio> : (
          <>
            <Campo className="elenco-busca" rotulo={`Buscar em ${t.rotulo}`} semRotulo placeholder={`Buscar em ${t.rotulo}`} valor={busca} aoMudar={setBusca} type="search" />
            {disputas.filter((a) => a.alvo === tipo).map((a) => <Disputa key={a.id} arcano={a} quantos={elenco.filter((e) => e.tipo === tipo).length} />)}
            {sobras.length > 0 && <p className="mestre-apoio elenco-sobras">{conta(sobras.length, 'nome não é mais citado', 'nomes não são mais citados')} em nenhuma indicação. <Botao tamanho="p" onClick={() => void tirarSobras()}>{sobras.length === 1 ? 'Tirar da lista' : 'Tirar todos da lista'}</Botao></p>}
            {!grupos.some((g) => g.lista.length) && <p className="mestre-apoio">Nada com "{busca}".</p>}
            {grupos.map((g) => (
              <section key={g.nome} className="elenco-grupo">
                {g.nome && <h3>{g.nome}</h3>}
                <ul>{g.lista.map((e) => <Linha key={e.id} item={e} citas={citas.get(e.id) ?? 0} aoAbrir={() => abrir(e)} />)}</ul>
              </section>
            ))}
          </>
        )}
      </Abas>
      <Lote aberta={lote} aoFechar={() => setLote(false)} tipoInicial={tipo} elenco={elenco} aoCriar={setTipo} />
      <EditorDoElenco key={ultimo.id ?? `novo-${ultimo.tipo}-${aberto ? 1 : 0}`} item={ultimo} campanhas={campanhas} aberta={aberto !== null} aoFechar={() => setAberto(null)} />
    </>
  );
}

function Disputa({ arcano, quantos }: { arcano: Arcano; quantos: number }) {
  return <p className="mestre-apoio">Cada {arcano.alvo} já é uma carta em {arcano.titulo}, sem indicação.{quantos > CARTAS.maximo && ` São ${quantos}, e cabem ${CARTAS.maximo} por categoria: deixe aqui só quem concorre.`}</p>;
}

function Linha({ item, citas, aoAbrir }: { item: ItemElenco; citas: number; aoAbrir: () => void }) {
  const img = useMidia(item.midiaId, 'leve');
  return (
    <li>
      <button type="button" className="elenco-item" onClick={aoAbrir}>
        <span className="elenco-retrato" style={img ? { backgroundImage: `url("${enderecoDa(img)}")` } : undefined}>{!img && <Icone nome={item.tipo} tamanho="1.375rem" />}</span>
        <span><strong>{item.nome}</strong><small>{[item.detalhe, item.jogador && `Com ${item.jogador}`].filter(Boolean).join('. ') || (item.daMesa || citas ? conta(citas, 'indicação', 'indicações') : 'Sem detalhe')}</small></span>
        <Icone nome="editar" />
      </button>
    </li>
  );
}

function Lote({ aberta, aoFechar, tipoInicial, elenco, aoCriar }: { aberta: boolean; aoFechar: () => void; tipoInicial: TipoElenco; elenco: ItemElenco[]; aoCriar: (t: TipoElenco) => void }) {
  const [texto, setTexto] = useState('');
  const [escolhido, setTipo] = useState<TipoElenco | null>(null);
  const [campanha, setCampanha] = useState('');
  const [gravando, gravar] = useGravar();
  const tipo = escolhido ?? tipoInicial;
  const temCampanha = temOrigem(tipo);
  const linhas = useMemo(() => lerLote(texto, tipo, elenco), [texto, tipo, elenco]);
  const novas = linhas.filter((l) => !l.repetida);
  const guardar = async () => {
    const ok = await gravar(() => Promise.all(novas.map(({ nome, detalhe, jogador, campanhaId }) =>
      api.salvarElenco({ tipo, nome, detalhe, jogador, campanhaId: temCampanha ? campanhaId ?? (campanha || undefined) : undefined }))), `${conta(novas.length, 'nome entrou', 'nomes entraram')} no Elenco`);
    if (!ok) return;
    setTexto('');
    aoCriar(tipo);
    aoFechar();
  };
  return (
    <Folha aberta={aberta} aoFechar={aoFechar} titulo="Colar uma lista" tamanho="g" presa={Boolean(texto)}
      rodape={<Botao variante="principal" disabled={!novas.length} gravando={gravando} onClick={() => void guardar()}>{novas.length ? `Pôr ${conta(novas.length, 'nome', 'nomes')} no Elenco` : 'Pôr no Elenco'}</Botao>}>
      <div className="lote">
        <div className="editor-campos">
          <Selecao rotulo="São" valor={tipo} aoMudar={setTipo} opcoes={TIPOS.map((t) => ({ valor: t.id, rotulo: t.rotulo }))} />
          {temCampanha && tipo !== 'grupo' && <Selecao rotulo="Da campanha" vazio="Nenhuma em especial" valor={campanha} aoMudar={setCampanha} opcoes={elenco.filter((e) => e.tipo === 'campanha').map((c) => ({ valor: c.id, rotulo: c.nome }))} />}
          <AreaTexto rotulo="Um por linha" ajuda={tipo === 'personagem' ? 'Só o nome, ou nome, detalhe e quem joga separados por vírgula.' : tipo === 'grupo' ? 'O nome do grupo e, entre parênteses, a campanha dele. Um pedaço do nome da campanha basta.' : tipo === 'campanha' ? 'Só o nome, do jeito que se escreve. Para pôr um detalhe, separe com a barra em pé (|).' : 'Só o nome, ou nome e detalhe separados por vírgula.'} linhas={7} linhasMaximas={14} valor={texto} aoMudar={setTexto} data-foco-inicial=""
            placeholder={tipo === 'personagem' ? 'Nix, ladina e ex-órfã, Lígia\nCapitão Olavo, bardo, Caju' : tipo === 'grupo' ? 'Os Quatro do Barril (Coroa de Sal)\nBloco 9 (Neon sobre Santos)' : tipo === 'campanha' ? 'A Coroa de Sal, Parte 2\nNeon sobre Santos | Cyberpunk RED' : 'Seu Baltazar, taverneiro'} />
        </div>
        <div className="lote-previa" aria-live="polite">
          <h3>{linhas.length ? 'Vai entrar assim' : 'A prévia aparece aqui'}</h3>
          <ul>
            {linhas.map((l, i) => (
              <li key={i} data-repetida={l.repetida || undefined}><strong>{l.nome}</strong><small>{l.repetida ? 'Já existe, fica de fora' : [l.detalhe, l.jogador && `Com ${l.jogador}`, l.campanhaId ? elenco.find((e) => e.id === l.campanhaId)?.nome : tipo === 'grupo' && 'Sem campanha: confira o que está entre parênteses'].filter(Boolean).join('. ')}</small></li>
            ))}
          </ul>
        </div>
      </div>
    </Folha>
  );
}

/** Também abre em Indicados: nas categorias já definidas, as cartas são os próprios itens do Elenco. */
export function EditorDoElenco({ item, campanhas, aberta, aoFechar }: { item: Partial<ItemElenco>; campanhas: ItemElenco[]; aberta: boolean; aoFechar: () => void }) {
  const [r, setR] = useState<Partial<ItemElenco>>({ ...item, tipo: item.tipo ?? 'personagem' });
  const [gravando, gravar] = useGravar();
  const elenco = useElenco();
  const arcanos = useTodosArcanos();
  const ed = useEnquadrar({ midiaId: item.midiaId, ativa: aberta });
  const guardada = useMidia(item.midiaId);
  const indicacoes = useTodasIndicacoes();
  const indicados = useTodosIndicados();
  const votos = useTodosVotos();
  /** Categorias em que esta campanha ou este grupo concorre: a carta tem o mesmo id. */
  const concorre = Object.keys(indicados).filter((a) => item.id && indicados[a]!.some((i) => i.id === item.id));
  const ondeConcorre = arcanos.filter((a) => concorre.includes(a.id)).map((a) => a.titulo).join(' e ');
  const comVotos = concorre.some((a) => temVoto(votos, a, item.id!));
  const citacoes = item.id ? indicacoes.filter((i) => i.elencoIds?.[item.id!] || i.campanhaId === item.id).length : 0;
  const ligaCampanha = temOrigem(r.tipo);
  const origem = ligaCampanha ? campanhas.find((c) => c.id === r.campanhaId)?.nome : undefined;
  const usos = useMemo(() => usosDeImagem(elenco, indicados), [elenco, indicados]);
  /** Quem indica veria duas opções iguais, e as indicações se dividiriam. */
  const figura = (t?: TipoElenco) => t === 'personagem' || t === 'npc';
  const igual = r.nome?.trim() ? elenco.find((e) => e.id !== item.id && (e.tipo === r.tipo || (figura(e.tipo) && figura(r.tipo))) && (!ligaCampanha || (e.campanhaId ?? '') === (r.campanhaId ?? '')) && normal(e.nome) === normal(r.nome!)) : undefined;
  /** Este nome no Elenco e, se ele já concorre, as cartas dele, que são espelho daqui. */
  const meus = item.id ? [noElenco(item.id), ...concorre.map((a) => noIndicado(a, item.id!))] : [];
  const juntos = ed.nova ? acompanham(usos, { nome: r.nome ?? '', origem, caminho: meus[0], antiga: item.midiaId }) : [];
  const mostrada = ed.tirada ? null : guardada;
  /** Em qual carta mostrar a imagem: numa em que o nome concorre, ou numa do tipo dele. */
  const arcano = arcanos.find((a) => a.ativo && usos.some((u) => u.arcanoId === a.id && mesmaFigura(u, r.nome ?? '', origem))) ?? arcanos.find((a) => a.ativo && a.alvo === r.tipo) ?? arcanos[0];
  const mudou = ed.mudou || (['tipo', 'nome', 'detalhe', 'campanhaId', 'jogador'] as const).some((k) => (r[k] ?? '') !== (item[k] ?? '') && !(k === 'tipo' && !item.id));
  const guardar = async () => {
    const ok = await gravar(async () => {
      const midiaId = ed.nova ? await ed.salvar(juntos.map((u) => u.caminho)) : ed.tirada ? undefined : item.midiaId;
      await api.salvarElenco({ id: item.id, tipo: r.tipo!, nome: r.nome!, detalhe: r.detalhe, midiaId, campanhaId: ligaCampanha ? r.campanhaId || undefined : undefined, jogador: r.tipo === 'personagem' ? r.jogador : undefined });
      // Mudou de tipo, mudou de disputa: a carta antiga não é mais espelho de ninguém.
      if (r.tipo !== item.tipo) for (const a of concorre) if (arcanos.find((x) => x.id === a)?.alvo !== r.tipo) await api.apagarIndicado(a, item.id!, votos);
      if (item.midiaId && midiaId !== item.midiaId) await largarMidias(orfas(usos, [...meus, ...juntos.map((u) => u.caminho)]));
    }, item.id ? 'Mudança guardada' : `${r.nome} entrou no Elenco`);
    if (ok) aoFechar();
  };
  const apagar = async () => {
    const texto = [
      citacoes ? `${conta(citacoes, 'indicação cita', 'indicações citam')} este nome. O texto delas continua, só a ligação se perde.` : 'Nenhuma indicação cita este nome.',
      concorre.length && `A carta também sai de ${ondeConcorre}.`,
      comVotos && 'Ela já recebeu votos ali: quem a escolheu precisa escolher outra e selar de novo. Se a votação já fechou, os pontos dela se perdem.',
    ].filter(Boolean).join(' ');
    if (!(await confirmar({ titulo: `Apagar ${item.nome}?`, texto, acao: 'Apagar', digitar: comVotos ? 'apagar' : undefined }))) return;
    if (await gravar(async () => {
      // Primeiro o Elenco: com o nome ainda lá, a carta voltaria sozinha.
      await api.apagarElenco(item.id!);
      for (const a of concorre) await api.apagarIndicado(a, item.id!, votos);
      await largarMidias(orfas(usos, meus));
    }, `${item.nome} saiu do Elenco`)) aoFechar();
  };
  const por = (k: keyof ItemElenco) => (v: string) => setR((x) => ({ ...x, [k]: v }));
  return (
    <Folha aberta={aberta} aoFechar={aoFechar} titulo={item.id ? item.nome! : 'Novo no Elenco'} tamanho="g" presa={mudou}
      rodape={<>
        {item.id && <BotaoIcone icone="lixeira" rotulo="Apagar do Elenco" perigo dica="cima" onClick={() => void apagar()} />}
        <Botao variante="principal" disabled={!r.nome?.trim() || !mudou} gravando={gravando} onClick={() => void guardar()}>{item.id ? 'Guardar mudança' : 'Pôr no Elenco'}</Botao>
      </>}>
      <div className="editor">
        <div className="editor-carta">
          {arcano && <CartaEditavel ed={ed} arcano={arcano} indicado={{ nome: r.nome?.trim() || 'Nome', origem, imagem: mostrada }} largura="16rem" />}
          <ControlesDaImagem ed={ed} atual={Boolean(item.midiaId) && !ed.tirada} />
          {juntos.length > 0 && <p className="mestre-nota">A imagem também vai para {ondeMais(juntos, arcanos)}, onde o nome é o mesmo.</p>}
        </div>
        <div className="editor-campos">
          <Campo rotulo="Nome" valor={r.nome ?? ''} aoMudar={por('nome')} maxLength={LIMITES.nome} data-foco-inicial={item.id ? undefined : ''}
            ajuda={igual ? <span className="alerta-suave"><Icone nome="alerta" />Já existe "{igual.nome}"{ligaCampanha && r.campanhaId ? ' nesta campanha' : ''}.{item.id && ' Se é a mesma figura, apague este: as indicações continuam, e você junta as duas no Oráculo.'}</span> : undefined} />
          {!comVotos && <Selecao rotulo="Tipo" valor={r.tipo!} aoMudar={por('tipo')} opcoes={TIPOS.map((t) => ({ valor: t.id, rotulo: t.id === 'jogador' ? 'Pessoa da mesa' : t.um[0]!.toUpperCase() + t.um.slice(1) }))} />}
          <Campo rotulo="Detalhe" opcional valor={r.detalhe ?? ''} aoMudar={por('detalhe')} maxLength={LIMITES.detalhe} placeholder="Classe, papel, sistema" />
          {ligaCampanha && <Selecao rotulo="Campanha" vazio="Nenhuma" valor={r.campanhaId ?? ''} aoMudar={por('campanhaId')} opcoes={campanhas.map((c) => ({ valor: c.id, rotulo: c.nome }))} />}
          {r.tipo === 'personagem' && <Campo rotulo="Quem joga" opcional valor={r.jogador ?? ''} aoMudar={por('jogador')} maxLength={80} />}
        </div>
      </div>
    </Folha>
  );
}
