import { useEffect, useMemo } from 'react';
import { porExtenso } from '@/nucleo/agenda';
import { ceu } from '@/ceu/contrato';
import { ESTRELAS, GRAVURA_DRAGAO, MUNDO } from '@/dados/constelacao';
import { votoInteiro } from '@/nucleo/dados';
import type { Arcano, Indicado, Voto } from '@/nucleo/tipos';
import { som } from '@/som';
import { Botao, useMovimentoReduzido } from '@/ui';
import { trechosDoDragao } from '../abobada/desenho';

const PASSO = 95;

/** Último lacre: o dragão se desenha da cauda ao olho, uma estrela por voto. */
export function Fim({ arcanos, indicados, votos, ate, aoVoltar, aoFicar }: {
  arcanos: Arcano[]; indicados: Record<string, Indicado[]>; votos: Record<string, Voto>; ate?: number; aoVoltar: () => void; aoFicar: () => void;
}) {
  const reduzido = useMovimentoReduzido();
  const ordem = useMemo(() => [...arcanos].sort((a, b) => a.lugar - b.lugar), [arcanos]);
  const trechos = useMemo(() => trechosDoDragao(ordem), [ordem]);
  const lugar = useMemo(() => new Map(ordem.map((a, i) => [a.id, i])), [ordem]);
  const quantos = ordem.filter((a) => votoInteiro(votos[a.id], indicados[a.id] ?? [])).length;
  const n = ordem.length;
  useEffect(() => {
    ceu.ajustar({ veu: 0.5, energia: reduzido ? 0.15 : 0.6 });
    if (reduzido) {
      som.tocar('acender', { frase: { i: 0, n: 1, semente: 'fim' } });
      return;
    }
    const ts = ordem.map((a, i) => setTimeout(() => som.tocar('acender', { frase: { i, n, semente: 'fim', passo: PASSO / 1000 }, lado: (ESTRELAS[a.lugar]!.x / MUNDO.largura) * 1.4 - 0.7, volume: 0.9 }), 350 + i * PASSO));
    ts.push(setTimeout(() => {
      ceu.efeito({ tipo: 'chuva', ms: 2600 });
      ceu.ajustar({ energia: 0.3 });
    }, 500 + n * PASSO));
    return () => ts.forEach(clearTimeout);
  }, [ordem, n, reduzido]);
  return (
    <section className="leitura-fim" aria-labelledby="leitura-fim-t" style={{ '--fim': `${reduzido ? 0 : 0.35 + (n * PASSO) / 1000}s` } as React.CSSProperties}>
      <div className="leitura-dragao" aria-hidden="true">
        {GRAVURA_DRAGAO && (
          <span style={{ left: `${(GRAVURA_DRAGAO.x / MUNDO.largura) * 100}%`, top: `${(GRAVURA_DRAGAO.y / MUNDO.altura) * 100}%`, width: `${(GRAVURA_DRAGAO.largura / MUNDO.largura) * 100}%`, height: `${(GRAVURA_DRAGAO.altura / MUNDO.altura) * 100}%`,
            maskImage: `url("${GRAVURA_DRAGAO.src}")`, WebkitMaskImage: `url("${GRAVURA_DRAGAO.src}")` }} />
        )}
        <svg viewBox={`0 0 ${MUNDO.largura} ${MUNDO.altura}`}>
          {trechos.map((t, i) => (
            <polyline key={i} pathLength={1} points={t.pontos.map((p) => `${p.x},${p.y}`).join(' ')} style={{ '--i': `${0.35 + (Math.max(lugar.get(t.de)!, lugar.get(t.ate)! - 1) * PASSO) / 1000}s` } as React.CSSProperties} />
          ))}
          {ordem.map((a, i) => {
            const e = ESTRELAS[a.lugar]!;
            return (
              <g key={a.id} transform={`translate(${e.x} ${e.y}) scale(${e.brilho})`} style={{ '--i': `${0.35 + (i * PASSO) / 1000}s`, '--cor': `color-mix(in oklab, ${a.tintas.papel} 78%, #fff)` } as React.CSSProperties}>
                <circle r="46" />
                <path d="M0 -36L4.500 -10.900L13.400 -13.400L10.900 -4.500L36 0L10.900 4.500L13.400 13.400L4.500 10.900L0 36L-4.500 10.900L-13.400 13.400L-10.900 4.500L-36 0L-10.900 -4.500L-13.400 -13.400L-4.500 -10.900Z" />
              </g>
            );
          })}
        </svg>
      </div>
      <div className="leitura-fim-texto">
        <h1 id="leitura-fim-t">{quantos === 1 ? 'O seu voto está selado' : `Os seus ${quantos} votos estão selados`}</h1>
        <p>{ate ? `Até ${porExtenso(ate)}, dá para trocar qualquer um. ` : 'Enquanto a votação estiver aberta, dá para trocar qualquer um. '}Depois, o resto é com a cerimônia.</p>
        <div className="leitura-botoes">
          <Botao variante="principal" tamanho="g" ref={(b) => b?.focus({ preventScroll: true })} onClick={aoVoltar}>Voltar ao mapa</Botao>
          <Botao variante="sutil" tamanho="g" onClick={aoFicar}>Rever este voto</Botao>
        </div>
      </div>
    </section>
  );
}
