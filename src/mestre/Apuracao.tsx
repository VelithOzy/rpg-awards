import { AnimatePresence, motion } from 'motion/react';
import { useMemo, useState } from 'react';
import { Link } from 'wouter';
import { create } from 'zustand';
import { SegurarParaSelar } from '@/carta';
import { antesDaVotacao } from '@/nucleo/agenda';
import { emPontos, useArcanos, useConfig, useJogadores, useTodosIndicados, useTodosVotos } from '@/nucleo/dados';
import type { Arcano, Fase, Indicado } from '@/nucleo/tipos';
import { type Efeito, efeitoDasSegundas } from '@/salas/cerimonia/placar';
import { LegendaDosTrechos, Trechos } from '@/salas/cerimonia/Trechos';
import { Botao, BotaoIcone, Icone, Interruptor, useMovimentoReduzido } from '@/ui';
import { juntar } from '@/salas/cerimonia/Nomes';
import { Cabeca, conta, emPrimeiras, juntarNomes, MiniCarta, quantosVotaram, useGravar, Vazio } from './pecas';
import { decidirEmpate, reabrirEmpate, useTodosVencedores, type Veredito } from './vencedores';
import './apuracao.css';

/** Vale para a aba: trocar de seção não pede para quebrar de novo; recarregar lacra outra vez. */
export const useLacre = create<{ quebrado: boolean }>(() => ({ quebrado: false }));

export default function Apuracao() {
  const quebrado = useLacre((s) => s.quebrado);
  const arcanos = useArcanos();
  const indicados = useTodosIndicados();
  const votos = useTodosVotos();
  const jogadores = useJogadores();
  const { fase } = useConfig();
  const vereditos = useTodosVencedores();
  const comCartas = arcanos.filter((a) => indicados[a.id]?.length);
  const votaram = jogadores.filter((j) => Object.keys(votos[j.id] ?? {}).length);
  const aberta = fase === 'votacao';

  if (!comCartas.length || antesDaVotacao(fase)) return (
    <><Cabeca titulo="Apuração" /><Vazio icone="cadeado" titulo="Nada para apurar ainda" acao={<Link href="/mestre/indicados">{comCartas.length ? 'Ver os indicados' : 'Criar indicados'}</Link>}>Os votos aparecem aqui quando {comCartas.length ? '' : 'houver indicados e '}a votação abrir.</Vazio></>
  );
  if (!quebrado) return (
    <section className="lacrada">
      <h1>A urna está lacrada</h1>
      <p>{votaram.length ? `${conta(votaram.length, 'pessoa já votou', 'pessoas já votaram')}. ` : 'Ninguém votou ainda. '}
        {aberta ? 'A votação ainda está aberta e tudo pode mudar. Se quiser se surpreender junto com o grupo, deixe assim.' : 'Quebrar o lacre mostra só para você o placar de cada categoria.'}</p>
      <SegurarParaSelar forma="selo" rotulo="Segurar para quebrar o lacre" rotuloSegurando="Quebrando" rotuloConfirmar="Tocar de novo para quebrar" rotuloSelado="Aberta" duracao={1300} aoSelar={() => { setTimeout(() => useLacre.setState({ quebrado: true }), 350); }} />
      <Avisos arcanos={comCartas} vereditos={vereditos} fase={fase} />
    </section>
  );
  return <Placar arcanos={comCartas} indicados={indicados} vereditos={vereditos} pessoas={jogadores.length} votaram={votaram.length} aberta={aberta} />;
}

/** Com o lacre inteiro, dá para saber que há empate a decidir sem saber entre quem. */
function Avisos({ arcanos, vereditos, fase }: { arcanos: Arcano[]; vereditos: Record<string, Veredito>; fase: Fase }) {
  const falta = arcanos.filter((a) => !vereditos[a.id]?.decidido);
  if (fase === 'votacao' || !falta.length) return null;
  return <p className="lacrada-falta"><Icone nome="alerta" />Falta a sua decisão em {conta(falta.length, 'categoria', 'categorias')}, por empate ou falta de votos. Sem ela, a cerimônia não revela {falta.length === 1 ? 'essa carta' : 'essas cartas'}.</p>;
}

