import './salao.css';
import { type CSSProperties, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Carta } from '@/carta';
import { ceu } from '@/ceu/contrato';
import { ARCANOS } from '@/dados/arcanos';
import { armazem } from '@/nucleo/armazem';
import { pedirMidia } from '@/nucleo/midias';
import { emPontos, useArcanos, useConfig, useIndicados, useJogadores, useMidia, useRevelados, useTodosIndicados } from '@/nucleo/dados';
import { anunciar } from '@/nucleo/nome';
import type { Arcano, Fase, Indicado, Revelado } from '@/nucleo/tipos';
import { juntar, Nomes } from '@/salas/cerimonia/Nomes';
import { emPalavras, FRASE_DO_EFEITO, montarPlacar } from '@/salas/cerimonia/placar';
import { useAosPoucos } from '../aosPoucos';
import { LegendaDosTrechos, Trechos } from '@/salas/cerimonia/Trechos';
import { som } from '@/som';
import { avisar, Botao, BotaoIcone, Contagem, Folha, Icone, Sigilo, useMovimentoReduzido } from '@/ui';
import { Marca } from '@/ui/marca';

interface Obra { arcano: Arcano; vencedores: Indicado[]; revelado: Revelado }
/** As cartas da primeira vista, na maior tela. Depois delas cada peça nasce de longe, até a vigia dizer o contrário. */
const NA_VISTA = 4;
/** As do fim da noite são as grandes; na parede também. */
const GRANDES = new Set(['hierofante', 'imperador', 'forca', 'copas', 'mundo']);

export default function Salao() {
  const { fase, titulo, agenda, carregando } = useConfig();
  const arcanos = useArcanos();
  const indicados = useTodosIndicados();
  const revelados = useRevelados();
  const obras = useMemo<Obra[]>(() => ARCANOS.flatMap(({ id }) => {
    const arcano = arcanos.find((a) => a.id === id);
    const revelado = revelados[id];
    const vencedores = revelado ? (indicados[id] ?? []).filter((i) => revelado.vencedores[i.id]) : [];
    return arcano && revelado && vencedores.length ? [{ arcano, vencedores, revelado }] : [];
  }), [arcanos, indicados, revelados]);
  const tem = obras.length > 0;
  const [aberta, setAberta] = useState<string>();
  const [juntas, setJuntas] = useState(false);

  useEffect(() => {
    ceu.ajustar(tem ? { horaForcada: 'dia', veu: 0.35, energia: 0.1 } : { veu: 0.35 });
    return ceu.acalmar;
  }, [tem]);

  if (carregando) return null;
  if (!tem) return <Vazio fase={fase} quando={agenda?.cerimoniaAbre} />;
  const k = obras.findIndex((o) => o.arcano.id === aberta);
  const abrir = (id: string) => { som.tocar('virar'); setAberta(id); };
  return (
    <div className="salao" data-juntas={juntas || undefined}>
      <Marca nome="salao" />
      <div className="salao-modos"><Botao tamanho="p" onClick={() => setJuntas(!juntas)}>{juntas ? 'Passear' : 'Ver todas juntas'}</Botao></div>
      {juntas ? <Parede obras={obras} titulo={titulo} aoAbrir={abrir} /> : <Passeio obras={obras} titulo={titulo} encerrado={fase === 'encerrado'} aoAbrir={abrir} />}
      {k >= 0 && <Detalhe obra={obras[k]!} evento={titulo} aoFechar={() => setAberta(undefined)}
        aoIr={obras.length > 1 ? (p) => { som.tocar('passar'); setAberta(obras[(k + p + obras.length) % obras.length]!.arcano.id); } : undefined} />}
    </div>
  );
}

