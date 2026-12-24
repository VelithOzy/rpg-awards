import { AnimatePresence } from 'motion/react';
import { useEffect, useRef, useSyncExternalStore } from 'react';
import { createPortal } from 'react-dom';
import { useLocation } from 'wouter';
import { faseEm, marcoDe } from '@/nucleo/agenda';
import { armazem } from '@/nucleo/armazem';
import { C } from '@/nucleo/caminhos';
import { useArcanos, useConfig, useMeusVotos } from '@/nucleo/dados';
import { useSessao } from '@/nucleo/sessao';
import { type Fase, FASES, type Palco } from '@/nucleo/tipos';
import { useNo } from '@/nucleo/useNo';
import { semLacre } from '@/salas/votacao/escolhas';
import { useSom } from '@/som';
import { avisar, dispensarAviso, mudarAviso } from '@/ui';
import { Camada } from '@/virada/Camada';
import { naContagem, naTroca, perdeu, preludioDaVolta, type Situacao } from '@/virada/decidir';
import { abrirCena, anotarQuebra, buscarTela, type Cena, fecharCena, relogioDaCena, telaPronta, useCena, viradaQuebrou } from '@/virada/estado';
import { FALAS, fraseSemLacre, tituloDe } from '@/virada/falas';
import { CHEGADA, escreverRoteiro, PRELUDIO } from '@/virada/roteiro';
import { testemunhar } from '@/virada/testemunho';
import { escrevendo, textosEmAberto } from './escrita';
import { temContagemFinal, vigiliaEm } from './espera';
import { gravar, ler } from './guardado';
import { agora } from './prazo';
import type { Rota } from './rotas';
import { useFinal, useUltimoMinuto } from './Vigilia';

const chaveVista = (quem: string) => `rpga:fase-vista:${quem}`;

const verVisivel = () => document.visibilityState !== 'hidden';
const useVisivel = () => useSyncExternalStore((o) => {
  document.addEventListener('visibilitychange', o);
  return () => document.removeEventListener('visibilitychange', o);
}, verVisivel);

/**
 * A mudança de fase é um acontecimento, não uma troca de tela. Quem está no site vê a contagem e a virada no segundo certo;
 * quem estava fora, ou com a aba escondida, vê ao voltar. A tela é src/virada; aqui se decide quando, e o que vem depois.
 */
