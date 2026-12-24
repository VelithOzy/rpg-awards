import { useCallback, useEffect, useRef, useState } from 'react';
import { som } from '@/som';
import { useMovimentoReduzido } from '@/ui/useMovimentoReduzido';
import type { SegurarParaSelarProps } from './contrato';
import { animar, Mola } from './fisica';
import { ORDINAL } from './ordinal';
import './selar.css';

type Estado = 'ocioso' | 'segurando' | 'confirmar' | 'gravando' | 'selado' | 'falhou';

/** Mais curto que isto é toque, não pressão: abre a confirmação. */
const TOQUE = 260;
/** Uma marca para cada arcano. */
const MARCAS = Array.from({ length: 22 }, (_, i) => (i * 360) / 22);

/** Só nas três peças que respondem à pressão: no botão, a variável refaria o estilo de tudo dentro dele a cada quadro. */
const derreter = (el: HTMLElement, p: number) => el.querySelectorAll<HTMLElement>('.selar-calor, .selar-cera, .selar-sinete').forEach((x) => x.style.setProperty('--derrete', p.toFixed(4)));

export function SegurarParaSelar({
  rotulo, rotuloSegurando = 'Continue segurando', duracao = 1100, desabilitado = false, aoProgredir, aoSelar,
  rotuloConfirmar = 'Toque de novo para confirmar', rotuloSelado = 'Selado', rotuloGravando = 'Gravando',
  rotuloFalhou = 'Não gravou. Segure de novo', lacres, forma = 'linha', className,
}: SegurarParaSelarProps) {
  const [estado, setEstado] = useState<Estado>('ocioso');
  const raiz = useRef<HTMLButtonElement>(null);
  const reduzido = useMovimentoReduzido();
  // Valores vivos para o laço de quadros, sem renderizar a cada passo.
  const vivo = useRef({ aoProgredir, aoSelar, duracao, estado, reduzido });
  vivo.current = { aoProgredir, aoSelar, duracao, estado, reduzido };
  const [m] = useState(() => ({ p: new Mola(0, 130, 8.5), segurando: false, desde: 0, base: 0, dado: -1, montado: true }));
  const mudar = useCallback((e: Estado) => {
    vivo.current.estado = e;
    setEstado(e);
  }, []);

  /** Quanto da pressão já foi, pelo relógio: aparelho lento desenha menos quadros, não segura por mais tempo. */
  const pressao = () => Math.min(1, (performance.now() - m.desde) / vivo.current.duracao);
  const [quadro] = useState(() => (dt: number) => {
    const el = raiz.current;
    if (!el) return false;
    let segue = true;
    if (m.segurando) {
      const f = pressao();
      m.p.saltar(m.base + (1 - m.base) * f);
      if (f >= 1) m.p.saltar(1);
    } else segue = m.p.passo(dt, 0.002);
    const p = m.p.x;
    derreter(el, p);
    const acesas = Math.round(Math.max(0, Math.min(1, p)) * 22);
    if (acesas !== m.dado) {
      m.dado = acesas;
      el.querySelectorAll<SVGElement>('.selar-marcas > *').forEach((t, i) => t.toggleAttribute('data-acesa', i < acesas));
    }
    vivo.current.aoProgredir?.(Math.max(0, Math.min(1, p)));
    if (m.segurando && p >= 1) {
      m.segurando = false;
      void completar();
      return false;
    }
    return segue;
  });

  const completar = useCallback(async () => {
    m.segurando = false;
    m.p.saltar(1);
    if (raiz.current) derreter(raiz.current, 1);
    raiz.current?.querySelectorAll('.selar-marcas > *').forEach((t) => t.toggleAttribute('data-acesa', true));
    m.dado = 22;
    som.tocar('selar');
    navigator.vibrate?.([18, 40, 34]);
    mudar('gravando');
    const carimbo = new Promise((r) => setTimeout(r, vivo.current.reduzido ? 200 : 720));
    try {
      await Promise.all([vivo.current.aoSelar(), carimbo]);
      if (!m.montado) return;
      mudar('selado');
      setTimeout(() => m.montado && vivo.current.estado === 'selado' && recolher('ocioso'), 1900);
    } catch {
      if (!m.montado) return;
      som.tocar('erro');
      recolher('falhou');
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [m, mudar]);

  const recolher = (e: Estado) => {
    mudar(e);
    m.p.alvo = 0;
    animar(quadro);
  };

  useEffect(() => {
    m.montado = true;
    return () => {
      m.montado = false;
      m.segurando = false;
    };
  }, [m]);
  useEffect(() => {
    if (estado !== 'confirmar') return;
    const t = setTimeout(() => mudar('ocioso'), 6000);
    return () => clearTimeout(t);
  }, [estado, mudar]);

  const ocupado = estado === 'gravando' || estado === 'selado';
  const pressionar = () => {
    if (desabilitado || ocupado || m.segurando) return;
    m.segurando = true;
    m.desde = performance.now();
    m.p.v = 0;
    // Quem volta antes de a cera recuar parte de onde ela está, no mesmo tempo de pressão.
    m.base = Math.max(0, Math.min(1, m.p.x));
    // `confirmar` fica guardado para o caso de o segundo toque também ser curto.
    raiz.current!.dataset.antes = vivo.current.estado;
    mudar('segurando');
    som.tocar('segurar');
    navigator.vibrate?.(8);
    animar(quadro);
  };
  const soltar = (cancelou = false) => {
    if (!m.segurando) return;
    m.segurando = false;
    // Soltou entre um quadro e outro, já com o tempo cumprido.
    if (!cancelou && pressao() >= 1) return void completar();
    const curto = performance.now() - m.desde < TOQUE;
    if (curto && !cancelou && raiz.current!.dataset.antes === 'confirmar') return void completar();
    som.tocar('soltar');
    recolher(curto && !cancelou ? 'confirmar' : 'ocioso');
  };

  const texto =
    estado === 'segurando' ? rotuloSegurando
      : estado === 'confirmar' ? rotuloConfirmar
        : estado === 'gravando' ? rotuloGravando
          : estado === 'selado' ? rotuloSelado
            : estado === 'falhou' ? rotuloFalhou : rotulo;
  const ceras = (gravada: boolean) => lacres?.map((e) => <i key={e} data-escolha={e}>{gravada && ORDINAL[e]}</i>);

  return (
    <button
      ref={raiz} type="button" className={['selar', className].filter(Boolean).join(' ')} data-estado={estado} data-forma={forma} data-ceras={lacres?.length}
      disabled={desabilitado} aria-disabled={ocupado || undefined} aria-busy={estado === 'gravando' || undefined}
      onPointerDown={(e) => {
        if (e.button) return;
        e.currentTarget.setPointerCapture(e.pointerId);
        pressionar();
      }}
      onPointerUp={() => soltar()}
      onPointerCancel={() => soltar(true)}
      onContextMenu={(e) => e.preventDefault()}
      onKeyDown={(e) => {
        if (e.key === 'Escape') return soltar(true);
        if (e.key !== 'Enter' && e.key !== ' ') return;
        e.preventDefault();
        if (!e.repeat) pressionar();
      }}
      onKeyUp={(e) => (e.key === 'Enter' || e.key === ' ') && soltar()}
      onBlur={() => soltar(true)}
      onClick={(e) => {
        // Só chega aqui sem ponteiro nem tecla quando quem ativa é um leitor de tela ou comando de voz.
        if (e.detail !== 0 || desabilitado || ocupado || m.segurando) return;
        if (vivo.current.estado === 'confirmar') void completar();
        else mudar('confirmar');
      }}
    >
      <span className="selar-prato" aria-hidden="true">
        <svg viewBox="0 0 100 100" className="selar-anel">
          <circle cx="50" cy="50" r="47" />
          <g className="selar-marcas">
            {MARCAS.map((g, i) => <path key={g} d={i % 11 === 0 ? 'M50 6.500V14' : 'M50 6.500V11'} transform={`rotate(${g} 50 50)`} />)}
          </g>
        </svg>
        <span className="selar-calor" />
        <span className="selar-cera">{ceras(false)}</span>
        <span className="selar-impressa">{ceras(true)}</span>
        <span className="selar-onda" />
        <span className="selar-sinete" />
      </span>
      <span className="selar-texto">
        <span aria-live="polite">{texto}</span>
        {/* Reserva a largura da maior frase: o botão não muda de tamanho sob o dedo. */}
        {[...new Set([rotulo, rotuloSegurando, rotuloConfirmar, rotuloSelado, rotuloGravando])].map((t) => <span key={t} aria-hidden="true">{t}</span>)}
      </span>
    </button>
  );
}
