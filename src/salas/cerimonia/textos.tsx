/** O que se lê enquanto as cartas andam. */
import { type CSSProperties, type RefObject, useLayoutEffect, useMemo, useRef, useState } from 'react';
import type { Arcano, Indicado, Revelado } from '@/nucleo/tipos';
import { Contagem } from './Contagem';
import { caber, colar, Letras, useCaber } from './letra';
import { montarPlacar } from './placar';
import { CONTAGEM, EMBARALHOU, type Mesa, lugarNaFila, NOME, poseVencedora, larguraBase, quadroDaContagem } from './poses';
import { Ancora, em, raizDoTempo, useMarco, usePalcoVivo, useT0 } from './tempo';

export const juntar = (nomes: string[]) => (nomes.length < 2 ? (nomes[0] ?? '') : `${nomes.slice(0, -1).join(', ')} e ${nomes.at(-1)}`);

/** O nome da categoria no alto, enquanto as cartas dela estão na mesa. */
function Faixa({ arcano, inicio = 0.2 }: { arcano: Arcano; inicio?: number }) {
  const { w, h, emPe } = usePalcoVivo();
  const corpo = useCaber(arcano.titulo, emPe ? { largura: w * 0.88, linhas: 2, max: w * 0.105 } : { largura: w * 0.62, linhas: 1, max: h * 0.076 });
  return <h2 className="cer-faixa cer-surge" style={em(inicio, 0.9, { fontSize: corpo })}>{arcano.titulo}</h2>;
}

export function TextoDosIndicados({ arcano, indicados, inicios, desde, mesa }: { arcano: Arcano; indicados: Indicado[]; inicios: number[]; desde: number; mesa: Mesa }) {
  const t0 = useT0(desde);
  const { h, emPe, telao } = usePalcoVivo();
  const n = indicados.length;
  // -1 antes do primeiro, n quando todos estão à vista.
  const foco = useMarco(desde, inicios) - 1;
  const atual = indicados[foco];
  const densidade = emPe ? prenderDensidade(n, [5, 7]) : prenderDensidade(n, [5, 7]);
  return (
    <div className="cer-textos" style={raizDoTempo(t0)}>
      <Faixa arcano={arcano} />
      {atual && <Ancora key={atual.id} desde={desde}><Destaque indicado={atual} inicio={inicios[foco]! + 0.75} fim={inicios[foco + 1]!} conta={`${foco + 1} de ${n}`} /></Ancora>}
      {foco >= n && <Ancora desde={desde}>
        <ul className="cer-fila" data-densa={densidade || undefined} data-telao={telao || undefined}>
          {indicados.map((x, i) => {
            const l = lugarNaFila(i, mesa);
            const lugar: CSSProperties = emPe
              ? { left: `calc(50% + ${l.x + l.largo / 2 + mesa.w * 0.045}px)`, top: h / 2 + l.y, width: l.coluna, translate: '0 -50%', maxHeight: l.linha }
              : { left: `calc(50% + ${l.x - l.coluna / 2}px)`, top: h / 2 + l.y + l.alto / 2 + h * 0.028, width: l.coluna };
            return (
              <li key={x.id} style={lugar}>
                <div className="cer-surge" style={em(inicios[n]! + 0.75 + i * 0.09, 0.7)}>
                  {emPe && <strong style={{ fontSize: caber(x.nome, { largura: l.coluna * 0.98, linhas: 2, max: Math.min(l.linha * 0.27, mesa.w * 0.066), min: 17 }) }}>{colar(x.nome)}</strong>}
                  {emPe && x.origem && <small>{x.origem}</small>}
                  {!emPe && x.detalhe && <p>{x.detalhe}</p>}
                </div>
              </li>
            );
          })}
        </ul>
      </Ancora>}
    </div>
  );
}
const prenderDensidade = (n: number, [media, alta]: [number, number]) => (n >= alta ? 'alta' : n >= media ? 'media' : '');

function Destaque({ indicado, inicio, fim, conta }: { indicado: Indicado; inicio: number; fim: number; conta: string }) {
  const { w, h, emPe } = usePalcoVivo();
  const corpo = useCaber(indicado.nome, emPe ? { largura: w * 0.86, linhas: 2, max: h * 0.056 } : { largura: w * 0.43, linhas: 3, max: h * 0.135 });
  return (
    <div className="cer-destaque" >
      <div className="cer-some" style={em(fim - 0.05, 0.4)}>
        <h3 className="cer-entra" style={em(inicio, 0.8, { fontSize: corpo })}>{colar(indicado.nome)}</h3>
        {indicado.origem && <p className="cer-origem cer-surge" style={em(inicio + 0.25, 0.7)}>{indicado.origem}</p>}
        {indicado.detalhe && <p className="cer-detalhe cer-surge" style={em(inicio + 0.45, 0.8)}>{indicado.detalhe}</p>}
        <span className="so-leitor">{conta}</span>
      </div>
    </div>
  );
}

const FRASES = ['Uma destas cartas já sabe.', 'Ninguém respira.', 'O mestre está com a mão no baralho.', 'Falta só virar.', 'O céu também está esperando.', 'Quem vocês acham que é?'];
const TROCA = 8;
export function TextoDoSuspense({ arcano, desde }: { arcano: Arcano; desde: number }) {
  const t0 = useT0(desde);
  // Marcos de sobra: uma hora de suspense é mais do que qualquer grupo aguenta.
  const k = useMarco(desde, TROCAS);
  return (
    <div className="cer-textos cer-suspense" style={raizDoTempo(t0)}>
      <Faixa arcano={arcano} inicio={0} />
      {k > 0 && <Ancora key={k} desde={desde}><p className="cer-frase cer-sopra" style={em(TROCAS[k - 1]!, TROCA)}>{FRASES[(k - 1) % FRASES.length]}</p></Ancora>}
    </div>
  );
}
const TROCAS = Array.from({ length: 450 }, (_, i) => EMBARALHOU + 1.6 + i * TROCA);

