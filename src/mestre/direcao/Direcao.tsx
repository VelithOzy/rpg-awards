import { Reorder, useDragControls } from 'motion/react';
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { Link, useLocation } from 'wouter';
import { FASE } from '@/mestre/fases';
import { Cabeca, cartasPorRevelar, conta, emPrimeiras, juntarNomes, MiniCarta, useGravar, Vazio } from '@/mestre/pecas';
import { decidirEmpate, useTodosVencedores, type Veredito } from '@/mestre/vencedores';
import { antesDaVotacao } from '@/nucleo/agenda';
import { api } from '@/nucleo/api';
import { emPontos, useConfig, useJogadores, usePalco, usePresentes, useRevelados } from '@/nucleo/dados';
import type { Arcano, Cena, Fase, Indicado, Revelado } from '@/nucleo/tipos';
import { juntar } from '@/salas/cerimonia/Nomes';
import { efeitoDasSegundas, FRASE_DO_EFEITO } from '@/salas/cerimonia/placar';
import { useMarco } from '@/salas/cerimonia/tempo';
import { AreaTexto, Botao, BotaoIcone, confirmar, Folha, Icone, Sigilo } from '@/ui';
import { Marca as MarcaNaRaiz } from '@/ui/marca';
import { Ensaio } from './Ensaio';
import { andamento, type Direcao as EstadoDaDirecao, nomeDaCena, porRevelar, SUSPENSE_CHEIO, useRoteiroDaNoite, useTique } from './estado';
import { Miniatura } from './Miniatura';
import { idDe, type Intervalo, mover, PARTES, type PassoDaNoite, posicaoDe, proximoDepois } from './roteiro';
import './direcao.css';

/** Toque duplo não pula cena. */
const TRAVA = 900;
const MARCO_DO_SUSPENSE = [SUSPENSE_CHEIO];
const LIMITE_MENSAGEM = 240;

