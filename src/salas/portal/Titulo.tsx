/**
 * O título é o cenário: "RPG" de um lado da carta, o resto do outro. No celular, em cima.
 * O index.html pinta a mesma marcação antes de qualquer script; mude nos dois lugares.
 */
export function Titulo({ titulo }: { titulo: string }) {
  const [primeira = '', ...resto] = titulo.split(' ');
  const ultima = resto.length > 1 ? resto.pop() : '';
  return (
    <>
      <h1 className="so-leitor">{titulo}</h1>
      <div className="portal-titulo" aria-hidden="true">
        <span className="portal-t1">{primeira}</span>
        <span className="portal-t2"><span>{resto.join(' ')}</span> {ultima && <span>{ultima}</span>}</span>
      </div>
    </>
  );
}
