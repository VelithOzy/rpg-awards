import { useMemo, useState } from 'react';
import { Link } from 'wouter';
import { agendaPara, antesDaVotacao, dataPulada, MARCOS, marcoDe, NOME_DO_MARCO, porExtenso, proximaVirada } from '@/nucleo/agenda';
import { api } from '@/nucleo/api';
import { armazem } from '@/nucleo/armazem';
import { useArcanos, useConfig, useElenco, useJogadores, useRevelados, useTodasIndicacoes, useTodosIndicados, useTodosVotos, votoInteiro } from '@/nucleo/dados';
import { useQuemEntrou } from './entrou';
import { campanhasDe, CARTAS, jaDefinida } from '@/nucleo/regras';
import { type Arcano, type Config, type Fase, FASES, HORA_DA_FASE, type Indicacao, type Jogador } from '@/nucleo/tipos';
import { Botao, Campo, type CampoProps, confirmar, Contagem, Icone, Interruptor, Sigilo } from '@/ui';
import { ROTULO } from '@/casca/espera';
import { ensaiar } from '@/virada/estado';
import { Calendario } from './Calendario';
import { FASE } from './fases';
import { porRevelar, useRoteiroDaNoite } from './direcao/estado';
import { Cabeca, cartasPorRevelar, compartilhar, conta, copiar, dataCurta, enderecoDoSite, haQuanto, juntarNomes, podeCompartilhar, quantosVotaram, useGravar } from './pecas';
import { useTodosVencedores } from './vencedores';

export function Geral() {
  const config = useConfig();
  const arcanos = useArcanos();
  const jogadores = useJogadores();
  const indicacoes = useTodasIndicacoes();
  const { fase } = config;
  return (
    <>
      <Cabeca titulo={config.titulo}>{conta(jogadores.length, 'jogador', 'jogadores')}, {conta(arcanos.length, 'categoria', 'categorias')} e {conta(indicacoes.length, 'indicação', 'indicações')} até agora.</Cabeca>
      <Noite config={config} />
      {!config.carregando && <Calendario config={config} />}
      <EnsaiarViradas />
      <div className="geral-colunas">
        <div>
          <Adesao arcanos={arcanos} jogadores={jogadores} indicacoes={indicacoes} fase={fase} />
          {indicacoes.length > 0 && <Periodo indicacoes={indicacoes} jogadores={jogadores} arcanos={arcanos} />}
        </div>
        <div>
          <Pendencias />
          <Lembrete config={config} />
          <Ajustes config={config} />
        </div>
      </div>
    </>
  );
}

// ------------------------------------------------------------ ensaio das viradas

function EnsaiarViradas() {
  return (
    <section className="mestre-bloco">
      <h2>Ensaiar as viradas</h2>
      <p className="mestre-apoio">É o que os jogadores veem quando a hora muda. Toca só neste aparelho, com som: nada muda no evento nem na tela de ninguém. Na hora de verdade este painel não para: para assistir, espere no <Link href="/ceu">céu</Link>.</p>
      <div className="mestre-acoes">
        {FASES.slice(1).map((f) => <Botao key={f} icone="jogar" onClick={() => ensaiar(f)}>{FASE[f].nome}</Botao>)}
      </div>
    </section>
  );
}

// ------------------------------------------------------------ linha da noite

