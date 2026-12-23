import { useEffect, useMemo, useState } from 'react';
import { TituloDaCategoria } from '@/mestre/Indicacoes';
import { Cabeca, conta, haQuanto, Trilho, useCategoriaAberta } from '@/mestre/pecas';
import { api } from '@/nucleo/api';
import { useJogadores, useTodosIndicados } from '@/nucleo/dados';
import type { Indicacao } from '@/nucleo/tipos';
import { avisar, Botao, BotaoIcone, confirmar, Folha, Icone, Selecao } from '@/ui';
import { atelie, useAtelie, type useMesaDoOraculo } from './atelie';
import { Caminhos } from './Caminhos';
import { editadasDesde, novasDesde } from './conferir';
import { deixarAConferir, grupoNovo, juntar, mudarDeCategoria, porEm, repartir } from './gestos';
import { AConferir, Grupo } from './Grupo';
import { type Escopo, novasSoltas } from './ler';
import { sugerir } from './local';
import { editarGrupo, marcarVistas } from './mesa';
import { type Leitura, porId, ranquear } from './modelo';
import { Promover } from './FolhaPromover';
import { useLeitor } from './useLeitor';

const FONTE = { local: 'feita neste navegador', claude: 'feita pelo Claude', colado: 'trazida de outra IA' } as const;
type Gesto = (l: Leitura) => Leitura;

