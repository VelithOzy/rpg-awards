/*
 * Sala de ida e volta: a pessoa passa por aqui muitas vezes em duas ou três semanas.
 * A tela tem altura fixa: a folha não sai do lugar por mais que se anote. As anotadas têm espaço próprio, que
 * rola por dentro (coluna ao lado, ou faixa que desliza no celular), e editar acontece na própria folha.
 * Nada aqui se "conclui".
 */
import { AnimatePresence, motion } from 'motion/react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Carta } from '@/carta';
import { agora as agoraDoServidor } from '@/casca/prazo';
import { useVigilia, Vigilia } from '@/casca/Vigilia';
import { ceu } from '@/ceu/contrato';
import { api } from '@/nucleo/api';
import { useConfig, useElenco, useMinhasIndicacoes } from '@/nucleo/dados';
import { jaDefinida } from '@/nucleo/regras';
import { useSessao } from '@/nucleo/sessao';
import type { Arcano, Indicacao } from '@/nucleo/tipos';
import { som } from '@/som';
import { avisar, Botao, Carregando, Icone, useMovimentoReduzido } from '@/ui';
import { Marca } from '@/ui/marca';
import { esperar, usePresas } from './aCaminho';
import { consumarApagadas, useSemApagadas } from './apagar';
import { Bilhete } from './Bilhete';
import { Concorrentes } from './Concorrentes';
import { type Dobradura, dobrar } from './dobradura';
import { Edicao } from './Edicao';
import { EstrelaDaSala } from './EstrelaDaSala';
import { Formulario } from './Formulario';
import { batizar, comoEsta, comoTexto, formaDoAlvo, mesmaCoisa, nomeia, nomesNovos, oQueFalta, paraNova, semSumidos, temAlgo } from './modelo';
import { haQuanto } from './quando';
import { useRascunho } from './rascunho';
import { confirmarDigitado, copiar, mensagemDe, segurarFoco, useMidiaCss, useTeclado, vestir } from './util';
import { Vizinhas } from './Vizinhas';
import './indicacao.css';

export default function SalaIndicacao({ arcano }: { arcano: Arcano }) {
  const jogadorId = useSessao((s) => s.jogadorId);
  const largo = useMidiaCss('(min-width: 60rem) and (min-aspect-ratio: 1/1)');
  const estrela = useRef<HTMLSpanElement>(null);
  const [pulso, setPulso] = useState(0);
  const { valor, carregando } = useMinhasIndicacoes();
  const daqui = useSemApagadas(valor.filter((i) => i.arcanoId === arcano.id));
  const [emVoo, setEmVoo] = useState<string | null>(null);
  const lista = daqui.filter((i) => i.id !== emVoo);
  const reduzido = useMovimentoReduzido();

  useEffect(() => {
    ceu.ajustar({ veu: 0.62 });
    return () => {
      ceu.ajustar({ veu: 0 });
      consumarApagadas();
    };
  }, []);
  useTeclado();

  const vizinhas = <Vizinhas arcanoId={arcano.id} setas />;
  const nascer = reduzido ? { initial: { opacity: 0 }, animate: { opacity: 1 } }
    : { initial: { opacity: 0, scale: 0.16, rotate: -14 }, animate: { opacity: 1, scale: 1, rotate: 0 }, transition: { type: 'spring' as const, stiffness: 150, damping: 17, opacity: { duration: 0.15 } } };
  return (
    <div className="sussurro" data-longo={arcano.titulo.length > 24 || undefined}>
      <Marca nome="papel" />
      <aside className="sussurro-lado">
        <div className="sussurro-carta">
          <motion.div className="sussurro-carta-corpo" {...nascer}>
            <Carta arcano={arcano} largura="var(--carta-sala)" sizes={largo ? '400px' : '110px'} interativa prioridade />
          </motion.div>
          <EstrelaDaSala ref={estrela} arcano={arcano} quantas={jaDefinida(arcano) ? 1 : lista.length} pulso={pulso} className="sussurro-estrela" />
        </div>
        {largo && vizinhas}
      </aside>
      <header className="sussurro-cabeca">
        <h1>{arcano.titulo}</h1>
        {arcano.subtitulo && <p className="sussurro-subtitulo">{arcano.subtitulo}</p>}
        <p className="sussurro-convite">{arcano.convite}</p>
      </header>
      {jaDefinida(arcano) ? <div className="sussurro-miolo"><Concorrentes arcano={arcano} /></div> : !jogadorId ? <SemCarta /> : carregando ? <div className="sussurro-miolo"><Carregando texto="Abrindo os seus bilhetes" /></div> : (
        <Bilhetes key={jogadorId} jogadorId={jogadorId} arcano={arcano} lista={lista} todas={daqui} setEmVoo={setEmVoo} aoAcender={() => setPulso((p) => p + 1)}
          ondeAcende={() => {
            const r = estrela.current!.getBoundingClientRect();
            return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
          }} />
      )}
      {!largo && vizinhas}
    </div>
  );
}