function Noite({ config }: { config: Config }) {
  const { fase, agenda } = config;
  const atual = FASES.indexOf(fase);
  const seguinte = FASES[atual + 1];
  const arcanos = useArcanos();
  const indicados = useTodosIndicados();
  const jogadores = useJogadores();
  const vereditos = useTodosVencedores();
  const votos = useTodosVotos();
  const direcao = useRoteiroDaNoite();
  const revelados = useRevelados();
  const cartas = porRevelar(direcao, revelados).length;
  const [gravando, gravar] = useGravar();

  const mudar = async (nova: Fase) => {
    if (nova === fase) return;
    const volta = FASES.indexOf(nova) < atual;
    const semIndicados = arcanos.filter((a) => !indicados[a.id]?.length).length;
    const comUma = arcanos.filter((a) => indicados[a.id]?.length === 1).map((a) => a.titulo);
    const demais = arcanos.filter((a) => (indicados[a.id]?.length ?? 0) > CARTAS.maximo).map((a) => a.titulo);
    const porDecidir = arcanos.filter((a) => vereditos[a.id] && !vereditos[a.id]!.decidido).length;
    const semVoto = jogadores.filter((j) => arcanos.some((a) => indicados[a.id]?.length && !votoInteiro(votos[j.id]?.[a.id], indicados[a.id]!))).map((j) => j.nome);
    const para = agendaPara(agenda, nova, armazem().agora());
    const somem = MARCOS.filter((m) => agenda?.[m] !== undefined && para[m] === undefined).map((m) => NOME_DO_MARCO[m].toLowerCase());
    const alertas = [
      nova === 'indicacoes' && !jogadores.length && 'Você ainda não criou nenhum jogador.',
      nova === 'votacao' && semIndicados > 0 && `Atenção: ${conta(semIndicados, 'categoria está', 'categorias estão')} sem indicados.`,
      nova === 'votacao' && comUma.length > 0 && `Com uma carta só, e o mínimo são ${CARTAS.minimo}: ${juntarNomes(comUma)}.`,
      nova === 'votacao' && demais.length > 0 && `Acima do máximo de ${CARTAS.maximo} cartas: ${juntarNomes(demais)}.`,
      fase === 'votacao' && !volta && semVoto.length > 0 && `Atenção: ${semVoto.length === 1 ? `${semVoto[0]} ainda não votou` : `${conta(semVoto.length, 'pessoa', 'pessoas')} ainda não votaram`} em tudo${semVoto.length === 1 ? '' : `: ${juntarNomes(semVoto)}`}.`,
      nova === 'encerrado' && cartasPorRevelar(cartas),
      nova === 'cerimonia' && porDecidir > 0 && `Atenção: falta decidir o vencedor de ${conta(porDecidir, 'categoria', 'categorias')}.`,
      volta && 'Nada do que já foi enviado se perde.',
    ].filter(Boolean);
    const ok = await confirmar({
      titulo: `${volta ? 'Voltar para' : 'Avançar para'} ${FASE[nova].nome.toLowerCase()}?`,
      texto: [FASE[nova].muda, ...alertas, somem.length ? `No calendário, ficam sem data: ${juntarNomes(somem)}. Marque de novo, senão a noite passa direto.` : !volta && (FASES.indexOf(nova) > atual + 1 ? 'O calendário acompanha: as datas que ainda não chegaram até ali passam a ser agora, e voltar não as traz de volta.' : 'O calendário acompanha: a data desta mudança passa a ser agora.')].filter(Boolean).join(' '), acao: volta ? 'Voltar fase' : 'Avançar', perigo: false,
    });
    if (ok) void gravar(() => api.mudarFase(nova, agenda), `Agora é ${FASE[nova].hora.toLowerCase()}: ${FASE[nova].nome.toLowerCase()}`);
  };

  const virada = proximaVirada(agenda, armazem().agora());
  return (
    <section className="noite" aria-label="Fases da noite">
      <ol>
        {FASES.map((f, i) => (
          <li key={f} data-hora={HORA_DA_FASE[f]}
            data-estado={i < atual ? 'passou' : i === atual ? 'agora' : 'vem'} style={{ '--i': i } as React.CSSProperties}>
            <button type="button" onClick={() => void mudar(f)} aria-current={i === atual ? 'step' : undefined} disabled={gravando}>
              <Astro fase={f} />
              <span className="noite-hora">{FASE[f].hora}</span>
              <strong>{FASE[f].nome}</strong>
              {i === atual ? <span className="noite-resumo">{FASE[f].resumo}</span> : i > atual && <span className="noite-quando">{quando(agenda?.[marcoDe(f)!])}</span>}
            </button>
          </li>
        ))}
      </ol>
      <div className="noite-pe">
        <p>
          {virada ? <><Contagem forma="linha" ate={virada.em} agora={() => armazem().agora()} rotulo={ROTULO[virada.marco]} textoFim="Mudando de hora" />. <span className="noite-data">{porExtenso(virada.em)}</span></>
            : seguinte ? 'Sem data marcada para a próxima fase. Marque no calendário ou avance à mão.' : 'A noite terminou. O salão está aberto.'}
        </p>
        {seguinte && <Botao variante={seguinte === 'encerrado' && cartas ? 'secundaria' : 'principal'} gravando={gravando} onClick={() => void mudar(seguinte)}>Avançar agora para {FASE[seguinte].nome.toLowerCase()}</Botao>}
      </div>
    </section>
  );
}