export default function Direcao() {
  const d = useRoteiroDaNoite();
  const { arcanos, indicados, passos, ordem, vazios, roteiro, mudar } = d;
  const { fase, agenda, mostrarPlacar, carregando } = useConfig();
  const { valor: palco, carregando: abrindo } = usePalco();
  const revelados = useRevelados();
  const vereditos = useTodosVencedores();
  const [, navegar] = useLocation();
  const [gravando, gravar] = useGravar();

  // ---------- onde estamos e para onde vamos ----------
  const [palpite, setPalpite] = useState<{ id?: string; seq: number }>();
  const [escolhido, setEscolhido] = useState<string>();
  const cena = palco?.cena;
  // O palpite só vale para a cena que esta aba pôs no ar.
  const meu = palpite?.seq === palco?.seq ? palpite?.id : undefined;
  const posicao = posicaoDe(passos, cena, revelados, meu);
  const proximo = passos.find((p) => p.id === escolhido) ?? proximoDepois(passos, posicao, cena, ordem, revelados);
  const noFim = cena?.tipo === 'final' && !escolhido;
  const aoVivo = fase === 'cerimonia';
  // Encerrada a noite, a última cena segue no ar para quem voltar.
  const noPalco = aoVivo || fase === 'encerrado';

  const vereditoDe = (id: string): Veredito | undefined => vereditos[id];
  const trancado = proximo?.cena.tipo === 'revelacao' && !vereditoDe(proximo.cena.arcanoId)?.decidido ? proximo.cena.arcanoId : undefined;

  // Um toque a mais no embaralho não entrega o vencedor. Quem quer cortar escolhe a Revelação no roteiro.
  const embaralhou = useMarco(palco?.desde ?? 0, MARCO_DO_SUSPENSE) > 0;
  const cedo = cena?.tipo === 'suspense' && proximo?.cena.tipo === 'revelacao' && !escolhido && !embaralhou && !revelados[proximo.cena.arcanoId];

  const ultimo = useRef(0);
  // A cena também pode ter mudado em outra aba ou aparelho: o toque que já vinha a caminho era para a anterior.
  useLayoutEffect(() => void (ultimo.current = performance.now()), [palco?.seq]);
  const dirigir = useCallback(async (c: Cena, id?: string) => {
    if (performance.now() - ultimo.current < TRAVA) return;
    ultimo.current = performance.now();
    const veredito = c.tipo === 'revelacao' ? vereditos[c.arcanoId] : undefined;
    if (c.tipo === 'revelacao' && !veredito?.decidido) return;
    const seq = palco?.seq ?? 0;
    const foi = await gravar(() => api.dirigir(c, seq, veredito?.revelado));
    if (!foi) return;
    setPalpite({ id, seq: seq + 1 });
    setEscolhido(undefined);
  }, [gravar, palco?.seq, vereditos]);

  const avancar = useCallback(() => {
    if (!aoVivo || gravando || trancado || cedo || noFim || !proximo) return;
    void dirigir(proximo.cena, proximo.id);
  }, [aoVivo, gravando, trancado, cedo, noFim, proximo, dirigir]);

  // ---------- teclado ----------
  const [ensaiando, setEnsaiando] = useState(false);
  const comando = useRef(avancar);
  comando.current = avancar;
  useEffect(() => {
    if (ensaiando) return;
    const tecla = (e: KeyboardEvent) => {
      if ((e.key !== ' ' && e.key !== 'ArrowRight') || e.repeat || e.ctrlKey || e.metaKey || e.altKey) return;
      const alvo = e.target as HTMLElement;
      // Com foco num controle, a tecla é dele; com uma folha aberta, é da folha.
      if (alvo.closest('input, textarea, select, [contenteditable]') || 'folha' in document.documentElement.dataset) return;
      if (e.key === ' ' && alvo.closest('button, a, [role="switch"]')) return;
      e.preventDefault();
      comando.current();
    };
    window.addEventListener('keydown', tecla);
    return () => window.removeEventListener('keydown', tecla);
  }, [ensaiando]);

  // ---------- folhas ----------
  const [decidindo, setDecidindo] = useState<string>();
  const [intervalo, setIntervalo] = useState<Partial<Intervalo>>();

  const guardarIntervalo = async (mensagem: string, agora: boolean) => {
    const texto = mensagem.trim();
    const id = intervalo?.id ?? `i${Date.now().toString(36)}`;
    const depois = intervalo?.depois ?? passos[Math.max(0, posicao)]?.id ?? 'abertura';
    mudar((r) => ({ ...r, intervalos: [...r.intervalos.filter((i) => i.id !== id), { id, depois, ...(texto && { mensagem: texto }) }] }));
    setIntervalo(undefined);
    if (agora) await dirigir({ tipo: 'intervalo', ...(texto && { mensagem: texto }) }, id);
  };
  const alternarPulo = (id: string) => mudar((r) => ({ ...r, pulados: r.pulados.includes(id) ? r.pulados.filter((x) => x !== id) : [...r.pulados, id] }));

  const abrir = async () => {
    const cedo = antesDaVotacao(fase);
    const pula = { vespera: 'pula as indicações e a votação', indicacoes: 'fecha as indicações e pula a votação' }[fase as string] ?? 'pula a votação';
    if (await confirmar({
      titulo: 'Chamar todos para a cerimônia?', acao: 'Abrir a cerimônia', perigo: cedo, digitar: cedo ? 'abrir' : undefined,
      texto: cedo ? `A noite ainda está em ${FASE[fase].nome.toLowerCase()}. Abrir agora ${pula}: as datas do calendário que faltam passam a ser este instante, e voltar a fase não as traz de volta.`
        : `${FASE.cerimonia.muda} ${fase === 'votacao' ? 'A votação fecha agora.' : ''}`.trim(),
    })) await gravar(() => api.mudarFase('cerimonia', agenda), 'A cerimônia está aberta');
  };
  const encerrar = async () => {
    if (await confirmar({ titulo: 'Abrir o salão dos vencedores?', texto: [FASE.encerrado.muda, cartasPorRevelar(porRevelar(d, revelados).length)].join(' ').trim(), acao: 'Abrir o salão', perigo: false }) && await gravar(() => api.mudarFase('encerrado', agenda), 'Amanheceu: o salão está aberto')) navegar('/salao');
  };
  const zerar = async () => {
    if (!await confirmar({ titulo: 'Zerar a cerimônia?', texto: 'A cortina fecha para todos e as cartas já reveladas voltam a ser segredo. O roteiro, os votos e as suas decisões continuam.', acao: 'Zerar', perigo: true })) return;
    if (await gravar(() => api.zerarCerimonia(), 'A cortina fechou. Pronto para recomeçar.')) {
      setEscolhido(undefined);
      setPalpite(undefined);
    }
  };

  if (carregando || abrindo || d.carregando) return null;
  if (!ordem.length || ordem.length === vazios.length) return (
    <><Cabeca titulo="Direção" /><Vazio icone="jogar" titulo="Ainda não há o que apresentar" acao={<Link href="/mestre/indicados">Escolher os indicados</Link>}>O roteiro da noite se monta sozinho assim que as categorias tiverem indicados.</Vazio></>
  );

  const naNoite = ordem.filter((id) => !vazios.includes(id) && !roteiro.pulados.includes(id));
  // Antes de a urna fechar não há o que decidir: os votos ainda vêm.
  const urnaFechada = !antesDaVotacao(fase) && fase !== 'votacao';
  const faltaDecidir = urnaFechada ? naNoite.filter((id) => !vereditoDe(id)?.decidido && !revelados[id]) : [];
  const reveladas = naNoite.filter((id) => revelados[id]).length;
  const nomeProximo = proximo && nomeDaCena(proximo.cena, arcanos);
  const atualId = cena && 'arcanoId' in cena ? cena.arcanoId : undefined;
  const nesta = atualId ?? (proximo && 'arcanoId' in proximo.cena ? proximo.cena.arcanoId : undefined);
  const outraCategoria = atualId && passos.slice(posicao + 1).find((p) => p.cena.tipo === 'arcano' && 'arcanoId' in p.cena && p.cena.arcanoId !== atualId);

  return (
    <div className="dir">
      <Cabeca titulo="Direção" acoes={<><Botao tamanho="p" icone="jogar" onClick={() => setEnsaiando(true)}>Ensaiar</Botao><Botao tamanho="p" variante="sutil" icone="lixeira" disabled={!palco && !Object.keys(revelados).length} onClick={() => void zerar()}>Zerar cerimônia</Botao></>}>
        {conta(reveladas, 'carta revelada', 'cartas reveladas')} de {naNoite.length}.
      </Cabeca>

      <div className="dir-console">
        <section className="dir-palco" aria-label="Agora">
          {/* No ensaio o palco grande toma a tela; dois palcos seriam trabalho à toa. */}
          {ensaiando ? <div className="dir-mini" /> : <Miniatura palco={noPalco ? palco : null} revelados={revelados} />}
          <Agora cena={cena} desde={palco?.desde} arcanos={arcanos} indicados={atualId ? (indicados[atualId] ?? []) : []} revelado={atualId ? revelados[atualId] : undefined} fase={fase} />

          {/* Enter preso num botão vira uma fila de cliques, e cada um passaria uma cena. */}
          <div className="dir-comando" onKeyDown={(e) => e.repeat && e.key === 'Enter' && e.preventDefault()}>
            <MarcaNaRaiz nome="comando" />
            {!aoVivo && fase !== 'encerrado' ? (
              <div className="dir-fase">
                <p><strong>Os jogadores ainda não estão na cerimônia.</strong> A noite está em {FASE[fase].nome.toLowerCase()}. Abra a cerimônia para comandar o palco; até lá, dá para ensaiar.</p>
                <Botao variante={antesDaVotacao(fase) ? 'secundaria' : 'principal'} tamanho="g" largo gravando={gravando} onClick={() => void abrir()}>Abrir a cerimônia</Botao>
              </div>
            ) : fase === 'encerrado' ? (
              <div className="dir-fase">
                <p><strong>A noite terminou.</strong> O salão está aberto e o palco não responde mais.</p>
                <Botao tamanho="g" largo gravando={gravando} onClick={() => void abrir()}>Voltar para a cerimônia</Botao>
              </div>
            ) : noFim ? (
              <div className="dir-fase">
                <p><strong>Foi a última cena.</strong> Quando os créditos assentarem, abra o salão: ele fica no ar para todos passearem.</p>
                <Botao variante="principal" tamanho="g" largo gravando={gravando} onClick={() => void encerrar()}>Abrir o salão dos vencedores</Botao>
              </div>
            ) : trancado ? (
              <div className="dir-fase" data-alerta="">
                <p><strong>{vereditoDe(trancado)?.empate ? 'Há um empate aqui.' : 'Ninguém votou nesta categoria.'}</strong> A revelação de {arcanos[trancado]?.titulo} espera a sua decisão. Os jogadores só veem o suspense.</p>
                <Botao variante="principal" tamanho="g" largo onClick={() => setDecidindo(trancado)}>Decidir agora</Botao>
              </div>
            ) : (
              <button type="button" className="dir-proxima ui-chapa" aria-busy={gravando || undefined} aria-disabled={cedo || undefined} onClick={avancar} aria-keyshortcuts="Space ArrowRight">
                <span><small>{cedo ? 'Espere as cartas embaralharem' : 'Próxima cena'}</small><strong>{nomeProximo?.parte}</strong>{nomeProximo?.titulo && <em>{nomeProximo.titulo}</em>}</span>
                <Icone nome="direita" tamanho="2.25rem" />
              </button>
            )}
            {aoVivo && (
              <div className="dir-apoio">
                <Botao tamanho="p" icone="esquerda" disabled={gravando || posicao < 1} onClick={() => posicao > 0 && void dirigir(passos[posicao - 1]!.cena, passos[posicao - 1]!.id)}>Voltar</Botao>
                <Botao tamanho="p" disabled={gravando || !cena} onClick={() => cena && void dirigir(cena, meu)}>Repetir</Botao>
                <Botao tamanho="p" className="dir-so-largo" disabled={!outraCategoria} onClick={() => outraCategoria && setEscolhido(outraCategoria.id)}>Pular categoria</Botao>
                <Botao tamanho="p" className="dir-so-largo" icone="mais" onClick={() => setIntervalo({ depois: passos[Math.max(0, posicao)]?.id })}>Intervalo</Botao>
                <span className="dir-tecla">Espaço ou seta direita avança</span>
              </div>
            )}
            {escolhido && proximo && <p className="dir-desvio">Fora da ordem, a seu pedido. <button type="button" onClick={() => setEscolhido(undefined)}>Voltar à ordem</button></p>}
          </div>

          <div className="dir-lateral">
            {urnaFechada && nesta && !vazios.includes(nesta) && <Espiar key={`${nesta}-${cena?.tipo}`} arcano={arcanos[nesta]!} lista={indicados[nesta] ?? []} v={vereditoDe(nesta)} aoDecidir={() => setDecidindo(nesta)} />}
            <Plateia />
          </div>
        </section>

        <section className="dir-roteiro" aria-labelledby="dir-roteiro">
          <header><h2 id="dir-roteiro">Roteiro da noite</h2><Botao tamanho="p" variante="sutil" icone="mais" onClick={() => setIntervalo({ depois: 'abertura' })}>Intervalo</Botao></header>
          {faltaDecidir.length > 0 && (
            <div className="dir-aviso"><Icone nome="alerta" /><p>{conta(faltaDecidir.length, 'categoria pede', 'categorias pedem')} a sua decisão antes da revelação: {faltaDecidir.map((id, i) => <span key={id}>{i > 0 && (i === faltaDecidir.length - 1 ? ' e ' : ', ')}<button type="button" onClick={() => setDecidindo(id)}>{arcanos[id]!.titulo}</button></span>)}.</p></div>
          )}
          {vazios.length > 0 && <div className="dir-aviso"><Icone nome="alerta" /><p>Sem indicados, fora da noite: {juntarNomes(vazios.map((id) => arcanos[id]!.titulo))}. <Link href={`/mestre/indicados/${vazios[0]}`}>Escolher indicados</Link></p></div>}
          <Lista d={d} posicao={aoVivo ? posicao : -1} proximo={aoVivo ? proximo : undefined} revelados={revelados} vereditos={vereditos} aoEscolher={aoVivo ? setEscolhido : undefined} aoPular={alternarPulo} aoIntervalo={setIntervalo} />
        </section>
      </div>

      {decidindo && <Decidir arcano={arcanos[decidindo]!} lista={indicados[decidindo] ?? []} v={vereditoDe(decidindo)} aoFechar={() => setDecidindo(undefined)} />}
      {intervalo && <FolhaDoIntervalo atual={intervalo} d={d} aoVivo={aoVivo && !intervalo.id} aoFechar={() => setIntervalo(undefined)} aoGuardar={guardarIntervalo}
        aoTirar={intervalo.id ? () => { mudar((r) => ({ ...r, intervalos: r.intervalos.filter((i) => i.id !== intervalo.id) })); setIntervalo(undefined); } : undefined} />}
      {ensaiando && <Ensaio d={d} inicio={Math.max(0, passos.findIndex((p) => p.id === proximo?.id))} placar={!!mostrarPlacar} aoSair={() => setEnsaiando(false)} />}
    </div>
  );
}