function SemCarta() {
  return <p className="sussurro-miolo sussurro-nota">Você entrou como mestre, sem carta própria. Para indicar, abra um convite nesta mesma conta.</p>;
}

interface BilhetesProps {
  jogadorId: string;
  arcano: Arcano;
  lista: Indicacao[];
  todas: Indicacao[];
  setEmVoo: (id: string | null) => void;
  aoAcender: () => void;
  ondeAcende: () => { x: number; y: number };
}


function Bilhetes({ jogadorId, arcano, lista, todas, setEmVoo, aoAcender, ondeAcende }: BilhetesProps) {
  const elenco = useElenco();
  const { fase, maxIndicacoes } = useConfig();
  const aberta = fase === 'indicacoes';
  const reduzido = useMovimentoReduzido();
  const forma = formaDoAlvo(arcano.alvo);
  const { escrita: guardada, id, em, recuperado, mudar, limpar, vivo } = useRascunho(jogadorId, arcano.id);
  const escrita = useMemo(() => semSumidos(guardada, elenco), [guardada, elenco]);
  /** O banco ainda não respondeu: nada de dar por anotada, nem de mandar outra vez. */
  const presa = usePresas().has(id);
  const [falta, setFalta] = useState<ReturnType<typeof oQueFalta>>(null);
  const [falha, setFalha] = useState('');
  const [enviando, setEnviando] = useState(false);
  const [editandoId, setEditandoId] = useState<string | null>(null);
  const editando = lista.find((i) => i.id === editandoId);
  // O que já estava aqui quando a sala abriu não se desdobra de novo.
  const [antigas] = useState(() => new Set(lista.map((i) => i.id)));
  const folha = useRef<HTMLFormElement>(null);
  const vivoAinda = useRef(true);
  useEffect(() => {
    vivoAinda.current = true;
    return () => void (vivoAinda.current = false);
  }, []);
  const agora = useAgora();

  const cheia = maxIndicacoes > 0 && todas.length >= maxIndicacoes;
  const limite = `${maxIndicacoes === 1 ? 'O mestre deixou uma indicação por pessoa nesta categoria.' : `O mestre deixou até ${maxIndicacoes} indicações por pessoa em cada categoria.`} Edite ou apague uma para trocar.`;
  const nova = useMemo(() => comoEsta(escrita, forma, arcano.alvo, elenco), [escrita, forma, arcano.alvo, elenco]);
  const temTexto = temAlgo(escrita);

  // A resposta do envio pode ter se perdido e a indicação chegado: o rascunho já está na lista.
  const chegouSozinha = !enviando && temTexto && todas.some((i) => i.id === id && mesmaCoisa(i, nova));
  useEffect(() => {
    if (!chegouSozinha) return;
    limpar();
    setFalha('');
    avisar({ texto: 'A conexão voltou e a sua indicação foi anotada.', chave: 'edicao' });
  }, [chegouSozinha, limpar]);

  const focar = useCallback((campo?: string, mesmoBusca = false) => {
    const raiz = folha.current;
    const alvo = campo ? raiz?.querySelector<HTMLElement>(`[data-campo="${campo}"] :is(input, textarea), :is(textarea, select)[data-campo="${campo}"]`) : raiz?.querySelector<HTMLElement>(`.escrita-primeira :is(textarea${mesmoBusca ? ', input' : ''})`);
    (alvo ?? raiz)?.focus({ preventScroll: !campo });
  }, []);

  // Folha nova, campos novos: o foco espera por eles. Com o mouse, só o campo de texto; a busca abriria a lista.
  const pedirFoco = useRef<'qualquer' | 'texto' | null>(null);
  useEffect(() => {
    if (pedirFoco.current) focar(undefined, pedirFoco.current === 'qualquer');
    pedirFoco.current = null;
  }, [id, focar]);

  const enviar = async (peloTeclado: boolean) => {
    if (enviando || presa) return;
    const atual = { ...vivo.current, escrita: semSumidos(vivo.current.escrita, elenco) };
    const dados = comoEsta(atual.escrita, forma, arcano.alvo, elenco);
    const f = oQueFalta(atual.escrita, forma, elenco, arcano.alvo);
    setFalta(f);
    setFalha('');
    if (f) {
      som.tocar('erro');
      return focar(f.campo);
    }
    const repetida = todas.find((i) => i.id !== atual.id && mesmaCoisa(i, dados));
    if (repetida) {
      som.tocar('erro');
      return setFalha(`Este bilhete já está aqui, anotado ${haQuanto(repetida.em, agoraDoServidor())}. Mude alguma coisa ou edite o outro.`);
    }
    // Um rascunho mantém a folha à vista com a categoria cheia: o texto fica, o envio não passa.
    if (cheia && !todas.some((i) => i.id === atual.id)) {
      som.tocar('erro');
      return setFalha(limite);
    }
    setEnviando(true);
    setEmVoo(atual.id);
    som.tocar('sussurro');
    const voo: Dobradura | null = reduzido || !folha.current ? null : dobrar(folha.current, dados.texto, dados.motivo, arcano.tintas);
    const jaLa = todas.find((i) => i.id === atual.id);
    const gravar = async () => {
      // O banco só aceita citar quem já está no Elenco: os nomes vão na frente.
      const nomes = await api.nomear(nomesNovos(atual.escrita, forma, arcano.alvo, elenco));
      const pronta = paraNova(batizar(atual.escrita, nomes), forma, elenco);
      return jaLa ? api.editarIndicacao(jaLa, pronta) : api.indicar(jogadorId, arcano.id, pronta, atual.id);
    };
    try {
      await Promise.all([gravar(), voo?.dobrada]);
    } catch (erro) {
      esperar(atual.id, erro)?.then(() => (vivoAinda.current ? setFalha('') : limpar()), (e: unknown) => vivoAinda.current && setFalha(`${mensagemDe(e)} O que você escreveu continua aqui.`));
      await voo?.desdobrar();
      setEmVoo(null);
      if (!vivoAinda.current) return;
      som.tocar('erro');
      setEnviando(false);
      setFalha(`${mensagemDe(erro)} O que você escreveu continua aqui.`);
      // Sem foco na folha, as próximas letras virariam atalhos do site.
      if (peloTeclado) setTimeout(() => folha.current?.querySelector<HTMLElement>('[type=submit]')?.focus({ preventScroll: true }));
      return;
    }
    if (!vivoAinda.current) {
      // Saiu no meio do envio, que deu certo: o rascunho em disco não pode voltar como se faltasse.
      limpar();
      void voo?.lancar({ x: innerWidth / 2, y: innerHeight * 0.4 });
      return;
    }
    setEnviando(false);
    const quantas = todas.length + (jaLa ? 0 : 1);
    avisar({ texto: `Indicação anotada. ${quantas === 1 ? 'É a sua primeira aqui.' : `Você já tem ${quantas} aqui.`}`, chave: 'edicao' });
    pedirFoco.current = peloTeclado ? 'qualquer' : matchMedia('(pointer: fine)').matches ? 'texto' : null;
    limpar();
    if (voo) setTimeout(() => setEmVoo(null), 160);
    else setEmVoo(null);
    await voo?.lancar(ondeAcende());
    if (!vivoAinda.current) return;
    som.tocar('acender', { grau: quantas });
    aoAcender();
    if (!reduzido) ceu.efeito({ tipo: 'explosao', ...ondeAcende(), cor: arcano.tintas.papel, forca: quantas === 1 ? 1 : 0.6 });
  };

  // A que acabou de chegar entra na frente: quem tinha rolado a lista volta para vê-la.
  const rolo = useRef<HTMLUListElement>(null);
  const primeira = lista.at(-1)?.id;
  useEffect(() => void rolo.current?.scrollTo?.({ top: 0, left: 0, behavior: reduzido ? 'auto' : 'smooth' }), [primeira, reduzido]);
  const fecharEdicao = () => {
    const id = editandoId;
    setEditandoId(null);
    setTimeout(() => rolo.current?.querySelector<HTMLElement>(`[data-id="${id}"] button`)?.focus({ preventScroll: true }));
  };
  const pelaTecla = useRef(false);
  return (
    <div className="sussurro-miolo" style={vestir(arcano.tintas)}>
      {editando ? (
        <div className="sussurro-folha papel recorte" style={vestir(arcano.tintas)}>
          <p className="sussurro-editando"><Icone nome="editar" tamanho="1rem" /><span>Editando {editando.texto}</span></p>
          <Edicao key={editando.id} indicacao={editando} arcano={arcano} elenco={elenco} aoFechar={fecharEdicao} />
        </div>
      ) : cheia && !temTexto ? (
        <p className="sussurro-nota">{limite}</p>
      ) : (
        <form ref={folha} className="sussurro-folha papel recorte" data-enviando={enviando || undefined} tabIndex={-1} noValidate
          aria-label={lista.length ? 'Somar outra indicação' : 'Anotar uma indicação'} style={vestir(arcano.tintas)}
          onSubmit={(e) => {
            e.preventDefault();
            // Espera a escolha entrar no formulário e envia de novo.
            if (confirmarDigitado(folha.current)) return void setTimeout(() => folha.current?.requestSubmit());
            const tecla = pelaTecla.current;
            pelaTecla.current = false;
            void enviar(tecla);
          }}
          onKeyDown={(e) => {
            if (e.key !== 'Enter' || !(e.ctrlKey || e.metaKey)) {
              if (e.key === 'Enter' && (e.target as HTMLElement).closest('[type=submit]')) pelaTecla.current = true;
              return;
            }
            e.preventDefault();
            pelaTecla.current = true;
            // Sair do campo confirma o que estava sendo digitado na busca.
            (document.activeElement as HTMLElement | null)?.blur();
            setTimeout(() => folha.current?.requestSubmit());
          }}>
          <Formulario key={id} arcano={arcano} forma={forma} escrita={escrita} aoMudar={(p) => { mudar(p); setFalta(null); }} elenco={elenco} falta={falta} />
          {(falha || presa) && <p className="sussurro-falha" role="alert"><Icone nome="alerta" />{falha || 'Esta indicação ainda está a caminho. Se a conexão voltar com esta página aberta, o envio termina sozinho.'}</p>}
          {!aberta && <p className="sussurro-falha" role="alert"><Icone nome="cadeado" />As indicações fecharam enquanto você escrevia. Copie o texto e fale com o mestre.</p>}
          <div className="sussurro-enviar">
            {recuperado && temTexto && !falha ? (
              <span className="sussurro-rascunho">Rascunho de {haQuanto(em, agora).replace(/^há /, '')}{/^há/.test(haQuanto(em, agora)) && ' atrás'} <button type="button" onClick={() => { limpar(); setFalta(null); }}>Limpar</button></span>
            ) : <span className="sussurro-tecla">{temTexto && aberta && 'Ctrl e Enter também anotam'}</span>}
            {aberta ? <Botao type="submit" variante="principal" icone="editar" gravando={enviando || presa} comSom={false} onMouseDown={segurarFoco}>{falha && temTexto ? 'Tentar de novo' : lista.length ? 'Anotar mais esta' : 'Anotar indicação'}</Botao>
              : <Botao icone="copiar" onClick={() => void copiar(comoTexto(nova, arcano.titulo))}>Copiar texto</Botao>}
          </div>
        </form>
      )}
      {(lista.length > 0 || aberta) && (
        <section className="sussurro-lista" aria-labelledby="sussurro-lista-t">
          <div>
            <h2 id="sussurro-lista-t">{lista.length > 1 ? `Suas ${lista.length} indicações aqui` : 'Suas indicações aqui'}</h2>
            <motion.ul ref={rolo} layoutScroll>
              {!lista.length && <li className="sussurro-vaga">O que você anotar nesta categoria fica guardado aqui.</li>}
              <AnimatePresence mode="popLayout" initial={false}>
                {[...lista].reverse().map((i) => (
                  <Bilhete key={i.id} indicacao={i} arcano={arcano} elenco={elenco} agora={agora} aberta={aberta} nova={!antigas.has(i.id)} editando={i === editando} aoEditar={() => !enviando && setEditandoId(i.id)} />
                ))}
              </AnimatePresence>
            </motion.ul>
          </div>
        </section>
      )}
      <Prazo aberta={aberta} leitor={nomeia(arcano.alvo, elenco) ? 'Só o mestre lê o que você anota, com o seu nome. Nomes novos entram na lista de todos, sem dizer de quem vieram.' : 'Só o mestre lê o que você anota, com o seu nome.'} />
    </div>
  );
}

const MEIO_MINUTO = 30_000;
/** Uma hora que anda devagar, de meio em meio minuto: só para os "há 5 minutos" não envelhecerem na tela. */
export function useAgora(): number {
  const [, setVez] = useState(0);
  useEffect(() => {
    const t = setInterval(() => setVez((v) => v + 1), MEIO_MINUTO);
    return () => clearInterval(t);
  }, []);
  // Arredondada, ela é a mesma entre dois desenhos, e a lista que não mudou não se refaz.
  return Math.floor(agoraDoServidor() / MEIO_MINUTO) * MEIO_MINUTO;
}

/** O relógio até fechar e quem lê, no pé da sala. */
export function Prazo({ aberta, leitor }: { aberta: boolean; leitor: string }) {
  const { v } = useVigilia();
  if (!aberta) return null;
  return (
    <div className="sussurro-rodape">
      {v && <p className="sussurro-prazo"><Vigilia forma="linha" /></p>}
      <p className="sussurro-prazo sussurro-leitor"><Icone nome="olho" />{leitor}</p>
    </div>
  );
}
