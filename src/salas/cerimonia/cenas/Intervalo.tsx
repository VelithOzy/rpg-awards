import { useEffect, useMemo } from 'react';
import { ARCANO_POR_ID } from '@/dados/arcanos';
import { useArcanos } from '@/nucleo/dados';
import type { Revelado } from '@/nucleo/tipos';
import { som } from '@/som';
import { Dragao } from '../Dragao';
import { colar, useCaber } from '../letra';
import { CEU_DE_PALCO, em, raizDoTempo, useCeuEm, usePalcoVivo, useT0 } from '../tempo';

/** Um respiro. O dragão mostra até onde a noite já chegou. */
export function Intervalo({ mensagem, desde, revelados }: { mensagem?: string; desde: number; revelados: Record<string, Revelado> }) {
  const { aoVivo, w, h, emPe } = usePalcoVivo();
  const t0 = useT0(desde);
  const arcanos = useArcanos();
  const texto = mensagem?.trim() || 'Voltamos já';
  const curta = texto.length <= 70;
  const corpo = useCaber(texto, emPe ? { largura: w * 0.85, linhas: curta ? 4 : 9, max: h * 0.1, min: 24 } : { largura: w * 0.74, linhas: curta ? 2 : 5, max: h * 0.18, min: 28 });
  useCeuEm(desde, [[0, { ...CEU_DE_PALCO, energia: 0.08, veu: 0.45 }]], aoVivo);
  useEffect(() => {
    if (aoVivo) som.ambiente('aurora');
  }, [aoVivo]);
  const acesas = useMemo(() => new Set(Object.keys(revelados).map((id) => ARCANO_POR_ID[id]?.numero)), [revelados]);
  const faltam = arcanos.filter((a) => !revelados[a.id]).length;
  const ja = arcanos.length - faltam;
  return (
    <div className="cer-intervalo" style={raizDoTempo(t0)}>
      <Dragao className="cer-boia" espaco={emPe ? { x: 0, y: h * 0.06, w, h: h * 0.86 } : { x: w * 0.06, y: h * 0.03, w: w * 0.88, h: h * 0.94 }}
        acende={(i) => (acesas.has(i) ? 0.3 + i * 0.05 : null)} gravura={[0.2, 2]} forca={0.16 + 0.24 * (ja / Math.max(1, arcanos.length))} />
      <div className="cer-intervalo-texto">
        <h1 className="cer-surge" style={em(0.5, 1.2, { fontSize: corpo })}>{colar(texto)}</h1>
        {ja > 0 && faltam > 0 && <p className="cer-surge" style={em(1.5, 1)}>{ja === 1 ? 'Uma carta já virou' : `${ja} cartas já viraram`}, {faltam === 1 ? 'falta uma' : `faltam ${faltam}`}</p>}
      </div>
    </div>
  );
}
