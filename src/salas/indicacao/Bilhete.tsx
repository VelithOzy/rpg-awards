import { motion } from 'motion/react';
import type { Arcano, Indicacao, ItemElenco } from '@/nucleo/tipos';
import { BotaoIcone, Icone, useMovimentoReduzido } from '@/ui';
import { apagarComVolta } from './apagar';
import { dataCheia, haQuanto } from './quando';
import { vestir } from './util';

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
  arcano: Arcano;
  elenco: ItemElenco[];
  agora: number;
  /** Acabou de ser anotada: desdobra ao chegar. */
  nova: boolean;
  aberta: boolean;
  /** Está aberta na folha da sala. */
  editando: boolean;
  aoEditar: () => void;
}

export function Bilhete({ indicacao: i, arcano, elenco, agora, nova, aberta, editando, aoEditar }: Props) {
  const reduzido = useMovimentoReduzido();
  const apoio = apoioDe(i, elenco);
  return (
    <motion.li data-id={i.id} layout={reduzido ? false : 'position'} className="bilhete papel recorte" data-editando={editando || undefined} style={{ ...vestir(arcano.tintas), transformPerspective: 700 }}
      initial={!nova ? false : reduzido ? { opacity: 0 } : { opacity: 0, scaleY: 0.3, rotateX: -55 }} animate={{ opacity: 1, scaleY: 1, rotateX: 0 }}
      exit={reduzido ? { opacity: 0, transition: { duration: 0.1 } } : { opacity: 0, x: 60, rotate: 5, transition: { duration: 0.22, ease: [0.5, 0, 0.9, 0.4] } }}
      transition={{ type: 'spring', stiffness: 260, damping: 22 }}>
      <div className="bilhete-corpo">
        <p className="bilhete-texto" title={i.texto}>{i.texto}</p>
        {i.motivo && <p className="bilhete-motivo" title={i.motivo}>{i.motivo}</p>}
        <p className="bilhete-apoio">{apoio && <span><Icone nome="campanha" tamanho="1rem" />{apoio}</span>}<Data i={i} agora={agora} /></p>
      </div>
      {aberta && !editando && (
        <div className="bilhete-acoes">
          <BotaoIcone icone="editar" rotulo="Editar" dica="esquerda" aria-label={`Editar: ${i.texto}`} onClick={aoEditar} />
          <BotaoIcone icone="lixeira" rotulo="Apagar" dica="esquerda" aria-label={`Apagar: ${i.texto}`} onClick={() => apagarComVolta(i)} />
        </div>
      )}
    </motion.li>
  );
}
