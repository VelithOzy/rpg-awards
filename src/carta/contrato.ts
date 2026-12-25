import type { ReactNode } from 'react';
import type { Arcano, Escolha } from '@/nucleo/tipos';

export type ArcanoDaCarta = Pick<Arcano, 'id' | 'numero' | 'romano' | 'nome' | 'titulo' | 'tintas'>;

export interface CartaProps {
  arcano: ArcanoDaCarta;
  /**
   * Sem isto, é a carta do arcano: gravura, número, nome.
   * Com isto, é a carta de um indicado, impressa nas tintas do arcano.
   * `imagem` é data URI; sem imagem, a carta usa um detalhe da gravura do arcano e o nome grande.
   */
  indicado?: { nome: string; origem?: string; imagem?: string | null };
  /** No lugar da imagem do indicado: o quadro vivo do editor de recorte. `cores` mantém as dele. */
  quadro?: { tela: React.ReactNode; cores: boolean };
  /** Largura CSS. A altura sai da proporção 7:12. Ex.: 'clamp(9rem, 22vw, 16rem)'. */
  largura?: string;
  /** Mostra o verso. A troca anima a virada. */
  virada?: boolean;
  /** O que está escrito no verso, por cima dos dragões. Pode ter botões: não combine com `aoTocar`. */
  verso?: ReactNode;
  /** Inclina e brilha com ponteiro, foco e giroscópio. */
  interativa?: boolean;
  /** Lacre de cera impresso na carta: ouro com "1ª", prata com "2ª". `true` é o lacre vermelho, sem número. */
  selada?: boolean | Escolha;
  /** Escolhida e ainda sem lacre: o lugar da cera, vazio, com "1ª" ou "2ª". `selada` manda mais. */
  marcada?: Escolha;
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
  /** Vai ganhar `aoTocar` daqui a pouco: já nasce botão, desligado, para não ser remontada quando ganhar. */
  espera?: boolean;
  /** Nome para leitor de tela. Padrão montado com arcano e indicado. */
  rotulo?: string;
  /** De enfeite: não vira nem inclina. Vai no papel da tela, sem as camadas 3D que uma carta solta pede. */
  plana?: boolean;
  className?: string;
  style?: React.CSSProperties;

  // Acréscimos do módulo da carta. Todos opcionais.
  /** A virada pousou. Recebe o lado que ficou para cima. */
  aoVirar?: (lado: 'frente' | 'verso') => void;
  /** Toca 'virar' na virada. Padrão true; o leque desliga para reger a mão inteira como uma frase. */
  comSom?: boolean;
  /** Só com `aoTocar`: estado do botão para leitor de tela. */
  selecionada?: boolean;
  /** Só com `aoTocar`: para navegação por setas em grupo. */
  tabIndex?: number;
  ref?: React.Ref<HTMLElement>;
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
  /** Completou. Pode ser assíncrono; o botão mostra `rotuloGravando` até a resposta. */
  aoSelar: () => void | Promise<void>;
  /** Texto depois de um toque curto, que abre a confirmação sem segurar. */
  rotuloConfirmar?: string;
  /** Texto enquanto `aoSelar` não responde. Padrão "Gravando". */
  rotuloGravando?: string;
  /** Texto depois de selar, por um instante. Padrão "Selado". */
  rotuloSelado?: string;
  /** Texto quando `aoSelar` falha. Padrão "Não gravou. Segure de novo". */
  rotuloFalhou?: string;
  /** Que ceras o sinete derrete. Sem isto, a vermelha. */
  lacres?: Escolha[];
  /** 'linha' (padrão): lacre ao lado do texto. 'selo': lacre grande em cima do texto. */
  forma?: 'linha' | 'selo';
  className?: string;
}

/** Id da carta em cada escolha. */
export type CartasPorEscolha = Partial<Record<Escolha, string>>;

/** Uma carta de indicado no leque. `imagem` é data URI. */
export interface CartaDoLeque {
  id: string;
  nome: string;
  origem?: string;
  imagem?: string | null;
}

/**
 * Votação: `selecionada` + `aoSelecionar` + `seladas` ou `marcadas`.
 * Cerimônia: `interativo={false}`, `aoRevelar` e `aoTerminar` para sincronizar a cena;
 * depois, `vencedoras` recolhe as outras.
 * O componente ocupa toda a largura e altura do elemento que o contém: dê altura ao pai
 * (ou use `altura`). Para repetir a distribuição, troque a `key`.
 */
export interface LequeDeCartasProps {
  arcano: ArcanoDaCarta;
  cartas: CartaDoLeque[];
  /**
   * 'auto' (padrão) escolhe pelo espaço: fileira se todas cabem, leque sobreposto se não,
   * e carrossel com arrastar lateral em telas estreitas.
   */
  forma?: 'auto' | 'fileira' | 'leque' | 'carrossel';
  /** Altura CSS do palco. Padrão '100%'. */
  altura?: string;
  /** Teto da largura de cada carta, em px. Padrão 300. */
  larguraMaxima?: number;
  /** Cartas saem de um maço. Padrão true. Com false, já nascem no lugar. */
  distribuir?: boolean;
  /**
   * 'sequencia' (padrão): vira uma a uma depois de distribuir.
   * true/false: todas abertas ou todas fechadas. Número: abre as primeiras N (o palco comanda).
   */
  reveladas?: 'sequencia' | boolean | number;
  /** Milissegundos entre uma virada e outra em 'sequencia'. Padrão 420. Com `interativo`, a sequência inteira cabe em 1,5 s. */
  intervalo?: number;
  /** Id da carta em destaque. Controlado pela tela. */
  selecionada?: string | null;
  /** Toque, setas ou fim do arrasto. */
  aoSelecionar?: (id: string) => void;
  /** Toque ou Enter na carta que já está selecionada. */
  aoAbrir?: (id: string) => void;
  /** Cartas com o lacre de 1ª e de 2ª (o meu voto). */
  seladas?: CartasPorEscolha;
  /** Escolhidas que ainda não têm lacre. */
  marcadas?: CartasPorEscolha;
  /** Vencedoras ficam em ouro e as outras recuam. */
  vencedoras?: string[];
  /**
   * Aceita ponteiro e teclado. Padrão true. Com false em tela estreita, a revelação traz cada
   * carta ao centro e termina com todas em leque: use `intervalo` de 1100 ou mais para dar tempo de ler.
   */
  interativo?: boolean;
  /** Toca 'distribuir' e 'virar' como uma frase só, que a última carta resolve. Padrão true. */
  comSom?: boolean;
  /** Todas saíram do maço. */
  aoDistribuir?: () => void;
  /** Uma carta terminou de abrir. */
  aoRevelar?: (id: string, indice: number) => void;
  /** O leque está pronto para uso: na primeira carta aberta se `interativo`, senão na última. */
  aoTerminar?: () => void;
  /** Nome do grupo para leitor de tela. */
  rotulo?: string;
  className?: string;
}

export interface EmbaralharMacoProps {
  /** Largura CSS de cada carta. Padrão 'clamp(8rem, 24vw, 13rem)'. */
  largura?: string;
  /** Embaralha enquanto for true. Ao virar false, termina o corte e arruma o maço. */
  ativo?: boolean;
  /** Para sozinho depois de tantos cortes. Sem isto, segue enquanto `ativo`. */
  cortes?: number;
  /** Cartas visíveis no maço (6 a 14). Padrão 10. */
  quantidade?: number;
  comSom?: boolean;
  /** O maço ficou arrumado. */
  aoTerminar?: () => void;
  rotulo?: string;
  className?: string;
}
