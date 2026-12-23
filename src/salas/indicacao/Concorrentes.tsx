import { Carta } from '@/carta';
import { useElenco, useMidia } from '@/nucleo/dados';
import { DEFINIDOS, type Definido } from '@/nucleo/regras';
import type { Arcano, ItemElenco } from '@/nucleo/tipos';

/** A categoria que ninguém indica: as campanhas ou os grupos do ano, já em disputa. O Elenco é público; os indicados, não. */
export function Concorrentes({ arcano }: { arcano: Arcano & { alvo: Definido } }) {
  const elenco = useElenco();
  const quem = elenco.filter((e) => e.tipo === arcano.alvo);
  const { os, eles } = DEFINIDOS[arcano.alvo];
  if (!quem.length) return <p className="sussurro-nota">O mestre ainda está cadastrando {os}. {eles} aparecem aqui na hora.</p>;
  return (
    <ul className="sussurro-concorrentes" aria-label={`Na disputa, ${os}`}>
      {quem.map((c) => <Concorrente key={c.id} arcano={arcano} item={c} origem={elenco.find((e) => e.id === c.campanhaId)?.nome} />)}
    </ul>
  );
}

function Concorrente({ arcano, item: { nome, detalhe, midiaId }, origem }: { arcano: Arcano; item: ItemElenco; origem?: string }) {
  const imagem = useMidia(midiaId);
  return (
    <li>
      <Carta arcano={arcano} indicado={{ nome, imagem }} largura="100%" sizes="190px" interativa />
      {origem && <p className="sussurro-origem">{origem}</p>}
      {detalhe && <p>{detalhe}</p>}
    </li>
  );
}
