import { type CSSProperties, useEffect, useMemo } from 'react';
import { useLocation } from 'wouter';
import { Carta } from '@/carta';
import { ceu } from '@/ceu/contrato';
import { useArcanos, useConfig, useJogadores, useMidia, useTodosIndicados } from '@/nucleo/dados';
import { anunciar } from '@/nucleo/nome';
import type { Arcano, Indicado, Revelado } from '@/nucleo/tipos';
import { som } from '@/som';
import { Botao, Sigilo } from '@/ui';
import { Marca } from '@/ui/marca';
import { Dragao, type EspacoDoDragao, pontoDaEstrela } from '../Dragao';
import { Letras, useCaber } from '../letra';
import { FINAL, maoDe } from '../mao';
import { baixo, larguraBase } from '../poses';
import { Ancora, CEU_DE_PALCO, decorrido, em, Levas, type Passo, raizDoTempo, useCeuEm, useMarco, usePalcoVivo, useRoteiro, useT0 } from '../tempo';

const INICIO = 1.2;
const VOO = 2.7;

export function temposDoFinal(n: number) {
  const passo = n > 1 ? Math.min(0.85, 13 / n) : 0;
  const chegou = INICIO + Math.max(0, n - 1) * passo + (n ? VOO : 0.6);
  // O dragão inteiro, um instante de céu cheio, e só então o dia.
  return { passo, inteiro: chegou + 0.3, dia: chegou + 3.2, creditos: chegou + 6 };
}

