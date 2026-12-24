import type { Ambiente } from '../contrato';
import type { Tema } from './motivo';
import type { Acorde, Modo } from './teoria';

export type NomeInst =
  | 'feltro' | 'harpa' | 'alaude' // pinçados e piano com feltro
  | 'vidro' | 'celesta' | 'sino' // sinos
  | 'veu' | 'cordas' | 'coro' | 'armonica' | 'bordao' // sustentados em grupo
  | 'violoncelo' | 'sopro' | 'metal' // solistas
  | 'timpano' | 'pulso'
  | 'caixinha' | 'harmonico' | 'sininho' | 'lira'; // as estrelas do mapa

type Faixa = readonly [number, number];

/** Uma função dentro da textura. As seções ligam cada uma com um nível. */
export type Camada =
  /** Acorde sustentado com condução de vozes. */
  | { tipo: 'colchao'; inst: NomeInst; vozes: number; faixa: Faixa; vel: number }
  /** Fundamental (ou inversão) do acorde. `toques` em batidas; sem isso, segura o acorde inteiro. */
  | { tipo: 'baixo'; inst: NomeInst; alvo: number; vel: number; toques?: readonly number[] }
  /** Figuras em índices sobre as notas do acorde; -1 é pausa. */
  | { tipo: 'arpejo'; inst: NomeInst; faixa: Faixa; passo: number; figuras: readonly (readonly number[])[]; vel: number; chance: number }
  /** Nota rara e aguda do acorde. */
  | { tipo: 'brilho'; inst: NomeInst; faixa: Faixa; chance: number; vel: number }
  /** Ritmo fixo sobre a tônica (semitons a partir dela). */
  | { tipo: 'golpes'; inst: NomeInst; semitons: number; padrao: readonly (readonly [batida: number, vel: number])[]; vel: number }
  /** Notas que entram uma a uma e ficam até o fim da seção: a dissonância cresce. */
  | { tipo: 'acumulo'; inst: NomeInst; semitons: readonly number[]; vel: number };

export interface Voz {
  inst: NomeInst;
  /** Região confortável: a âncora da frase nasce perto do meio. */
  faixa: Faixa;
  vel: number;
}

export interface Frase {
  /** Compasso da seção em que começa. */
  c: number;
  tema: number | 'premio' | 'completo';
  /** Índice em `vozes`. As vozes giram a cada passagem, salvo `fixa`. */
  voz?: number;
  fixa?: boolean;
  /** Oitavas somadas à tônica, só para o motivo do prêmio. */
  oitava?: number;
  nivel?: number;
}

export interface Secao {
  prog: string;
  /** Dinâmica do começo ao fim da seção. */
  din: readonly [number, number];
  com: Readonly<Record<string, number>>;
  frases?: readonly Frase[];
}

export interface Canal {
  ganho: number;
  /** Quanto vai para a reverberação e para o eco. */
  sala: number;
  eco?: number;
  lado?: number;
  /** Filtro lento: [corte mínimo, corte máximo, período em segundos]. */
  filtro?: readonly [number, number, number];
  /** Tremolo de arco: [frequência, profundidade]. */
  tremolo?: readonly [number, number];
}

export interface Partitura {
  ambiente: Ambiente;
  tonica: number;
  modo: Modo;
  bpm: number;
  /** Batidas por compasso. */
  batidas: number;
  progressoes: Readonly<Record<string, readonly Acorde[]>>;
  temas: readonly Tema[];
  /** Estica o motivo do prêmio em andamentos rápidos. */
  ritmoPremio?: number;
  vozes: readonly Voz[];
  camadas: Readonly<Record<string, Camada>>;
  /** Só na primeira vez. */
  introducao?: readonly Secao[];
  forma: readonly Secao[];
  orquestra: Readonly<Partial<Record<NomeInst, Canal>>>;
  /** Vento contínuo: nível, e corte mínimo e máximo do sopro. */
  vento?: readonly [number, number, number];
  /** Acerto de volume para as horas soarem com o mesmo peso. */
  nivel: number;
}

export interface Evento {
  /** Batida dentro do compasso, já com a imprecisão humana. */
  batida: number;
  nota: number;
  /** Em batidas. */
  dur: number;
  vel: number;
  inst: NomeInst;
  lado: number;
}

export interface Compasso {
  eventos: Evento[];
  batidas: number;
  segundos: number;
  /** Segundos por batida neste compasso. */
  batida: number;
  acorde: Acorde;
  secao: number;
}
