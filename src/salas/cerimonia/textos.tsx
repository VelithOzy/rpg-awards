/** O que se lê enquanto as cartas andam. */
import { type CSSProperties, type RefObject, useLayoutEffect, useMemo, useRef, useState } from 'react';
import type { Arcano, Indicado, Revelado } from '@/nucleo/tipos';
import { Contagem } from './Contagem';
import { caber, colar, Letras, linhasDe, useCaber, useFontes } from './letra';
import { montarPlacar } from './placar';
import { Nomes } from './Nomes';
import { baixo, BARRA, CONTAGEM, EMBARALHOU, type Mesa, lugarNaFila, NOME, peDaHistoria, PISO, poseVencedora, larguraBase, quadroDaContagem, unidade } from './poses';
import { Ancora, em, raizDoTempo, useMarco, usePalcoVivo, useT0 } from './tempo';
import { Marca } from '@/ui/marca';

/** Altura da origem e da história como cerimonia.css as desenha: o nome fica com o que sobra. */
function alturaDaHistoria({ origem, detalhe }: Indicado, largura: number, { w, h, emPe, telao }: ReturnType<typeof usePalcoVivo>, maximo = Infinity): number {
  const u = unidade({ w, h, emPe });
  const f = telao ? 1.14 : 1;
  const corpo = Math.max(16, u * f * (emPe ? 2.3 : 2.15));
  return (origem ? Math.max(PISO, u * f * 2) * 1.25 + u * (emPe ? 0.8 : 1.4) : 0)
    + (detalhe ? Math.min(maximo, linhasDe(detalhe, corpo, Math.min(largura, corpo * 25))) * corpo * 1.38 + u * (emPe ? 0.8 : 1.2) : 0);
}

/** O nome da categoria no alto, enquanto as cartas dela estão na mesa. */
function Faixa({ arcano, inicio = 0.2 }: { arcano: Arcano; inicio?: number }) {
  const { w, h, emPe } = usePalcoVivo();
  const corpo = useCaber(arcano.titulo, emPe ? { largura: w * 0.88, linhas: 2, max: Math.min(w * 0.105, h * 0.048) } : { largura: w * 0.62, linhas: 1, max: h * 0.076 });
  return <h2 className="cer-faixa cer-surge" style={em(inicio, 0.9, { fontSize: corpo })}>{arcano.titulo}</h2>;
}

export function TextoDosIndicados({ arcano, indicados, inicios, desde, mesa }: { arcano: Arcano; indicados: Indicado[]; inicios: number[]; desde: number; mesa: Mesa }) {
  const t0 = useT0(desde);
  const { h, emPe, telao } = usePalcoVivo();
  const n = indicados.length;
  // Deitado, a história de cada um vai embaixo da carta. Se alguma não couber legível, ficam só os nomes.
  const fila = lugarNaFila(0, mesa);
  const corpo = Math.max(PISO, unidade(mesa) * (telao ? 1.14 : 1) * (n >= 7 ? 1.12 : n >= 5 ? 1.32 : 1.5));
  const cabe = !emPe && indicados.every((x) => linhasDe(x.detalhe ?? '', corpo, fila.coluna) * corpo * 1.32 < h / 2 - fila.y - fila.alto / 2 - h * 0.028 - BARRA);
  // -1 antes do primeiro, n quando todos estão à vista.
  const foco = useMarco(desde, inicios) - 1;
  const atual = indicados[foco];
  return (
    <div className="cer-textos" style={raizDoTempo(t0)}>
      <Faixa arcano={arcano} />
      {atual && <Ancora key={atual.id} desde={desde}><Destaque indicado={atual} inicio={inicios[foco]! + 0.75} fim={inicios[foco + 1]!} conta={`${foco + 1} de ${n}`} /></Ancora>}
      {foco >= n && <Ancora desde={desde}>
        <ul className="cer-fila">
          {indicados.map((x, i) => {
            const l = lugarNaFila(i, mesa);
            const lugar: CSSProperties = emPe
              ? { left: `calc(50% + ${l.x + l.largo / 2 + mesa.w * 0.045}px)`, top: h / 2 + l.y, width: l.coluna, translate: '0 -50%', maxHeight: l.linha }
              : { left: `calc(50% + ${l.x - l.coluna / 2}px)`, top: h / 2 + l.y + l.alto / 2 + h * 0.028, width: l.coluna };
            return (
              <li key={x.id} style={lugar}>
                <div className="cer-surge" style={em(inicios[n]! + 0.75 + i * 0.09, 0.7)}>
                  {!cabe && <strong style={{ fontSize: caber(x.nome, { largura: l.coluna * 0.98, linhas: 2, max: emPe ? Math.min(l.linha * 0.27, mesa.w * 0.066) : h * 0.06, min: 17 }) }}>{colar(x.nome)}</strong>}
                  {emPe && x.origem && <small>{x.origem}</small>}
                  {cabe && x.detalhe && <p style={{ fontSize: corpo }}>{x.detalhe}</p>}
                </div>
              </li>
            );
          })}
        </ul>
      </Ancora>}
    </div>
  );
}