export function Final({ desde, revelados }: { desde: number; revelados: Record<string, Revelado> }) {
  const { aoVivo, w, h, emPe } = usePalcoVivo();
  const t0 = useT0(desde);
  const { titulo } = useConfig();
  const [, navegar] = useLocation();
  const arcanos = useArcanos();
  const indicados = useTodosIndicados();
  const jogadores = useJogadores();
  const vencedoras = useMemo(() => arcanos.flatMap((a) => {
    const r = revelados[a.id];
    const vencedores = r ? (indicados[a.id] ?? []).filter((i) => r.vencedores[i.id]) : [];
    return vencedores.length ? [{ arcano: a, vencedores }] : [];
  }), [arcanos, revelados, indicados]);
  const n = vencedoras.length;
  const tempos = useMemo(() => temposDoFinal(n), [n]);
  const espaco: EspacoDoDragao = emPe ? { x: w * 0.03, y: h * 0.085, w: w * 0.94, h: h * 0.88 } : { x: w * 0.06, y: h * 0.05, w: w * 0.88, h: h * 0.9 };
  const chegadas = useMemo(() => new Map(vencedoras.map((v, i) => [v.arcano.lugar, INICIO + i * tempos.passo + VOO])), [vencedoras, tempos]);
  // Estrela sem vencedora acende com o dragão inteiro: o céu fecha completo.
  const acende = (i: number) => chegadas.get(i) ?? tempos.inteiro + (i % 5) * 0.07;
  const passou = useMarco(desde, [tempos.dia, tempos.creditos]);

  const passos = useMemo<Passo[]>(() => [
    ...vencedoras.flatMap((v, i): Passo[] => {
      const t = INICIO + i * tempos.passo;
      const frase = { i, n, passo: tempos.passo, ...maoDe(FINAL, titulo) };
      return [
        [t, () => som.tocar('distribuir', { frase, volume: 0.7 })],
        [t + VOO - 0.05, () => {
          const p = pontoDaEstrela(v.arcano.lugar, espaco, emPe);
          som.tocar('acender', { frase });
          ceu.efeito({ tipo: 'explosao', ...p, cor: v.arcano.tintas.papel, forca: 0.5 });
        }],
      ];
    }),
    [tempos.inteiro, () => som.tocar('revelacao')],
    [tempos.inteiro + 0.1, () => ceu.efeito({ tipo: 'explosao', x: w / 2, y: h * 0.45, cor: '#ffd27a', forca: 2 })],
    [tempos.inteiro + 0.9, () => som.tocar('fanfarra')],
    [tempos.dia + 1.5, () => ceu.efeito({ tipo: 'chuva', ms: 9000 })],
  ], [vencedoras, n, titulo, tempos, w, h, emPe]);
  useRoteiro(desde, passos, aoVivo);
  useCeuEm(desde, [
    [0, { ...CEU_DE_PALCO, energia: 0.3, veu: 0.25 }], [tempos.inteiro, { energia: 1, veu: 0 }], [tempos.dia, { horaForcada: 'dia', energia: 0.5 }], [tempos.creditos, { energia: 0.2, veu: 0.5 }],
  ], aoVivo);
  useEffect(() => {
    if (!aoVivo) return;
    const t = decorrido(desde);
    som.ambiente(t < tempos.inteiro ? 'aurora' : t < tempos.creditos + 14 ? 'triunfo' : 'dia');
    const ts = ([[tempos.inteiro + 0.8, 'triunfo'], [tempos.creditos + 14, 'dia']] as const).filter(([q]) => q > t).map(([q, a]) => setTimeout(() => som.ambiente(a), (q - t) * 1000));
    return () => ts.forEach(clearTimeout);
  }, [aoVivo, desde, tempos]);

  const c = larguraBase({ w, h, emPe });
  const corpo = useCaber(titulo, emPe ? { largura: w * 0.9, linhas: 1, max: h * 0.075 } : { largura: w * (baixo({ w, h, emPe }) ? 0.23 : 0.29), linhas: 2, max: h * 0.135 });
  return (
    <div className="cer-final" data-dia={passou > 0 || undefined} data-hora={!aoVivo && passou > 0 ? 'dia' : undefined} data-creditos={passou > 1 || undefined} style={raizDoTempo(t0)}>
      {aoVivo && <Marca nome="final" />}
      {aoVivo && passou > 0 && <Marca nome="festa" />}
      <div className="cer-final-dragao cer-cede" style={em(tempos.creditos - 0.6, 1.8)}>
        <Dragao espaco={espaco} acende={acende} gravura={[tempos.inteiro - 0.2, 2.2]} forca={0.85} />
        <Levas desde={desde} itens={vencedoras}>{(v, i) => v.vencedores.map((vencedor, k) => {
          const p = pontoDaEstrela(v.arcano.lugar, espaco, emPe);
          const fim = (emPe ? w * 0.082 : h * 0.052) / c;
          // No empate as cartas passam lado a lado e dividem a estrela.
          const quantas = v.vencedores.length;
          const lado = k - (quantas - 1) / 2;
          const meio = Math.min(emPe ? 0.8 : 0.7, (w * 0.92) / (c * 1.08 * quantas));
          return (
            <span key={`${v.arcano.id}-${vencedor.id}`} className="cer-sobe-ao-dragao" style={em(INICIO + i * tempos.passo, VOO, {
              animationDelay: [0, 0.8].map((f) => `calc(${(INICIO + i * tempos.passo + VOO * f).toFixed(3)}s - var(--t0))`).join(), animationDuration: `${VOO}s, 1ms`,
              width: c, marginLeft: -c / 2, marginTop: (-c * 6) / 7, '--z': 100 - i, '--fim': fim, '--meio': meio, '--xm': `${lado * meio * c * 1.08}px`,
              '--x': `${p.x - w / 2 + lado * fim * c * 0.6}px`, '--y': `${p.y - h / 2}px`, '--y0': `${h * 0.95}px`, '--x0': `${(i % 2 ? 1 : -1) * w * 0.12}px`, '--g': `${(i % 2 ? 1 : -1) * 9}deg`,
            } as CSSProperties)}>
              <CartaVencedora arcano={v.arcano} vencedor={vencedor} largura={c} />
            </span>
          );
        })}</Levas>
      </div>
      {passou > 1 && <Ancora desde={desde}>
        <div className="cer-creditos">
          <h1 style={{ fontSize: corpo }}><Letras texto={titulo} inicio={tempos.creditos + 0.2} /></h1>
          <div className="cer-elenco" data-muitos={jogadores.length > 8 || undefined}>
            <p className="cer-surge" style={em(tempos.creditos + 1.2, 1)}>Contado por</p>
            <ul>
              {jogadores.map((j, i) => (
                <li key={j.id} className="cer-surge" style={em(tempos.creditos + 1.5 + i * 0.16, 0.8)}>
                  <Sigilo indice={j.sigilo} tamanho="2.3em" />
                  <span>{anunciar(j)}</span>
                </li>
              ))}
            </ul>
          </div>
          <div className="cer-surge cer-convite" style={em(tempos.creditos + 2.2 + jogadores.length * 0.16, 1)}>
            {aoVivo ? <Botao variante="principal" tamanho="g" onClick={() => navegar('/salao')}>Visitar o salão dos vencedores</Botao> : <span className="cer-botao-falso">Visitar o salão dos vencedores</span>}
          </div>
        </div>
      </Ancora>}
      <i className="cer-clarao" style={em(tempos.inteiro - 0.05, 1.1)} />
    </div>
  );
}

/** São vinte de uma vez e cada uma passa num instante: serve a gravura de 480 px, que a carta pede ampliada em 1,7. */
const sizesDoFinal = () => `${Math.floor(480 / 1.7 / devicePixelRatio)}px`;
function CartaVencedora({ arcano, vencedor, largura }: { arcano: Arcano; vencedor: Indicado; largura: number }) {
  const imagem = useMidia(vencedor.midiaId, 'leve');
  return <Carta arcano={arcano} indicado={{ nome: vencedor.nome, origem: vencedor.origem, imagem }} largura={`${largura}px`} sizes={sizesDoFinal()} plana />;
}
