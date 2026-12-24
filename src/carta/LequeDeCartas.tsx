import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { som } from '@/som';
import { useMovimentoReduzido } from '@/ui/useMovimentoReduzido';
import { escolherForma, larguraDaCarta, pose, poseFinal, poseNoMaco, type Pose } from './arranjo';
import { Carta } from './Carta';
import type { CartasPorEscolha, LequeDeCartasProps } from './contrato';
import { animar, Mola } from './fisica';
import './leque.css';

type Etapa = 'maco' | 'revelando' | 'pronto';
interface Corpo { x: Mola; y: Mola; giro: Mola; escala: Mola; luz: Mola; z: number; andava?: boolean }

const PASSO_DISTRIBUIR = 115;
/** Quem escolhe não espera a mesa toda: por mais cartas que haja, sair do maço e virar cabem nestes ms. */
const TETO_DISTRIBUIR = 520;
const TETO_VIRAR = 1500;
/** Onde a carta soa, da esquerda para a direita da mesa. */
const ladoDe = (i: number, n: number) => (n > 1 ? (i / (n - 1)) * 1.2 - 0.6 : 0);
const escolhaDe = (id: string, m?: CartasPorEscolha) => (m?.primeira === id ? 'primeira' : m?.segunda === id ? 'segunda' : undefined);