const quando = (t?: number) => (t ? new Date(t).toLocaleDateString('pt-BR', { day: 'numeric', month: 'short' }).replace('.', '') : 'sem data');

/** A luz de cada hora, do sol que se põe ao que nasce. */
function Astro({ fase }: { fase: Fase }) {
  const c = { cx: 20, cy: 20 };
  return (
    <svg className="noite-astro" viewBox="0 0 40 40" aria-hidden="true">
      {fase === 'vespera' && <><path d="M4 27h32" /><path d="M10 27a10 10 0 0 1 20 0z" data-cheio="" /><path d="M20 8v5M7.500 14l3.500 3.500M32.500 14L29 17.500" /></>}
      {fase === 'indicacoes' && <path d="M25.500 6.500a14 14 0 1 0 8 19.500A11.500 11.500 0 0 1 25.500 6.500z" data-cheio="" />}
      {fase === 'montagem' && <><path d="M4 30h32" /><path d="M24 5.500a11 11 0 1 0 6.500 15A9 9 0 0 1 24 5.500z" data-cheio="" /><path d="M32 8.500v4M30 10.500h4M8 7.500v3M6.500 9h3" /></>}
      {fase === 'votacao' && <><circle {...c} r="12.500" data-cheio="" /><path d="M14.500 15.500a3 3 0 1 0 .1 0M24 23a2.200 2.200 0 1 0 .1 0M23.500 12.500a1.300 1.300 0 1 0 .1 0" data-sombra="" /></>}
      {fase === 'apuracao' && <><circle {...c} r="12.500" /><path d="M20 7.500a12.500 12.500 0 0 1 0 25a17 17 0 0 0 0-25z" data-cheio="" /></>}
      {fase === 'cerimonia' && <><path d="M4 29h32M9 33.500h22" /><path d="M11 29a9 9 0 0 1 18 0z" data-cheio="" /><path d="M20 10.500V16M9.500 15.500l3.800 3.800M30.500 15.500l-3.800 3.800M4.500 23l4.800 1.200M35.500 23l-4.800 1.200" /></>}
      {fase === 'encerrado' && <><circle {...c} r="8" data-cheio="" /><path d="M20 3.500v5M20 31.500v5M3.500 20h5M31.500 20h5M8.300 8.300l3.600 3.600M28.100 28.100l3.600 3.600M31.700 8.300l-3.600 3.600M11.900 28.100l-3.600 3.600" /></>}
    </svg>
  );
}

// ------------------------------------------------------------ adesão

