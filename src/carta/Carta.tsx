import { memo, useCallback, useEffect, useImperativeHandle, useLayoutEffect, useRef, useState } from 'react';
import { arteDe, zoomDoDetalhe } from '@/dados/arte';
import { enderecoDa, temCores } from '@/nucleo/midias';
import { som } from '@/som';
import { useMovimentoReduzido } from '@/ui/useMovimentoReduzido';
import type { CartaProps } from './contrato';
import { naFolga } from '@/salas/aosPoucos';
import { animar, assinarGiroscopio, Mola } from './fisica';
import { ORDINAL } from './ordinal';
import { Verso } from './Verso';
import './carta.css';

/** Imagens que já apareceram uma vez não repetem a revelação. */
const reveladas = new Set<string>();

const MEDIDA_SERVE = /^[\d.]+(px|rem|vw)$|^(clamp|min|max|calc)\([^%]*\)$/;

/** Largura de uma palavra, em corpos, com folga: "Grommo" ocupa bem mais que "Lívia". */
const larguraDe = (palavra: string) =>
  [...palavra].reduce((t, l) => t + (/[MW]/.test(l) ? 0.95 : /[mw]/.test(l) ? 0.75 : /[A-ZÀ-Ý]/.test(l) ? 0.62 : /[ijlrtf'’.-]/.test(l) ? 0.33 : 0.47), 0);

/** Corpo da letra em cqw: o maior que cabe na placa sem quebrar palavra. */
function corpoDoNome(nome: string, tipo: 'arcano' | 'comImagem' | 'semImagem'): number {
  const n = nome.length;
  const cabe = 80 / Math.max(...nome.split(/\s+/).map(larguraDe));
  if (tipo === 'arcano') return Math.min(14.5, Math.max(9, 80 / (n * 0.43)));
  const faixas: [number, number][] =
    tipo === 'comImagem'
      ? [[12, 13.5], [22, 11.5], [36, 9.6], [54, 8], [80, 7]]
      : [[6, 27], [10, 21], [18, 16.5], [30, 13.2], [46, 11], [62, 9.6], [80, 8.6]];
  return Math.min(cabe, faixas.find(([ate]) => n <= ate)?.[1] ?? 6.6);
}

/** Na mesa são várias: quem não mudou não se redesenha porque a vizinha mudou. */
export const Carta = memo(function Carta({
  arcano, indicado, quadro, largura = '12rem', virada = false, interativa = false, selada = false, marcada, apagada = false,
  vencedora = false, prioridade = false, sizes, plana = false, aoTocar, rotulo, className, style, aoVirar, comSom = true,
  espera, selecionada, tabIndex, verso, ref,
}: CartaProps) {
  const raiz = useRef<HTMLElement>(null);
  const corpo = useRef<HTMLSpanElement>(null);
  const sombra = useRef<HTMLSpanElement>(null);
  const reduzido = useMovimentoReduzido();
  useImperativeHandle(ref, () => raiz.current!, []);

  // rx/ry inclinam; giro vira; alto levanta (ponteiro); lx/ly movem a luz.
  const [m] = useState(() => ({
    rx: new Mola(0, 190, 17), ry: new Mola(0, 190, 17), alto: new Mola(0, 220, 20),
    lx: new Mola(0, 150, 20), ly: new Mola(0, 150, 20),
    giro: new Mola(virada ? 180 : 0, 82, 13.5),
    pousou: null as null | (() => void),
    chapada: false, lado: '', chapas: [] as HTMLElement[], reflexos: [] as HTMLElement[],
  }));
  // O lado de baixo só existe se um dia for visto: a carta que nasce virada ganha a frente na primeira folga, e o verso só vem com a virada.
  const [temFrente, setTemFrente] = useState(!virada);
  const [temVerso, setTemVerso] = useState(virada);
  if (!virada && !temFrente) setTemFrente(true);
  if (virada && !temVerso) setTemVerso(true);
  useEffect(() => (temFrente || plana ? undefined : naFolga(() => setTemFrente(true))), [temFrente, plana]);

  const pintar = useCallback(() => {
    const c = corpo.current;
    const s = sombra.current;
    if (!c || !s || m.chapada) return;
    const g = (m.giro.x * Math.PI) / 180;
    // A carta sai da mesa na metade da virada e volta: seno do giro.
    const arco = Math.abs(Math.sin(g));
    const alto = m.alto.x * 5 + arco * 30;
    c.style.transform =
      `perspective(440cqw) translate3d(0,${(-m.alto.x * 1.2 - arco * 5).toFixed(2)}cqw,${alto.toFixed(2)}cqw) ` +
      `rotateX(${(m.rx.x + arco * 7).toFixed(2)}deg) rotateY(${(m.ry.x + m.giro.x).toFixed(2)}deg) rotateZ(${(arco * -3.5).toFixed(2)}deg)`;
    const lado = Math.cos(g) >= 0 ? 'frente' : 'verso';
    if (lado !== m.lado) {
      m.lado = c.dataset.lado = lado;
      m.chapas = [...c.querySelectorAll<HTMLElement>(`.carta-${lado} .carta-folha > i`)];
      m.reflexos = [...c.querySelectorAll<HTMLElement>(`.carta-${lado} .carta-brilho > i`)];
    }
    // A chapa de metal sobra só até aqui; além disso a máscara ficaria vazia.
    const lx = Math.max(-1.3, Math.min(1.3, m.lx.x + Math.sin(g) * 0.9));
    const ly = m.ly.x;
    // Direto em quem anda: uma variável no corpo refaria o estilo da carta inteira a cada quadro.
    for (const i of m.chapas) i.style.translate = `${(lx * 16).toFixed(2)}% ${(ly * 12).toFixed(2)}%`;
    for (const i of m.reflexos) i.style.translate = `${(lx * 26).toFixed(2)}% ${(ly * 28).toFixed(2)}%`;
    const abre = Math.max(0.16, Math.abs(Math.cos(g)));
    s.style.transform =
      `translate(${(-m.ry.x * 0.16).toFixed(2)}cqw,${(1.6 + alto * 0.3 + m.rx.x * 0.12).toFixed(2)}cqw) ` +
      `scale(${(abre * (1 - alto * 0.002)).toFixed(3)},${(1 - alto * 0.0015).toFixed(3)})`;
    s.style.opacity = (0.62 - Math.min(0.34, alto * 0.009)).toFixed(3);
  }, [m]);

  const [mover] = useState(() => (dt: number) => {
    let vivo = false;
    for (const k of ['rx', 'ry', 'alto', 'lx', 'ly'] as const) vivo = m[k].passo(dt, 0.004) || vivo;
    const girando = m.giro.passo(dt, 0.08);
    if (!girando && m.pousou) {
      const p = m.pousou;
      m.pousou = null;
      p();
    }
    pintar();
    return vivo || girando;
  });

  /** Já de costas, com um verso escrito: sem 3D o texto fica nítido, e tocar e rolar funcionam em qualquer navegador. */
  const [pousada, setPousada] = useState(virada);
  const chapada = (plana || Boolean(verso && virada && pousada)) && !interativa;
  useLayoutEffect(() => {
    m.chapada = chapada;
    if (!chapada) return pintar();
    corpo.current!.style.transform = sombra.current!.style.transform = sombra.current!.style.opacity = '';
  }, [chapada, pintar, m]);

  // ---------- virada ----------
  const primeira = useRef(true);
  const [fusao, setFusao] = useState(false);
  const avisar = useRef(aoVirar);
  avisar.current = aoVirar;
  useLayoutEffect(() => {
    if (primeira.current) {
      primeira.current = false;
      return;
    }
    const alvo = virada ? 180 : 0;
    if (m.giro.alvo === alvo) return;
    const lado = virada ? 'verso' : 'frente';
    if (comSom) som.tocar('virar');
    setPousada(reduzido && virada);
    if (reduzido) {
      m.giro.saltar(alvo);
      pintar();
      setFusao(true);
      const t = setTimeout(() => {
        setFusao(false);
        avisar.current?.(lado);
      }, 260);
      return () => clearTimeout(t);
    }
    m.giro.alvo = alvo;
    m.pousou = () => {
      setPousada(virada);
      avisar.current?.(lado);
    };
    animar(mover);
    return undefined;
    // O som e o modo reduzido valem no instante da virada; mudar depois não vira de novo.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [virada]);
  useEffect(() => () => void (m.pousou = null), [m]);

  // ---------- luz e inclinação ----------
  const responde = interativa && !reduzido;
  const inclinar = useCallback(
    (x: number, y: number, alto: number, forca = 1) => {
      m.rx.alvo = -y * 11 * forca;
      m.ry.alvo = x * 14 * forca;
      m.lx.alvo = x;
      m.ly.alvo = y;
      m.alto.alvo = alto;
      animar(mover);
    },
    [m, mover],
  );
  const caixa = useRef<DOMRect | null>(null);
  const noPonteiro = (e: React.PointerEvent) => {
    const r = (caixa.current ??= raiz.current!.getBoundingClientRect());
    const x = Math.max(-1, Math.min(1, ((e.clientX - r.left) / r.width) * 2 - 1));
    const y = Math.max(-1, Math.min(1, ((e.clientY - r.top) / r.height) * 2 - 1));
    inclinar(x, y, 1);
  };
  const repousar = () => {
    caixa.current = null;
    inclinar(0, 0, 0);
  };
  useEffect(() => {
    if (!responde) {
      if (m.rx.alvo || m.ry.alvo || m.alto.alvo || m.lx.alvo || m.ly.alvo) inclinar(0, 0, 0);
      return;
    }
    if (!window.matchMedia('(hover: none)').matches) return;
    let largar: (() => void) | null = null;
    const vigia = new IntersectionObserver(([e]) => {
      if (e?.isIntersecting) largar ??= assinarGiroscopio((x, y) => inclinar(x, y, 0, 0.55));
      else {
        largar?.();
        largar = null;
      }
    });
    vigia.observe(raiz.current!);
    return () => {
      vigia.disconnect();
      largar?.();
    };
  }, [responde, inclinar, m]);

  // ---------- conteúdo ----------
  const tipo = !indicado ? 'arcano' : indicado.imagem || quadro ? 'comImagem' : 'semImagem';
  const nome = indicado?.nome ?? arcano.nome;
  const legenda = indicado ? indicado.origem : arcano.titulo;
  const { papel, tinta, realce } = arcano.tintas;
  const doLacre = typeof selada === 'string' ? selada : undefined;
  const descricao =
    rotulo ??
    (virada
      ? 'Carta virada para baixo'
      : [nome, legenda, doLacre ? `${ORDINAL[doLacre]} escolha, com o seu lacre` : selada ? 'com o seu lacre' : marcada && `${ORDINAL[marcada]} escolha, falta selar`, vencedora && 'vencedora'].filter(Boolean).join(', '));

  // O lacre só cai com estrondo quando aparece depois da carta.
  const jaSelada = useRef(!!selada);
  const carimbar = selada && !jaSelada.current;
  useEffect(() => void (jaSelada.current = !!selada), [selada]);

  const miolo = (
    <>
      {vencedora && <span className="carta-aura"><i /></span>}
      <span ref={sombra} className="carta-sombra" />
      <span ref={corpo} className="carta-corpo" data-fusao={fusao || undefined} data-plana={chapada || undefined}>
        {!chapada && <><span className="carta-lateral carta-lateral-e" /><span className="carta-lateral carta-lateral-d" /></>}
        {temFrente && <span className="carta-face carta-frente">
          <Gravura arcanoId={arcano.id} imagem={indicado?.imagem} nome={indicado?.nome} quadro={quadro} detalhe={tipo === 'semImagem'} numero={arcano.numero}
            prioridade={prioridade} sizes={sizes ?? (MEDIDA_SERVE.test(largura) ? largura : '(max-width: 640px) 60vw, 320px')} />
          <span className="carta-placa">
            <span className="carta-olho"><span className="carta-folha carta-folha-olho"><i /></span></span>
            <span className="carta-nomes">
              <span className="carta-nome" data-longo={nome.length > 34 || undefined}>{nome}</span>
              {legenda && <span className="carta-legenda">{legenda}</span>}
            </span>
          </span>
          <span className="carta-tinta" />
          <span className="carta-folha carta-folha-frente"><i /></span>
          <span className="carta-numero" data-n={arcano.romano.length}>{arcano.romano}</span>
          <span className="carta-grao" />
          <span className="carta-brilho"><i /></span>
          <span className="carta-recuo" />
          {selada ? <span className="carta-lacre" data-escolha={doLacre} data-carimbar={carimbar || undefined}>{doLacre && ORDINAL[doLacre]}</span>
            : marcada && <span className="carta-lacre carta-marca" data-escolha={marcada}>{ORDINAL[marcada]}</span>}
        </span>}
        {temVerso && <span className="carta-face carta-verso">
          <Verso />
          {verso}
          <span className="carta-recuo" />
        </span>}
      </span>
    </>
  );

  const comuns = {
    className: ['carta', className].filter(Boolean).join(' '),
    'data-tipo': tipo,
    'data-interativa': interativa || undefined,
    'data-apagada': apagada || undefined,
    'data-vencedora': vencedora || undefined,
    style: {
      width: largura, '--papel': papel, '--tinta': tinta, '--realce': realce,
      '--corpo-nome': corpoDoNome(nome, tipo), ...style,
    } as React.CSSProperties,
    ...(responde && {
      onPointerEnter: () => void (caixa.current = null),
      onPointerMove: noPonteiro,
      onPointerDown: noPonteiro,
      onPointerLeave: repousar,
      onPointerCancel: repousar,
      onPointerUp: (e: React.PointerEvent) => e.pointerType !== 'mouse' && repousar(),
      onFocus: (e: React.FocusEvent) => e.target.matches(':focus-visible') && inclinar(0.45, -0.35, 1),
      onBlur: repousar,
    }),
  };
  return aoTocar || espera ? (
    <button {...comuns} ref={raiz as React.Ref<HTMLButtonElement>} type="button" aria-label={descricao} aria-disabled={!aoTocar || undefined}
      aria-pressed={selecionada} tabIndex={aoTocar ? tabIndex : -1} onClick={aoTocar}>{miolo}</button>
  ) : (
    <span {...comuns} ref={raiz} {...(verso && virada ? {} : { role: 'img', 'aria-label': descricao })}>{miolo}</span>
  );
});

/** Origem do zoom (ver carta.css) que leva o foco da gravura ao meio da janela do indicado. */
function origemDoDetalhe({ x, y }: { x: number; y: number }, zoom: number) {
  const o = (foco: number, alvo: number) => `${Math.round(100 * Math.max(0, Math.min(1, (zoom * foco - alvo) / (zoom - 1))))}%`;
  return { '--fx': o(x, 0.5), '--fy': o(y, 0.33), '--zoom': zoom };
}

/** A versão cheia toma o lugar da leve só depois de decodificada: a carta não pisca. Outro nome, outra imagem, na hora. */
function useTroca(imagem: string | null | undefined, nome: string | undefined) {
  const [ultima, setUltima] = useState({ imagem, nome });
  const espera = Boolean(imagem && ultima.imagem && imagem !== ultima.imagem && nome === ultima.nome);
  useEffect(() => {
    if (!espera) return setUltima((u) => (u.imagem === imagem && u.nome === nome ? u : { imagem, nome }));
    let vivo = true;
    const nova = new Image();
    nova.src = enderecoDa(imagem!);
    void Promise.resolve(nova.decode?.()).catch(() => {}).then(() => {
      if (!vivo) return;
      reveladas.add(imagem!);
      setUltima({ imagem, nome });
    });
    return () => void (vivo = false);
  }, [espera, imagem, nome]);
  return espera ? ultima.imagem : imagem;
}

function Gravura({ arcanoId, imagem: pedida, nome, quadro, detalhe, numero, prioridade, sizes }: {
  arcanoId: string; imagem?: string | null; nome?: string; quadro?: CartaProps['quadro']; detalhe: boolean; numero: number; prioridade: boolean; sizes: string;
}) {
  const imagem = useTroca(pedida, nome);
  const arte = imagem ? null : arteDe(arcanoId);
  const chave = imagem ?? arcanoId;
  const [pronta, setPronta] = useState(() => (reveladas.has(chave) ? 'ja' : ''));
  const img = useRef<HTMLImageElement>(null);

  const revelar = useCallback(() => {
    const el = img.current;
    if (!el || !el.naturalWidth) return;
    // decode() garante que a troca não engasga a animação em curso.
    el.decode().catch(() => {}).then(() => {
      setPronta((p) => p || (reveladas.has(chave) ? 'ja' : 'nova'));
      reveladas.add(chave);
    });
  }, [chave]);
  useEffect(() => {
    setPronta(reveladas.has(chave) ? 'ja' : '');
    if (img.current?.complete) revelar();
  }, [chave, revelar]);

  if (quadro) return <span className="carta-gravura" data-pronta="ja" data-foto={quadro.cores ? 'cores' : 'duotom'}>{quadro.tela}{!quadro.cores && <span className="carta-banho" />}</span>;
  if (!arte && !imagem) return <span className="carta-gravura" data-detalhe={detalhe || undefined}><span className="carta-reserva" /></span>;
  const carregar = { loading: prioridade ? 'eager' : 'lazy', fetchPriority: prioridade ? 'high' : 'auto' } as const;
  const zoom = zoomDoDetalhe(arcanoId);
  const foco = detalhe ? origemDoDetalhe(arte?.foco ?? { x: 0.22 + ((numero * 37) % 56) / 100, y: 0.18 + ((numero * 23) % 34) / 100 }, zoom) : undefined;
  return (
    <span className="carta-gravura" data-pronta={pronta || undefined} data-detalhe={detalhe || undefined}
      data-foto={imagem ? (temCores(imagem) ? 'cores' : 'duotom') : undefined} style={foco as React.CSSProperties}>
      {arte && <span className="carta-mini" style={{ backgroundImage: `url("${arte.mini}")` }} />}
      {arte ? (
        <picture>
          <source type="image/avif" srcSet={arte.srcset('avif')} sizes={detalhe ? `calc(${zoom} * ${sizes.includes(' ') && !/^\w+\(/.test(sizes) ? '320px' : sizes})` : sizes} />
          <img ref={img} src={arte.src} srcSet={arte.srcset('webp')} sizes={sizes} alt="" decoding="async" draggable={false} onLoad={revelar} {...carregar} />
        </picture>
      ) : (
        <img ref={img} src={imagem ? enderecoDa(imagem) : undefined} alt="" decoding="sync" draggable={false} onLoad={revelar} />
      )}
      {imagem && !temCores(imagem) && <span className="carta-banho" />}
      <span className="carta-rodo" />
    </span>
  );
}
