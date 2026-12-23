/**
 * Lista leve para o seletor da demonstração. Fica fora de `demo.ts` para que
 * o Portal possa usá-la sem carregar a semente inteira.
 */
export interface JogadorDemo {
  jogadorId: string;
  nome: string;
  /** Também serve em `#/c/{codigo}`. */
  codigo: string;
}

export const JOGADORES_DEMO: JogadorDemo[] = [
  { jogadorId: 'ligia', nome: 'Lígia Moreno', codigo: 'LIGIA2027' },
  { jogadorId: 'bia', nome: 'Bia Valadares', codigo: 'BIA2027' },
  { jogadorId: 'caju', nome: 'Caju', codigo: 'CAJU2027' },
  { jogadorId: 'dudu', nome: 'Dudu Pacheco', codigo: 'DUDU2027' },
  { jogadorId: 'iris', nome: 'Íris Távora', codigo: 'IRIS2027' },
  { jogadorId: 'nando', nome: 'Nando Serrat', codigo: 'NANDO2027' },
  { jogadorId: 'tomas', nome: 'Tomás Quintela', codigo: 'TOMAS2027' },
];

/** O "eu" padrão: já votou em 8 das 22 categorias. A identidade é `demo-ligia`. */
export const EU_DEMO = 'ligia';
export const MESTRE_DEMO = 'demo-mestre';
/** uid da sessão semeada para cada jogador. */
export const uidDemo = (jogadorId: string) => `demo-${jogadorId}`;
