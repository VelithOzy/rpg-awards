import type { CartaProps, SegurarParaSelarProps } from './contrato';

export type { CartaProps, SegurarParaSelarProps } from './contrato';

/** Provisório: o módulo da carta substitui. */
export function Carta({ arcano, indicado, largura = '12rem', virada, aoTocar, rotulo, className, style }: CartaProps) {
  const nome = rotulo ?? (indicado ? indicado.nome : `${arcano.nome}: ${arcano.titulo}`);
  const estilo = { width: largura, aspectRatio: '7 / 12', background: virada ? arcano.tintas.tinta : arcano.tintas.papel, color: virada ? arcano.tintas.papel : arcano.tintas.tinta, ...style };
  const miolo = virada ? null : <span>{indicado?.nome ?? arcano.nome}</span>;
  return aoTocar ? (
    <button type="button" aria-label={nome} onClick={aoTocar} className={className} style={estilo}>{miolo}</button>
  ) : (
    <div role="img" aria-label={nome} className={className} style={estilo}>{miolo}</div>
  );
}

export function SegurarParaSelar({ rotulo, aoSelar, desabilitado }: SegurarParaSelarProps) {
  return <button type="button" disabled={desabilitado} onClick={() => void aoSelar()}>{rotulo}</button>;
}