function Placar({ arcanos, indicados, vereditos, pessoas, votaram, aberta }: {
  arcanos: Arcano[]; indicados: Record<string, Indicado[]>; vereditos: Record<string, Veredito>; pessoas: number; votaram: number; aberta: boolean;
}) {
  const [soFaltando, setSoFaltando] = useState(false);
  const faltam = arcanos.filter((a) => !vereditos[a.id]!.decidido);
  const totalVotos = arcanos.reduce((s, a) => s + vereditos[a.id]!.total, 0);
  const viradas = arcanos.filter((a) => efeitoDe(vereditos[a.id]!) === 'viraram').length;
  const possiveis = pessoas * arcanos.length;
  const mostrados = soFaltando ? faltam : arcanos;
  // A mesma escala em toda a página: uma barra de 3 pontos tem sempre o mesmo tamanho.
  const maior = Math.max(1, ...arcanos.flatMap((a) => Object.values(vereditos[a.id]!.placar)));
  return (
    <>
      <Cabeca titulo="Apuração" acoes={<Botao tamanho="p" icone="cadeado" onClick={() => useLacre.setState({ quebrado: false })}>Lacrar de novo</Botao>}>
        {aberta ? 'Parcial: a votação ainda está aberta.' : 'Contagem final.'} Aqui não aparece quem votou em quem.
      </Cabeca>
      <div className="apuracao-resumo">
        <p><b>{votaram}</b> de {conta(pessoas, 'pessoa', 'pessoas')} já {votaram === 1 ? 'votou' : 'votaram'}</p>
        <p><b>{possiveis ? Math.round((totalVotos / possiveis) * 100) : 0}%</b> dos votos possíveis, {totalVotos} de {possiveis}</p>
        <p><b>{viradas}</b> {viradas === 1 ? 'categoria virou' : 'categorias viraram'} com as segundas escolhas</p>
        <p data-alerta={faltam.length || undefined}><b>{faltam.length}</b> {faltam.length === 1 ? 'categoria espera' : 'categorias esperam'} a sua decisão</p>
        {faltam.length > 0 && <Interruptor ligado={soFaltando} aoMudar={setSoFaltando} rotulo="Só as que faltam" />}
      </div>
      <LegendaDosTrechos />
      <ul className="placares">
        <AnimatePresence initial={false}>
          {mostrados.map((a) => <Categoria key={a.id} arcano={a} lista={indicados[a.id]!} v={vereditos[a.id]!} pessoas={pessoas} maior={maior} aberta={aberta} />)}
        </AnimatePresence>
      </ul>
      {soFaltando && !faltam.length && <p className="pendencias-nada"><Icone nome="conferir" />Tudo decidido.</p>}
    </>
  );
}

const efeitoDe = (v: Veredito) => efeitoDasSegundas(v.placar, v.primeiras);
const NOTA: Record<Efeito, (nome: string) => string> = {
  viraram: (nome) => `As segundas viraram: ${nome} tinha mais primeiras escolhas.`,
  desempataram: (nome) => `As segundas desempataram: ${nome} teve as mesmas primeiras escolhas.`,
};