function Destaque({ indicado, inicio, fim, conta }: { indicado: Indicado; inicio: number; fim: number; conta: string }) {
  const palco = usePalcoVivo();
  const { w, h, emPe, aparo } = palco;
  const historia = alturaDaHistoria(indicado, emPe ? w * 0.9 : w * 0.46 - aparo, palco);
  const corpo = useCaber(indicado.nome, emPe ? { largura: w * 0.86, linhas: 2, max: h * 0.056, alto: h * 0.37 - BARRA - historia } : { largura: w * 0.43 - aparo, linhas: 3, max: h * 0.135, alto: h * 0.67 - historia });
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

const FRASES = ['Ninguém respira.', 'O mestre está com a mão no baralho.', 'Falta só virar.', 'O céu também está esperando.'];
/** Com uma carta só na mesa, não há dúvida de qual é. */
const frasesPara = (quantas: number) => (quantas > 1 ? ['Uma destas cartas já sabe.', ...FRASES, 'Quem vocês acham que é?'] : ['Esta carta já sabe.', ...FRASES]);
const TROCA = 8;
export function TextoDoSuspense({ arcano, quantas, desde }: { arcano: Arcano; quantas: number; desde: number }) {
  const t0 = useT0(desde);
  // Marcos de sobra: uma hora de suspense é mais do que qualquer grupo aguenta.
  const k = useMarco(desde, TROCAS);
  const frases = frasesPara(quantas);
  return (
    <div className="cer-textos cer-suspense" style={raizDoTempo(t0)}>
      <Faixa arcano={arcano} inicio={0} />
      {k > 0 && <Ancora key={k} desde={desde}><p className="cer-frase cer-sopra" style={em(TROCAS[k - 1]!, TROCA)}>{frases[(k - 1) % frases.length]}</p></Ancora>}
    </div>
  );
}
const TROCAS = Array.from({ length: 450 }, (_, i) => EMBARALHOU + 1.6 + i * TROCA);

export function TextoDaRevelacao({ arcano, indicados, revelado, desde, mesa }: { arcano: Arcano; indicados: Indicado[]; revelado: Revelado; desde: number; mesa: Mesa }) {
  const palco = usePalcoVivo();
  const { w, h, emPe, aparo } = palco;
  const vencedores = indicados.filter((i) => revelado.vencedores[i.id]);
  const empate = vencedores.length > 1;
  const placar = useMemo(() => (revelado.placar ? montarPlacar(indicados, revelado) : null), [indicados, revelado]);
  // O nome só entra no documento quando já pode ser lido.
  const podeLer = useMarco(desde, [NOME - 0.6, CONTAGEM - 0.2]);
  const contando = !!placar?.linhas.length && podeLer > 1;
  const nomes = vencedores.map((v) => v.nome);
  const quantas = nomes.length;
  const lugar = poseVencedora(0, Math.max(1, quantas), mesa);
  const pe = h / 2 + lugar.y + (larguraBase(mesa) * lugar.escala * 6) / 7;
  const livre = peDaHistoria(mesa, quantas, !!placar);
  // Num celular deitado as cartas do empate já nascem de lado, e os nomes também.
  const deLado = empate && baixo(mesa);
  // O que sobra para o nome, tirando a categoria em cima e a história embaixo.
  const altoCom = (linhas?: number) => empate ? (h * 0.89 - (deLado ? 0 : pe) - BARRA) / (quantas + 0.6 * (quantas - 1))
    : h - (emPe ? pe + h * 0.032 : h * 0.08) - livre - h * 0.082 - (vencedores[0] ? alturaDaHistoria(vencedores[0], emPe ? w * 0.92 : w * 0.465 - aparo, palco, linhas) : 0);
  useFontes();
  const caberCom = (nome: string, alto: number) => caber(nome, empate
    ? { largura: w * (deLado ? 0.44 : 0.9) - aparo, linhas: emPe || deLado ? 2 : 1, max: emPe ? w * 0.115 : h * (deLado ? 0.12 : 0.086), alto }
    : emPe ? { largura: w * 0.92, linhas: 3, max: h * 0.094, alto } : { largura: w * 0.455 - aparo, linhas: 4, max: h * 0.215, alto: Math.min(alto, h * 0.54) });
  // Em celular baixo, a história cede linhas: o nome é o que todos esperaram para ler. Ela fica inteira no salão.
  let linhas = 7;
  if (emPe && !empate) while (linhas > 3 && nomes.some((n) => caberCom(n, altoCom(linhas)) < Math.min(w * 0.08, caberCom(n, altoCom(3))))) linhas--;
  const cabem = nomes.map((n) => caberCom(n, altoCom(emPe ? linhas : undefined)));
  const corpo = Math.min(...cabem);
  // Empatados quase do mesmo tamanho: um nome comprido não apaga os outros, nem um curto parece ganhar.
  const corpos = cabem.map((c) => Math.min(c, corpo * 1.35));
  const corpoTitulo = useCaber(arcano.titulo, emPe || empate ? { largura: w * 0.88, linhas: 1, max: h * 0.046 } : { largura: w * 0.44 - aparo, linhas: 1, max: h * 0.058 });
  const bloco = useRef<HTMLDivElement>(null);
  const quadro = quadroDaContagem(mesa, placar?.linhas.length || 1);
  for (const parte of [quadro.nome, quadro.placar]) parte.largura -= aparo;
  const ceder = useCederEspaco(bloco, contando ? quadro.nome : null, [corpo, Math.max(...corpos), corpoTitulo, w, h]);
  const v = vencedores[0];
  if (!podeLer || !v) return null;
  const letras = nomes.join('').length;
  const passo = Math.min(0.07, 1.1 / letras);
  const depois = NOME + letras * passo + 0.5;
  return (
    <div className="cer-textos cer-revela" data-empate={empate || undefined} data-contando={contando || undefined} style={{ '--pe': `${pe}px` } as CSSProperties}>
      {palco.aoVivo && <Marca nome="festa" />}
      <Ancora desde={desde}><div ref={bloco} className="cer-revela-nome" style={{ ...(!emPe && !empate && { bottom: livre }), ...(deLado && { left: '51%', top: 0, bottom: BARRA, justifyContent: 'center' }), ...ceder }}>
        <p className="cer-revela-cat cer-surge" style={em(NOME + 0.1, 0.8, { fontSize: corpoTitulo })}>{empate ? `Empate em ${arcano.titulo}` : arcano.titulo}</p>
        <h2 style={{ fontSize: corpo }}>
          <Nomes nomes={nomes}>{(nome, i) => <span style={{ fontSize: corpos[i] }}><Letras texto={nome} inicio={NOME + nomes.slice(0, i).join('').length * passo} passo={passo} dura={1.1} efeito="cer-letra-ouro" /></span>}</Nomes>
        </h2>
        {!empate && v.origem && <div className={baixo(mesa) ? 'cer-historia' : undefined}><p className="cer-origem cer-surge" style={em(depois, 0.8)}>{v.origem}</p></div>}
        {!empate && v.detalhe && <div className="cer-historia"><p className="cer-detalhe cer-surge" style={em(depois + 0.4, 0.9, emPe ? { WebkitLineClamp: linhas } : undefined)}>{v.detalhe}</p></div>}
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
