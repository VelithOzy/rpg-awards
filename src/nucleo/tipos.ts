/** Contratos do domínio. Mudou aqui, mudou para todo mundo. */

export type Fase = 'vespera' | 'indicacoes' | 'montagem' | 'votacao' | 'apuracao' | 'cerimonia' | 'encerrado';
export type Hora = 'vespera' | 'crepusculo' | 'noite' | 'meianoite' | 'lobo' | 'aurora' | 'dia';

export const FASES: Fase[] = ['vespera', 'indicacoes', 'montagem', 'votacao', 'apuracao', 'cerimonia', 'encerrado'];

export const HORA_DA_FASE: Record<Fase, Hora> = {
  vespera: 'vespera',
  indicacoes: 'crepusculo',
  montagem: 'noite',
  votacao: 'meianoite',
  apuracao: 'lobo',
  cerimonia: 'aurora',
  encerrado: 'dia',
};

export const NOME_DA_HORA: Record<Hora, string> = {
  vespera: 'Fim de tarde', crepusculo: 'Crepúsculo', noite: 'Noite', meianoite: 'Meia-noite', lobo: 'Hora do lobo', aurora: 'Aurora', dia: 'Dia',
};
export const NOME_DA_FASE: Record<Fase, string> = {
  vespera: 'Véspera',
  indicacoes: 'Crepúsculo: indicações',
  montagem: 'Noite: montagem',
  votacao: 'Meia-noite: votação',
  apuracao: 'Hora do lobo: apuração',
  cerimonia: 'Aurora: cerimônia',
  encerrado: 'Dia: vencedores',
};

export type Marco = 'indicacoesAbrem' | 'indicacoesFecham' | 'votacaoAbre' | 'votacaoFecha' | 'cerimoniaAbre' | 'cerimoniaFecha';
/** Instantes em ms (epoch). A fase sai daqui (ver agenda.ts). */
export type Agenda = Partial<Record<Marco, number>>;

export interface Config {
  titulo: string;
  /** Calculada da agenda; não existe no banco. */
  fase: Fase;
  agenda?: Agenda;
  /** Teto por pessoa em cada categoria. 0 é sem limite (padrão): o período dura semanas. */
  maxIndicacoes: number;
  /** Mostrar a contagem de votos na revelação. */
  mostrarPlacar?: boolean;
}

/** O que a categoria premia. Define os campos do formulário e a busca no Elenco. */
export type Alvo =
  | 'personagem' | 'npc'
  /** Alguém da história, tanto faz se é de jogador ou do mestre. */
  | 'figura'
  | 'dupla' | 'jogador' | 'campanha' | 'grupo' | 'momento';

export interface Tintas {
  /** Cor clara da gravura (o branco do papel). */
  papel: string;
  /** Cor escura da gravura (o preto da tinta). */
  tinta: string;
  /** Metal da moldura. */
  realce: string;
}

export interface Arcano {
  id: string;
  /** Número da carta no baralho. Só para a carta; ordem e estrela são `lugar`. */
  numero: number;
  /** Posição, da mais boba à mais séria. É também a estrela do dragão, da cauda ao olho. */
  lugar: number;
  romano: string;
  /** Nome no tarô: "O Louco". */
  nome: string;
  /** Categoria do prêmio: "Maior desastre". */
  titulo: string;
  /** A piada que acompanha o título: "Prêmio Titanic.". Vazio não aparece. */
  subtitulo?: string;
  /** Pergunta na votação. */
  pergunta: string;
  /** Convite na pré-indicação. */
  convite: string;
  alvo: Alvo;
  tintas: Tintas;
  ativo: boolean;
}

/** O que o mestre pode sobrescrever em `arcanos/{id}`. */
export type SobrescritaArcano = Partial<Pick<Arcano, 'titulo' | 'subtitulo' | 'pergunta' | 'convite' | 'alvo' | 'ativo'>>;

export type TipoElenco = 'campanha' | 'grupo' | 'personagem' | 'npc' | 'jogador';

export interface ItemElenco {
  id: string;
  tipo: TipoElenco;
  nome: string;
  /** Texto curto: classe, papel, sistema. */
  detalhe?: string;
  campanhaId?: string;
  /** Para personagem: quem joga. */
  jogador?: string;
  midiaId?: string;
  /** Nasceu de uma indicação. Some quando o mestre guarda o item. */
  daMesa?: true;
}

