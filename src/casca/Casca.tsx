import './casca.css';
import { AnimatePresence, motion } from 'motion/react';
import { Suspense, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { Redirect, Route, Switch, useLocation } from 'wouter';
import { Ceu } from '@/ceu/Ceu';
import { useCeu } from '@/ceu/contrato';
import { useArcano, useConfig, useHora } from '@/nucleo/dados';
import { useSessao } from '@/nucleo/sessao';
import Portal from '@/salas/portal/Portal';
import { ligarSomNoPrimeiroGesto, som } from '@/som';
import { aparelhoPedeMenos, avisar, Avisos, Carregando, definirMovimento, dispensarAviso, escolhaDeMovimento, useFolhaAberta } from '@/ui';
import { Marca } from '@/ui/marca';
import { useCoberta } from '@/virada/estado';
import { Acontecimento } from './Acontecimento';
import { dirigirCamera, tempoDeSaida } from './camera';
import { LimiteDeErro, sala } from './carregar';
import { Conexao } from './Conexao';
import { alternarTelaCheia, copiarLink, Controles, temTelaCheia, useMeuLink } from './Controles';
import { digitandoEm, observarEscrita } from './escrita';
import { useVersaoNova } from './versao';
import { gravar, ler } from './guardado';
import { lembrarHora } from './hora';
import { lerRota, type Rota } from './rotas';
import { useUltimoMinuto, Vigia } from './Vigilia';

const Abobada = sala(() => import('@/salas/abobada/Abobada'));
const SalaArcano = sala(() => import('@/salas/arcano/SalaArcano'));
const Caderno = sala(() => import('@/salas/caderno/Caderno'));
const Cerimonia = sala(() => import('@/salas/cerimonia/Cerimonia'));
const Salao = sala(() => import('@/salas/salao/Salao'));
const Mestre = sala(() => import('@/mestre/Mestre'));

/** A hora do céu vale para a página inteira: cores, música e clima. */
function Hora({ rota }: { rota: Rota }) {
  const { carregando } = useConfig();
  const daFase = useHora();
  const forcada = useCeu((s) => s.horaForcada);
  const hora = forcada ?? daFase;
  const naCerimonia = rota.sala === 'cerimonia';
  const ultimoMinuto = useUltimoMinuto() && rota.sala !== 'mestre' && rota.sala !== 'portal';
  useEffect(() => {
    if (carregando) return;
    document.documentElement.dataset.hora = hora;
    if (!forcada) lembrarHora(hora);
    // As cores passam em 2.4 s; a barra do navegador acompanha no fim.
    const t = setTimeout(() => {
      const cor = getComputedStyle(document.documentElement).getPropertyValue('--fundo').trim();
      document.querySelector('meta[name=theme-color]')?.setAttribute('content', cor);
    }, 2500);
    return () => clearTimeout(t);
  }, [hora, forcada, carregando]);
  // Na cerimônia quem rege a música é a cena.
  useEffect(() => {
    if (!carregando && !naCerimonia) som.ambiente(ultimoMinuto && !forcada ? 'suspense' : hora);
  }, [hora, carregando, naCerimonia, ultimoMinuto, forcada]);
  return null;
}

function SoDentro({ children }: { children: React.ReactNode }) {
  const estado = useSessao((s) => s.estado);
  if (estado === 'carregando') return <Espera />;
  return estado === 'dentro' ? children : <Redirect to="/" replace />;
}

/** A antessala abre na véspera da noite, com os votos já selados. Antes disso, quem digita o endereço volta ao céu. */
function NaHora() {
  const { fase, carregando } = useConfig();
  const mestre = useSessao((s) => s.mestre);
  if (carregando) return <Espera />;
  return mestre || fase === 'apuracao' || fase === 'cerimonia' || fase === 'encerrado' ? <Cerimonia /> : <Redirect to="/ceu" replace />;
}

/** Só aparece se demorar: piscar um carregador é pior que esperar um instante. */
function Espera() {
  const [demorou, setDemorou] = useState(false);
  useEffect(() => {
    const t = setTimeout(() => setDemorou(true), 500);
    return () => clearTimeout(t);
  }, []);
  return <div className="casca-espera">{demorou && <Carregando texto="Abrindo" />}</div>;
}

const NOME_DA_SALA: Record<Rota['sala'], string> = {
  portal: 'Entrada', ceu: 'O céu', arcano: 'Arcano', caderno: 'Meu caderno', cerimonia: 'Cerimônia', salao: 'Salão dos vencedores', mestre: 'Mesa do mestre', nenhuma: 'Entrada',
};

/** Título da aba e anúncio para leitor de tela a cada sala. */
function Letreiro({ rota }: { rota: Rota }) {
  const { titulo } = useConfig();
  const arcano = useArcano(rota.arcanoId);
  const nome = arcano ? `${arcano.titulo}, ${arcano.nome}` : NOME_DA_SALA[rota.sala];
  useEffect(() => {
    document.title = rota.sala === 'portal' ? titulo : `${nome} | ${titulo}`;
  }, [nome, titulo, rota.sala]);
  return <p className="so-leitor" aria-live="polite">{nome}</p>;
}

const LEITURA = 3000;

/** Na primeira vez que alguém entra neste navegador, lembra de guardar o link. */
function GuardarLink({ rota }: { rota: Rota }) {
  const link = useMeuLink();
  const quem = useSessao((s) => s.jogadorId);
  const coberta = useCoberta();
  const comFolha = useFolhaAberta();
  const [local] = useLocation();
  // Quem abriu o próprio link já leu, no portal, que ele é a chave.
  const veioPeloLink = useRef(false);
  if (rota.sala === 'portal') veioPeloLink.current = local.startsWith('/c/');
  useEffect(() => {
    if (!link || !quem || coberta || comFolha || rota.sala !== 'ceu') return;
    const chave = `rpga:link-lembrado:${quem}`;
    if (ler(chave)) return;
    if (veioPeloLink.current) return gravar(chave, 'sim');
    let aviso = 0;
    let t = setTimeout(() => {
      // Só conta como lembrado depois de um tempo de leitura: uma folha aberta logo em seguida tira o aviso da tela.
      t = setTimeout(() => gravar(chave, 'sim'), LEITURA);
      aviso = avisar({
        tipo: 'info', chave: 'link', duracao: 14_000, texto: 'Guarde o seu link para voltar.',
        acao: { rotulo: 'Copiar meu link', aoTocar: () => void copiarLink(link) },
      });
    }, 5000);
    return () => {
      clearTimeout(t);
      dispensarAviso(aviso);
    };
  }, [link, quem, coberta, comFolha, rota.sala]);
  return null;
}

/**
 * Quem desligou as animações do Windows para jogar melhor nem sabe que os sites obedecem, e veria um céu parado.
 * O aparelho continua mandando até a pessoa dizer o contrário; o convite aparece uma vez na porta e uma vez no céu.
 */
function ConviteDeMovimento({ rota }: { rota: Rota }) {
  const coberta = useCoberta();
  const comFolha = useFolhaAberta();
  const { sala } = rota;
  const vale = (sala === 'portal' || sala === 'ceu') && !coberta && !comFolha;
  useEffect(() => {
    if (!vale || !aparelhoPedeMenos() || escolhaDeMovimento() !== 'aparelho') return;
    const chave = `rpga:convite-movimento:${sala}`;
    if (ler(chave)) return;
    let aviso = 0;
    let t = setTimeout(() => {
      // Só conta como lembrado depois de um tempo de leitura: uma folha aberta logo em seguida tira o aviso da tela.
      t = setTimeout(() => gravar(chave, 'sim'), LEITURA);
      aviso = avisar({
        tipo: 'info', chave: 'movimento', duracao: 25_000, texto: 'O seu aparelho está com as animações desligadas, então o céu aqui fica parado.',
        acao: { rotulo: 'Ligar neste site', aoTocar: () => definirMovimento('completo') },
      });
    }, 1800);
    return () => {
      clearTimeout(t);
      dispensarAviso(aviso);
    };
  }, [vale, sala]);
  return null;
}

function useAtalhos(rota: Rota) {
  const [, navegar] = useLocation();
  useEffect(() => {
    const tecla = (e: KeyboardEvent) => {
      if (e.defaultPrevented || e.ctrlKey || e.metaKey || e.altKey || digitandoEm(e.target)) return;
      if (e.key === 'm' || e.key === 'M') som.definirMudo(!som.mudo);
      else if ((e.key === 'f' || e.key === 'F') && temTelaCheia()) alternarTelaCheia();
      else if (e.key === 'Escape' && !document.documentElement.dataset.folha && !document.fullscreenElement && (rota.sala === 'arcano' || rota.sala === 'caderno' || rota.sala === 'salao')) navegar('/ceu');
    };
    window.addEventListener('keydown', tecla);
    return () => window.removeEventListener('keydown', tecla);
  }, [navegar, rota.sala]);
}

export const Casca = () => <LimiteDeErro><Quadro /></LimiteDeErro>;

function Quadro() {
  const [local, navegar] = useLocation();
  const rota = useMemo(() => lerRota(local), [local]);
  const coberta = useCoberta();
  const palco = useRef<HTMLDivElement>(null);
  const historia = useRef<{ de: Rota | null; para: Rota | null }>({ de: null, para: null });
  useAtalhos(rota);
  useVersaoNova(rota);

  // Calculado no render porque a saída da sala antiga começa neste mesmo render.
  const deQuem = historia.current.para?.chave === rota.chave ? historia.current.de : historia.current.para;
  const saida = tempoDeSaida(deQuem, rota);

  useLayoutEffect(() => {
    const h = historia.current;
    if (h.para?.chave === rota.chave) return;
    dirigirCamera(h.para, rota);
    historia.current = { de: h.para, para: rota };
  }, [rota]);

  useEffect(() => {
    history.scrollRestoration = 'manual';
    observarEscrita();
    const parar = ligarSomNoPrimeiroGesto();
    // Com o portal na tela, o resto chega sem pressa e a viagem não espera download.
    const adiantar = () => {
      Abobada.preparar();
      SalaArcano.preparar();
      Caderno.preparar();
    };
    const t = setTimeout(adiantar, 1800);
    return () => {
      parar();
      clearTimeout(t);
    };
  }, []);

  const total = saida.sumir + saida.ceuAberto;
  return (
    <>
      <Hora rota={rota} />
      <Letreiro rota={rota} />
      <GuardarLink rota={rota} />
      <ConviteDeMovimento rota={rota} />
      <Ceu />
      <Controles rota={rota} />
      <Conexao />
      <main className="casca-salas" data-coberta={coberta || undefined} inert={coberta}>
        {coberta && <Marca nome="coberta" />}
        <AnimatePresence mode="wait" initial={false} custom={saida} onExitComplete={() => window.scrollTo(0, 0)}>
          <motion.div key={rota.chave} ref={palco} className="casca-sala" data-sala={rota.sala} tabIndex={-1} custom={saida}
            variants={{
              fora: { opacity: 0 },
              dentro: { opacity: 1, transition: { duration: 0.35 } },
              // Some depressa e segura o lugar vazio enquanto o céu viaja.
              saindo: (s: typeof saida) => ({ opacity: [null, 0, 0], transition: { duration: s.sumir + s.ceuAberto, times: [0, s.sumir / (s.sumir + s.ceuAberto || 1), 1] } }),
            }}
            initial="fora" animate="dentro" exit="saindo"
            onAnimationStart={(qual) => {
              // Quem clicou num botão que já não existe continua com o foco dentro da página.
              if (qual === 'dentro' && total && (!document.activeElement || document.activeElement === document.body)) palco.current?.focus({ preventScroll: true });
            }}>
            {(rota.sala === 'ceu' || rota.sala === 'portal') && <Marca nome={rota.sala} />}
            <LimiteDeErro aoVoltar={() => navegar('/ceu')}>
              <Suspense fallback={<Espera />}>
                <Switch location={local}>
                  <Route path="/" component={Portal} />
                  <Route path="/c/:codigo" component={Portal} />
                  <Route path="/mestre/*?" component={Mestre} />
                  <Route path="/salao"><SoDentro><Salao /></SoDentro></Route>
                  <Route path="/cerimonia"><SoDentro><NaHora /></SoDentro></Route>
                  <Route path="/ceu"><SoDentro><Abobada /></SoDentro></Route>
                  <Route path="/caderno"><SoDentro><Caderno /></SoDentro></Route>
                  <Route path="/arcano/:id">{({ id }) => <SoDentro><SalaArcano id={id} /></SoDentro>}</Route>
                  <Route><Redirect to="/" replace /></Route>
                </Switch>
              </Suspense>
            </LimiteDeErro>
          </motion.div>
        </AnimatePresence>
      </main>
      <Acontecimento rota={rota} />
      <Vigia rota={rota} />
      <Avisos />
    </>
  );
}

