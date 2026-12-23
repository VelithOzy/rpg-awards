import { Carta } from '@/carta';
import { useElenco, useMidia } from '@/nucleo/dados';
import { campanhasDe } from '@/nucleo/regras';
import type { Arcano, ItemElenco } from '@/nucleo/tipos';

/** A categoria que ninguém indica: as campanhas do ano, já em disputa. O Elenco é público; os indicados, não. */
export function Campanhas({ arcano }: { arcano: Arcano }) {
  const campanhas = campanhasDe(useElenco());
  if (!campanhas.length) return <p className="sussurro-nota">O mestre ainda está cadastrando as campanhas. Elas aparecem aqui na hora.</p>;
  return (
    <ul className="sussurro-campanhas" aria-label="Campanhas na disputa">
      {campanhas.map((c) => <Campanha key={c.id} arcano={arcano} campanha={c} />)}
    </ul>
  );
}

function Campanha({ arcano, campanha: { nome, detalhe, midiaId } }: { arcano: Arcano; campanha: ItemElenco }) {
  const imagem = useMidia(midiaId);
  return (
    <li>
      <Carta arcano={arcano} indicado={{ nome, imagem }} largura="100%" sizes="190px" interativa />
      {detalhe && <p>{detalhe}</p>}
    </li>
  );
}
