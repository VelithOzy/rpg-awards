import type { Hora } from '@/nucleo/tipos';
import type { Roteiro } from '@/virada/roteiro';
import type { Harmonia } from './motor/cena';

export type { Harmonia } from './motor/cena';

/** Ambientes contínuos. Os da noite seguem a hora; os da cerimônia são comandados. */
export type Ambiente = Hora | 'suspense' | 'triunfo' | 'silencio';

export type Efeito =
  | 'toque' // botão, estrela sob o dedo
  | 'passar' // foco ou ponteiro sobre carta ou estrela; bem baixo, afinado com a música
  | 'virar' // carta virando; com `frase`, a mão inteira vira melodia e a última resolve
  | 'distribuir' // carta deslizando do maço e parando no feltro
  | 'pousar' // carta que cai de chapa num lugar marcado
  | 'embaralhar'
  | 'sussurro' // indicação enviada
  | 'segurar' // começo da pressão no lacre; termina em `selar` ou `soltar`
  | 'soltar'
  | 'selar' // lacre de cera
  | 'acender' // estrela acesa
  | 'viagem' // voo de câmera; diga em `dura` quando ela pousa, que a nota pousa junto
  | 'erro'
  | 'chegada' // alguém entrou na antessala
  | 'gongo' // nova categoria na cerimônia
  | 'batida' // coração no suspense
  | 'conta' // uma escolha cai na barra do placar; com `frase`, a tensão sobe até a última
  | 'revelacao' // impacto da revelação
  | 'fanfarra' // depois da revelação
  | 'faisca'; // reação de alguém

export interface OpcoesEfeito {
  /** 0 a 1. */
  volume?: number;
  /** Grau da escala atual (0, 1, 2...). Estrelas e cartas em sequência viram melodia. */
  grau?: number;
  /** -1 esquerda, 1 direita. */
  lado?: number;
  /** O lugar deste som numa sequência de cartas ou de estrelas. Com ele, `grau` não conta. */
  frase?: LugarNaFrase;
  /** Só em `viagem`: segundos até a câmera pousar. */
  dura?: number;
}
export interface LugarNaFrase {
  /** Qual, a partir de 0. */
  i: number;
  /** Quantas ao todo: a última é a que resolve. */
  n: number;
  /** O id da categoria. A mesma, aberta de novo, soa parente. */
  semente?: string;
  /** Segundos entre uma e outra. Se forem poucos, só algumas ganham nota. */
  passo?: number;
  /**
   * Na cerimônia: a vez da categoria, um inteiro. Todos assistem juntos, então nada é sorteado no aparelho,
   * e a mão sai mais grave e sem pressa. Vezes vizinhas nunca dão no mesmo gesto.
   */
  palco?: number;
}

/**
 * As estrelas do mapa são um instrumento afinado no acorde que está tocando.
 * passar: o ponteiro chegou, e a nota dura enquanto ele ficar. sair: foi embora. tocar: clique, um acorde inteiro.
 * corda: o ponteiro cruzou uma linha do dragão e dedilhou. segredo: o dragão responde a quem achou o motivo dele.
 */
export type GestoDeEstrela = 'passar' | 'sair' | 'tocar' | 'corda' | 'segredo';
export interface OpcoesEstrela {
  /** 0 a 1: da mais grave à mais aguda. Na estrela, o quanto ela está alta no céu; na corda, quanto mais curta. */
  altura: number;
  /** -1 esquerda, 1 direita. */
  lado?: number;
  /** 0 a 1: a velocidade do gesto. */
  forca?: number;
}

export interface Som {
  /** Liga no primeiro gesto da pessoa. Seguro chamar sempre. */
  iniciar(): Promise<void>;
  /** Passa de um ambiente a outro com fusão longa. */
  ambiente(qual: Ambiente): void;
  tocar(qual: Efeito, opcoes?: OpcoesEfeito): void;
  estrela(gesto: GestoDeEstrela, opcoes: OpcoesEstrela): void;
  /** O acorde de agora, ou nulo se não há música. */
  harmonia(): Harmonia | null;
  /** Avisa a cada acorde novo, no instante em que ele soa. Devolve como parar de ouvir. */
  aoMudarAcorde(o: (h: Harmonia) => void): () => void;
  /**
   * Compõe e grava a música da virada fora da tela, uns segundos antes. Resolve quando ela está pronta,
   * ou logo, se o som estiver desligado. Repetir com o mesmo roteiro não refaz.
   */
  prepararVirada(r: Roteiro): Promise<void>;
  /**
   * Toca a virada com o segundo 0 da peça em `zero`, no relógio de `performance.now()`. Se `zero` já passou, entra no meio.
   * Enquanto ela toca, a música da casa se cala; a da hora nova entra em `r.musica`. Devolve como interromper com elegância.
   */
  virada(r: Roteiro, zero: number): () => void;
  volume: { geral: number; musica: number; efeitos: number };
  definirVolume(parte: Partial<Som['volume']>): void;
  mudo: boolean;
  definirMudo(m: boolean): void;
  /** Avisa mudanças de mudo, volume e se já está tocando. */
  assinar(o: () => void): () => void;
  readonly ativo: boolean;
}
