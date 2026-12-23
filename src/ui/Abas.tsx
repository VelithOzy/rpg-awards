import { useId, useLayoutEffect, useRef, type ReactNode } from 'react';
import { som } from '@/som';
import { Icone, type NomeIcone } from './Icone';

export interface Aba<T extends string = string> { id: T; rotulo: string; icone?: NomeIcone; /** Número ao lado do nome. */ conta?: number }
export interface AbasProps<T extends string = string> {
  abas: Aba<T>[];
  atual: T;
  aoMudar: (id: T) => void;
  /** Nome do conjunto para leitor de tela. */
  rotulo: string;
  /** Conteúdo da aba atual. Com ele, o painel vem com papel e nome certos. */
  children?: ReactNode;
  className?: string;
}

/** Setas trocam de aba. Em telas estreitas a fila rola de lado. */
export function Abas<T extends string = string>({ abas, atual, aoMudar, rotulo, children, className }: AbasProps<T>) {
  const id = useId();
  const fila = useRef<HTMLDivElement>(null);
  const marca = useRef<HTMLSpanElement>(null);
  useLayoutEffect(() => {
    const f = fila.current!;
    const por = () => {
      const b = f.querySelector<HTMLElement>('[aria-selected="true"]');
      if (!b || !marca.current) return;
      marca.current.style.transform = `translateX(${b.offsetLeft}px) scaleX(${b.offsetWidth / 100})`;
    };
    por();
    const b = f.querySelector<HTMLElement>('[aria-selected="true"]');
    if (b && (b.offsetLeft < f.scrollLeft || b.offsetLeft + b.offsetWidth > f.scrollLeft + f.clientWidth)) f.scrollTo({ left: b.offsetLeft - 24, behavior: 'smooth' });
    const o = new ResizeObserver(por);
    o.observe(f);
    for (const x of f.children) o.observe(x);
    return () => o.disconnect();
  }, [atual, abas]);
  const ir = (i: number) => {
    const a = abas[(i + abas.length) % abas.length]!;
    if (a.id !== atual) som.tocar('toque');
    aoMudar(a.id);
    fila.current!.querySelector<HTMLElement>(`#${CSS.escape(`${id}-${a.id}`)}`)?.focus();
  };
  const teclar = (e: React.KeyboardEvent) => {
    const i = abas.findIndex((a) => a.id === atual);
    const para = { ArrowRight: i + 1, ArrowLeft: i - 1, Home: 0, End: abas.length - 1 }[e.key];
    if (para === undefined) return;
    e.preventDefault();
    ir(para);
  };
  return (
    <div className={['ui-abas', className].filter(Boolean).join(' ')}>
      <div ref={fila} className="ui-abas-fila" role="tablist" aria-label={rotulo} onKeyDown={teclar}>
        {abas.map((a, i) => (
          <button key={a.id} id={`${id}-${a.id}`} type="button" role="tab" aria-selected={a.id === atual} aria-controls={children ? `${id}-p` : undefined}
            tabIndex={a.id === atual ? 0 : -1} onClick={() => ir(i)}>
            {a.icone && <Icone nome={a.icone} />}
            {a.rotulo}
            {a.conta !== undefined && <span className="ui-abas-conta">{a.conta}</span>}
          </button>
        ))}
        <span ref={marca} className="ui-abas-marca" aria-hidden="true" />
      </div>
      {children !== undefined && <div id={`${id}-p`} role="tabpanel" aria-labelledby={`${id}-${atual}`}>{children}</div>}
    </div>
  );
}