export function Mesa({ mesa, aoLerDeNovo }: { mesa: ReturnType<typeof useMesaDoOraculo>; aoLerDeNovo: () => void }) {
  const { entrada, arcanos: todos, passado, gravacao } = mesa;
  const l = mesa.leitura!;
  const { indicacoes } = entrada;
  const jogadores = useJogadores();
  const indicados = useTodosIndicados();
  const arcanos = useMemo(() => todos.filter((a) => l.arcanos[a.id] || (a.ativo && entrada.arcanos.some((x) => x.id === a.id))), [todos, l, entrada.arcanos]);
  const [arcanoId, abrir] = useCategoriaAberta('oraculo', arcanos);
  const arcano = arcanos.find((a) => a.id === arcanoId);
  const mapa = useMemo(() => porId(indicacoes), [indicacoes]);
  const novas = useMemo(() => new Set(novasDesde(l, indicacoes).map((i) => i.id)), [l, indicacoes]);
  const editadas = useMemo(() => new Set(editadasDesde(l, indicacoes).map((i) => i.id)), [l, indicacoes]);
  const soltas = useMemo(() => novasSoltas(l, indicacoes), [l, indicacoes]);
  const [mao, setMao] = useState<Set<string>>(new Set());
  /** Ids em pleno arrasto. */
  const [voo, setVoo] = useState<string[] | null>(null);
  const [folha, setFolha] = useState<Escopo | 'leituras' | 'promover' | null>(null);

  const la = l.arcanos[arcanoId];
  const ranking = useMemo(() => ranquear(la?.grupos ?? [], mapa), [la, mapa]);
  const sugestoes = useMemo(() => new Map((la?.aConferir ?? []).map((id) => [id, mapa.has(id) ? (sugerir(mapa.get(id)!, la, mapa, entrada)?.grupo ?? null) : null])), [la, mapa, entrada]);
  const nomes = useMemo(() => new Map(jogadores.map((j) => [j.id, j])), [jogadores]);

  // Quem saiu da categoria aberta sai da mão: agir sobre o que não se vê é armadilha.
  const daqui = useMemo(() => new Set(la ? [...la.grupos.flatMap((g) => g.membros), ...la.aConferir] : []), [la]);
  const naMao = [...mao].filter((id) => daqui.has(id));
  const largar = () => setMao(new Set());
  useEffect(largar, [arcanoId]);
  const mudar = (rotulo: string, f: Gesto, comAviso = false) => {
    if (!atelie.mudar(l, f(l), indicacoes, rotulo)) return;
    largar();
    if (comAviso) avisar({ chave: 'oraculo', texto: rotulo, acao: { rotulo: 'Desfazer', aoTocar: () => void atelie.desfazer() } });
  };
  useEffect(() => {
    const teclar = (e: KeyboardEvent) => {
      if ((e.target as HTMLElement).closest('input, textarea, select, [role=dialog]')) return;
      if (e.key === 'z' && (e.ctrlKey || e.metaKey) && !e.shiftKey) { e.preventDefault(); void atelie.desfazer(); }
      if (e.key === 'Escape') largar();
    };
    addEventListener('keydown', teclar);
    return () => removeEventListener('keydown', teclar);
  }, []);

  const titulo = (id: string) => todos.find((a) => a.id === id)?.titulo ?? '';
  const marcar = (ids: string[], ligar: boolean) => setMao((m) => { const n = new Set(m); for (const id of ids) if (ligar) n.add(id); else n.delete(id); return n; });
  const arrastar = (e: React.DragEvent, ids: string[]) => {
    // Arrastar algo que está na mão leva a mão inteira.
    const leva = ids.every((id) => mao.has(id)) ? naMao : ids;
    e.stopPropagation();
    e.dataTransfer.effectAllowed = 'move';
    e.dataTransfer.setData('text/plain', leva.map((id) => mapa.get(id)?.texto).join('\n'));
    if (leva.length > 1) {
      const selo = Object.assign(document.createElement('div'), { className: 'mesa-voo', textContent: conta(leva.length, 'indicação', 'indicações') });
      document.body.append(selo);
      e.dataTransfer.setDragImage(selo, 12, 12);
      setTimeout(() => selo.remove());
    }
    // Trocar o DOM dentro do dragstart cancela o arrasto no Chrome.
    setTimeout(() => setVoo(leva));
  };
  const pousar = (rotulo: string, f: (ids: string[]) => Gesto, comAviso = false) => { if (voo) mudar(rotulo, f(voo), comAviso); setVoo(null); };
  const pecas = { mapa, nomes, novas, editadas, mao, marcar, arrastar, pousado: () => setVoo(null), jaVi: (i: Indicacao) => mudar('Texto conferido', (x) => marcarVistas(x, [i])) };

  const totais = Object.values(l.arcanos).reduce((s, a) => ({ grupos: s.grupos + a.grupos.length, conferir: s.conferir + a.aConferir.length }), { grupos: 0, conferir: 0 });
  const comEditada = arcanos.find((a) => { const x = l.arcanos[a.id]; return x && [...x.grupos.flatMap((g) => g.membros), ...x.aConferir].some((id) => editadas.has(id)); });
  const promovidos = ranking.filter((r) => indicados[arcanoId]?.some((i) => i.id === l.promovidos?.[r.grupo.id]));
  const juntos = ranking.filter((r) => r.indicacoes.length > 1), sozinhos = ranking.filter((r) => r.indicacoes.length === 1);
  const { inteiros, avulsos } = repartir(l, naMao);
  const lugares = new Set(naMao.map((id) => la?.grupos.find((g) => g.membros.includes(id))?.id ?? id)).size;
  const doGrupo = (r: (typeof ranking)[number]) => (
    <Grupo key={r.grupo.id} linha={r} {...pecas} promovido={indicados[arcanoId]?.find((i) => i.id === l.promovidos?.[r.grupo.id])}
      emVoo={Boolean(voo?.some((m) => !r.grupo.membros.includes(m)))} aoReceber={() => pousar(`Posto em "${r.grupo.nome}"`, (ids) => (x) => porEm(x, ids, r.grupo.id, mapa))}
      aoRenomear={(nome) => mudar('Nome trocado', (x) => editarGrupo(x, r.grupo.id, { nome }))} />
  );

  return (
    <>
      <Cabeca titulo="Oráculo" acoes={<>
        <Botao tamanho="p" variante="sutil" icone="voltar" disabled={!passado.length} title={passado.length ? `Desfazer: ${passado.at(-1)!.rotulo}` : undefined} onClick={() => void atelie.desfazer()}>Desfazer</Botao>
        <Botao tamanho="p" variante="sutil" icone="relogio" onClick={() => setFolha('leituras')}>Leituras guardadas</Botao>
        <Botao tamanho="p" icone="olho" onClick={aoLerDeNovo}>Nova leitura</Botao>
      </>}>
        {conta(totais.grupos, 'candidato', 'candidatos')}{totais.conferir ? ` e ${totais.conferir} a conferir` : ', nada a conferir'}. Leitura de {haQuanto(l.em)}, {FONTE[l.fonte]}.{' '}
        <span className="mesa-gravacao" data-estado={gravacao}>{gravacao === 'guardando' ? 'Guardando' : gravacao === 'falhou' ? 'Não guardada' : 'Tudo guardado.'}</span>
      </Cabeca>
      {(soltas.length > 0 || editadas.size > 0) && (
        <div className="mesa-chegadas">
          {soltas.length > 0 && <p><Icone nome="estrela" /><span><strong>{conta(soltas.length, 'indicação chegou', 'indicações chegaram')} depois desta leitura.</strong> Agrupar só as novas não mexe no que você já arrumou.</span><Botao variante="principal" tamanho="p" onClick={() => setFolha({ tipo: 'novas' })}>Agrupar só as novas</Botao></p>}
          {editadas.size > 0 && <p><Icone nome="editar" /><span><strong>{conta(editadas.size, 'texto mudou', 'textos mudaram')} depois de lido{editadas.size > 1 && 's'}.</strong> Veja se ainda {editadas.size > 1 ? 'estão' : 'está'} no lugar certo.</span>{comEditada && comEditada.id !== arcanoId && <Botao tamanho="p" onClick={() => abrir(comEditada.id)}>Ver em {comEditada.titulo}</Botao>}</p>}
        </div>
      )}
      <div className="mestre-duas">
        <Trilho arcanos={arcanos} atual={arcanoId} aoMudar={abrir}
          marca={(a) => { const x = l.arcanos[a.id]; const n = x?.aConferir.length ?? 0; return n ? { texto: n, alerta: true, rotulo: 'a conferir' } : { texto: x?.grupos.length ?? 0, rotulo: 'candidatos' }; }}
          aoSoltar={voo ? (id) => pousar(`Levado para ${titulo(id)}`, (ids) => (x) => mudarDeCategoria(x, ids, id, mapa), true) : undefined} />
        {arcano && (
          <div className="mesa" data-voo={voo ? '' : undefined}>
            <TituloDaCategoria arcano={arcano} acoes={<>
              <Botao tamanho="p" variante="sutil" onClick={() => setFolha({ tipo: 'categoria', arcanoId })}>Refazer esta categoria</Botao>
              <Botao tamanho="p" variante="principal" icone="imagem" disabled={!ranking.length} onClick={() => setFolha('promover')}>Promover a indicados</Botao>
            </>}>{arcano.pergunta}</TituloDaCategoria>

            {(la?.aConferir.length ?? 0) > 0 && (
              <AConferir ids={la!.aConferir} {...pecas} sugestoes={sugestoes} grupos={ranking.map((r) => r.grupo)}
                aoPor={(id, g) => mudar(`Posto em "${g.nome}"`, (x) => porEm(x, [id], g.id, mapa))} aoCriar={(id) => mudar('Candidato criado', (x) => grupoNovo(x, [id], arcanoId, mapa))} />
            )}
            {juntos.length > 0 && <ol className="grupos">{juntos.map(doGrupo)}</ol>}
            {sozinhos.length > 0 && (
              <section className="sozinhos">
                <h3>{juntos.length ? 'Citados uma vez só' : 'Cada um citado uma vez'}</h3>
                <ol className="grupos">{sozinhos.map(doGrupo)}</ol>
              </section>
            )}
            {promovidos.length > 0 && <p className="mestre-nota">{conta(promovidos.length, 'candidato já virou carta', 'candidatos já viraram carta')} em Indicados.</p>}

            <div className="mesa-zonas" aria-hidden={!voo}>
              <Zona icone="separar" texto="Soltar aqui para criar um candidato" aoReceber={() => pousar('Candidato criado', (ids) => (x) => grupoNovo(x, ids, arcanoId, mapa))} />
              <Zona icone="conferir" texto="Deixar a conferir" aoReceber={() => pousar('Deixado a conferir', (ids) => (x) => deixarAConferir(x, ids, arcanoId, mapa))} />
            </div>
            {naMao.length > 0 && !voo && (
              <div className="mesa-mao" role="toolbar" aria-label="O que fazer com a seleção">
                <strong>{conta(naMao.length, 'indicação', 'indicações')}{inteiros.length > 1 && ` de ${inteiros.length} candidatos`}</strong>
                <div>
                  {lugares > 1 && <Botao variante="principal" tamanho="p" icone="juntar" onClick={() => mudar('Candidatos juntados', (x) => juntar(x, naMao, arcanoId, mapa), true)}>Juntar</Botao>}
                  {avulsos.length > 0 && <Botao tamanho="p" icone="separar" onClick={() => mudar('Separado em candidato novo', (x) => grupoNovo(x, naMao, arcanoId, mapa), true)}>Separar</Botao>}
                  {ranking.some((r) => !inteiros.includes(r.grupo)) && (
                    <Selecao semRotulo rotulo="Pôr em outro candidato" vazio="Pôr em..." valor="" aoMudar={(g) => { const alvo = ranking.find((r) => r.grupo.id === g); if (alvo) mudar(`Posto em "${alvo.grupo.nome}"`, (x) => porEm(x, naMao, g, mapa), true); }}
                      opcoes={ranking.filter((r) => !inteiros.includes(r.grupo)).map((r) => ({ valor: r.grupo.id, rotulo: r.grupo.nome }))} />
                  )}
                  <Selecao semRotulo rotulo="Mudar de categoria" vazio="Mudar para..." valor="" aoMudar={(id) => id && mudar(`Levado para ${titulo(id)}`, (x) => mudarDeCategoria(x, naMao, id, mapa), true)}
                    opcoes={todos.filter((a) => a.ativo && a.id !== arcanoId).map((a) => ({ valor: a.id, rotulo: a.titulo }))} />
                  <Botao tamanho="p" variante="sutil" onClick={() => mudar('Deixado a conferir', (x) => deixarAConferir(x, naMao, arcanoId, mapa), true)}>Deixar a conferir</Botao>
                </div>
                <BotaoIcone icone="fechar" rotulo="Largar a seleção" dica="nenhuma" onClick={largar} />
              </div>
            )}
          </div>
        )}
      </div>
      <Releitura escopo={folha && typeof folha === 'object' ? folha : null} mesa={mesa} titulo={titulo(arcanoId)} aoFechar={() => setFolha(null)} />
      <Guardadas aberta={folha === 'leituras'} aoFechar={() => setFolha(null)} leituras={mesa.leituras} atual={l.id} />
      {arcano && <Promover aberta={folha === 'promover'} aoFechar={() => setFolha(null)} arcano={arcano} leitura={l} ranking={ranking} entrada={entrada} mapa={mapa} />}
    </>
  );
}

