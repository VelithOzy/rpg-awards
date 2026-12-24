import { create } from 'zustand';
// Com o site, e não com a tela da virada: ao carregar ele escreve no <html>, e isso no meio da contagem refaria o estilo da página.
import '@/ui/folego';
import { type Fase, FASES } from '@/nucleo/tipos';
import { escreverRoteiro, PRELUDIO, type Roteiro } from './roteiro';

export interface Cena {
  id: number;
  /**
   * contagem: a pessoa esperou, e o zero é a hora marcada na agenda.
   * chegada: a fase já trocou. ensaio: só neste aparelho, sem mexer em nada.
   */
  modo: 'contagem' | 'chegada' | 'ensaio';
  roteiro: Roteiro;
  /** O zero no relógio do site. Sem ele, o zero nasce quando a tela e a música estiverem prontas. */
  em?: number;
  /** A pessoa está no site no instante da troca. */
  aoVivo: boolean;
  /** Assiste e volta para onde estava: tem um texto por enviar. */
  ficar?: boolean;
  /** Quem tinha o foco antes de a sala apagar. */
  foco: HTMLElement | null;
}
interface Estado {
  cena: Cena | null;
  /** A contagem de reserva, quando o palco não é da virada. */
  numeros: 'grande' | 'discreta' | 'nada';
}
export const useCena = create<Estado>(() => ({ cena: null, numeros: 'grande' }));
/** Enquanto a hora muda, a sala fica atrás e fora de alcance. */
export const useCoberta = () => useCena((s) => s.cena !== null);

/** Segundos desde a troca na cena de agora. Quem escreve é a tela; antes de o zero existir, menos infinito. */
export const relogioDaCena = { t: () => -Infinity };

let serie = 0;
export function abrirCena(de: Fase, para: Fase, preludio: number, resto: Pick<Cena, 'modo' | 'em' | 'aoVivo' | 'ficar'>) {
  relogioDaCena.t = () => -Infinity;
  useCena.setState({ cena: { ...resto, id: ++serie, roteiro: escreverRoteiro(de, para, preludio), foco: document.activeElement as HTMLElement | null } });
}
export const fecharCena = () => useCena.setState({ cena: null });

/** Toca a chegada de uma fase só neste aparelho. Não lê nem grava nada do evento. */
export const ensaiar = (para: Fase) => abrirCena(FASES[Math.max(0, FASES.indexOf(para) - 1)]!, para, PRELUDIO, { modo: 'ensaio', aoVivo: false });

// ---------- a tela, que só baixa quando a hora chega perto ----------
type Modulo = typeof import('./Virada');
let modulo: Modulo | null = null;
let pedido: Promise<Modulo> | null = null;
export const telaPronta = () => modulo;
export const buscarTela = () => (pedido ??= import('./Virada').then((m) => (modulo = m), (erro: unknown) => {
  pedido = null;
  throw erro;
}));

/** Um ato que falhou não tenta de novo nesta visita: dali em diante, a frase simples. */
let quebrou = false;
export const viradaQuebrou = () => quebrou;
export function anotarQuebra(erro: unknown) {
  quebrou = true;
  console.error('A virada falhou; segue a frase simples.', erro);
}
