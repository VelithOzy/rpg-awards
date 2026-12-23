import { useEffect, useMemo } from 'react';
import { Carta } from '@/carta';
import { ceu } from '@/ceu/contrato';
import { ESTRELAS } from '@/dados/constelacao';
import type { Arcano } from '@/nucleo/tipos';
import { som } from '@/som';
import { Letras, useCaber } from '../letra';
import { larguraBase } from '../poses';
import { CEU_DE_PALCO, em, type Passo, raizDoTempo, useCeuEm, useMarco, usePalcoVivo, useRoteiro, useT0 } from '../tempo';

const SOBE = 0.7;
const VIRA = 2;
const ABRE = 3.6;
const TITULO = 4.1;
/** Tempo entre o título e a piada: o bastante para lerem o título a sério. */
const PAUSA = 2.1;

export function temposDoArcano(a: Pick<Arcano, 'titulo' | 'subtitulo'>) {
  const piada = TITULO + a.titulo.length * 0.045 + PAUSA;
  return { piada: a.subtitulo ? piada : null, pergunta: a.subtitulo ? piada + 2 : piada - 0.7 };
}

/** O gongo, a carta que sai do maço, a categoria com a cara séria e a piada depois. */
export function CenaArcano({ arcano, desde }: { arcano: Arcano; desde: number }) {
  const { aoVivo, w, h, emPe } = usePalcoVivo();
  const t0 = useT0(desde);
  const virou = useMarco(desde, [VIRA]) > 0;
  const { piada, pergunta } = temposDoArcano(arcano);
  const corpo = useCaber(arcano.titulo, emPe ? { largura: w * 0.92, linhas: 3, max: h * 0.105 } : { largura: w * 0.47, linhas: 3, max: h * 0.24 });
  const largura = larguraBase({ w, h, emPe });

  const passos = useMemo<Passo[]>(() => [
    [0, () => som.tocar('gongo')],
    [0.05, () => ceu.efeito({ tipo: 'salto', ms: 1200 })],
    [SOBE, () => som.tocar('distribuir')],
    [VIRA, () => som.tocar('virar')],
    [VIRA + 0.35, () => ceu.efeito({ tipo: 'explosao', x: w / 2, y: h * (emPe ? 0.45 : 0.5), cor: arcano.tintas.papel, forca: 1.2 })],
    [ABRE, () => som.tocar('viagem', { volume: 0.4 })],
    ...(piada ? [[piada, () => som.tocar('toque', { grau: 0, volume: 0.7 })] as Passo] : []),
  ], [arcano, piada, w, h, emPe]);
  useRoteiro(desde, passos, aoVivo);
  useCeuEm(desde, [[0, { ...CEU_DE_PALCO, energia: 0.7, veu: 0.25 }], [VIRA + 0.6, { energia: 0.3, veu: 0.55 }]], aoVivo);
  useEffect(() => {
    if (!aoVivo) return;
    som.ambiente('aurora');
    // Cada carta mostra outro pedaço do céu.
    const e = ESTRELAS[arcano.numero]!;
    ceu.mirar(400 + e.x * 0.5, 210 + e.y * 0.42, 1.35);
  }, [aoVivo, arcano.numero]);

  return (
    <div className="cer-arcano" style={{ ...raizDoTempo(t0), '--c': `${largura}px`, '--sx': emPe ? '0px' : `${-w * 0.265}px`, '--sy': emPe ? `${-h * 0.15}px` : '0px', '--se': emPe ? 0.86 : 1 } as React.CSSProperties}>
      <div className="cer-maco" aria-hidden="true">
        {[0, 1, 2, 3, 4].map((i) => <span key={i} style={{ '--i': i } as React.CSSProperties}><Carta arcano={arcano} virada largura={`${largura}px`} /></span>)}
      </div>
      <div className="cer-arcano-abre" style={em(ABRE, 1.2)}>
        <div className="cer-arcano-sobe" style={em(SOBE, 1.25)}>
          <Carta arcano={arcano} virada={!virou} largura={`${largura}px`} sizes={`${largura}px`} prioridade interativa={virou} comSom={false} />
        </div>
      </div>
      <div className="cer-arcano-texto">
        <h1 style={{ fontSize: corpo }}><Letras texto={arcano.titulo} inicio={TITULO} /></h1>
        {arcano.subtitulo && <p className="cer-piada cer-cai" style={em(piada!, 0.75)}>{arcano.subtitulo}</p>}
        <p className="cer-pergunta cer-surge" style={em(pergunta, 1)}>{arcano.pergunta}</p>
      </div>
    </div>
  );
}