function Agora({ cena, desde, arcanos, indicados, revelado, fase }: { cena?: Cena; desde?: number; arcanos: Record<string, Arcano>; indicados: Indicado[]; revelado?: Revelado; fase: Fase }) {
  const agora = useTique();
  const aoVivo = fase === 'cerimonia';
  if (fase === 'encerrado' && cena) return <div className="dir-agora"><p><strong>{cena.tipo === 'final' ? 'Créditos' : 'A última cena'}</strong><span>{cena.tipo === 'final' ? 'Os créditos continuam' : 'Ela continua'} no ar para quem voltar à cerimônia.</span></p></div>;
  if (!aoVivo || !cena || !desde) return <div className="dir-agora"><p><strong>{aoVivo ? 'Antessala' : 'Palco fechado'}</strong><span>{aoVivo ? 'Cortina fechada. Os sigilos acendem conforme cada um chega.' : 'Esta é a cortina que os jogadores vão encontrar.'}</span></p></div>;
  const t = Math.max(0, (agora - desde) / 1000);
  const { parte, titulo } = nomeDaCena(cena, arcanos);
  const a = andamento(cena, t, indicados, revelado);
  return (
    <div className="dir-agora">
      <p><strong>{parte}{titulo && `: ${titulo}`}</strong><span>{a.texto}</span></p>
      <time data-pronto={a.pronto || undefined} aria-label="Tempo nesta cena">{Math.floor(t / 60)}:{String(Math.floor(t % 60)).padStart(2, '0')}</time>
    </div>
  );
}