export function LequeDeCartas({
  arcano, cartas, forma: pedida = 'auto', altura = '100%', larguraMaxima = 300, distribuir = true, reveladas = 'sequencia',
  intervalo = 420, selecionada = null, aoSelecionar, aoAbrir, seladas, marcadas, vencedoras, interativo = true, comSom = true,
  aoDistribuir, aoRevelar, aoTerminar, rotulo, className,
}: LequeDeCartasProps) {
  const n = cartas.length;
  const reduzido = useMovimentoReduzido();
  const palco = useRef<HTMLDivElement>(null);
  const [caixa, setCaixa] = useState<{ w: number; h: number } | null>(null);
  const [saidas, setSaidas] = useState(distribuir ? 0 : n);
  const [abertas, setAbertas] = useState(reveladas === true || (!distribuir && reveladas === 'sequencia') ? n : typeof reveladas === 'number' ? reveladas : 0);
  const [etapa, setEtapa] = useState<Etapa>(distribuir ? 'maco' : abertas >= n ? 'pronto' : 'revelando');
  const [sobre, setSobre] = useState(-1);
  const [atual, setAtual] = useState(0);
  const avisos = useRef({ aoSelecionar, aoAbrir, aoDistribuir, aoRevelar, aoTerminar });
  avisos.current = { aoSelecionar, aoAbrir, aoDistribuir, aoRevelar, aoTerminar };

  // ---------- medidas ----------
  useLayoutEffect(() => {
    const el = palco.current!;
    const medir = () => setCaixa((a) => (a?.w === el.clientWidth && a.h === el.clientHeight ? a : { w: el.clientWidth, h: el.clientHeight }));
    medir();
    const o = new ResizeObserver(medir);
    o.observe(el);
    return () => o.disconnect();
  }, []);
  const { w, h } = caixa ?? { w: 0, h: 0 };
  const forma = pedida === 'auto' ? escolherForma(n, w, h, larguraMaxima) : pedida;
  const c = Math.round(larguraDaCarta(forma, n, w, h, larguraMaxima));

  const escolhida = cartas.findIndex((x) => x.id === selecionada);
  useEffect(() => {
    if (escolhida >= 0) setAtual(escolhida);
  }, [escolhida]);
  const indice = escolhida >= 0 ? escolhida : Math.min(atual, Math.max(0, n - 1));

  // ---------- corpos ----------
  const nos = useRef<(HTMLDivElement | null)[]>([]);
  const corpos = useRef<Corpo[]>([]);
  const arrasto = useRef<{ x0: number; foco0: number; foco: number; t: number; vx: number; ux: number; ativo: boolean } | null>(null);
  const arrastou = useRef(false);

  const pintar = useCallback((i: number) => {
    const el = nos.current[i];
    const k = corpos.current[i];
    if (!el || !k) return;
    el.style.transform = `translate3d(${k.x.x.toFixed(2)}px,${k.y.x.toFixed(2)}px,0) rotate(${k.giro.x.toFixed(2)}deg) scale(${k.escala.x.toFixed(4)})`;
    el.style.opacity = k.luz.x.toFixed(3);
    el.style.zIndex = String(k.z);
  }, []);
  const [quadro] = useState(() => (dt: number) => {
    let vivo = false;
    corpos.current.forEach((k, i) => {
      const a = [k.x.passo(dt, 0.05), k.y.passo(dt, 0.05), k.giro.passo(dt, 0.02), k.escala.passo(dt, 0.0005), k.luz.passo(dt, 0.004)];
      const anda = a.some(Boolean);
      // Mais uma vez depois de parar, no lugar exato; quem está parada não gasta.
      if (anda || k.andava) pintar(i);
      k.andava = anda;
      vivo ||= anda;
    });
    return vivo;
  });
  const levar = useCallback((i: number, p: Pose, saltar: boolean) => {
    const k = (corpos.current[i] ??= {
      x: new Mola(p.x, 120, 17), y: new Mola(p.y, 120, 15.5), giro: new Mola(p.giro, 105, 14), escala: new Mola(p.escala, 130, 18), luz: new Mola(p.luz, 120, 22), z: p.z,
    });
    for (const e of ['x', 'y', 'giro', 'escala', 'luz'] as const) {
      if (saltar) k[e].saltar(p[e]);
      else k[e].alvo = p[e];
    }
    k.z = p.z;
  }, []);

  const ganhou = useMemo(() => new Set(vencedoras?.length ? vencedoras : []), [vencedoras]);
  const montado = useRef(false);
  const arrumar = useCallback(
    (focoLivre?: number, saltar = false) => {
      if (!w || !h) return;
      // Sem toque em tela estreita: cada carta vem ao centro para ser lida, e no fim todas voltam ao leque de mão.
      const turne = !interativo && forma === 'carrossel' && etapa === 'revelando';
      const foco = focoLivre ?? (turne ? Math.max(0, abertas - 1) : forma !== 'carrossel' ? escolhida : interativo ? indice : -1);
      const aberta = turne || (etapa === 'pronto' && interativo);
      let ordem = 0;
      for (let i = 0; i < n; i++) {
        const vence = ganhou.has(cartas[i]!.id);
        const p =
          i >= saidas ? poseNoMaco(i, n, forma)
            : ganhou.size ? poseFinal(i, n, vence, vence ? ordem++ : 0, ganhou.size, c, w, h)
              : pose(i, n, forma, c, w, etapa === 'pronto' || turne ? foco : -1, etapa === 'pronto' ? sobre : -1, aberta);
        levar(i, p, saltar || reduzido || !montado.current);
        // z muda já; o resto a mola leva.
        pintar(i);
      }
      montado.current = true;
      animar(quadro);
    },
    [w, h, forma, indice, escolhida, etapa, ganhou, n, cartas, saidas, c, sobre, reduzido, interativo, abertas, levar, pintar, quadro],
  );
  useLayoutEffect(() => arrumar(), [arrumar]);

  // ---------- roteiro: sai do maço, abre em sequência ----------
  const medido = w > 0;
  useEffect(() => {
    if (!medido || !distribuir) return;
    if (reduzido) {
      setSaidas(n);
      avisos.current.aoDistribuir?.();
      setEtapa('revelando');
      return;
    }
    const ts: ReturnType<typeof setTimeout>[] = [];
    const passo = interativo ? Math.min(PASSO_DISTRIBUIR, TETO_DISTRIBUIR / n) : PASSO_DISTRIBUIR;
    for (let i = 0; i < n; i++) {
      ts.push(setTimeout(() => {
        if (comSom) som.tocar('distribuir', { frase: { i, n, semente: arcano.id, passo: passo / 1000 }, lado: ladoDe(i, n) });
        setSaidas(i + 1);
      }, 420 + i * passo));
    }
    ts.push(setTimeout(() => {
      avisos.current.aoDistribuir?.();
      setEtapa('revelando');
    }, 420 + n * passo + (interativo ? 200 : 420)));
    return () => ts.forEach(clearTimeout);
    // A distribuição roda uma vez por montagem; para repetir, a tela troca a key.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [medido]);

  useEffect(() => {
    // Com a mesa já solta, as cartas que faltam seguem virando em segundo plano.
    if (etapa === 'maco') return;
    if (reveladas === 'sequencia') {
      if (abertas >= n) return;
      const passo = interativo ? Math.min(intervalo, TETO_VIRAR / n) : intervalo;
      const t = setTimeout(() => {
        if (comSom) som.tocar('virar', { frase: { i: abertas, n, semente: arcano.id, passo: passo / 1000 }, lado: ladoDe(abertas, n) });
        setAbertas((a) => a + 1);
      }, abertas === 0 ? 160 : passo);
      return () => clearTimeout(t);
    }
    return undefined;
  }, [etapa, reveladas, abertas, n, intervalo, interativo, comSom, arcano.id]);
  useEffect(() => {
    if (reveladas === 'sequencia' || etapa === 'maco') return;
    const alvo = reveladas === true ? n : reveladas === false ? 0 : Math.min(n, reveladas);
    setAbertas((a) => {
      if (alvo > a && comSom) som.tocar('virar', { frase: { i: alvo - 1, n, semente: arcano.id } });
      return alvo;
    });
    if (alvo < n) setEtapa('revelando');
  }, [reveladas, etapa, n, comSom, arcano.id]);

  const terminou = useRef(false);
  const soltar = useCallback(() => {
    if (terminou.current) return;
    terminou.current = true;
    setEtapa('pronto');
    avisos.current.aoTerminar?.();
  }, []);
  // Para quem escolhe, a mesa se solta assim que a primeira carta mostra a frente.
  const mostrou = interativo && etapa === 'revelando' && abertas > 0;
  useEffect(() => {
    if (!mostrou) return;
    const t = setTimeout(soltar, 380);
    return () => clearTimeout(t);
  }, [mostrou, soltar]);
  const pousar = (i: number, lado: 'frente' | 'verso') => {
    if (lado !== 'frente') return;
    avisos.current.aoRevelar?.(cartas[i]!.id, i);
    if (i === n - 1) soltar();
  };

  // ---------- ponteiro e teclado ----------
  const livre = interativo && etapa === 'pronto' && !ganhou.size;
  const escolher = (i: number, focar = false) => {
    const x = cartas[i];
    if (!x) return;
    setAtual(i);
    if (x.id !== selecionada) {
      som.tocar('toque', { grau: i });
      aoSelecionar?.(x.id);
    }
    if (focar) nos.current[i]?.querySelector('button')?.focus();
  };
  const tocar = (i: number) => {
    if (arrastou.current) return;
    if (cartas[i]!.id === selecionada) aoAbrir?.(selecionada!);
    else escolher(i);
  };
  // Uma função por carta, sempre a mesma: é o que deixa a carta que não mudou quieta.
  const vivo = useRef({ tocar, pousar });
  vivo.current = { tocar, pousar };
  const maos = useMemo(() => Array.from({ length: n }, (_, i) => ({ tocar: () => vivo.current.tocar(i), virou: (lado: 'frente' | 'verso') => vivo.current.pousar(i, lado) })), [n]);
  const teclar = (e: React.KeyboardEvent) => {
    if (!livre) return;
    const para = { ArrowLeft: indice - 1, ArrowRight: indice + 1, Home: 0, End: n - 1 }[e.key];
    if (para === undefined) return;
    e.preventDefault();
    escolher(Math.max(0, Math.min(n - 1, para)), true);
  };

  const passo = c * 0.76;
  const arrastavel = livre && forma === 'carrossel';
  const comecar = (e: React.PointerEvent) => {
    arrastou.current = false;
    if (!arrastavel || e.button) return;
    arrasto.current = { x0: e.clientX, foco0: indice, foco: indice, t: e.timeStamp, vx: 0, ux: e.clientX, ativo: false };
  };
  const mexer = (e: React.PointerEvent) => {
    const a = arrasto.current;
    if (!a) return;
    const dx = e.clientX - a.x0;
    if (!a.ativo) {
      if (Math.abs(dx) < 8) return;
      a.ativo = arrastou.current = true;
      a.x0 = e.clientX;
      palco.current!.setPointerCapture(e.pointerId);
      return;
    }
    const dt = Math.max(1, e.timeStamp - a.t);
    a.vx = a.vx * 0.6 + ((e.clientX - a.ux) / dt) * 0.4;
    a.ux = e.clientX;
    a.t = e.timeStamp;
    const f = a.foco0 - dx / passo;
    // Nas pontas o arrasto fica pesado.
    a.foco = f < 0 ? f * 0.3 : f > n - 1 ? n - 1 + (f - n + 1) * 0.3 : f;
    arrumar(a.foco);
  };
  const largar = () => {
    const a = arrasto.current;
    arrasto.current = null;
    if (!a?.ativo) return;
    const alvo = Math.round(a.foco - (a.vx * 150) / passo);
    const i = Math.max(0, Math.min(n - 1, Math.max(Math.round(a.foco) - 1, Math.min(Math.round(a.foco) + 1, alvo))));
    if (i === indice) arrumar();
    escolher(i);
  };

  return (
    <div
      ref={palco} className={['leque', className].filter(Boolean).join(' ')} data-forma={forma} data-etapa={etapa}
      role="group" aria-label={rotulo ?? `Indicados: ${arcano.titulo}`} style={{ height: altura, touchAction: arrastavel ? 'pan-y' : undefined }}
      onKeyDown={teclar} onPointerDown={comecar} onPointerMove={mexer} onPointerUp={largar} onPointerCancel={largar}
    >
      {medido && cartas.map((x, i) => {
        const vence = ganhou.has(x.id);
        return (
          <div
            key={x.id} ref={(el) => void (nos.current[i] = el)} className="leque-carta"
            style={{ width: c, height: (c * 12) / 7, margin: `${(-c * 6) / 7}px 0 0 ${-c / 2}px` }}
            onPointerEnter={(e) => {
              if (e.pointerType !== 'mouse' || !livre) return;
              setSobre(i);
              som.tocar('passar', { grau: i });
            }}
            onPointerLeave={() => setSobre((s) => (s === i ? -1 : s))}
          >
            <Carta
              arcano={arcano} indicado={x} largura={`${c}px`} virada={i >= abertas} comSom={false} prioridade
              interativa={etapa === 'pronto' && (forma !== 'carrossel' || i === indice || vence)}
              selada={escolhaDe(x.id, seladas)} marcada={escolhaDe(x.id, marcadas)} vencedora={vence} apagada={ganhou.size > 0 && !vence}
              aoTocar={livre ? maos[i]!.tocar : undefined} espera={interativo && !ganhou.size} selecionada={livre ? x.id === selecionada : undefined}
              tabIndex={livre ? (i === indice ? 0 : -1) : undefined} aoVirar={maos[i]!.virou}
            />
          </div>
        );
      })}
      {forma === 'carrossel' && interativo && !ganhou.size && (
        <div className="leque-fase" aria-hidden="true" data-visivel={etapa === 'pronto' || undefined}>
          {cartas.map((x, i) => <i key={x.id} data-atual={i === indice || undefined} data-escolha={escolhaDe(x.id, seladas) ?? escolhaDe(x.id, marcadas)} />)}
        </div>
      )}
    </div>
  );
}
