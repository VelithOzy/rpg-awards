import type { Composicao } from './compor';

/**
 * O título é o cenário: "RPG" de um lado da carta, o resto do outro. No celular, em cima.
 * O index.html pinta a mesma marcação antes de qualquer script; mude nos dois lugares.
 */
export function Titulo({ titulo, partes: { primeira, linhas, solta } }: { titulo: string; partes: Composicao }) {
  return (
    <>
      <h1 className="so-leitor">{titulo}</h1>
      <div className="portal-titulo" data-solta={solta || undefined} aria-hidden="true">
        <span className="portal-t1">{primeira}</span>
        <span className="portal-t2">{linhas.map((l, i) => <span key={i}>{l} </span>)}</span>
      </div>
    </>
  );
}
