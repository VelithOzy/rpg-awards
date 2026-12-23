/** O placar na frente de todos: caem as primeiras escolhas, depois as segundas, e só então as linhas tomam o lugar final. */
import { type CSSProperties, useMemo } from 'react';
import { emPontos } from '@/nucleo/dados';
import { PONTOS } from '@/nucleo/tipos';
import { emPalavras, FRASE_DO_EFEITO, type Linha, type Placar, pontosEm, temposDaContagem } from './placar';
import { CONTAGEM, type quadroDaContagem } from './poses';
import { em, useMarco } from './tempo';

const varios = <T,>(n: number, f: (k: number) => T) => Array.from({ length: n }, (_, k) => f(k));

export function Contagem({ placar, desde, quadro }: { placar: Placar; desde: number; quadro: ReturnType<typeof quadroDaContagem>['placar'] }) {
  const { linhas, maior, emPartes, efeito, decidido } = placar;
  const tempos = useMemo(() => temposDaContagem(placar), [placar]);
  const marcos = useMemo(() => {
    const max = (qual: 'primeiras' | 'segundas') => Math.max(0, ...linhas.map((l) => l.escolhas?.[qual] ?? 0));
    return [...varios(max('primeiras') || 1, tempos.primeira), ...(max('segundas') ? [tempos.segundas] : []), ...varios(max('segundas'), tempos.segunda), tempos.troca].sort((a, b) => a - b);
  }, [linhas, tempos]);
  // Os números e os lugares são função do último marco que passou: quem chega no meio cai no mesmo ponto.
  const passou = useMarco(desde, marcos);
  const t = marcos[passou - 1] ?? 0;
  const trocou = t >= tempos.troca;
  const etapa = !emPartes || trocou ? 'fim' : t >= tempos.segundas ? 'segundas' : 'primeiras';
  const empate = linhas.filter((l) => l.venceu).length > 1;
  const frase = decidido ? 'Empate em pontos. O mestre decidiu.' : efeito ? FRASE_DO_EFEITO[efeito] : empate ? 'Empate em pontos' : '';
  const valor = (l: Linha) => pontosEm(l, t, tempos);
  return (
    <div className="cer-placar" data-etapa={etapa} style={{ left: quadro.esquerda, width: quadro.largura, bottom: quadro.pe, fontSize: quadro.corpo, '--n': linhas.length } as CSSProperties}>
      <p key={etapa} className={passou ? 'cer-placar-etapa' : 'cer-placar-etapa cer-surge'} style={em(CONTAGEM, 0.6, { fontSize: quadro.titulo })}>
        {etapa === 'fim' && frase ? <strong>{frase}</strong>
          : <>
            {emPartes && etapa !== 'segundas' && <span><i className="cer-amostra" />1ª escolha, 1 ponto</span>}
            {emPartes && etapa !== 'primeiras' && <span><i className="cer-amostra" data-segunda="" />2ª escolha, meio ponto</span>}
            {!emPartes && <span>O placar</span>}
          </>}
      </p>
      <ol>
        {linhas.map((l) => (
          <li key={l.indicado.id} data-venceu={l.venceu || undefined} style={{ '--lugar': trocou ? l.lugar : l.antes } as CSSProperties}>
            <span className="so-leitor">{emPalavras(l)}</span>
            <div className="cer-surge" aria-hidden="true" style={em(CONTAGEM + 0.1 + l.antes * 0.09, 0.5)}>
              <span className="cer-placar-nome">{l.indicado.nome}</span>
              <Pontos n={valor(l)} />
              <span className="cer-trilho">
                {l.escolhas
                  ? <>
                    {varios(l.escolhas.primeiras, (k) => <i key={k} className="cer-voto" style={em(tempos.primeira(k), 0.45, { width: `${(PONTOS.primeira / maior) * 100}%` })}><b /></i>)}
                    {varios(l.escolhas.segundas, (k) => <i key={`s${k}`} className="cer-voto" data-segunda="" style={em(tempos.segunda(k), 0.5, { width: `${(PONTOS.segunda / maior) * 100}%` })}><b /></i>)}
                  </>
                  : <i className="cer-cresce" style={em(tempos.primeira(0), 1.1, { width: `${(l.pontos / maior) * 100}%` })}><b /></i>}
              </span>
            </div>
          </li>
        ))}
      </ol>
    </div>
  );
}

function Pontos({ n }: { n: number }) {
  const [numero, palavra] = emPontos(n).split(' ');
  return <span className="cer-placar-pontos"><strong key={n}>{numero}</strong> {palavra}</span>;
}
