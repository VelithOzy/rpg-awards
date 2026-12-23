import { AnimatePresence, motion } from 'motion/react';
import { useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import { useLocation } from 'wouter';
import { create } from 'zustand';
import { ceu } from '@/ceu/contrato';
import { armazem } from '@/nucleo/armazem';
import { C } from '@/nucleo/caminhos';
import { useArcanos, useConfig, useMeusVotos } from '@/nucleo/dados';
import { useSessao } from '@/nucleo/sessao';
import { type Fase, FASES, HORA_DA_FASE, type Palco } from '@/nucleo/tipos';
import { semLacre } from '@/salas/votacao/escolhas';
import { som } from '@/som';
import { avisar, Botao, dispensarAviso, mudarAviso, useMovimentoReduzido } from '@/ui';
import { escrevendo, textosEmAberto } from './escrita';
import { gravar, ler } from './guardado';
import type { Rota } from './rotas';

interface Fala {
  titulo: string;
  texto: string;
  /** Aviso curto para quem está no meio de um texto. */
  curto: string;
  acao: string;
  destino: string;
}
const FALAS: Record<Fase, Fala> = {
  vespera: {
    titulo: 'A tarde voltou', texto: 'As indicações ainda não abriram. Enquanto isso, conheça as cartas.',
    curto: 'O mestre voltou à véspera.', acao: 'Ver o céu', destino: '/ceu',
  },
  indicacoes: {
    titulo: 'Caiu o crepúsculo', texto: 'As indicações estão abertas. Conte o que a mesa viveu este ano, hoje e sempre que lembrar.',
    curto: 'As indicações abriram.', acao: 'Ver o céu', destino: '/ceu',
  },
  montagem: {
    titulo: 'Caiu a noite', texto: 'As indicações fecharam. O mestre está escolhendo as cartas e montando a votação.',
    curto: 'As indicações fecharam.', acao: 'Ver o céu', destino: '/ceu',
  },
  votacao: {
    titulo: 'Bateu meia-noite', texto: 'As cartas dos indicados estão na mesa. Em cada estrela, escolha a primeira e a segunda.',
    curto: 'A votação começou.', acao: 'Ver o céu', destino: '/ceu',
  },
  apuracao: {
    titulo: 'É a hora do lobo', texto: 'Os votos estão selados. Agora só o mestre sabe.',
    curto: 'A votação fechou.', acao: 'Ver o céu', destino: '/ceu',
  },
  cerimonia: {
    titulo: 'Vem vindo a aurora', texto: 'A cerimônia está aberta. Todos assistem à mesma cena, ao mesmo tempo.',
    curto: 'A cerimônia abriu.', acao: 'Assistir à cerimônia', destino: '/cerimonia',
  },
  encerrado: {
    titulo: 'Amanheceu', texto: 'O salão dos vencedores está aberto.',
    curto: 'O salão dos vencedores abriu.', acao: 'Visitar o salão', destino: '/salao',
  },
};

interface Cena { de: Fase; para: Fase }
const useCena = create<{ cena: Cena | null }>(() => ({ cena: null }));
/** Enquanto a hora muda, a sala fica atrás e fora de alcance. */
export const useCoberta = () => useCena((s) => s.cena !== null);

const juntar = new Intl.ListFormat('pt-BR', { type: 'conjunction' });
/** Escolha feita e não selada não vale: a pessoa precisa saber na hora, e não na cerimônia. */
export function fraseSemLacre(titulos: string[]): string {
  const varias = titulos.length > 1;
  const onde = titulos.length > 3 ? `${titulos.length} categorias` : juntar.format(titulos);
  return `A votação fechou antes de você selar ${onde}. ${varias ? 'Essas escolhas não foram gravadas' : 'Essa escolha não foi gravada'}; fale com o mestre.`;
}

const chaveVista = (quem: string) => `rpga:fase-vista:${quem}`;

/**
 * A mudança de fase é um acontecimento, não uma troca de tela: o céu passa de hora à vista
 * de todos e uma frase conta o que mudou. Quem estava fora vê a passagem ao voltar.
 */
export function Acontecimento({ rota }: { rota: Rota }) {
  const { fase, carregando } = useConfig();
  const estado = useSessao((s) => s.estado);
  const jogadorId = useSessao((s) => s.jogadorId);
  const quem = jogadorId ?? 'mestre';
  const arcanos = useArcanos();
  const [, navegar] = useLocation();
  const cena = useCena((s) => s.cena);
  const anterior = useRef<{ quem: string; fase: Fase } | null>(null);
  const avisoDaFase = useRef(0);
  /** O texto que o aviso oferece copiar, enquanto a pessoa está na sala onde o escreveu. */
  const naTela = useRef<{ chave: string; texto: string } | null>(null);
  const meusVotos = useMeusVotos();
  const { sala, chave } = rota;
  const salaAgora = useRef(sala);
  salaAgora.current = sala;

  useEffect(() => {
    if (carregando || estado !== 'dentro' || sala === 'portal' || sala === 'nenhuma') return;
    const ver = () => {
      anterior.current = { quem, fase };
      gravar(chaveVista(quem), fase);
      // O aviso fica até fechar, mas só vale para a fase de que ele fala.
      dispensarAviso(avisoDaFase.current);
      naTela.current = null;
    };
    const antes = anterior.current;

    if (antes?.quem !== quem) {
      const vista = ler(chaveVista(quem)) as Fase | null;
      const mudou = vista !== fase && FASES.includes(vista!);
      // Fora do mapa, a passagem espera a pessoa chegar nele.
      if (mudou && sala !== 'ceu') return;
      ver();
      if (!mudou) return;
      // Mostra a hora que a pessoa deixou e deixa o céu andar diante dela.
      ceu.ajustar({ horaForcada: HORA_DA_FASE[vista!] });
      const t = setTimeout(() => {
        ceu.ajustar({ horaForcada: null });
        useCena.setState({ cena: { de: vista!, para: fase } });
      }, 700);
      return () => {
        clearTimeout(t);
        ceu.ajustar({ horaForcada: null });
      };
    }
    if (antes.fase === fase) return;
    const de = antes.fase;
    ver();
    // Quem já foi ao salão pelos créditos não precisa ser chamado para lá.
    if (sala === 'mestre' || (sala === 'salao' && fase === 'encerrado')) return;
    const fala = FALAS[fase];
    if (sala === 'cerimonia') {
      // A cena é do mestre; aqui só fica a porta de saída.
      const chamar = () => fala.destino !== `/${salaAgora.current}` && void (avisoDaFase.current = avisar({ tipo: 'info', chave: 'fase', texto: `${fala.titulo}. ${fala.texto}`, duracao: 0, acao: { rotulo: fala.acao, aoTocar: () => navegar(fala.destino) } }));
      if (fase === 'encerrado') {
        // Os créditos já têm o botão do salão, e o aviso ficaria em cima deles.
        void armazem().ler<Palco>(C.palco).then((p) => { if (p?.cena?.tipo !== 'final' && anterior.current?.fase === fase) chamar(); }, chamar);
      } else if (fase !== 'cerimonia') chamar();
      return;
    }
    if (escrevendo()) {
      // Ao sair da sala o campo some; o texto daqui continua à mão.
      const escrito = (naTela.current = { chave, texto: textosEmAberto().join('\n\n') });
      avisoDaFase.current = avisar({
        tipo: 'info', chave: 'fase', duracao: 0, texto: `${fala.curto} O seu texto continua na tela: copie antes de sair.`,
        acao: {
          rotulo: 'Copiar texto',
          aoTocar: () => void navigator.clipboard.writeText((naTela.current === escrito && textosEmAberto().join('\n\n')) || escrito.texto).then(
            () => avisar({ texto: 'Texto copiado.' }),
            () => avisar({ tipo: 'erro', texto: 'O navegador não deixou copiar. Selecione o texto e copie à mão.' }),
          ),
        },
      });
      return;
    }
    useCena.setState({ cena: { de, para: fase } });
    // A troca de sala acontece atrás da frase.
    if (sala !== 'ceu') setTimeout(() => navegar('/ceu'), 420);
    return;
  }, [fase, carregando, estado, quem, sala, chave, navegar]);

  // Ao trocar de sala o aviso muda com a pessoa: o texto saiu da tela, ou ela já chegou aonde ele chamava.
  useEffect(() => {
    const escrito = naTela.current;
    if (escrito) {
      if (escrito.chave === chave) return;
      escrito.texto = textosEmAberto().join('\n\n') || escrito.texto;
      naTela.current = null;
      mudarAviso(avisoDaFase.current, { texto: 'Guardei neste aparelho o que você escreveu.', duracao: 15_000 });
      avisoDaFase.current = 0;
    } else if (FALAS[fase].destino === `/${sala}`) dispensarAviso(avisoDaFase.current);
  }, [chave, sala, fase]);

  // Enquanto os votos não chegam não dá para dizer o que faltou.
  const perdidas = cena?.de === 'votacao' && !meusVotos.carregando ? semLacre(jogadorId, arcanos, meusVotos.valor).map((a) => a.titulo) : [];
  return createPortal(
    <AnimatePresence>{cena && <Frase key={cena.para} fase={cena.para} perdidas={perdidas} aoFechar={() => useCena.setState({ cena: null })} />}</AnimatePresence>,
    document.body,
  );
}

function Frase({ fase, perdidas, aoFechar }: { fase: Fase; perdidas: string[]; aoFechar: () => void }) {
  const [, navegar] = useLocation();
  const reduzido = useMovimentoReduzido();
  const { titulo, texto, acao, destino } = FALAS[fase];
  const chamado = fase === 'cerimonia' || fase === 'encerrado';
  const espera = chamado || perdidas.length > 0;
  const botao = useRef<HTMLButtonElement>(null);
  const fechar = useRef(aoFechar);
  fechar.current = aoFechar;

  useEffect(() => {
    const antes = document.activeElement as HTMLElement | null;
    som.tocar('gongo', { volume: 0.7 });
    ceu.ajustar({ energia: 0.75 });
    const t = [
      setTimeout(() => ceu.efeito({ tipo: 'cadente' }), 900),
      setTimeout(() => ceu.ajustar({ energia: 0.15 }), 3200),
      setTimeout(() => botao.current?.focus({ preventScroll: true }), 1400),
    ];
    return () => {
      t.forEach(clearTimeout);
      ceu.ajustar({ energia: 0.15 });
      if (antes?.isConnected) antes.focus({ preventScroll: true });
    };
  }, []);
  // O chamado espera resposta; a passagem comum segue sozinha.
  useEffect(() => {
    if (espera) return;
    const t = setTimeout(() => fechar.current(), 8500);
    return () => clearTimeout(t);
  }, [espera]);

  let n = 0;
  return (
    <motion.div className="casca-frase" role="alertdialog" aria-labelledby="casca-frase-t" aria-describedby="casca-frase-d"
      initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0, transition: { duration: 0.45 } }} transition={{ duration: 0.5 }}
      onKeyDown={(e) => e.key === 'Escape' && aoFechar()}>
      <h2 id="casca-frase-t" aria-label={titulo}>
        {titulo.split(' ').map((palavra, i) => (
          <span key={i} aria-hidden="true">
            {[...palavra].map((letra, j) => (
              <motion.span key={j} initial={reduzido ? false : { opacity: 0, y: '0.35em', rotate: 7 }} animate={{ opacity: 1, y: 0, rotate: 0 }}
                transition={{ delay: 0.45 + n++ * 0.045, type: 'spring', stiffness: 190, damping: 17 }}>{letra}</motion.span>
            ))}
          </span>
        ))}
      </h2>
      <motion.div className="casca-frase-pe" initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: reduzido ? 0 : 1.35, duration: 0.6 }}>
        <p id="casca-frase-d">{perdidas.length ? fraseSemLacre(perdidas) : texto}</p>
        <div>
          <Botao ref={botao} variante="principal" tamanho="g" onClick={() => { aoFechar(); navegar(destino); }}>{acao}</Botao>
          {chamado && <Botao variante="sutil" onClick={aoFechar}>Ficar mais um pouco no céu</Botao>}
        </div>
      </motion.div>
    </motion.div>
  );
}