export function Acontecimento({ rota }: { rota: Rota }) {
  const { fase, agenda, carregando } = useConfig();
  const estado = useSessao((s) => s.estado);
  const jogadorId = useSessao((s) => s.jogadorId);
  const quem = jogadorId ?? 'mestre';
  const arcanos = useArcanos();
  const [, navegar] = useLocation();
  const cena = useCena((s) => s.cena);
  const visivel = useVisivel();
  const anterior = useRef<{ quem: string; fase: Fase } | null>(null);
  const avisoDaFase = useRef(0);
  /** O texto que o aviso oferece copiar, enquanto a pessoa está na sala onde o escreveu. */
  const naTela = useRef<{ chave: string; texto: string } | null>(null);
  /** A fase trocou com a aba escondida: desde quando a virada espera. */
  const esperaDesde = useRef<number | null>(null);
  /** A hora marcada cuja contagem a pessoa pulou. */
  const pulada = useRef<number | null>(null);
  const meusVotos = useMeusVotos();
  const { sala, chave } = rota;
  const palco = useNo<Palco>(sala === 'cerimonia' ? C.palco : null).valor;
  const showComecou = !!palco && palco.cena.tipo !== 'antessala';

  // Enquanto os votos não chegam não dá para dizer o que faltou.
  const porSelar = () => (meusVotos.carregando ? [] : semLacre(jogadorId, arcanos, meusVotos.valor).map((a) => a.titulo));
  const situar = (para: Fase): Situacao => ({
    para, sala, visivel: verVisivel(), escrevendo: escrevendo(), showComecou,
    porSelar: sala === 'arcano' && fase === 'votacao' && porSelar().length > 0,
  });
  const naHora = useRef({ sala, fase, agenda, dentro: false, situar });
  naHora.current = { sala, fase, agenda, dentro: !carregando && estado === 'dentro', situar };

  // ---------- a contagem ----------
  const perto = useUltimoMinuto();
  const { ativo } = useSom();
  // No último minuto a tela baixa e a peça é gravada, sem ninguém notar.
  useEffect(() => {
    const v = perto && estado === 'dentro' ? vigiliaEm(agenda, agora()) : null;
    if (!v || !temContagemFinal(v.marco)) return;
    void buscarTela().then((m) => m.prepararMusica(escreverRoteiro(fase, v.depois)), () => {});
  }, [perto, estado, agenda, fase, ativo]);
  // Direto da vigia, antes do React: o número dez já nasce no palco certo.
  useEffect(() => useFinal.subscribe(({ faltam }) => {
    if (!faltam || faltam > PRELUDIO || useCena.getState().cena) return;
    const { fase, agenda, dentro, situar } = naHora.current;
    const v = dentro ? vigiliaEm(agenda, agora()) : null;
    if (!v) return;
    const como = naContagem(situar(v.depois));
    if (como === 'virada' && telaPronta() && !viradaQuebrou() && v.em !== pulada.current)
      abrirCena(fase, v.depois, PRELUDIO, { modo: 'contagem', em: v.em, aoVivo: true });
    else useCena.setState({ numeros: como === 'virada' ? (v.em === pulada.current ? 'discreta' : 'grande') : como });
  }), []);
  // O mestre mexeu na agenda no meio da contagem.
  useEffect(() => {
    const c = useCena.getState().cena;
    if (c?.modo !== 'contagem') return;
    const { para } = c.roteiro;
    const em = agenda?.[marcoDe(para)!];
    if (em === c.em || relogioDaCena.t() >= 0) return;
    // Adiantou: o que resta da contagem se encurta. Qualquer outra coisa desfaz, e a sala volta.
    if (faseEm(agenda, agora()) === para) useCena.setState({ cena: { ...c, em: Math.min(c.em!, agora() + CHEGADA * 1000) } });
    else fecharCena();
  }, [agenda]);

  // ---------- a troca ----------
  useEffect(() => {
    if (carregando || estado !== 'dentro' || sala === 'portal' || sala === 'nenhuma') return;
    const ver = () => {
      anterior.current = { quem, fase };
      gravar(chaveVista(quem), fase);
      // O aviso fica até fechar, mas só vale para a fase de que ele fala.
      dispensarAviso(avisoDaFase.current);
      naTela.current = null;
      esperaDesde.current = null;
    };
    const antes = anterior.current;

    if (antes?.quem !== quem) {
      const vista = ler(chaveVista(quem)) as Fase | null;
      const mudou = vista !== fase && FASES.includes(vista!);
      // Fora do mapa, ou com a aba escondida, a passagem espera a pessoa chegar.
      if (mudou && (sala !== 'ceu' || !visivel)) return;
      ver();
      if (mudou) abrirCena(vista!, fase, CHEGADA, { modo: 'chegada', aoVivo: false });
      return;
    }
    if (antes.fase === fase) return;
    const de = antes.fase;
    const marco = marcoDe(fase);
    const marcada = marco && agenda?.[marco];
    const c = useCena.getState().cena;
    // A contagem já está no palco e segue sozinha.
    if (c?.modo === 'contagem' && c.roteiro.para === fase) return ver();

    const fala = FALAS[fase];
    const como = naTroca(situar(fase));
    if (como === 'esperar') return void (esperaDesde.current ??= agora());
    const esperou = esperaDesde.current;
    ver();
    if (como === 'nada') return;
    if (como === 'chamado') {
      // A cena é do mestre; aqui só fica a porta de saída.
      const chamar = () => fala.destino !== `/${naHora.current.sala}` && void (avisoDaFase.current = avisar({ tipo: 'info', chave: 'fase', texto: `${tituloDe(fase)}. ${fala.texto}`, duracao: 0, acao: { rotulo: fala.acao, aoTocar: () => navegar(fala.destino) } }));
      if (fase === 'encerrado') {
        // Os créditos já têm o botão do salão, e o aviso ficaria em cima deles.
        void armazem().ler<Palco>(C.palco).then((p) => { if (p?.cena?.tipo !== 'final' && anterior.current?.fase === fase) chamar(); }, chamar);
      } else chamar();
      return;
    }
    const assistir = { rotulo: 'Ver a virada', aoTocar: () => abrirCena(de, fase, CHEGADA, { modo: 'chegada', aoVivo: false, ficar: true }) };
    if (como === 'texto') {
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
        outra: assistir,
      });
      return;
    }
    // Quem pulou a contagem já disse que não quer o palco: basta a notícia. Voto perdido não é notícia, é a frase inteira.
    if (marcada !== undefined && marcada === pulada.current && !(de === 'votacao' && porSelar().length)) {
      // Fora de `avisoDaFase`: no mapa, o aviso que chama para o mapa se dispensa sozinho, e este oferece a segunda chance.
      avisar({ tipo: 'info', chave: 'fase', texto: `${tituloDe(fase)}. ${fala.texto}`, duracao: 14_000, acao: assistir });
      return;
    }
    // Quando o mestre desfaz uma fase não há data: vale o instante em que esta aba percebeu.
    const trocouEm = FASES.indexOf(fase) > FASES.indexOf(de) ? marcada : esperou;
    abrirCena(de, fase, esperou === null ? CHEGADA : preludioDaVolta(agora() - (trocouEm ?? esperou)), { modo: 'chegada', aoVivo: esperou === null });
  }, [fase, carregando, estado, quem, sala, chave, navegar, visivel]);

  // ---------- o que interrompe ----------
  useEffect(() => {
    const c = useCena.getState().cena;
    if (visivel || !c || c.modo === 'ensaio' || !perdeu(relogioDaCena.t(), c.roteiro.titulo)) return;
    // Escondeu antes do título: na volta, a virada recomeça de onde a pessoa a deixou.
    if (anterior.current?.fase === c.roteiro.para) {
      anterior.current = { quem, fase: c.roteiro.de };
      gravar(chaveVista(quem), c.roteiro.de);
      esperaDesde.current = agora();
    }
    fecharCena();
  }, [visivel, quem]);
  // O mestre abriu a cortina: a cena é dele.
  useEffect(() => {
    if (sala === 'cerimonia' && showComecou && useCena.getState().cena?.modo !== 'ensaio') fecharCena();
  }, [sala, showComecou]);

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

  return createPortal(<AnimatePresence mode="wait">{cena && montar(cena)}</AnimatePresence>, document.body);

  function montar(c: Cena) {
    const { para, de } = c.roteiro;
    const fala = FALAS[para];
    const fica = c.modo === 'ensaio' || !!c.ficar;
    const noDestino = fala.destino === `/${sala}`;
    const chamado = !fica && !noDestino && (para === 'cerimonia' || para === 'encerrado');
    const perdidas = !fica && de === 'votacao' && fase !== 'votacao' ? porSelar() : [];
    /** Atrás da virada, a sala que já não vale dá lugar ao mapa. */
    const irAoCeu = () => !fica && fase === para && sala !== 'ceu' && sala !== 'cerimonia' && navegar('/ceu');
    return (
      <Camada key={c.id} cena={c} jaTrocou={c.modo !== 'ensaio' && fase === para} perda={perdidas.length ? fraseSemLacre(perdidas) : null}
        acao={!fica ? fala.acao : c.ficar ? 'Voltar ao texto' : sala === 'mestre' ? 'Voltar à mesa' : 'Voltar'}
        recusa={chamado ? 'Ficar mais um pouco no céu' : null} espera={chamado || perdidas.length > 0}
        aoPousar={irAoCeu} aoTestemunhar={() => testemunhar(quem, para)}
        aoFalhar={(erro) => {
          anotarQuebra(erro);
          // Antes do zero não há o que contar ainda: a sala volta e a frase vem na hora.
          if (c.modo === 'contagem' && relogioDaCena.t() < 0) fecharCena();
        }}
        aoFechar={(aceitou) => {
          // Pela fase, e não pelo relógio: ela leva um instante para trocar, e quem pulasse nesse vão veria a virada começar de novo.
          if (c.modo === 'contagem' && naHora.current.fase !== para) pulada.current = c.em!;
          fecharCena();
          if (aceitou && !fica && !noDestino) navegar(fala.destino);
          else irAoCeu();
        }} />
    );
  }
}