/** Quem dirige também pode querer se surpreender: o vencedor só aparece se pedir, e some na cena seguinte. */
function Espiar({ arcano, lista, v, aoDecidir }: { arcano: Arcano; lista: Indicado[]; v?: Veredito; aoDecidir: () => void }) {
  const [aberto, setAberto] = useState(false);
  const nomes = juntar(lista.filter((i) => v?.vencedores.includes(i.id)).map((i) => i.nome));
  const efeito = v && efeitoDasSegundas(v.placar, v.primeiras);
  return (
    <div className="dir-espiar">
      <h3>Quem leva {arcano.titulo}</h3>
      {!v?.decidido
        ? <p>{v?.empate ? 'Empate por decidir.' : 'Sem votos, por decidir.'} <button type="button" onClick={aoDecidir}>Decidir</button></p>
        : aberto
          ? <p className="dir-segredo"><strong>{nomes}</strong> <span>{v.total ? `${emPontos(v.placar[v.vencedores[0]!]!)}${v.vencedores.length > 1 ? ' cada' : `, com ${emPrimeiras(v.primeiras[v.vencedores[0]!]!)}`}. ${conta(v.total, 'pessoa votou', 'pessoas votaram')}.` : 'Escolha sua'}{efeito && ` ${FRASE_DO_EFEITO[efeito]}.`}</span></p>
          : <p className="dir-segredo" data-fechado="">Guardado até para você.</p>}
      {v?.decidido && <Botao tamanho="p" variante="sutil" icone={aberto ? 'olhoFechado' : 'olho'} onClick={() => setAberto(!aberto)}>{aberto ? 'Esconder' : 'Espiar'}</Botao>}
    </div>
  );
}

