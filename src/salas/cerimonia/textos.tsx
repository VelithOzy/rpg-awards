/** O que se lê enquanto as cartas andam. */
import type { CSSProperties } from 'react';
import type { Arcano, Indicado, Revelado } from '@/nucleo/tipos';
import { caber, colar, Letras, useCaber } from './letra';
import { EMBARALHOU, type Mesa, lugarNaFila, NOME, PLACAR, poseVencedora, larguraBase } from './poses';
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
  // O nome só entra no documento quando já pode ser lido.
  const podeLer = useMarco(desde, [NOME - 0.6, PLACAR]);
  const nome = juntar(vencedores.map((v) => v.nome));
  const corpo = useCaber(nome, empate
    ? { largura: w * (emPe ? 0.9 : 0.86), linhas: emPe ? 3 : 1, max: emPe ? w * 0.115 : h * (revelado.placar ? 0.095 : 0.105) }
    : emPe ? { largura: w * 0.92, linhas: 3, max: h * 0.094 } : { largura: w * 0.455, linhas: 4, max: h * 0.215, alto: h * (revelado.placar ? 0.36 : 0.54) });
  const corpoTitulo = useCaber(arcano.titulo, emPe || empate ? { largura: w * 0.88, linhas: 1, max: h * 0.046 } : { largura: w * 0.44, linhas: 1, max: h * 0.058 });
  const v = vencedores[0];
  if (!podeLer || !v) return null;
  const letras = nome.length;
  const passo = Math.min(0.07, 1.1 / letras);
  const depois = NOME + letras * passo + 0.5;
  const lugar = poseVencedora(0, vencedores.length, mesa, !!revelado.placar);
  const pe = h / 2 + lugar.y + (larguraBase(mesa) * lugar.escala * 6) / 7;
  return (
    <div className="cer-textos cer-revela" data-empate={empate || undefined} data-placar={(revelado.placar && podeLer > 1) || undefined} style={{ '--pe': `${pe}px` } as CSSProperties}>
      <Ancora desde={desde}><div className="cer-revela-nome">
        <p className="cer-revela-cat cer-surge" style={em(NOME + 0.1, 0.8, { fontSize: corpoTitulo })}>{empate ? `Empate em ${arcano.titulo}` : arcano.titulo}</p>
        <h2 style={{ fontSize: corpo }}><Letras texto={nome} inicio={NOME} passo={passo} dura={1.1} efeito="cer-letra-ouro" /></h2>
        {!empate && v.origem && <p className="cer-origem cer-surge" style={em(depois, 0.8)}>{v.origem}</p>}
        {!empate && v.detalhe && <p className="cer-detalhe cer-surge" style={em(depois + 0.4, 0.9)}>{v.detalhe}</p>}
      </div></Ancora>
      {revelado.placar && podeLer > 1 && <Ancora desde={desde}><Placar indicados={indicados} revelado={revelado} /></Ancora>}
    </div>
  );
}

function Placar({ indicados, revelado }: { indicados: Indicado[]; revelado: Revelado }) {
  const votos = revelado.placar!;
  const linhas = indicados.filter((i) => i.id in votos).sort((a, b) => votos[b.id]! - votos[a.id]! || a.ordem - b.ordem);
  const maior = Math.max(1, ...linhas.map((i) => votos[i.id]!));
  return (
    <ol className="cer-placar" aria-label="Votos" data-densa={linhas.length > 5 || undefined}>
      {linhas.map((i, k) => (
        <li key={i.id} className="cer-surge" style={em(PLACAR + k * 0.1, 0.6)} data-venceu={revelado.vencedores[i.id] || undefined}>
          <span>{i.nome}</span>
          <i><b className="cer-cresce" style={em(PLACAR + 0.2 + k * 0.1, 0.9, { width: `${(votos[i.id]! / maior) * 100}%` })} /></i>
          <em aria-label={votos[i.id] === 1 ? '1 voto' : `${votos[i.id]} votos`}>{votos[i.id]}</em>
        </li>
      ))}
    </ol>
  );
}
