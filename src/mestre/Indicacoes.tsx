import { useDeferredValue, useMemo, useState } from 'react';
import { Link } from 'wouter';
import { api } from '@/nucleo/api';
import { useConfig, useElenco, useJogadores, useTodasIndicacoes, useTodosArcanos } from '@/nucleo/dados';
import { jaDefinida } from '@/nucleo/regras';
import type { Arcano, Indicacao, ItemElenco, Jogador } from '@/nucleo/tipos';
import { Botao, BotaoIcone, Campo, confirmar, Icone, Selecao, semAcento, Sigilo } from '@/ui';
import { Cabeca, conta, dataCurta, haQuanto, MiniCarta, Trilho, useCategoriaAberta, useGravar, Vazio } from './pecas';
import './escolher.css';

const horas = (t: number) => new Date(t).toLocaleString('pt-BR', { day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' });
/** Quantas linhas de uma vez: o ano inteiro de vinte pessoas passa de mil. */
const LOTE = 60;

export default function Indicacoes() {
  const todos = useTodosArcanos();
  const indicacoes = useTodasIndicacoes();
  const jogadores = useJogadores();
  const elenco = useElenco();
  const { fase } = useConfig();
  const arcanos = useMemo(() => todos.filter((a) => (a.ativo && !jaDefinida(a)) || indicacoes.some((i) => i.arcanoId === a.id)), [todos, indicacoes]);
  const [arcanoId, abrir] = useCategoriaAberta('indicacoes', arcanos, true);
  const [busca, setBusca] = useState('');
  const [quem, setQuem] = useState('');
  const [quais, setQuais] = useState<'categoria' | 'data'>('categoria');
  const [ate, setAte] = useState(LOTE);
  const termo = semAcento(useDeferredValue(busca)).trim();
  const nomes = useMemo(() => new Map(elenco.map((e) => [e.id, e])), [elenco]);

  // Busca e pessoa valem para o trilho também: dá para ver em que categorias um nome aparece.
  const filtradas = useMemo(() => {
    const palavras = termo.split(/\s+/).filter(Boolean);
    return indicacoes.filter((i) => {
      if (quem && i.jogadorId !== quem) return false;
      if (!palavras.length) return true;
      const cita = Object.keys(i.elencoIds ?? {}).map((id) => nomes.get(id)?.nome).join(' ');
      const alvo = semAcento([i.texto, i.quem, i.motivo, cita, i.campanhaId && nomes.get(i.campanhaId)?.nome].filter(Boolean).join(' '));
      return palavras.every((p) => alvo.includes(p));
    }).sort((a, b) => b.em - a.em);
  }, [indicacoes, quem, termo, nomes]);
  const contagem = useMemo(() => {
    const m = new Map<string, number>();
    for (const i of filtradas) m.set(i.arcanoId, (m.get(i.arcanoId) ?? 0) + 1);
    return m;
  }, [filtradas]);
  const daqui = arcanoId ? filtradas.filter((i) => i.arcanoId === arcanoId) : filtradas;
  const porCategoria = !arcanoId && quais === 'categoria';
  const ordem = useMemo(() => new Map(todos.map((a) => [a.id, a.lugar])), [todos]);
  const lista = porCategoria ? [...daqui].sort((a, b) => ordem.get(a.arcanoId)! - ordem.get(b.arcanoId)! || b.em - a.em) : daqui;
  const vistas = lista.slice(0, ate);
  const grupos: { arcano: Arcano; itens: Indicacao[] }[] = [];
  if (porCategoria) for (const i of vistas) {
    const ultimo = grupos.at(-1);
    if (ultimo?.arcano.id === i.arcanoId) ultimo.itens.push(i);
    else grupos.push({ arcano: todos.find((a) => a.id === i.arcanoId)!, itens: [i] });
  }
  const arcano = todos.find((a) => a.id === arcanoId);
  const editadas = indicacoes.filter((i) => i.editadaEm).length;
  const linha = (i: Indicacao, comCategoria = false) => (
    <Linha key={i.id} indicacao={i} jogador={jogadores.find((j) => j.id === i.jogadorId)} arcano={comCategoria ? todos.find((a) => a.id === i.arcanoId) : undefined} nomes={nomes} termo={termo} />
  );
  return (
    <>
      <Cabeca titulo="Indicações" acoes={indicacoes.length > 0 && <Link href="/mestre/oraculo" className="ir-ao-oraculo"><Icone nome="olho" />Agrupar no Oráculo</Link>}>
        {indicacoes.length ? `${conta(indicacoes.length, 'indicação', 'indicações')} de ${conta(new Set(indicacoes.map((i) => i.jogadorId)).size, 'pessoa', 'pessoas')}${editadas ? `, ${conta(editadas, 'editada depois', 'editadas depois')}` : ''}. Os nomes aparecem só para você.` : 'O que os jogadores anotarem aparece aqui, na hora.'}
      </Cabeca>
      {!indicacoes.length ? <Vazio icone="editar" titulo="Nenhum sussurro ainda">{fase === 'vespera' ? 'As indicações abrem sozinhas na data do calendário. Até lá, é só mandar os convites.' : fase === 'indicacoes' ? 'As indicações estão abertas e ninguém anotou nada. O recado para o grupo está na visão geral.' : 'As indicações fecharam sem nenhuma anotação.'}</Vazio> : (
        <div className="mestre-duas">
          <Trilho arcanos={arcanos} atual={arcanoId} aoMudar={(id) => { abrir(id); setAte(LOTE); }} todas={filtradas.length} marca={(a) => ({ texto: contagem.get(a.id) ?? 0, rotulo: 'indicações' })} />
          <div>
            <div className="chegadas-filtros">
              <Campo semRotulo rotulo="Buscar nas indicações" type="search" placeholder="Buscar por texto, personagem ou campanha" valor={busca} aoMudar={setBusca} />
              <Selecao semRotulo rotulo="De quem" vazio="De todo mundo" valor={quem} aoMudar={setQuem} opcoes={jogadores.map((j) => ({ valor: j.id, rotulo: j.nome }))} />
              {!arcanoId && <Selecao semRotulo rotulo="Ordem" valor={quais} aoMudar={setQuais} opcoes={[{ valor: 'categoria', rotulo: 'Por categoria' }, { valor: 'data', rotulo: 'Mais recentes' }]} />}
            </div>
            {arcano && <TituloDaCategoria arcano={arcano}>{arcano.convite}</TituloDaCategoria>}
            {!lista.length ? <p className="chegadas-nada">{termo || quem ? 'Nada com esse filtro.' : 'Ninguém indicou nada aqui ainda.'}{(termo || quem) && <Botao variante="sutil" tamanho="p" onClick={() => { setBusca(''); setQuem(''); }}>Limpar filtro</Botao>}</p>
              : porCategoria ? grupos.map((g) => (
                <section key={g.arcano.id} className="chegadas-grupo">
                  <h2><MiniCarta arcano={g.arcano} />{g.arcano.titulo}</h2>
                  <ul className="chegadas">{g.itens.map((i) => linha(i))}</ul>
                </section>
              )) : <ul className="chegadas">{vistas.map((i) => linha(i, !arcanoId))}</ul>}
            {lista.length > ate && <div className="chegadas-mais"><Botao onClick={() => setAte((n) => n + LOTE * 2)}>Mostrar mais {Math.min(LOTE * 2, lista.length - ate)}</Botao></div>}
          </div>
        </div>
      )}
    </>
  );
}

export function TituloDaCategoria({ arcano, children, acoes }: { arcano: Arcano; children?: React.ReactNode; acoes?: React.ReactNode }) {
  return (
    <header className="categoria-titulo">
      <div><h2>{arcano.titulo}</h2>{children && <p>{children}</p>}</div>
      {acoes && <div className="mestre-acoes">{acoes}</div>}
    </header>
  );
}

function Linha({ indicacao: i, jogador, arcano, nomes, termo }: { indicacao: Indicacao; jogador?: Jogador; arcano?: Arcano; nomes: Map<string, ItemElenco>; termo: string }) {
  // O nome que já é o próprio texto não precisa aparecer de novo.
  const cita = Object.keys(i.elencoIds ?? {}).flatMap((id) => nomes.get(id)?.nome ?? []).filter((n) => !i.texto.includes(n) && !i.quem?.split(', ').includes(n));
  const [apagando, gravar] = useGravar();
  const apagar = async () => {
    if (await confirmar({ titulo: 'Apagar esta indicação?', texto: `“${i.texto.length > 90 ? `${i.texto.slice(0, 90).trimEnd()}…` : i.texto}”, de ${jogador?.nome ?? 'alguém que saiu'}. Ela some também do caderno da pessoa, e não tem volta.`, acao: 'Apagar' }))
      await gravar(() => api.apagarIndicacao(i.jogadorId, i.arcanoId, i.id), 'Indicação apagada');
  };
  const campanha = i.campanhaId && nomes.get(i.campanhaId)?.nome;
  const detalhes = [i.quem && `Quem: ${i.quem}`, cita.length > 0 && `Cita ${cita.join(', ')}`, campanha].filter(Boolean) as string[];
  return (
    <li>
      {jogador ? <Sigilo indice={jogador.sigilo} tamanho="2.25rem" /> : <Icone nome="jogador" tamanho="2.25rem" />}
      <div className="chegadas-texto">
        <p><Marcado texto={i.texto} termo={termo} /></p>
        {i.motivo && <p className="chegadas-motivo"><Marcado texto={i.motivo} termo={termo} /></p>}
        {detalhes.length > 0 && <p className="chegadas-detalhe">{detalhes.map((d) => <span key={d}><Marcado texto={d} termo={termo} /></span>)}</p>}
        {arcano && <Link href={`/mestre/indicacoes/${arcano.id}`} className="chegadas-categoria">{arcano.titulo}</Link>}
      </div>
      <div className="chegadas-quando">
        <strong>{jogador?.nome ?? 'Jogador apagado'}</strong>
        <time dateTime={new Date(i.em).toISOString()} title={horas(i.em)}>{haQuanto(i.em)}</time>
        <BotaoIcone icone="lixeira" rotulo="Apagar" perigo dica="esquerda" className="chegadas-apagar" aria-label={`Apagar a indicação ${i.texto}`} disabled={apagando} onClick={() => void apagar()} />
        {i.editadaEm && <span title={`Editada em ${horas(i.editadaEm)}`}><Icone nome="editar" tamanho="1rem" />editada em {dataCurta(i.editadaEm)}</span>}
      </div>
    </li>
  );
}

/** Sublinha o que a busca achou, sem se perder com acento. */
function Marcado({ texto, termo }: { texto: string; termo: string }) {
  const p = termo.split(/\s+/).find((x) => x.length > 1);
  // Só marca quando tirar o acento não muda o comprimento; senão as posições não batem.
  const chato = semAcento(texto);
  const onde = p && chato.length === texto.length ? chato.indexOf(p) : -1;
  if (!p || onde < 0) return texto;
  return <>{texto.slice(0, onde)}<mark>{texto.slice(onde, onde + p.length)}</mark>{texto.slice(onde + p.length)}</>;
}
