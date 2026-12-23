import './nomes.css';
import type { ReactNode } from 'react';

/** Para uma linha só. Os nomes trazem vírgula e "e" dentro deles, então quem separa é o ponto e vírgula. */
export const juntar = (nomes: string[]) => nomes.join('; ');

/** Quem venceu, um por linha. No empate, um sinal de igual entre eles. */
export function Nomes({ nomes, children = (n) => n }: { nomes: string[]; children?: (nome: string, i: number) => ReactNode }) {
  return <>{nomes.map((n, i) => <span key={i} className="nome-vencedor">{children(n, i)}</span>)}</>;
}