function Zona({ icone, texto, aoReceber }: { icone: 'separar' | 'conferir'; texto: string; aoReceber: () => void }) {
  const [sobre, setSobre] = useState(false);
  return (
    <div data-sobre={sobre || undefined} onDragOver={(e) => { e.preventDefault(); setSobre(true); }} onDragLeave={() => setSobre(false)} onDrop={(e) => { e.preventDefault(); setSobre(false); aoReceber(); }}>
      <Icone nome={icone} />{texto}
    </div>
  );
}

function Releitura({ escopo, mesa, titulo, aoFechar }: { escopo: Escopo | null; mesa: ReturnType<typeof useMesaDoOraculo>; titulo: string; aoFechar: () => void }) {
  // Guarda o último escopo para a folha não esvaziar enquanto fecha.
  const [ultimo, setUltimo] = useState<Escopo>({ tipo: 'novas' });
  if (escopo && escopo !== ultimo) setUltimo(escopo);
  const so = ultimo.tipo === 'novas';
  const l = mesa.leitura!;
  const leitor = useLeitor(ultimo, mesa.entrada, l, ({ leitura, aviso }) => {
    aoFechar();
    atelie.mudar(l, leitura, mesa.entrada.indicacoes, so ? 'Novas agrupadas' : `${titulo} refeita`);
    avisar({ tipo: aviso ? 'erro' : undefined, chave: 'oraculo', texto: aviso ?? (so ? 'Novas agrupadas. O resto ficou como estava' : `${titulo} refeita`), acao: { rotulo: 'Desfazer', aoTocar: () => void atelie.desfazer() } });
  });
  return (
    <Folha aberta={escopo !== null} aoFechar={aoFechar} presa={Boolean(leitor.progresso)} tamanho="g" titulo={so ? 'Agrupar só as novas' : `Refazer ${titulo}`}
      descricao={so ? 'Cada nova entra num candidato que já existe ou forma outro. Nomes, junções e mudanças suas ficam como estão.' : 'Junta de novo o que foi indicado nesta categoria e descarta os ajustes feitos nela. Dá para desfazer.'}>
      <Caminhos escopo={ultimo} tudo={mesa.entrada} leitura={l} leitor={leitor} />
    </Folha>
  );
}