function Categoria({ arcano, lista, v, pessoas, maior, aberta }: { arcano: Arcano; lista: Indicado[]; v: Veredito; pessoas: number; maior: number; aberta: boolean }) {
  const reduzido = useMovimentoReduzido();
  const linhas = useMemo(() => [...lista].sort((a, b) => v.placar[b.id]! - v.placar[a.id]! || a.ordem - b.ordem), [lista, v]);
  const efeito = efeitoDe(v);
  const maisPrimeiras = Math.max(...Object.values(v.primeiras));
  const superados = juntarNomes(linhas.filter((i) => v.primeiras[i.id] === maisPrimeiras && !v.lideres.includes(i.id)).map((i) => i.nome));
  return (
    <motion.li layout={reduzido ? false : 'position'} exit={{ opacity: 0 }} data-falta={!v.decidido || undefined}>
      <header>
        <MiniCarta arcano={arcano} />
        <div><h2>{arcano.titulo}</h2><p>{v.total ? quantosVotaram(v.total, pessoas) : 'Ninguém votou'}</p></div>
      </header>
      <ol className="barras">
        {linhas.map((i, k) => {
          const n = v.placar[i.id]!;
          const venceu = v.vencedores.includes(i.id);
          return (
            <li key={i.id} data-venceu={venceu || undefined} data-lider={v.lideres.includes(i.id) || undefined}>
              <span className="barras-nome">{venceu && <Icone nome="coroa" rotulo="Vence" />}{i.nome}</span>
              <span className="barras-trilho">
                <motion.span className="barras-barra" initial={reduzido ? false : { scaleX: 0 }} animate={{ scaleX: 1 }} transition={{ type: 'spring', stiffness: 120, damping: 20, delay: 0.05 * k }}><Trechos pontos={n} primeiras={v.primeiras[i.id]} maior={maior} /></motion.span>
                <b style={{ left: `${(n / maior) * 100}%` }}>{n.toLocaleString('pt-BR')}<span className="so-leitor"> {emPontos(n).split(' ')[1]}, {emPrimeiras(v.primeiras[i.id]!)}</span></b>
              </span>
            </li>
          );
        })}
      </ol>
      {efeito && <p className="efeito" data-virou={efeito === 'viraram' || undefined}><Icone nome="estrela" tamanho="1.25rem" /><span>{NOTA[efeito](superados)}</span></p>}
      <Decisao arcano={arcano} lista={linhas} v={v} aberta={aberta} />
    </motion.li>
  );
}

function Decisao({ arcano, lista, v, aberta }: { arcano: Arcano; lista: Indicado[]; v: Veredito; aberta: boolean }) {
  const [gravando, gravar] = useGravar();
  const candidatos = v.total ? lista.filter((i) => v.lideres.includes(i.id)) : lista;
  const ids = candidatos.map((i) => i.id);
  if (!v.empate && v.total) return null;
  if (v.peloMestre) {
    const nomes = juntar(lista.filter((i) => v.vencedores.includes(i.id)).map((i) => i.nome));
    return (
      <div className="decisao" data-feita="">
        <p><Icone nome="conferir" /><span>{v.vencedores.length > 1 ? `Empate assumido, vencem juntas: ${nomes}.` : `Decisão sua: ${nomes}.`}</span></p>
        <BotaoIcone icone="editar" rotulo="Mudar a decisão" dica="esquerda" onClick={() => void gravar(() => reabrirEmpate(arcano.id))} />
      </div>
    );
  }
  return (
    <div className="decisao">
      <p><Icone nome="alerta" /><span><strong>{v.total ? `Empate em ${emPontos(v.placar[ids[0]!]!)} entre ${candidatos.length} cartas.` : 'Ninguém votou aqui.'}</strong> {aberta ? 'Ainda pode mudar: decida só depois de fechar a votação.' : v.total ? 'As primeiras escolhas podem ajudar, mas quem decide é você.' : 'Escolha quem leva, ou desligue a categoria.'}</span></p>
      <div className="decisao-opcoes">
        {candidatos.map((i) => <Botao key={i.id} tamanho="p" disabled={aberta || gravando} onClick={() => void gravar(() => decidirEmpate(arcano.id, [i.id], ids), `${i.nome} vence em ${arcano.titulo}`)}>{i.nome}{v.total > 0 && <small className="decisao-primeiras">{emPrimeiras(v.primeiras[i.id]!)}</small>}</Botao>)}
        {v.empate && <Botao tamanho="p" icone="juntar" variante="sutil" disabled={aberta || gravando} onClick={() => void gravar(() => decidirEmpate(arcano.id, ids, ids), 'Empate assumido')}>Assumir o empate</Botao>}
      </div>
    </div>
  );
}
