import { useId } from 'react';

export interface CarregandoProps {
  /** Diâmetro. Padrão '3.5rem'. */
  tamanho?: string;
  /** Frase embaixo: "Abrindo as cartas". Também é lida em voz alta. */
  texto?: string;
  className?: string;
}

/** Eclipse em curso: a sombra atravessa a lua e volta. */
export function Carregando({ tamanho = '3.5rem', texto, className }: CarregandoProps) {
  const id = useId();
  return (
    <span className={['ui-carregando', className].filter(Boolean).join(' ')} role={texto ? 'status' : undefined}>
      <svg viewBox="0 0 48 48" width={tamanho} height={tamanho} aria-hidden="true">
        <defs><clipPath id={id}><circle cx="24" cy="24" r="13" /></clipPath></defs>
        <g className="ui-carregando-raios" stroke="currentColor" strokeWidth="1.800" strokeLinecap="round">
          {Array.from({ length: 12 }, (_, i) => <path key={i} d={i % 2 ? 'M24 6.500V4' : 'M24 6.500V1.500'} transform={`rotate(${i * 30} 24 24)`} />)}
        </g>
        <circle cx="24" cy="24" r="13" fill="currentColor" />
        <g clipPath={`url(#${id})`}><circle className="ui-carregando-sombra" cx="24" cy="24" r="13.500" fill="var(--ui-eclipse, var(--fundo))" /></g>
        <circle cx="24" cy="24" r="13" fill="none" stroke="currentColor" strokeWidth="1.400" />
      </svg>
      {texto && <span>{texto}</span>}
    </span>
  );
}