function Plateia() {
  const jogadores = useJogadores();
  const presentes = usePresentes();
  const n = jogadores.filter((j) => presentes.includes(j.id)).length;
  return (
    <div className="dir-plateia">
      <h3>{n === jogadores.length && n > 0 ? 'Todos na plateia' : `${n} de ${jogadores.length} na plateia`}</h3>
      <ul>{jogadores.map((j) => <li key={j.id} data-aqui={presentes.includes(j.id) || undefined}><Sigilo indice={j.sigilo} tamanho="1.75rem" />{j.nome}<span className="so-leitor">{presentes.includes(j.id) ? ', presente' : ', ausente'}</span></li>)}</ul>
    </div>
  );
}

interface ListaProps {
  d: EstadoDaDirecao; posicao: number; proximo?: PassoDaNoite; revelados: Record<string, unknown>; vereditos: Record<string, Veredito>;
  /** Sem ela, o palco está fechado e o roteiro só se organiza. */
  aoEscolher?: (id: string) => void;
  aoPular: (id: string) => void; aoIntervalo: (i: Partial<Intervalo>) => void;
}
function Lista(p: ListaProps) {
  const { d, posicao, proximo } = p;
  const [arrastada, setArrastada] = useState<string[] | null>(null);
  const visivel = d.ordem.filter((id) => !d.vazios.includes(id));
  const ordem = arrastada ?? visivel;
  const caixa = useRef<HTMLDivElement>(null);
  const atual = d.passos[posicao];
  useEffect(() => {
    const c = caixa.current;
    const el = c?.querySelector<HTMLElement>('[data-agora]') ?? c?.querySelector<HTMLElement>('[data-proxima]');
    if (c && el) c.scrollTo({ top: el.offsetTop - c.clientHeight / 3, behavior: 'smooth' });
  }, [atual?.id]);
  const gravar = (nova: string[]) => d.mudar((r) => ({ ...r, ordem: [...nova, ...d.vazios] }));
  const linha = (id: string) => {
    const k = d.passos.findIndex((x) => x.id === id);
    const passo = d.passos[k];
    if (!passo) return null;
    const { parte } = nomeDaCena(passo.cena, d.arcanos);
    return (
      <div className="dir-linha" data-solta="" data-agora={k === posicao || undefined} data-proxima={passo.id === proximo?.id || undefined} data-foi={(posicao >= 0 && k < posicao) || undefined}>
        <button type="button" disabled={!p.aoEscolher || k === posicao} onClick={() => p.aoEscolher?.(id)}><strong>{parte}</strong></button><Marca agora={k === posicao} proxima={passo.id === proximo?.id} />
      </div>
    );
  };
  const pausas = (depois: string): React.ReactNode => d.roteiro.intervalos.filter((i) => i.depois === depois).map((i) => <Pausa key={i.id} i={i} d={d} posicao={posicao} proximo={proximo} aoEscolher={p.aoEscolher} aoEditar={() => p.aoIntervalo(i)} />);
  return (
    <div className="dir-lista" ref={caixa}>
      {linha('antessala')}{pausas('antessala')}{linha('abertura')}{pausas('abertura')}
      <Reorder.Group as="ol" axis="y" values={ordem} onReorder={setArrastada}>
        {ordem.map((id) => (
          <Categoria key={id} id={id} {...p} n={ordem.indexOf(id)} total={ordem.length}
            aoSoltar={() => { if (arrastada) gravar(arrastada); setArrastada(null); }} aoMover={(s) => gravar(mover(visivel, id, s))}
            pausas={PARTES.map((x) => pausas(idDe(id, x)))} />
        ))}
      </Reorder.Group>
      {linha('final')}{pausas('final')}
    </div>
  );
}
const Marca = ({ agora, proxima }: { agora?: boolean; proxima?: boolean }) => (agora ? <span className="dir-marca" data-agora="">No palco</span> : proxima ? <span className="dir-marca">A seguir</span> : null);