function Adesao({ arcanos, jogadores, indicacoes, fase }: { arcanos: Arcano[]; jogadores: Jogador[]; indicacoes: Indicacao[]; fase: Fase }) {
  const votos = useTodosVotos();
  const indicados = useTodosIndicados();
  const antes = antesDaVotacao(fase);
  const { entrou } = useQuemEntrou();
  // Onde ninguém indica, ninguém está devendo.
  const fixas = useMemo(() => new Set(arcanos.filter(jaDefinida).map((a) => a.id)), [arcanos]);
  const linhas = useMemo(
    () =>
      jogadores
        .map((j) => {
          const dele = indicacoes.filter((i) => i.jogadorId === j.id && !fixas.has(i.arcanoId));
          const dados = Object.keys(votos[j.id] ?? {});
          const inteiros = dados.filter((id) => votoInteiro(votos[j.id]![id], indicados[id] ?? []));
          const feitos = new Set(antes ? dele.map((i) => i.arcanoId) : inteiros);
          // Carta apagada ou categoria que ganhou a segunda carta depois: a pessoa votou, mas falta uma escolha.
          const metades = new Set(antes ? [] : dados.filter((id) => !feitos.has(id)));
          const ultima = antes ? Math.max(0, ...dele.map((i) => i.em)) : Math.max(0, ...Object.values(votos[j.id] ?? {}).map((v) => v.em));
          return { j, feitos, metades, ultima, quantas: antes ? dele.length : arcanos.filter((a) => feitos.has(a.id)).length };
        })
        .sort((a, b) => b.quantas - a.quantas || a.j.nome.localeCompare(b.j.nome, 'pt-BR')),
    [jogadores, indicacoes, votos, indicados, arcanos, antes, fixas],
  );
  // Sem carta não há o que votar.
  const lista = antes ? arcanos.filter((a) => !fixas.has(a.id)) : arcanos.filter((a) => indicados[a.id]?.length);
  const total = lista.length;
  const completos = linhas.filter((l) => total > 0 && l.quantas >= total).length;
  const parados = linhas.filter((l) => !l.quantas);
  // Antes de abrir não há o que anotar: o que conta é ter chegado.
  const vespera = fase === 'vespera';
  const fora = linhas.filter((l) => !entrou.has(l.j.id));
  const primeiros = (l: typeof linhas) => juntarNomes(l.map((x) => x.j.nome.split(' ')[0]!));
  return (
    <section className="mestre-bloco">
      <h2>{antes ? 'Quem já apareceu' : 'Quem já votou'}</h2>
      {!jogadores.length ? <p>Ninguém na mesa ainda. <Link href="/mestre/jogadores">Criar jogadores</Link></p> : (
        <>
          <p className="mestre-apoio">
            {vespera ? fora.length ? `${primeiros(fora)} ainda não ${fora.length === 1 ? 'abriu' : 'abriram'} o convite.` : 'Todo mundo já abriu o convite.'
              : antes ? parados.length ? `${primeiros(parados)} ainda não ${parados.length === 1 ? 'anotou' : 'anotaram'} nada.` : 'Todo mundo já anotou alguma coisa.'
              : `${quantosVotaram(completos, jogadores.length)} em tudo, com as duas escolhas. Aqui aparece onde cada um votou, nunca em quem.`}
          </p>
          <ul className="adesao" data-vespera={vespera || undefined}>
            {linhas.map(({ j, feitos, metades, ultima, quantas }) => (
              <li key={j.id} data-parado={(vespera ? !entrou.has(j.id) : !quantas) || undefined}>
                <Sigilo indice={j.sigilo} tamanho="2.25rem" />
                <span className="adesao-nome">{j.nome}</span>
                {!vespera && <span className="adesao-ceu" role="img" aria-label={`${feitos.size} de ${total} categorias`}>
                  {lista.map((a) => <i key={a.id} data-acesa={feitos.has(a.id) || undefined} data-metade={metades.has(a.id) || undefined} title={`${a.titulo}: ${feitos.has(a.id) ? (antes ? 'indicou' : 'votou') : metades.has(a.id) ? 'falta uma escolha' : 'nada ainda'}`} />)}
                </span>}
                <span className="adesao-conta">
                  {vespera ? null : antes ? (quantas ? conta(quantas, 'indicação', 'indicações') : 'nenhuma') : total > 0 && quantas >= total ? 'votou em tudo' : `${total - quantas === 1 ? 'falta' : 'faltam'} ${total - quantas}`}
                  <small>{ultima && !vespera ? haQuanto(ultima) : entrou.has(j.id) ? `entrou ${haQuanto(entrou.get(j.id)!)}` : 'não abriu o convite'}</small>
                </span>
              </li>
            ))}
          </ul>
        </>
      )}
    </section>
  );
}

// ------------------------------------------------------------ o período

