import type { Arcano } from '@/nucleo/tipos';

export interface CartaProps {
  arcano: Pick<Arcano, 'id' | 'numero' | 'romano' | 'nome' | 'titulo' | 'tintas'>;
  /**
   * Sem isto, é a carta do arcano: gravura, número, nome.
   * Com isto, é a carta de um indicado, impressa nas tintas do arcano.
   * `imagem` é data URI; sem imagem, a carta usa um detalhe da gravura do arcano e o nome grande.
   */
  indicado?: { nome: string; origem?: string; imagem?: string | null };
  /** Largura CSS. A altura sai da proporção 7:12. Ex.: 'clamp(9rem, 22vw, 16rem)'. */
  largura?: string;
  /** Mostra o verso. A troca anima a virada. */
  virada?: boolean;
  /** Inclina e brilha com ponteiro, foco e giroscópio. */
  interativa?: boolean;
  /** Lacre de cera impresso na carta. */
  selada?: boolean;
  /** Sem cor, atrás das outras. */
  apagada?: boolean;
  /** Folha de ouro viva: só para vencedoras. */
  vencedora?: boolean;
  /** Carrega a imagem já, sem esperar a rolagem. */
  prioridade?: boolean;
  /** `sizes` do srcset. Padrão coerente com `largura`. */
  sizes?: string;
  /** Vira botão quando existe. */
  aoTocar?: () => void;
  /** Nome para leitor de tela. Padrão montado com arcano e indicado. */
  rotulo?: string;
  className?: string;
  style?: React.CSSProperties;
}

export interface SegurarParaSelarProps {
  /** Texto do botão: "Segurar para selar". */
  rotulo: string;
  /** Texto enquanto segura. */
  rotuloSegurando?: string;
  /** Tempo de pressão em ms. Padrão 1100. Teclado (Enter/Espaço) também segura. */
  duracao?: number;
  desabilitado?: boolean;
  /** 0 a 1 enquanto segura, para a tela reagir junto. */
  aoProgredir?: (p: number) => void;
  /** Completou. Pode ser assíncrono; o botão mostra que está gravando. */
  aoSelar: () => void | Promise<void>;
}