function Pausa({ i, d, posicao, proximo, aoEscolher, aoEditar }: { i: Intervalo; d: EstadoDaDirecao; posicao: number; proximo?: PassoDaNoite; aoEscolher?: (id: string) => void; aoEditar: () => void }) {
  const k = d.passos.findIndex((x) => x.id === i.id);
  return (
    <div className="dir-linha dir-pausa" data-solta="" data-agora={(k >= 0 && k === posicao) || undefined} data-proxima={i.id === proximo?.id || undefined} data-foi={(posicao >= 0 && k < posicao) || undefined}>
      <button type="button" disabled={!aoEscolher || k === posicao} onClick={() => aoEscolher?.(i.id)}><strong>Intervalo</strong>{i.mensagem && <span>{i.mensagem}</span>}</button>
      <Marca agora={k >= 0 && k === posicao} proxima={i.id === proximo?.id} />
      <BotaoIcone icone="editar" rotulo="Editar o intervalo" dica="esquerda" onClick={aoEditar} />
    </div>
  );
}

const NOME_DA_PARTE = { arcano: 'Carta', indicados: 'Indicados', suspense: 'Suspense', revelacao: 'Revelação' } as const;
function Categoria({ id, n, total, d, posicao, proximo, revelados, vereditos, aoEscolher, aoPular, aoIntervalo, aoSoltar, aoMover, pausas }: ListaProps & {
  id: string; n: number; total: number; aoSoltar: () => void; aoMover: (s: -1 | 1) => void; pausas: React.ReactNode[];
}) {
  const alca = useDragControls();
  const [aberta, setAberta] = useState(false);
  const arcano = d.arcanos[id];
  const pulada = d.roteiro.pulados.includes(id);
  const atual = d.passos[posicao];
  const aqui = !!atual && 'arcanoId' in atual.cena && atual.cena.arcanoId === id;
  const seguinte = !!proximo && 'arcanoId' in proximo.cena && proximo.cena.arcanoId === id;
  const falta = !pulada && !revelados[id] && !vereditos[id]?.decidido;
  if (!arcano) return null;
  return (
    <Reorder.Item as="li" value={id} dragListener={false} dragControls={alca} onDragEnd={aoSoltar} className="dir-cat" data-agora={aqui || undefined} data-proxima={seguinte || undefined} data-foi={!!revelados[id] || undefined} data-pulada={pulada || undefined} data-aberta={aberta || undefined}>
      <div className="dir-linha">
        <span className="dir-alca" onPointerDown={(e) => alca.start(e)} aria-hidden="true"><i /><i /><i /></span>
        <MiniCarta arcano={arcano} apagada={pulada} />
        <div className="dir-cat-meio">
          <p><strong>{arcano.titulo}</strong>{pulada ? <span className="dir-marca" data-morna="">Fora da noite</span> : falta ? <span className="dir-marca" data-alerta=""><Icone nome="alerta" />{vereditos[id]?.empate ? 'Empate' : 'Sem votos'}</span> : <Marca agora={aqui} proxima={seguinte && !aqui} />}</p>
          {!pulada && (
            <div className="dir-partes" role="group" aria-label={`Cenas de ${arcano.titulo}`}>
              {PARTES.map((parte) => {
                const k = d.passos.findIndex((x) => x.id === idDe(id, parte));
                return <button key={parte} type="button" disabled={!aoEscolher} data-agora={k === posicao || undefined} data-proxima={idDe(id, parte) === proximo?.id || undefined} data-foi={(posicao >= 0 && k < posicao) || undefined} aria-current={k === posicao ? 'step' : undefined}
                  onClick={() => aoEscolher?.(idDe(id, parte))} title="Deixar como próxima cena">{NOME_DA_PARTE[parte]}</button>;
              })}
            </div>
          )}
        </div>
        <button type="button" className="dir-abre" aria-expanded={aberta} aria-label={`Opções de ${arcano.titulo}`} onClick={() => setAberta(!aberta)}><Icone nome="abaixo" /></button>
        <div className="dir-cat-acoes">
          <BotaoIcone icone="acima" rotulo={`Subir ${arcano.titulo}`} dica="nenhuma" disabled={n === 0} onClick={() => aoMover(-1)} />
          <BotaoIcone icone="abaixo" rotulo={`Descer ${arcano.titulo}`} dica="nenhuma" disabled={n === total - 1} onClick={() => aoMover(1)} />
          <BotaoIcone icone={pulada ? 'olho' : 'olhoFechado'} rotulo={pulada ? 'Trazer de volta para a noite' : 'Tirar da noite'} dica="esquerda" onClick={() => aoPular(id)} />
          <BotaoIcone icone="mais" rotulo="Encaixar um intervalo depois" dica="esquerda" onClick={() => aoIntervalo({ depois: idDe(id, 'revelacao') })} />
        </div>
      </div>
      {pausas}
    </Reorder.Item>
  );
}