function Periodo({ indicacoes, jogadores, arcanos }: { indicacoes: Indicacao[]; jogadores: Jogador[]; arcanos: Arcano[] }) {
  const dias = useMemo(() => {
    const dia = (t: number) => new Date(t).setHours(0, 0, 0, 0);
    const conta = new Map<number, number>();
    for (const i of indicacoes) conta.set(dia(i.em), (conta.get(dia(i.em)) ?? 0) + 1);
    const fim = dia(Math.max(...indicacoes.map((i) => i.em)));
    const saida: { em: number; n: number }[] = [];
    const d = new Date(Math.max(Math.min(...conta.keys()), fim - 27 * 86_400_000));
    for (; d.getTime() <= fim; d.setDate(d.getDate() + 1)) saida.push({ em: d.getTime(), n: conta.get(d.getTime()) ?? 0 });
    return saida;
  }, [indicacoes]);
  const maior = Math.max(...dias.map((d) => d.n));
  const ultimas = [...indicacoes].sort((a, b) => b.em - a.em).slice(0, 5);
  return (
    <section className="mestre-bloco">
      <h2>O período</h2>
      <p className="mestre-apoio">Indicações por dia. O pico foi de {maior}, em {dataCurta(dias.find((d) => d.n === maior)!.em)}.</p>
      <div className="periodo" role="img" aria-label={`Indicações por dia: ${dias.filter((d) => d.n).map((d) => `${dataCurta(d.em)}, ${d.n}`).join('; ')}`}>
        {dias.map((d) => (
          <span key={d.em}>
            <i style={{ height: `${(d.n / maior) * 100}%` }} data-zero={!d.n || undefined} />
            <span className="periodo-dica">{dataCurta(d.em)}: {conta(d.n, 'indicação', 'indicações')}</span>
          </span>
        ))}
      </div>
      <div className="periodo-eixo" aria-hidden="true" style={{ maxWidth: `max(9rem, ${dias.length * 2}rem)` }}><span>{dataCurta(dias[0]!.em)}</span>{dias.length > 1 && <span>{dataCurta(dias.at(-1)!.em)}</span>}</div>
      <h3>Últimas que chegaram</h3>
      <ul className="ultimas">
        {ultimas.map((i) => (
          <li key={i.id}>
            <q>{i.texto}</q>
            <span>{jogadores.find((j) => j.id === i.jogadorId)?.nome ?? 'Jogador apagado'}, em {arcanos.find((a) => a.id === i.arcanoId)?.titulo ?? 'categoria desligada'}, {haQuanto(i.em)}</span>
          </li>
        ))}
      </ul>
      <Link href="/mestre/indicacoes">Ver todas as indicações</Link>
    </section>
  );
}

// ------------------------------------------------------------ pendências

