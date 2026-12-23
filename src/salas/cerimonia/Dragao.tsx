import { type CSSProperties, useMemo } from 'react';
import { ESTRELAS, GRAVURA_DRAGAO, LINHAS, MUNDO } from '@/dados/constelacao';
import { em, usePalcoVivo } from './tempo';

export interface EspacoDoDragao { x: number; y: number; w: number; h: number }
interface Lugar { escala: number; ox: number; oy: number }

/** Em tela em pé o dragão sobe: o mundo gira um quarto de volta e ocupa a altura. */
const girado = (emPe: boolean) => (p: { x: number; y: number }) => (emPe ? { x: p.y, y: MUNDO.largura - p.x } : p);

export function encaixar({ x, y, w, h }: EspacoDoDragao, emPe: boolean): Lugar {
  const [mw, mh] = emPe ? [MUNDO.altura, MUNDO.largura] : [MUNDO.largura, MUNDO.altura];
  const escala = Math.min(w / mw, h / mh);
  return { escala, ox: x + (w - mw * escala) / 2, oy: y + (h - mh * escala) / 2 };
}
/** Onde a estrela de número `i` cai no palco, em px. */
export function pontoDaEstrela(i: number, espaco: EspacoDoDragao, emPe: boolean) {
  const l = encaixar(espaco, emPe);
  const p = girado(emPe)(ESTRELAS[i]!);
  return { x: l.ox + p.x * l.escala, y: l.oy + p.y * l.escala };
}

const ESTRELINHA = 'M0-10C.9-2.800 2.800-.9 10 0C2.800.9.9 2.800 0 10C-.9 2.800-2.800.9-10 0C-2.800-.9-.9-2.800 0-10Z';

/**
 * A constelação do dragão desenhada no palco. `acende(i)` diz o segundo em que a estrela de número
 * `i` acende; `null` deixa apagada. As linhas nascem quando as duas pontas estão acesas.
 */
export function Dragao({ espaco, acende, gravura, forca = 0.5, className }: {
  espaco: EspacoDoDragao; acende: (i: number) => number | null; gravura?: [inicio: number, dura: number]; forca?: number; className?: string;
}) {
  const { emPe } = usePalcoVivo();
  const l = encaixar(espaco, emPe);
  const pontos = useMemo(() => ESTRELAS.map(girado(emPe)), [emPe]);
  const [mw, mh] = emPe ? [MUNDO.altura, MUNDO.largura] : [MUNDO.largura, MUNDO.altura];
  const g = GRAVURA_DRAGAO;
  return (
    <div className={['cer-dragao', className].filter(Boolean).join(' ')} aria-hidden="true"
      style={{ left: l.ox, top: l.oy, width: mw * l.escala, height: mh * l.escala }}>
      {g && gravura && (
        <div className="cer-surge" style={em(...gravura)}>
          <i className="cer-gravura" style={{
            width: g.largura * l.escala, height: g.altura * l.escala, opacity: forca,
            maskImage: `url("${l.escala * g.largura > 900 ? g.src : g.srcPequeno}")`, WebkitMaskImage: `url("${l.escala * g.largura > 900 ? g.src : g.srcPequeno}")`,
            ...(emPe
              ? { left: g.y * l.escala, top: (MUNDO.largura - g.x) * l.escala, transform: 'rotate(-90deg)', transformOrigin: '0 0' }
              : { left: g.x * l.escala, top: g.y * l.escala }),
          } as CSSProperties} />
        </div>
      )}
      <svg viewBox={`0 0 ${mw} ${mh}`}>
        {LINHAS.map(([a, b]) => {
          const [ta, tb] = [acende(a), acende(b)];
          if (ta === null || tb === null) return null;
          const [p, q] = [pontos[a]!, pontos[b]!];
          const d = Math.hypot(q.x - p.x, q.y - p.y);
          return <path key={`${a}-${b}`} className="cer-linha" d={`M${p.x} ${p.y}L${q.x} ${q.y}`} style={em(Math.max(ta, tb) - 0.1, 0.7, { strokeDasharray: d, '--d': d } as CSSProperties)} />;
        })}
        {pontos.map((p, i) => {
          const t = acende(i);
          const r = ESTRELAS[i]!.brilho;
          return (
            <g key={i} transform={`translate(${p.x} ${p.y})`}>
              {t === null ? <circle r={4 * r} className="cer-estrela-apagada" /> : (
                <g className="cer-acende" style={em(t, 0.9)}>
                  <circle r={26 * r} className="cer-halo" />
                  <path d={ESTRELINHA} transform={`scale(${1.9 * r})`} />
                </g>
              )}
            </g>
          );
        })}
      </svg>
    </div>
  );
}