function Decidir({ arcano, lista, v, aoFechar }: { arcano: Arcano; lista: Indicado[]; v?: Veredito; aoFechar: () => void }) {
  const [gravando, gravar] = useGravar();
  const candidatos = useMemo(() => (v?.total ? lista.filter((i) => v.lideres.includes(i.id)) : lista), [lista, v]);
  const ids = candidatos.map((i) => i.id);
  const decidir = async (quem: string[]) => (await gravar(() => decidirEmpate(arcano.id, quem, ids), 'Decisão guardada. Ninguém mais sabe.')) && aoFechar();
  return (
    <Folha aberta aoFechar={aoFechar} titulo={v?.empate ? `Empate em ${arcano.titulo}` : arcano.titulo} tamanho="p"
      descricao={v?.empate ? `${candidatos.length} cartas com ${emPontos(v.placar[ids[0]!]!)}. Escolha quem leva ou assuma o empate: elas viram juntas.` : 'Ninguém votou aqui. Escolha quem leva, ou feche e tire a categoria da noite.'}>
      <div className="dir-decidir">
        {candidatos.map((i) => <Botao key={i.id} largo disabled={gravando} onClick={() => void decidir([i.id])}>{i.nome}{v?.empate && <small>{emPrimeiras(v.primeiras[i.id]!)}</small>}</Botao>)}
        {v?.empate && <Botao largo variante="principal" icone="juntar" disabled={gravando} onClick={() => void decidir(ids)}>Assumir o empate</Botao>}
      </div>
    </Folha>
  );
}