export function TextoDaRevelacao({ arcano, indicados, revelado, desde, mesa }: { arcano: Arcano; indicados: Indicado[]; revelado: Revelado; desde: number; mesa: Mesa }) {
  const { w, h, emPe } = usePalcoVivo();
  const vencedores = indicados.filter((i) => revelado.vencedores[i.id]);
  const empate = vencedores.length > 1;
  const placar = useMemo(() => (revelado.placar ? montarPlacar(indicados, revelado) : null), [indicados, revelado]);
  // O nome só entra no documento quando já pode ser lido.
  const podeLer = useMarco(desde, [NOME - 0.6, CONTAGEM - 0.2]);
  const contando = !!placar?.linhas.length && podeLer > 1;
  const nome = juntar(vencedores.map((v) => v.nome));
  const corpo = useCaber(nome, empate
    ? { largura: w * (emPe ? 0.9 : 0.58), linhas: emPe ? 3 : 2, max: emPe ? w * 0.115 : h * 0.086 }
    : emPe ? { largura: w * 0.92, linhas: 3, max: h * 0.094 } : { largura: w * 0.455, linhas: 4, max: h * 0.215, alto: h * 0.54 });
  const corpoTitulo = useCaber(arcano.titulo, emPe || empate ? { largura: w * 0.88, linhas: 1, max: h * 0.046 } : { largura: w * 0.44, linhas: 1, max: h * 0.058 });
  const bloco = useRef<HTMLDivElement>(null);
  const quadro = quadroDaContagem(mesa, placar?.linhas.length || 1);
  const ceder = useCederEspaco(bloco, contando ? quadro.nome : null, [corpo, corpoTitulo, w, h]);
  const v = vencedores[0];
  if (!podeLer || !v) return null;
  const letras = nome.length;
  const passo = Math.min(0.07, 1.1 / letras);
  const depois = NOME + letras * passo + 0.5;
  const lugar = poseVencedora(0, vencedores.length, mesa);
  const pe = h / 2 + lugar.y + (larguraBase(mesa) * lugar.escala * 6) / 7;
  return (
    <div className="cer-textos cer-revela" data-empate={empate || undefined} data-contando={contando || undefined} style={{ '--pe': `${pe}px` } as CSSProperties}>
      <Ancora desde={desde}><div ref={bloco} className="cer-revela-nome" style={ceder}>
        <p className="cer-revela-cat cer-surge" style={em(NOME + 0.1, 0.8, { fontSize: corpoTitulo })}>{empate ? `Empate em ${arcano.titulo}` : arcano.titulo}</p>
        <h2 style={{ fontSize: corpo, maxWidth: empate && !emPe ? w * 0.6 : undefined }}><Letras texto={nome} inicio={NOME} passo={passo} dura={1.1} efeito="cer-letra-ouro" /></h2>
        {!empate && v.origem && <p className="cer-origem cer-surge" style={em(depois, 0.8)}>{v.origem}</p>}
        {!empate && v.detalhe && <div className="cer-historia"><p className="cer-detalhe cer-surge" style={em(depois + 0.4, 0.9)}>{v.detalhe}</p></div>}
      </div></Ancora>
      {placar && contando && <Ancora desde={desde}><Contagem placar={placar} desde={desde} quadro={quadro.placar} /></Ancora>}
    </div>
  );
}

/** Leva o nome, do tamanho que estiver, para dentro do quadro que sobra acima do placar. A história sai de cena. */
function useCederEspaco(bloco: RefObject<HTMLDivElement | null>, alvo: { esquerda: number; largura: number; topo: number; fim: number } | null, medidas: number[]): CSSProperties | undefined {
  const [estilo, setEstilo] = useState<CSSProperties>();
  useLayoutEffect(() => {
    const el = bloco.current;
    if (!el || !alvo) return setEstilo(undefined);
    const partes = ([...el.children] as HTMLElement[]).filter((x) => !x.classList.contains('cer-historia'));
    const [topo, fim] = [partes[0]!.offsetTop, Math.max(...partes.map((x) => x.offsetTop + x.offsetHeight))];
    const largo = Math.max(...partes.map((x) => x.offsetWidth));
    const k = Math.min(1, (alvo.fim - alvo.topo) / (fim - topo), alvo.largura / largo);
    const centrado = getComputedStyle(el).textAlign === 'center';
    // Centrado e deitado é o empate: vai para a coluna da direita, sobre o placar.
    const [ox, oy] = [centrado ? el.offsetWidth / 2 : 0, (topo + fim) / 2];
    const x = centrado ? alvo.esquerda + alvo.largura / 2 - el.offsetLeft - ox : 0;
    setEstilo({ transformOrigin: `${ox}px ${oy}px`, transform: `translate(${x.toFixed(1)}px, ${((alvo.topo + alvo.fim) / 2 - el.offsetTop - oy).toFixed(1)}px) scale(${k.toFixed(4)})` });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [!!alvo, alvo?.topo, alvo?.fim, ...medidas]);
  return estilo;
}