/** Uma cena que alguém indicou, como a mesa a vê. */
export interface CenaDaMesa { id: string; texto: string; campanhaId: string }

export interface Jogador {
  id: string;
  nome: string;
  /** Título, com ou sem o nome dentro: "Duquesa Lígia da Casa Moreno", "Lorde da Casa do Lago". Para anunciar, use `anunciar`. */
  nobreza?: string;
  /** Índice do sigilo desenhado (0 a 11). */
  sigilo: number;
  criadoEm: number;
}

export interface Convite {
  codigo: string;
  jogadorId: string;
}

export interface Indicacao {
  id: string;
  arcanoId: string;
  jogadorId: string;
  texto: string;
  quem?: string;
  campanhaId?: string;
  motivo?: string;
  elencoIds?: Record<string, true>;
  /** Quando foi anotada. Não muda ao editar. */
  em: number;
  /** Última edição, se houve. */
  editadaEm?: number;
}
export type NovaIndicacao = Pick<Indicacao, 'texto' | 'quem' | 'campanhaId' | 'motivo' | 'elencoIds'>;

export interface Indicado {
  id: string;
  arcanoId: string;
  nome: string;
  /** Uma ou duas frases: por que está aqui. */
  detalhe?: string;
  /** Quem ou de qual campanha. */
  origem?: string;
  midiaId?: string;
  ordem: number;
}

/** Cada pessoa dá duas escolhas por categoria. */
export const PONTOS = { primeira: 1, segunda: 0.5 } as const;
export type Escolha = keyof typeof PONTOS;

export interface Voto {
  arcanoId: string;
  /** Id do indicado que leva 1 ponto. */
  primeira: string;
  /** Id do que leva meio ponto, sempre outro. Só falta com um indicado na categoria, ou se o mestre apagou a carta. */
  segunda?: string;
  em: number;
}

export type Cena =
  | { tipo: 'antessala' }
  | { tipo: 'abertura' }
  | { tipo: 'arcano'; arcanoId: string }
  | { tipo: 'indicados'; arcanoId: string }
  | { tipo: 'suspense'; arcanoId: string }
  | { tipo: 'revelacao'; arcanoId: string }
  | { tipo: 'intervalo'; mensagem?: string }
  | { tipo: 'final' };
export type TipoCena = Cena['tipo'];

export interface Palco {
  cena: Cena;
  /** Sobe a cada comando; repetir a mesma cena reinicia a animação. */
  seq: number;
  /** Hora do servidor em que a cena começou. */
  desde: number;
}

export interface Revelado {
  arcanoId: string;
  /** Mais de um em caso de empate assumido. Objeto, não vetor. */
  vencedores: Record<string, true>;
  /** Só se `config.mostrarPlacar`. indicadoId para pontos, em passos de meio. */
  placar?: Record<string, number>;
  /** Vai junto do placar: quantas primeiras escolhas cada um teve. O resto dos pontos veio de segundas. */
  primeiras?: Record<string, number>;
  em: number;
}

export type TipoReacao = 'faisca' | 'coracao' | 'caveira' | 'dado' | 'aplauso';
export interface Reacao {
  jogadorId: string;
  tipo: TipoReacao;
  /** Quantas vezes tocou desde o último envio (1 a 20). */
  n: number;
  em: number;
}

/** Resultado do Oráculo, igual nos três caminhos. */
export interface GrupoOraculo {
  id: string;
  nome: string;
  detalhe?: string;
  origem?: string;
  /** Ids de Indicacao. */
  membros: string[];
  confianca: 'alta' | 'media' | 'baixa';
  /** Por que juntou, ou o que ficou em dúvida. */
  nota?: string;
}
export interface LeituraArcano {
  arcanoId: string;
  grupos: GrupoOraculo[];
  /** Ids que ninguém agrupou, ou que vieram repetidos. */
  aConferir: string[];
}
export interface LeituraOraculo {
  id: string;
  fonte: 'local' | 'claude' | 'colado';
  modelo?: string;
  em: number;
  resumo?: string;
  arcanos: Record<string, LeituraArcano>;
}