// ---------- antes da hora ----------
const ESPERA: Record<Fase, string> = {
  vespera: 'As paredes estão prontas. Falta a noite acontecer.',
  indicacoes: 'As paredes estão prontas. Vocês ainda estão escolhendo quem merece um lugar nelas.',
  montagem: 'As paredes estão prontas. O mestre está escolhendo quem disputa um lugar nelas.',
  votacao: 'As paredes estão prontas. Os votos de vocês decidem o que vai pendurado aqui.',
  apuracao: 'Os votos fecharam e as cartas já sabem. Você vai saber na cerimônia.',
  cerimonia: 'A cerimônia está no ar. Cada carta revelada sobe para esta parede na mesma hora.',
  encerrado: 'A noite terminou sem nenhuma carta revelada.',
};
function Vazio({ fase, quando }: { fase: Fase; quando?: number }) {
  const falta = quando && quando > armazem().agora() && fase !== 'encerrado' && fase !== 'cerimonia';
  return (
    <div className="salao-vazio">
      <div className="salao-versos" aria-hidden="true"><i className="salao-trilho" />{[0, 1, 2].map((i) => <span key={i} style={{ '--i': i } as CSSProperties}><Fios /><VersoPendurado /></span>)}</div>
      <h1>O salão ainda está vazio</h1>
      <p>{ESPERA[fase]}</p>
      {falta && <div className="salao-falta">Primeira carta em <Contagem ate={quando} /></div>}
      <div className="salao-vazio-acoes">
        {fase === 'cerimonia' && <a className="ui-botao ui-chapa" data-variante="principal" href="#/cerimonia"><span className="ui-botao-texto">Ir para a cerimônia</span></a>}
        <a className="ui-botao ui-chapa" data-variante="secundaria" href="#/ceu"><span className="ui-botao-texto">Voltar ao céu</span></a>
      </div>
    </div>
  );
}
const ARCANO_DE_COSTAS = { id: 'costas', numero: 0, romano: '', nome: '', titulo: '', tintas: { papel: '#7a2140', tinta: '#2a0c29', realce: '#eeb45c' } };
const VersoPendurado = () => <Carta arcano={ARCANO_DE_COSTAS} virada plana largura="clamp(6.5rem, 13dvh, 9.5rem)" />;
const Fios = () => <svg className="salao-fios" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true"><path d="M50 0L8 100M50 0L92 100" vectorEffect="non-scaling-stroke" /></svg>;

