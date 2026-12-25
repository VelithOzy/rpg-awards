import { motion } from 'motion/react';
import type { Indicacao, ItemElenco } from '@/nucleo/tipos';
import { BotaoIcone, Icone, useMovimentoReduzido } from '@/ui';
import { apagarComVolta } from './apagar';
import { dataCheia, haQuanto } from './quando';

/** Campanha e gente que o texto ainda não diz. */
export function apoioDe(i: Indicacao, elenco: ItemElenco[]): string {
  const campanha = elenco.find((x) => x.id === i.campanhaId)?.nome;
  const quem = i.quem && !i.texto.toLowerCase().includes(i.quem.toLowerCase()) ? i.quem : '';
  return [quem && `Com ${quem}`, campanha && campanha !== i.texto && campanha].filter(Boolean).join('. ');
}

export function Data({ i, agora }: { i: Indicacao; agora: number }) {
  return (
    <span className="bilhete-data">
      <time dateTime={new Date(i.em).toISOString()} title={dataCheia(i.em)}>{haQuanto(i.em, agora)}</time>
      {i.editadaEm && <span title={dataCheia(i.editadaEm)}>, editada {haQuanto(i.editadaEm, agora)}</span>}
    </span>
  );
}

interface Props {
  indicacao: Indicacao;
  elenco: ItemElenco[];
  agora: number;
  /** Acabou de pousar: a tinta corre da esquerda para a direita. */
  nova: boolean;
  aberta: boolean;
  /** Está aberta na folha da sala. */
  editando: boolean;
  aoEditar: () => void;
}

/** Uma indicação escrita no verso da carta. */
export function Bilhete({ indicacao: i, elenco, agora, nova, aberta, editando, aoEditar }: Props) {
  const reduzido = useMovimentoReduzido();
  const apoio = apoioDe(i, elenco);
  return (
    <motion.li data-id={i.id} className="bilhete" data-nova={nova || undefined} data-editando={editando || undefined}
      exit={{ opacity: 0, height: 0, transition: { duration: reduzido ? 0.1 : 0.26, ease: 'easeOut' } }}>
      <div className="bilhete-corpo">
        <p className="bilhete-texto" title={i.texto}>{i.texto}</p>
        {i.motivo && <p className="bilhete-motivo" title={i.motivo}>{i.motivo}</p>}
        <div className="bilhete-pe">
          <p className="bilhete-apoio">{editando ? 'Aberta na folha' : <>{apoio && <span title={apoio}>{apoio}</span>}<Data i={i} agora={agora} /></>}</p>
          {editando ? <Icone nome="editar" /> : aberta && (
            <div className="bilhete-acoes">
              <BotaoIcone icone="editar" rotulo="Editar" dica="nenhuma" title="Editar" aria-label={`Editar: ${i.texto}`} onClick={aoEditar} />
              <BotaoIcone icone="lixeira" rotulo="Apagar" dica="nenhuma" title="Apagar" aria-label={`Apagar: ${i.texto}`} onClick={() => apagarComVolta(i)} />
            </div>
          )}
        </div>
      </div>
    </motion.li>
  );
}
