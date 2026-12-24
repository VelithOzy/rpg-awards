import './vigilia.css';
import { AnimatePresence, motion } from 'motion/react';
import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { create } from 'zustand';
import { ceu } from '@/ceu/contrato';
import { andamentoDaFase, porExtenso } from '@/nucleo/agenda';
import { useConfig } from '@/nucleo/dados';
import { HORA_DA_FASE, NOME_DA_HORA } from '@/nucleo/tipos';
import { som, useSom } from '@/som';
import { Contagem, Icone, useMovimentoReduzido, useTelaAcesa } from '@/ui';
import { useCena, useCoberta } from '@/virada/estado';
import { agora } from './prazo';
import type { Rota } from './rotas';
import { caminhoDoCeu, SEM_DATA, temContagemFinal, trocaDeFaixa, vigiliaEm } from './espera';

/** A espera de agora. Só muda quando a frase muda; os números batem dentro de `Contagem`. */
export function useVigilia() {
  const { agenda, fase, carregando } = useConfig();
  const [, rever] = useState(0);
  const v = carregando ? null : vigiliaEm(agenda, agora());
  useEffect(() => {
    if (!v) return;
    // setTimeout não aceita mais de 24 dias.
    const t = setTimeout(() => rever((n) => n + 1), Math.min(trocaDeFaixa(v.em - agora()) + 30, 86_400_000));
    return () => clearTimeout(t);
  });
  return { v, fase, agenda, carregando };
}

/** Faltando menos de uma hora, a data só atrapalha o relógio. */
const DE_PERTO = new Set<string>(['hora', 'minutos', 'minuto', 'instantes']);

/** Rótulo, relógio e frase. `linha` cabe num pé de sala. */
export function Vigilia({ forma = 'inteira', semFrase }: { forma?: 'inteira' | 'linha'; semFrase?: boolean }) {
  const { v, fase, agenda, carregando } = useVigilia();
  const reduzido = useMovimentoReduzido();
  if (carregando) return null;
  if (!v) return SEM_DATA[fase] && !semFrase && forma === 'inteira' ? <p className="vigilia-sem-data"><Icone nome="relogio" />{SEM_DATA[fase]}</p> : null;
  if (forma === 'linha') return <span className="vigilia-linha" data-faixa={v.faixa}><Icone nome="relogio" /><Contagem forma="linha" ate={v.em} agora={agora} rotulo={v.rotulo} /></span>;
  return (
    <div className="vigilia" data-faixa={v.faixa}>
      <Contagem ate={v.em} agora={agora} rotulo={v.rotulo} />
      {!DE_PERTO.has(v.faixa) && <time className="vigilia-data" dateTime={new Date(v.em).toISOString()}>{porExtenso(v.em)}</time>}
      <Travessia de={NOME_DA_HORA[HORA_DA_FASE[fase]]} para={NOME_DA_HORA[HORA_DA_FASE[v.depois]]} quanto={andamentoDaFase(agenda, agora())} />
      {!semFrase && v.frase && (
        <AnimatePresence mode="wait" initial={false}>
          <motion.p key={v.frase} className="vigilia-frase" initial={reduzido ? { opacity: 0 } : { opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} transition={{ duration: 0.6 }}>{v.frase}</motion.p>
        </AnimatePresence>
      )}
    </div>
  );
}

/** O astro atravessa de uma hora para a outra. */
function Travessia({ de, para, quanto }: { de: string; para: string; quanto: number }) {
  return (
    <div className="vigilia-travessia" aria-hidden="true">
      <span>{de}</span>
      <i style={{ '--quanto': quanto } as React.CSSProperties}><b /></i>
      <span>{para}</span>
    </div>
  );
}

// ------------------------------------------------------------ o relógio da casa

/** Segundos que faltam, só no último minuto. */
export const useFinal = create<{ faltam: number | null }>(() => ({ faltam: null }));
export const useUltimoMinuto = () => useFinal((s) => s.faltam !== null);

/** Montado uma vez: leva o céu aos poucos e conta o último minuto. Os dez segundos finais são da virada (Acontecimento). */
export function Vigia({ rota }: { rota: Rota }) {
  const { agenda, fase, carregando } = useConfig();
  useEffect(() => {
    if (carregando) return;
    let t: ReturnType<typeof setTimeout>;
    const bater = () => {
      clearTimeout(t);
      const hora = agora();
      const v = vigiliaEm(agenda, hora);
      ceu.ajustar({ caminho: caminhoDoCeu(agenda, hora) });
      const falta = v ? v.em - hora : Infinity;
      const perto = !!v && temContagemFinal(v.marco) && falta <= 60_000;
      useFinal.setState({ faltam: perto ? Math.ceil(falta / 1000) : null });
      if (v) t = setTimeout(bater, falta <= 60_000 ? (falta % 1000) + 15 : Math.min(20_000, falta - 60_000 + 15));
    };
    bater();
    const voltar = () => document.visibilityState === 'visible' && bater();
    document.addEventListener('visibilitychange', voltar);
    return () => {
      clearTimeout(t);
      document.removeEventListener('visibilitychange', voltar);
      useFinal.setState({ faltam: null });
    };
  }, [agenda, fase, carregando]);
  // O mestre trabalha e a cena manda no palco; no portal ninguém entrou ainda.
  const cabe = rota.sala !== 'mestre' && rota.sala !== 'portal' && rota.sala !== 'nenhuma';
  const [perto, coberta] = [useUltimoMinuto(), useCoberta()];
  useTelaAcesa(coberta || (perto && cabe));
  return cabe ? <><DezSegundos />{rota.sala !== 'cerimonia' && <ConviteDeSom />}</> : null;
}

/** A contagem de reserva: pequena para quem está no meio de algo, grande se a tela da virada não chegou. */
function DezSegundos() {
  const conta = useFinal((s) => (s.faltam !== null && s.faltam <= 10 && s.faltam > 0 ? s.faltam : null));
  const { cena, numeros } = useCena();
  const faltam = cena || numeros === 'nada' ? null : conta;
  const reduzido = useMovimentoReduzido();
  useEffect(() => {
    if (faltam) som.tocar('batida', { volume: 0.5 + (10 - faltam) * 0.05 });
  }, [faltam]);
  const discreta = numeros === 'discreta';
  const quieto = reduzido || discreta;
  return createPortal(
    <div className="vigilia-final" data-discreta={discreta || undefined} aria-hidden="true">
      <AnimatePresence>
        {faltam && (
          <motion.b key={faltam} initial={quieto ? { opacity: 0 } : { opacity: 0, scale: 1.7 }} animate={{ opacity: 1, scale: 1 }}
            exit={quieto ? { opacity: 0, transition: { duration: 0.1 } } : { opacity: 0, scale: 0.7, transition: { duration: 0.35 } }} transition={{ type: 'spring', stiffness: 260, damping: 22 }}>{faltam}</motion.b>
        )}
      </AnimatePresence>
    </div>,
    document.body,
  );
}

/** A virada tem música própria: no último minuto, quem está sem som ainda dá tempo de ligar. */
function ConviteDeSom() {
  const { ativo } = useSom();
  const perto = useUltimoMinuto();
  const coberta = useCoberta();
  if (ativo || !perto || coberta) return null;
  return createPortal(
    <button type="button" className="vigilia-som ui-chapa" onClick={() => (som.mudo ? som.definirMudo(false) : void som.iniciar())}><Icone nome="mudo" />Ligue o som</button>,
    document.body,
  );
}