// ---------- o passeio ----------
function Passeio({ obras, titulo, encerrado, aoAbrir }: { obras: Obra[]; titulo: string; encerrado: boolean; aoAbrir: (id: string) => void }) {
  const caixa = useRef<HTMLDivElement>(null);
  const reduzido = useMovimentoReduzido();
  const jogadores = useJogadores();
  const [pontas, setPontas] = useState({ inicio: true, fim: false });
  const andou = useRef(false);
  // As que estão longe, à direita, entram depois da primeira vista.
  const [quantas] = useAosPoucos(obras.length, 3, 2);
  const penduradas = Math.min(quantas, obras.length);

  // As cartas penduradas atrasam em relação à parede: uma mola só, cada uma com o seu peso.
  useEffect(() => {
    const c = caixa.current!;
    const pecas = [...c.querySelectorAll<HTMLElement>('.salao-peca')];
    // Onde cada uma está só muda com o tamanho da tela. Perguntar no meio do balanço refaria a conta da página por carta.
    let lugares: [number, number][] = [];
    const medir = new ResizeObserver(() => (lugares = pecas.map((p) => [p.offsetLeft, p.offsetLeft + p.offsetWidth])));
    if (pecas.length) medir.observe(pecas[0]!.parentElement!);
    let [giro, vel, x, pedido, antes] = [0, 0, c.scrollLeft, 0, 0];
    let camera: { x: number; y: number; zoom: number } | null = null;
    const quadro = (t: number) => {
      const dt = Math.min(0.034, (t - (antes || t)) / 1000 || 0.016);
      antes = t;
      const dx = c.scrollLeft - x;
      x = c.scrollLeft;
      const alvo = Math.max(-9, Math.min(9, (dx / dt) * -0.0042));
      vel += ((alvo - giro) * 70 - vel * 5.2) * dt;
      giro += vel * dt;
      const [a, b] = [x - 400, x + c.clientWidth + 400];
      for (const [i, p] of pecas.entries()) {
        const [e, d] = lugares[i] ?? [0, 0];
        if (d < a || e > b) continue;
        p.style.rotate = `${(giro * (0.75 + ((i * 37) % 10) / 20)).toFixed(3)}deg`;
      }
      // O céu anda um pouco junto, bem mais longe.
      camera ??= { ...ceu.cameraAtual() };
      ceu.mirar(camera.x + x * 0.05, camera.y, camera.zoom, 'dedo');
      pedido = Math.abs(giro) + Math.abs(vel) + Math.abs(dx) > 0.02 ? requestAnimationFrame(quadro) : 0;
      if (!pedido) antes = 0;
    };
    const rolou = () => {
      const m = c.scrollWidth - c.clientWidth;
      setPontas((p) => { const n = { inicio: c.scrollLeft < 24, fim: c.scrollLeft > m - 24 }; return p.inicio === n.inicio && p.fim === n.fim ? p : n; });
      if (!reduzido && !pedido) pedido = requestAnimationFrame(quadro);
    };
    c.addEventListener('scroll', rolou, { passive: true });
    rolou();
    return () => {
      medir.disconnect();
      c.removeEventListener('scroll', rolou);
      cancelAnimationFrame(pedido);
    };
  }, [penduradas, reduzido]);

  // Longe da vista a carta nem é composta: só o lugar dela fica, e as contas da página passam por fora.
  useEffect(() => {
    const vigia = new IntersectionObserver((es) => es.forEach((e) => (e.target as HTMLElement).toggleAttribute('data-longe', !e.isIntersecting)), { root: caixa.current, rootMargin: '0px 480px' });
    caixa.current!.querySelectorAll('.salao-peca').forEach((p) => vigia.observe(p));
    return () => vigia.disconnect();
  }, [penduradas]);

  const passo = useCallback((s: 1 | -1) => {
    const c = caixa.current!;
    const meio = c.scrollLeft + c.clientWidth / 2;
    const centros = [...c.querySelectorAll<HTMLElement>('[data-parada]')].map((p) => p.offsetLeft + p.offsetWidth / 2);
    const alvo = s > 0 ? centros.find((x) => x > meio + 20) : centros.findLast((x) => x < meio - 20);
    if (alvo !== undefined) c.scrollTo({ left: alvo - c.clientWidth / 2, behavior: reduzido ? 'auto' : 'smooth' });
  }, [reduzido]);

  // Roda do mouse, setas e arrastar: tudo anda para o lado.
  useEffect(() => {
    const c = caixa.current!;
    let destino = c.scrollLeft;
    let pedido = 0;
    const deslizar = () => {
      const falta = destino - c.scrollLeft;
      if (Math.abs(falta) < 1) return void (pedido = 0);
      c.scrollLeft += Math.sign(falta) * Math.max(1, Math.abs(falta) * 0.14);
      pedido = requestAnimationFrame(deslizar);
    };
    const roda = (e: WheelEvent) => {
      if (e.ctrlKey || Math.abs(e.deltaX) > Math.abs(e.deltaY)) return;
      e.preventDefault();
      if (!pedido) destino = c.scrollLeft;
      destino = Math.max(0, Math.min(c.scrollWidth - c.clientWidth, destino + e.deltaY * (e.deltaMode ? 40 : 1.4)));
      if (reduzido) c.scrollLeft = destino;
      else pedido ||= requestAnimationFrame(deslizar);
    };
    const tecla = (e: KeyboardEvent) => {
      if ('folha' in document.documentElement.dataset || (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft')) return;
      e.preventDefault();
      passo(e.key === 'ArrowRight' ? 1 : -1);
    };
    let de: { x: number; rolagem: number; id: number } | null = null;
    let [ultimo, ritmo] = [0, 0];
    const desce = (e: PointerEvent) => {
      if (e.pointerType !== 'mouse' || e.button) return;
      cancelAnimationFrame(pedido);
      pedido = 0;
      de = { x: e.clientX, rolagem: c.scrollLeft, id: e.pointerId };
      andou.current = false;
      [ultimo, ritmo] = [e.clientX, 0];
    };
    const move = (e: PointerEvent) => {
      if (!de) return;
      if (!andou.current && Math.abs(e.clientX - de.x) > 6) {
        andou.current = true;
        c.dataset.arrastando = '';
      }
      if (!andou.current) return;
      c.scrollLeft = de.rolagem - (e.clientX - de.x);
      ritmo = ritmo * 0.7 + (ultimo - e.clientX) * 0.3;
      ultimo = e.clientX;
    };
    const sobe = () => {
      if (!de) return;
      de = null;
      delete c.dataset.arrastando;
      if (!andou.current || reduzido) return;
      destino = Math.max(0, Math.min(c.scrollWidth - c.clientWidth, c.scrollLeft + ritmo * 16));
      pedido ||= requestAnimationFrame(deslizar);
    };
    c.addEventListener('wheel', roda, { passive: false });
    c.addEventListener('pointerdown', desce);
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', sobe);
    window.addEventListener('keydown', tecla);
    return () => {
      cancelAnimationFrame(pedido);
      c.removeEventListener('wheel', roda);
      c.removeEventListener('pointerdown', desce);
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', sobe);
      window.removeEventListener('keydown', tecla);
    };
  }, [passo, reduzido]);

  return (
    <>
      <div ref={caixa} className="salao-passeio" onClickCapture={(e) => { if (andou.current) { e.stopPropagation(); e.preventDefault(); andou.current = false; } }}>
        <div className="salao-parede">
          <i className="salao-trilho" />
          <header className="salao-abertura" data-parada="">
            <h1>Salão dos vencedores</h1>
            <p>{obras.length === 1 ? 'Uma carta' : `${obras.length} cartas`} de {titulo}. {encerrado ? 'Ande sem pressa e toque numa delas para ver a história inteira.' : 'As próximas sobem para a parede assim que forem reveladas.'}</p>
          </header>
          <ul>{obras.slice(0, penduradas).map((o, i) => <Peca key={o.arcano.id} obra={o} i={i} aoAbrir={() => aoAbrir(o.arcano.id)} />)}</ul>
          {encerrado && (
            <footer className="salao-saida" data-parada="">
              <h2>Foi isto que a mesa contou</h2>
              <ul>{jogadores.map((j) => <li key={j.id}><Sigilo indice={j.sigilo} tamanho="2rem" />{anunciar(j)}</li>)}</ul>
            </footer>
          )}
        </div>
      </div>
      <BotaoIcone className="salao-seta" data-lado="e" icone="esquerda" rotulo="Voltar uma carta" dica="nenhuma" comFundo comSom={false} disabled={pontas.inicio} onClick={() => passo(-1)} />
      <BotaoIcone className="salao-seta" data-lado="d" icone="direita" rotulo="Próxima carta" dica="nenhuma" comFundo comSom={false} disabled={pontas.fim} onClick={() => passo(1)} />
    </>
  );
}

function Peca({ obra: { arcano, vencedores }, i, aoAbrir }: { obra: Obra; i: number; aoAbrir: () => void }) {
  const grande = GRANDES.has(arcano.id);
  return (
    <li className="salao-peca" data-parada="" data-grande={grande || undefined} data-par={vencedores.length > 1 || undefined} data-longe={i >= NA_VISTA ? '' : undefined} style={{ '--fio': [0.35, 1, 0.1, 0.7, 0.5][i % 5], '--n': vencedores.length } as CSSProperties}>
      <Fios />
      <button type="button" onClick={aoAbrir} onFocus={(e) => e.currentTarget.matches(':focus-visible') && e.currentTarget.scrollIntoView({ inline: 'center', block: 'nearest' })} aria-label={`${arcano.titulo}: ${juntar(vencedores.map((v) => v.nome))}. Abrir.`}>
        <span className="salao-cartas">{vencedores.map((v) => <Vencedora key={v.id} arcano={arcano} v={v} largura="var(--carta)" sizes="320px" />)}</span>
        <span className="salao-placa ui-chapa"><small>{arcano.titulo}</small><strong><Nomes nomes={vencedores.map((v) => v.nome)} /></strong></span>
      </button>
    </li>
  );
}
function Vencedora({ arcano, v, ...resto }: { arcano: Arcano; v: Indicado; largura: string; sizes: string; interativa?: boolean; vencedora?: boolean }) {
  const imagem = useMidia(v.midiaId);
  return <Carta vencedora plana arcano={arcano} indicado={{ nome: v.nome, origem: v.origem, imagem }} {...resto} />;
}

// ---------- todas juntas ----------
function Parede({ obras, titulo, aoAbrir }: { obras: Obra[]; titulo: string; aoAbrir: (id: string) => void }) {
  // O lugar de cada uma já nasce guardado; a carta se monta em levas e só então aparece.
  const [prontas] = useAosPoucos(obras.length, 4, 3);
  return (
    <div className="salao-juntas">
      <h1>{titulo}</h1>
      <ul>
        {obras.map(({ arcano, vencedores }, i) => (
          <li key={arcano.id} data-falta={i >= prontas || undefined} style={{ '--i': i } as CSSProperties}>
            <button type="button" onClick={() => aoAbrir(arcano.id)} aria-label={`${arcano.titulo}: ${juntar(vencedores.map((v) => v.nome))}. Abrir.`}>
              <span className="salao-monte">{i < prontas && vencedores.map((v) => <Vencedora key={v.id} arcano={arcano} v={v} largura="var(--carta)" sizes="240px" vencedora={false} />)}</span>
              <small>{arcano.titulo}</small><strong><Nomes nomes={vencedores.map((v) => v.nome)} /></strong>
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}

// ---------- uma obra de perto ----------
/** Quanto a carta fica aberta antes de montar a imagem: quem só está passando não gasta com isso. */
const MONTA_EM = 900;
function Detalhe({ obra, evento, aoFechar, aoIr }: { obra: Obra; evento: string; aoFechar: () => void; aoIr?: (passo: 1 | -1) => void }) {
  const { arcano, vencedores, revelado } = obra;
  const { valor: todos } = useIndicados(arcano.id);
  const [fazendo, setFazendo] = useState<'baixar' | 'mandar'>();
  const placar = useMemo(() => (revelado.placar ? montarPlacar(todos, revelado) : null), [todos, revelado]);
  const outros = placar ? [] : todos.filter((i) => !revelado.vencedores[i.id]);
  const empate = vencedores.length > 1;
  const ir = useRef(aoIr);
  ir.current = aoIr;
  useEffect(() => {
    const tecla = (e: KeyboardEvent) => {
      if (e.key === 'ArrowRight') ir.current?.(1);
      else if (e.key === 'ArrowLeft') ir.current?.(-1);
    };
    window.addEventListener('keydown', tecla);
    return () => window.removeEventListener('keydown', tecla);
  }, []);

  const montar = async () => {
    const { desenharPremio } = await import('./imagem');
    const fotos = Object.fromEntries((await Promise.all(vencedores.map(async (v) => [v.id, v.midiaId ? await pedirMidia(v.midiaId) : null] as const))).filter((x): x is readonly [string, string] => !!x[1]));
    const png = await desenharPremio({ arcano, vencedores, fotos }, evento);
    return new File([png], `${evento} ${arcano.titulo}`.normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^\w]+/g, '-').replace(/^-|-$/g, '').toLowerCase() + '.png', { type: 'image/png' });
  };
  // O Safari só deixa compartilhar até cinco segundos depois do toque: a imagem já espera pronta.
  const pronta = useRef<{ obra: Obra; arquivo: Promise<File> }>(undefined);
  const imagem = () => {
    if (pronta.current?.obra !== obra) {
      const arquivo = montar();
      pronta.current = { obra, arquivo };
      arquivo.catch(() => { if (pronta.current?.arquivo === arquivo) pronta.current = undefined; });
    }
    return pronta.current!.arquivo;
  };
  const adiantar = useRef(imagem);
  adiantar.current = imagem;
  useEffect(() => {
    if (typeof navigator.share !== 'function') return;
    const t = setTimeout(() => void adiantar.current().catch(() => {}), MONTA_EM);
    return () => clearTimeout(t);
  }, [obra]);
  const baixar = (arquivo: File) => {
    const url = URL.createObjectURL(arquivo);
    Object.assign(document.createElement('a'), { href: url, download: arquivo.name }).click();
    setTimeout(() => URL.revokeObjectURL(url), 10_000);
    avisar({ texto: 'A carta foi para os seus downloads.' });
  };
  const fazer = async (modo: 'baixar' | 'mandar') => {
    setFazendo(modo);
    try {
      const arquivo = await imagem();
      if (modo === 'mandar' && navigator.canShare?.({ files: [arquivo] })) {
        await navigator.share({ files: [arquivo], text: `${arcano.titulo}: ${juntar(vencedores.map((v) => v.nome))}` });
      } else baixar(arquivo);
    } catch (e) {
      const { name } = e as Error;
      if (name === 'NotAllowedError') avisar({ tipo: 'info', texto: 'A carta está pronta. Toque de novo para compartilhar.' });
      else if (name !== 'AbortError') avisar({ tipo: 'erro', texto: 'Não consegui montar a imagem. Pode ser a conexão ou uma versão nova do site.', acao: { rotulo: 'Recarregar a página', aoTocar: () => location.reload() } });
    } finally {
      setFazendo(undefined);
    }
  };

  return (
    <Folha aberta aoFechar={aoFechar} titulo={arcano.titulo} descricao={arcano.pergunta} tamanho="g"
      rodape={<>
        {aoIr && <span className="salao-vizinhas"><BotaoIcone icone="esquerda" rotulo="Carta anterior" dica="cima" onClick={() => aoIr(-1)} /><BotaoIcone icone="direita" rotulo="Próxima carta" dica="cima" onClick={() => aoIr(1)} /></span>}
        <Botao icone="baixar" gravando={fazendo === 'baixar'} disabled={!!fazendo} onClick={() => void fazer('baixar')}>Baixar a carta</Botao>
        {typeof navigator.share === 'function' && <Botao variante="principal" icone="compartilhar" gravando={fazendo === 'mandar'} disabled={!!fazendo} onClick={() => void fazer('mandar')}>Compartilhar</Botao>}
      </>}>
      <div className="salao-detalhe" key={arcano.id} data-par={empate || undefined}>
        <div className="salao-detalhe-cartas">{vencedores.map((v) => <Vencedora key={v.id} arcano={arcano} v={v} interativa largura={empate ? 'clamp(8rem, 38vw, 10.5rem)' : 'clamp(12rem, 50vw, 17rem)'} sizes="340px" />)}</div>
        <div className="salao-detalhe-texto">
          {empate && <p className="salao-empate">Empate</p>}
          {vencedores.map((v) => (
            <section key={v.id}>
              <h3>{v.nome}</h3>
              {v.origem && <p className="salao-origem">{v.origem}</p>}
              {v.detalhe && <p className="salao-historia">{v.detalhe}</p>}
            </section>
          ))}
          {placar && placar.linhas.length > 0 && (
            <div className="salao-outros">
              <h4>O placar</h4>
              {placar.efeito && <p className="salao-virada">{FRASE_DO_EFEITO[placar.efeito]}.</p>}
              {placar.decidido && <p className="salao-virada">Empate em pontos. O mestre decidiu.</p>}
              <ul data-placar="">
                {placar.linhas.map((l) => (
                  <li key={l.indicado.id} data-venceu={l.venceu || undefined}>
                    <span className="so-leitor">{emPalavras(l)}{l.venceu && '. Venceu'}</span>
                    <span aria-hidden="true">{l.venceu && <Icone nome="coroa" />}{l.indicado.nome}</span>
                    <em aria-hidden="true">{emPontos(l.pontos)}</em>
                    <Trechos pontos={l.pontos} primeiras={l.escolhas?.primeiras} maior={placar.maior} />
                  </li>
                ))}
              </ul>
              {placar.emPartes && <LegendaDosTrechos />}
            </div>
          )}
          {outros.length > 0 && (
            <div className="salao-outros">
              <h4>Também concorreram</h4>
              <ul>{outros.map((i) => <li key={i.id}><span>{i.nome}{i.origem && <small>{i.origem}</small>}</span></li>)}</ul>
            </div>
          )}
        </div>
      </div>
    </Folha>
  );
}
