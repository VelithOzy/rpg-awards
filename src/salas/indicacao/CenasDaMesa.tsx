import { useMemo, useRef } from 'react';
import { useCenas, useMinhasIndicacoes } from '@/nucleo/dados';
import { idDaCena } from '@/nucleo/nome';
import type { Arcano, ItemElenco } from '@/nucleo/tipos';
import { som } from '@/som';
import type { Escrita } from './modelo';

/** A escolha rápida das cenas: o que outros já indicaram aqui, sem dizer quem. Tocar preenche a folha; tocar de novo devolve o que estava escrito. */
export function CenasDaMesa({ arcano, escrita, aoMudar, elenco }: { arcano: Arcano; escrita: Escrita; aoMudar: (parte: Partial<Escrita>) => void; elenco: ItemElenco[] }) {
  const cenas = useCenas(arcano.id);
  const minhas = useMinhasIndicacoes().valor;
  const antes = useRef<Partial<Escrita>>({ texto: '', campanhaId: '', campanhaTocada: false });
  const lista = useMemo(() => {
    const ja = new Set(minhas.filter((i) => i.arcanoId === arcano.id).map((i) => idDaCena(i.texto, i.campanhaId)));
    return cenas.filter((c) => !ja.has(c.id));
  }, [cenas, minhas, arcano.id]);
  const atual = idDaCena(escrita.texto, escrita.campanhaId);
  const escolher = (c: (typeof cenas)[number]) => {
    som.tocar('toque');
    if (c.id === atual) return aoMudar(antes.current);
    if (!cenas.some((x) => x.id === atual)) antes.current = { texto: escrita.texto, campanhaId: escrita.campanhaId, campanhaTocada: escrita.campanhaTocada };
    aoMudar({ texto: c.texto, campanhaId: c.campanhaId, campanhaTocada: true });
  };
  return (
    <section className="cenas" aria-labelledby="cenas-titulo">
      <h3 id="cenas-titulo">Já indicadas aqui</h3>
      {lista.length ? (
        <ul tabIndex={-1}>
          {lista.map((c) => {
            const campanha = elenco.find((e) => e.id === c.campanhaId)?.nome;
            return (
              <li key={c.id}>
                <button type="button" aria-pressed={c.id === atual} onClick={() => escolher(c)}><span>{c.texto}</span>{campanha && <small>{campanha}</small>}</button>
              </li>
            );
          })}
        </ul>
      ) : <p>Nenhuma de outra pessoa ainda. Quando houver, é só tocar para escolher.</p>}
    </section>
  );
}