function Pendencias() {
  const { fase, agenda } = useConfig();
  const arcanos = useArcanos();
  const jogadores = useJogadores();
  const indicados = useTodosIndicados();
  const indicacoes = useTodasIndicacoes();
  const vereditos = useTodosVencedores();
  const elenco = useElenco();
  const depoisDosVotos = fase === 'apuracao' || fase === 'cerimonia';
  const sem = arcanos.filter((a) => !indicados[a.id]?.length);
  const um = arcanos.filter((a) => indicados[a.id]?.length === 1);
  const demais = arcanos.filter((a) => (indicados[a.id]?.length ?? 0) > CARTAS.maximo);
  const semConcorrente = arcanos.filter((a) => a.alvo === 'grupo' && !elenco.some((e) => e.tipo === 'grupo'));
  const vazias = arcanos.filter((a) => !jaDefinida(a) && !indicacoes.some((i) => i.arcanoId === a.id));
  const empates = arcanos.filter((a) => vereditos[a.id]?.empate && !vereditos[a.id]!.decidido);
  const semVoto = arcanos.filter((a) => vereditos[a.id] && !vereditos[a.id]!.total && !vereditos[a.id]!.decidido);
  // A data chega com ou sem as cartas prontas: o aviso vem antes.
  const abre = agenda?.votacaoAbre;
  const cruas = new Set([...sem, ...um, ...demais]).size;
  const pulada = dataPulada(agenda, armazem().agora());
  // Os indicados nascem das indicações: cobrar antes de elas fecharem é cobrar o que ainda não dá para fazer.
  const horaDasCartas = fase !== 'vespera' && fase !== 'indicacoes' && fase !== 'encerrado';
  const itens: { texto: string; quais?: Arcano[]; para: string }[] = [
    pulada && { texto: `Falta marcar uma data: ${NOME_DO_MARCO[pulada].toLowerCase()}. Sem ela, essa fase é pulada`, para: '/mestre' },
    antesDaVotacao(fase) && !campanhasDe(elenco).length && { texto: 'Nenhuma campanha no Elenco. Toda indicação vem de uma delas', para: '/mestre/elenco/campanha' },
    antesDaVotacao(fase) && semConcorrente.length && { texto: `${semConcorrente[0]!.titulo} ainda não tem candidatos. Cadastre os grupos no Elenco`, para: '/mestre/elenco/grupo' },
    fase === 'montagem' && abre && cruas > 0 && { texto: `A votação começa em ${dataCurta(abre)}, com ou sem cartas: ${conta(cruas, 'categoria ainda não está pronta', 'categorias ainda não estão prontas')}`, para: `/mestre/indicados/${(sem[0] ?? um[0] ?? demais[0])!.id}` },
    !jogadores.length && { texto: 'Nenhum jogador criado', para: '/mestre/jogadores' },
    fase === 'indicacoes' && vazias.length && { texto: `${conta(vazias.length, 'categoria', 'categorias')} sem nenhuma indicação`, quais: vazias, para: '/mestre/indicacoes' },
    horaDasCartas && sem.length && { texto: `${conta(sem.length, 'categoria', 'categorias')} sem indicados`, quais: sem, para: `/mestre/indicados/${sem[0]!.id}` },
    horaDasCartas && um.length && { texto: `${conta(um.length, 'categoria', 'categorias')} com uma carta só, e o mínimo são ${CARTAS.minimo}`, quais: um, para: `/mestre/indicados/${um[0]!.id}` },
    fase !== 'encerrado' && demais.length && { texto: `${conta(demais.length, 'categoria', 'categorias')} com mais de ${CARTAS.maximo} cartas`, quais: demais, para: `/mestre/indicados/${demais[0]!.id}` },
    depoisDosVotos && empates.length && { texto: conta(empates.length, 'empate por decidir', 'empates por decidir'), para: '/mestre/apuracao' },
    depoisDosVotos && semVoto.length && { texto: `${conta(semVoto.length, 'categoria', 'categorias')} sem nenhum voto`, quais: semVoto, para: '/mestre/apuracao' },
  ].filter((x): x is { texto: string; quais?: Arcano[]; para: string } => Boolean(x));
  return (
    <section className="mestre-bloco">
      <h2>Pendências</h2>
      {!itens.length ? <p className="pendencias-nada"><Icone nome="conferir" />Nada pendente por agora.</p> : (
        <ul className="pendencias">
          {itens.map((i) => (
            <li key={i.texto}>
              <Link href={i.para}>
                <Icone nome="alerta" />
                <span><strong>{i.texto}</strong>{i.quais && <small>{juntarNomes([...i.quais.slice(0, 3).map((a) => a.titulo), ...(i.quais.length > 3 ? [`mais ${i.quais.length - 3}`] : [])])}</small>}</span>
                <Icone nome="direita" />
              </Link>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

function Lembrete({ config }: { config: Config }) {
  const { fase, agenda, titulo } = config;
  const ate = (t?: number) => (t && t > armazem().agora() ? ` até ${porExtenso(t)}` : '');
  const em = (t?: number) => (t && t > armazem().agora() ? ` ${porExtenso(t)}` : '');
  const texto = {
    vespera: `O ${titulo} vem aí. Vão lembrando dos melhores momentos do ano: as indicações abrem${em(agenda?.indicacoesAbrem) || ' logo'}.`,
    indicacoes: `As indicações do ${titulo} estão abertas${ate(agenda?.indicacoesFecham)}. Aconteceu algo bom na última sessão? Abre o seu link e anota, leva menos de um minuto. Pode voltar quantas vezes quiser.`,
    montagem: `As indicações do ${titulo} fecharam. A votação começa${em(agenda?.votacaoAbre) || ' assim que a mesa estiver pronta'}. Já vão pensando em quem merece.`,
    votacao: `A votação do ${titulo} está aberta${ate(agenda?.votacaoFecha)}. Abre o seu link e escolhe duas cartas em cada categoria: a 1ª vale 1 ponto e a 2ª vale meio ponto. Quem somar mais pontos leva, então a segunda escolha pode virar o resultado. Dá para trocar até fechar.`,
    apuracao: `Os votos do ${titulo} estão fechados.${agenda?.cerimoniaAbre ? ` A cerimônia é${em(agenda.cerimoniaAbre)}.` : ''} Separa a pipoca.`,
    cerimonia: `A cerimônia do ${titulo} vai começar. Abre o seu link e deixa o som ligado.`,
    encerrado: `Os vencedores do ${titulo} estão no salão. Dá para baixar cada carta.`,
  }[fase];
  return (
    <section className="mestre-bloco">
      <h2>Recado para o grupo</h2>
      <blockquote className="recado">{texto}</blockquote>
      <div className="mestre-acoes">
        <Botao tamanho="p" icone="copiar" onClick={() => void copiar(texto, 'Recado copiado')}>Copiar recado</Botao>
        {podeCompartilhar() && <Botao tamanho="p" icone="compartilhar" onClick={() => void compartilhar({ text: texto })}>Compartilhar</Botao>}
      </div>
      <p className="mestre-nota">Quem perdeu o link pode entrar por {enderecoDoSite().replace(/^https?:\/\//, '')} com o código do convite.</p>
    </section>
  );
}

// ------------------------------------------------------------ ajustes

/** Grava ao sair do campo: gravar a cada tecla apagaria a data enquanto ela é digitada. */
function CampoAoSair({ valor, aoSair, ...p }: Omit<CampoProps, 'aoMudar'> & { aoSair: (v: string) => void }) {
  const [rascunho, setRascunho] = useState<string | null>(null);
  return (
    <Campo {...p} valor={rascunho ?? valor} aoMudar={setRascunho} onKeyDown={(e) => e.key === 'Enter' && e.currentTarget.blur()}
      onBlur={() => {
        if (rascunho !== null && rascunho !== valor) aoSair(rascunho);
        setRascunho(null);
      }} />
  );
}

function Ajustes({ config }: { config: Config }) {
  const [, gravar] = useGravar();
  return (
    <section className="mestre-bloco">
      <h2>Ajustes</h2>
      <div className="ajustes">
        <CampoAoSair rotulo="Nome da premiação" maxLength={60} valor={config.titulo}
          aoSair={(v) => v.trim() && void gravar(() => api.configurar({ titulo: v.trim() }), 'Nome guardado')} />
        <CampoAoSair rotulo="Limite de indicações por pessoa" ajuda="Quantas cada um pode anotar por categoria; 0 deixa sem limite. Não é o número de concorrentes. O ranking conta pessoas, então indicar muito não pesa mais." type="number" min={0} max={50} inputMode="numeric"
          valor={String(config.maxIndicacoes)} aoSair={(v) => {
            const n = Math.max(0, Math.min(50, Math.floor(Number(v) || 0)));
            void gravar(() => api.configurar({ maxIndicacoes: n }), n ? `Limite de ${n} por categoria` : 'Sem limite de indicações');
          }} />
        <Interruptor ligado={Boolean(config.mostrarPlacar)} rotulo="Mostrar o placar na cerimônia" ajuda="Ligado, as primeiras e as segundas escolhas são contadas na frente de todos depois do nome. Desligado, só o nome aparece."
          aoMudar={(v) => void gravar(() => api.configurar({ mostrarPlacar: v }))} />
      </div>
    </section>
  );
}
