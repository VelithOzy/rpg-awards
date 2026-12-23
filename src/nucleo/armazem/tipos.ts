export type Cancelar = () => void;

export interface Identidade {
  uid: string;
  anonimo: boolean;
}

/**
 * Árvore de dados em tempo real. Caminhos absolutos com `/`.
 * Modela o Firebase Realtime Database: `null` apaga, não existem vetores,
 * objetos vazios somem.
 */
export interface Armazem {
  readonly modo: 'demo' | 'firebase';
  observar<T>(caminho: string, aoMudar: (valor: T | null) => void, aoFalhar?: (erro: Error) => void): Cancelar;
  ler<T>(caminho: string): Promise<T | null>;
  /** Grava vários caminhos de uma vez, tudo ou nada. */
  gravar(mudancas: Record<string, unknown>): Promise<void>;
  novoId(): string;
  /** Relógio do servidor, em ms. */
  agora(): number;
  /** Sentinela que vira a hora do servidor ao gravar. */
  carimbo(): unknown;
  /** Apaga o caminho quando esta aba cair. Cancelar desarma. */
  aoDesconectar(caminho: string): Promise<Cancelar>;
  observarConexao(aoMudar: (conectado: boolean) => void): Cancelar;

  observarIdentidade(aoMudar: (quem: Identidade | null) => void): Cancelar;
  entrarAnonimo(): Promise<Identidade>;
  /** Só o mestre usa. */
  entrarComGoogle(): Promise<Identidade>;
  sair(): Promise<void>;
}