function Guardadas({ aberta, aoFechar, leituras, atual }: { aberta: boolean; aoFechar: () => void; leituras: Leitura[]; atual: string }) {
  const apagar = async (l: Leitura) => {
    if (!(await confirmar({ titulo: 'Apagar esta leitura?', texto: 'As junções e os nomes que você deu nela somem. As indicações continuam todas guardadas.', acao: 'Apagar leitura', perigo: true }))) return;
    if (useAtelie.getState().id === l.id) atelie.abrir(null);
    await api.apagarLeitura(l.id).then(() => avisar({ texto: 'Leitura apagada' }), () => avisar({ tipo: 'erro', texto: 'Não consegui apagar. Tente de novo.' }));
  };
  return (
    <Folha aberta={aberta} aoFechar={aoFechar} titulo="Leituras guardadas" descricao="Ao reabrir uma antiga, o que chegou depois aparece a conferir.">
      <ul className="guardadas">
        {leituras.map((l) => {
          const grupos = Object.values(l.arcanos).flatMap((a) => a.grupos);
          return (
            <li key={l.id}>
              <button type="button" aria-current={l.id === atual || undefined} onClick={() => { atelie.abrir(l.id); aoFechar(); }}>
                <strong>{new Date(l.em).toLocaleString('pt-BR', { day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' })}</strong>
                <span>{conta(grupos.length, 'candidato', 'candidatos')} de {conta(Object.keys(l.vistas ?? {}).length, 'indicação', 'indicações')}, {FONTE[l.fonte]}{l.id === atual && '. Aberta agora'}</span>
              </button>
              <BotaoIcone icone="lixeira" perigo rotulo="Apagar leitura" dica="esquerda" onClick={() => void apagar(l)} />
            </li>
          );
        })}
      </ul>
    </Folha>
  );
}