const SUGESTOES = ['Dez minutos para pegar água.', 'Respirem. A próxima é das grandes.', 'Pausa para o mestre recuperar a voz.'];
function FolhaDoIntervalo({ atual, d, aoVivo, aoFechar, aoGuardar, aoTirar }: {
  atual: Partial<Intervalo>; d: EstadoDaDirecao; aoVivo: boolean; aoFechar: () => void; aoGuardar: (m: string, agora: boolean) => Promise<void>; aoTirar?: () => void;
}) {
  const [texto, setTexto] = useState(atual.mensagem ?? '');
  const ancora = d.passos.find((p) => p.id === atual.depois);
  const nome = ancora && nomeDaCena(ancora.cena, d.arcanos);
  const guardar = (agora: boolean) => void aoGuardar(texto, agora);
  return (
    <Folha aberta aoFechar={aoFechar} titulo={atual.id ? 'Intervalo' : 'Encaixar um intervalo'} tamanho="p" descricao={nome && `Entra depois de ${nome.parte.toLowerCase()}${nome.titulo ? ` de ${nome.titulo}` : ''}.`}
      rodape={<>{aoTirar && <Botao variante="sutil" icone="lixeira" onClick={aoTirar}>Tirar</Botao>}{aoVivo && <Botao onClick={() => guardar(true)}>Mostrar agora</Botao>}<Botao variante="principal" onClick={() => guardar(false)}>Guardar no roteiro</Botao></>}>
      <AreaTexto rotulo="Mensagem na tela de todos" valor={texto} aoMudar={setTexto} maxLength={LIMITE_MENSAGEM} />
      <div className="dir-sugestoes">{SUGESTOES.map((s) => <button key={s} type="button" onClick={() => setTexto(s)}>{s}</button>)}</div>
    </Folha>
  );
}
