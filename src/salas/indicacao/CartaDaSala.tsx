/*
 * As indicações moram no verso da carta da sala. Quem anota vê a carta virar e o nome aparecer à tinta;
 * nada na página cresce nem sai do lugar. Onde a carta é pequena demais para ler (celular, janela baixa),
 * o verso mostra só a conta, e um toque traz a carta grande para o meio da tela.
 */
import { AnimatePresence, motion } from 'motion/react';
import { type Ref, useEffect, useRef, useState } from 'react';
import { Carta } from '@/carta';
import type { Arcano, Indicacao, ItemElenco } from '@/nucleo/tipos';
import { som } from '@/som';
import { Folha, useMovimentoReduzido } from '@/ui';
import { Bilhete } from './Bilhete';
import { EstrelaDaSala } from './EstrelaDaSala';
import { useAgora } from './useAgora';
import { useMidiaCss } from './util';
import './verso.css';

/** Quanto a arte aparece antes de a carta virar sozinha para quem volta. */
const SAUDACAO = 1700;
/** Quanto a carta pequena fica de costas, com a conta nova. */
const CONTA = 2300;

export interface Escritas {
  lista: Indicacao[];
  elenco: ItemElenco[];
  aberta: boolean;
  /** A que acabou de pousar. */
  chegada: string | null;
  editandoId: string | null;
  aoEditar: (id: string) => void;
}

interface Props extends Escritas {
  arcano: Arcano;
  /** Muda a cada indicação que chega à estrela. */
  pulso: number;
  estrela: Ref<HTMLSpanElement>;
  acesas: number;
}

const suas = (n: number) => (n === 1 ? 'a sua indicação' : `as suas ${n} indicações`);

export function CartaDaSala({ arcano, pulso, estrela, acesas, ...escritas }: Props) {
  const { lista } = escritas;
  const n = lista.length;
  const legivel = useMidiaCss('(min-width: 60rem) and (min-aspect-ratio: 1/1) and (min-height: 40rem)');
  const reduzido = useMovimentoReduzido();
  const [deCostas, setDeCostas] = useState(false);
  const [palco, setPalco] = useState(false);
  const mexeu = useRef(false);

  // Chegou mais uma: a carta vira para mostrá-la. Já de costas, a linha nova entra ali mesmo.
  const visto = useRef(pulso);
  useEffect(() => {
    if (pulso === visto.current) return;
    visto.current = pulso;
    mexeu.current = true;
    setDeCostas(true);
  }, [pulso]);
  useEffect(() => {
    if (legivel || !deCostas) return;
    const t = setTimeout(() => setDeCostas(false), CONTA);
    return () => clearTimeout(t);
  }, [legivel, deCostas, pulso]);
  // Quem volta vê a arte um instante, e depois o que já deixou aqui.
  const tem = n > 0;
  useEffect(() => {
    if (!tem || !legivel || mexeu.current) return;
    const t = setTimeout(() => !mexeu.current && setDeCostas(true), SAUDACAO);
    return () => clearTimeout(t);
  }, [tem, legivel]);

  // Apagou a última: a carta grande sai, e não volta sozinha quando houver outra.
  if (palco && !tem) setPalco(false);
  const virada = deCostas && tem;
  const tocar = () => {
    if (!tem) return;
    mexeu.current = true;
    if (legivel) return setDeCostas(!virada);
    som.tocar('toque');
    setPalco(true);
  };
  const nascer = reduzido ? { initial: { opacity: 0 }, animate: { opacity: 1 } }
    : { initial: { opacity: 0, scale: 0.16, rotate: -14 }, animate: { opacity: 1, scale: 1, rotate: 0 }, transition: { type: 'spring' as const, stiffness: 150, damping: 17, opacity: { duration: 0.15 } } };
  return (
    <div className="sussurro-carta" data-virada={virada || undefined}>
      <motion.div className="sussurro-carta-corpo" data-toca={(tem && !(legivel && virada)) || undefined} {...nascer} onClick={legivel && virada ? undefined : tocar}>
        <Carta arcano={arcano} largura="var(--carta-sala)" sizes={legivel ? '400px' : '110px'} interativa={!virada} prioridade virada={virada}
          verso={legivel ? <NoVerso {...escritas} /> : <span className="verso-papel papel verso-conta"><b>{n}</b></span>} />
      </motion.div>
      <EstrelaDaSala ref={estrela} arcano={arcano} quantas={acesas} pulso={pulso} className="sussurro-estrela" />
      {tem && (
        <button type="button" className="sussurro-virar" onClick={tocar} aria-label={legivel ? undefined : `Ver ${suas(n)}`}>
          {legivel ? <><Virar />{virada ? 'Ver a arte' : `Ver ${suas(n)}`}</> : n === 1 ? '1 anotada' : `${n} anotadas`}
        </button>
      )}
      <Folha aberta={palco && tem && !legivel} aoFechar={() => setPalco(false)} titulo={arcano.titulo} posicao="palco">
        <Grande arcano={arcano} {...escritas} chegada={null} aoEditar={(id) => { setPalco(false); escritas.aoEditar(id); }} />
      </Folha>
    </div>
  );
}

/** Uma volta: o desenho do gesto, não uma seta de navegar. */
const Virar = () => <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M4 12a8 8 0 0 1 14-5.3L20 9M20 4v5h-5M20 12a8 8 0 0 1-14 5.3L4 15M4 20v-5h5" /></svg>;

/** A carta no meio da tela. Chega de frente e vira. */
function Grande({ arcano, ...escritas }: Escritas & { arcano: Arcano }) {
  const [virada, setVirada] = useState(false);
  useEffect(() => {
    const t = setTimeout(() => setVirada(true), 380);
    return () => clearTimeout(t);
  }, []);
  return (
    <div className="verso-grande">
      <div onClick={virada ? undefined : () => setVirada(true)}>
        <Carta arcano={arcano} largura="var(--carta-grande)" sizes="360px" prioridade virada={virada} verso={<NoVerso {...escritas} />} />
      </div>
      <button type="button" className="sussurro-virar" onClick={() => setVirada(!virada)}><Virar />{virada ? 'Ver a arte' : `Ver ${suas(escritas.lista.length)}`}</button>
    </div>
  );
}

function NoVerso({ lista, elenco, aberta, chegada, editandoId, aoEditar }: Escritas) {
  const agora = useAgora();
  const rolo = useRef<HTMLUListElement>(null);
  const primeira = lista.at(-1)?.id;
  useEffect(() => void rolo.current?.scrollTo?.({ top: 0 }), [primeira]);
  return (
    <div className="verso-papel papel">
      <h2>{lista.length > 1 ? `As suas ${lista.length} indicações` : 'A sua indicação'}</h2>
      <ul ref={rolo}>
        <AnimatePresence initial={false}>
          {[...lista].reverse().map((i) => (
            <Bilhete key={i.id} indicacao={i} elenco={elenco} agora={agora} aberta={aberta} nova={i.id === chegada} editando={i.id === editandoId} aoEditar={() => aoEditar(i.id)} />
          ))}
        </AnimatePresence>
      </ul>
    </div>
  );
}
