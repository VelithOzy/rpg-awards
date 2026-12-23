import type { Hora } from '@/nucleo/tipos';

/** Ambientes contínuos. Os da noite seguem a hora; os da cerimônia são comandados. */
export type Ambiente = Hora | 'suspense' | 'triunfo' | 'silencio';

export type Efeito =
  | 'toque' // botão, estrela sob o dedo
  | 'passar' // foco ou ponteiro sobre carta ou estrela; bem baixo, afinado com a música
  | 'virar' // carta virando
  | 'distribuir' // carta caindo na mesa
  | 'embaralhar'
  | 'sussurro' // indicação enviada
  | 'segurar' // começo da pressão no lacre; termina em `selar` ou `soltar`
  | 'soltar'
  | 'selar' // lacre de cera
  | 'acender' // estrela acesa
  | 'viagem' // voo de câmera
  | 'erro'
  | 'chegada' // alguém entrou na antessala
  | 'gongo' // nova categoria na cerimônia
  | 'batida' // coração no suspense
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
}

export interface Som {
  /** Liga no primeiro gesto da pessoa. Seguro chamar sempre. */
  iniciar(): Promise<void>;
  /** Passa de um ambiente a outro com fusão longa. */
  ambiente(qual: Ambiente): void;
  tocar(qual: Efeito, opcoes?: OpcoesEfeito): void;
  volume: { geral: number; musica: number; efeitos: number };
  definirVolume(parte: Partial<Som['volume']>): void;
  mudo: boolean;
  definirMudo(m: boolean): void;
  /** Avisa mudanças de mudo, volume e se já está tocando. */
  assinar(o: () => void): () => void;
  readonly ativo: boolean;
}
