import { useEffect, useMemo } from 'react';
import { Carta } from '@/carta';
import { ceu } from '@/ceu/contrato';
import { ESTRELAS } from '@/dados/constelacao';
import { useArcanos, useConfig } from '@/nucleo/dados';
import { som } from '@/som';
import { Dragao } from '../Dragao';
import { Letras, useCaber } from '../letra';
import { ABERTURA, maoDe } from '../mao';
import { Ancora, CEU_DE_PALCO, decorrido, em, Levas, type Passo, raizDoTempo, useCeuEm, useMarco, usePalcoVivo, useRoteiro, useT0 } from '../tempo';

const DRAGAO = 2.6;
const PASSO_ESTRELA = 0.17;
const CARTAS = 6.6;
const TITULO = 10.4;

/** Quinze segundos: a cortina abre, o dragão se acende, as cartas passam e o nome chega. */
export function Abertura({ desde }: { desde: number }) {
  const { aoVivo, w, h, emPe } = usePalcoVivo();
  const t0 = useT0(desde);
  const arcanos = useArcanos();
  const { titulo } = useConfig();
  const ano = /\s(\d{4})$/.exec(titulo)?.[1];
  const nome = ano ? titulo.slice(0, -5) : titulo;
  const passou = useMarco(desde, [CARTAS - 2.5, TITULO - 0.5]);
  const corpo = useCaber(nome, emPe ? { largura: w * 0.94, linhas: 2, max: h * 0.2 } : { largura: w * 0.84, linhas: 1, max: h * 0.36 });

  const passos = useMemo<Passo[]>(() => [
    [0.05, () => som.tocar('gongo')],
    ...Array.from({ length: ESTRELAS.length }, (_, i): Passo => [DRAGAO + i * PASSO_ESTRELA, () => som.tocar('acender', { frase: { i, n: ESTRELAS.length, passo: PASSO_ESTRELA, ...maoDe(ABERTURA, titulo) }, volume: 0.6 + i * 0.025, lado: Math.sin(i) * 0.6 })]),
    [DRAGAO + ESTRELAS.length * PASSO_ESTRELA, () => ceu.efeito({ tipo: 'cadente' })],
    [CARTAS - 0.1, () => som.tocar('viagem', { dura: 1.6, frase: { i: 0, n: 1, ...maoDe(ABERTURA, titulo) } })],
    [CARTAS + 0.4, () => som.tocar('embaralhar')],
    [CARTAS + 1.4, () => som.tocar('embaralhar', { lado: -0.5 })],
    [TITULO - 0.05, () => som.tocar('revelacao', { volume: 0.8 })],
    [TITULO, () => ceu.efeito({ tipo: 'explosao', x: w / 2, y: h * 0.4, cor: '#ffd27a', forca: 2 })],
    [TITULO + 0.5, () => som.tocar('fanfarra')],
    [TITULO + 0.7, () => ceu.efeito({ tipo: 'chuva', ms: 5000 })],
  ], [w, h, titulo]);
  useRoteiro(desde, passos, aoVivo);
  useCeuEm(desde, [[0, { ...CEU_DE_PALCO, veu: 0.15, energia: 0.1 }], [CARTAS - 0.4, { energia: 0.8 }], [TITULO, { energia: 0.6, veu: 0.45 }], [TITULO + 6, { energia: 0.25 }]], aoVivo);
  useEffect(() => {
    if (!aoVivo) return;
    const falta = TITULO + 1 - decorrido(desde);
    som.ambiente(falta > 0 ? 'silencio' : 'triunfo');
    const t = setTimeout(() => som.ambiente('triunfo'), Math.max(0, falta * 1000));
    return () => clearTimeout(t);
  }, [aoVivo, desde]);

  const n = arcanos.length;
  // A última do leque é a primeira a voar.
  const revoada = useMemo(() => [...arcanos].reverse(), [arcanos]);
  const larga = emPe ? h * 0.15 : h * 0.2;
  return (
    <div className="cer-abertura" style={raizDoTempo(t0)}>
      <div className="cer-abertura-dragao cer-recua" style={em(TITULO - 0.7, 1.6)}>
        <Dragao espaco={emPe ? { x: w * 0.04, y: h * 0.09, w: w * 0.92, h: h * 0.68 } : { x: w * 0.1, y: h * 0.05, w: w * 0.8, h: h * 0.8 }}
          acende={(i) => DRAGAO + i * PASSO_ESTRELA} gravura={[DRAGAO + 1.6, 3.4]} forca={0.62} />
      </div>
      {passou > 0 && (
        <div className="cer-revoada">
          <Levas desde={desde} itens={revoada}>{(a, vez) => {
            const i = n - 1 - vez;
            const k = n > 1 ? i / (n - 1) - 0.5 : 0;
            // O leque abre num arco cujo centro fica bem abaixo da tela.
            const giro = k * (emPe ? 58 : 66);
            const raio = emPe ? h * 0.62 : h * 1.12;
            const rad = (giro * Math.PI) / 180;
            const atraso = CARTAS + vez * 0.07;
            return (
              <span key={a.id} className="cer-voa" style={em(atraso, 3.1, {
                width: larga, marginLeft: -larga / 2, zIndex: i,
                '--x1': `${(0.62 - (i % 3) * 0.1) * w}px`, '--y1': `${(-0.62 + (i % 5) * 0.05) * h}px`, '--g1': `${40 + (i % 4) * 22}deg`,
                '--xm': `${(-0.18 + (i % 4) * 0.13) * w}px`, '--ym': `${(-0.36 - ((i * 7) % 5) * 0.045) * h}px`, '--gm': `${-28 + ((i * 13) % 9) * 6}deg`,
                '--x2': `${Math.sin(rad) * raio}px`, '--y2': `${raio - Math.cos(rad) * raio}px`, '--g2': `${giro}deg`,
              } as React.CSSProperties)}>
                <Carta arcano={a} largura={`${larga}px`} sizes="240px" prioridade plana />
              </span>
            );
          }}</Levas>
        </div>
      )}
      {passou > 1 && <Ancora desde={desde}>
        <div className="cer-abertura-titulo">
          <h1 style={{ fontSize: corpo }}><Letras texto={nome} inicio={TITULO} passo={0.055} dura={1} efeito="cer-letra-ouro" /></h1>
          {ano && <p className="cer-pousa" style={em(TITULO + 0.9, 1)}>{ano}</p>}
        </div>
      </Ancora>}
      <i className="cer-clarao" style={em(TITULO - 0.08, 0.9)} />
    </div>
  );
}
