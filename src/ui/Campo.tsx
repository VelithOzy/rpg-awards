import { useCallback, useEffect, useId, useLayoutEffect, useRef, type InputHTMLAttributes, type ReactNode, type Ref, type SelectHTMLAttributes, type TextareaHTMLAttributes } from 'react';
import { Icone } from './Icone';

export interface MolduraProps {
  rotulo: string;
  /** Rótulo só para leitor de tela. */
  semRotulo?: boolean;
  /** Frase curta embaixo do rótulo. */
  ajuda?: ReactNode;
  /** O que houve e como resolver. Pinta o campo e é lido em voz alta. */
  erro?: string | null;
  /** Escreve "opcional" ao lado do rótulo. */
  opcional?: boolean;
  className?: string;
}

export function juntarIds(...ids: unknown[]) {
  return ids.filter(Boolean).join(' ') || undefined;
}

/** Rótulo, ajuda, erro e contador em volta de qualquer controle. */
export function Moldura({ id, rotulo, semRotulo, ajuda, erro, opcional, className, conta, maximo, rotuloComo = 'label', children }: MolduraProps & {
  id: string; conta?: number; maximo?: number; rotuloComo?: 'label' | 'span'; children: ReactNode;
}) {
  const Rotulo = rotuloComo;
  const perto = maximo !== undefined && conta !== undefined && conta >= maximo * 0.8;
  return (
    <div className={['ui-campo', className].filter(Boolean).join(' ')} data-erro={erro ? true : undefined}>
      <div className={semRotulo ? 'so-leitor' : 'ui-campo-topo'}>
        <Rotulo id={`${id}-r`} {...(rotuloComo === 'label' && { htmlFor: id })}>{rotulo}</Rotulo>
        {opcional && <span className="ui-campo-opcional">opcional</span>}
      </div>
      {ajuda && <div id={`${id}-a`} className="ui-campo-ajuda">{ajuda}</div>}
      {children}
      {(erro || perto) && (
        <div className="ui-campo-pe">
          {erro && <span id={`${id}-e`} className="ui-campo-erro" role="alert"><Icone nome="alerta" />{erro}</span>}
          {perto && <span className="ui-campo-conta" data-cheio={conta! >= maximo! || undefined}>{maximo! - conta! <= 0 ? 'Chegou ao limite' : `${maximo! - conta!} ${maximo! - conta! === 1 ? 'letra restante' : 'letras restantes'}`}</span>}
        </div>
      )}
    </div>
  );
}

export interface CampoProps extends MolduraProps, Omit<InputHTMLAttributes<HTMLInputElement>, 'value' | 'onChange' | 'className'> {
  valor: string;
  aoMudar: (v: string) => void;
  /** Com `maxLength`, o contador aparece perto do limite. */
  maxLength?: number;
  /** Coisa pequena dentro do campo, à direita. */
  fim?: ReactNode;
  ref?: Ref<HTMLInputElement>;
}

export function Campo({ valor, aoMudar, rotulo, semRotulo, ajuda, erro, opcional, className, fim, id: idDado, ref, ...resto }: CampoProps) {
  const auto = useId();
  const id = idDado ?? auto;
  return (
    <Moldura {...{ id, rotulo, semRotulo, ajuda, erro, opcional, className }} conta={valor.length} maximo={resto.maxLength}>
      <div className="ui-caixa">
        <input {...resto} ref={ref} id={id} value={valor} onChange={(e) => aoMudar(e.target.value)} aria-invalid={erro ? true : undefined}
          aria-describedby={juntarIds(ajuda && `${id}-a`, erro && `${id}-e`)} />
        {fim}
      </div>
    </Moldura>
  );
}

export interface AreaTextoProps extends MolduraProps, Omit<TextareaHTMLAttributes<HTMLTextAreaElement>, 'value' | 'onChange' | 'className'> {
  valor: string;
  aoMudar: (v: string) => void;
  maxLength?: number;
  /** Linhas ao abrir. Cresce com o texto até `linhasMaximas`. */
  linhas?: number;
  linhasMaximas?: number;
  ref?: Ref<HTMLTextAreaElement>;
}

export function AreaTexto({ valor, aoMudar, rotulo, semRotulo, ajuda, erro, opcional, className, linhas = 2, linhasMaximas = 10, id: idDado, ref, ...resto }: AreaTextoProps) {
  const auto = useId();
  const id = idDado ?? auto;
  const el = useRef<HTMLTextAreaElement | null>(null);
  const crescer = useCallback(() => {
    const t = el.current;
    if (!t) return;
    t.style.height = 'auto';
    const linha = parseFloat(getComputedStyle(t).lineHeight) || 28;
    t.style.height = `${Math.min(t.scrollHeight, linha * linhasMaximas + 20)}px`;
  }, [linhasMaximas]);
  useLayoutEffect(crescer, [valor, crescer]);
  useEffect(() => {
    // A quebra de linha muda com a largura e quando a fonte chega.
    let largura = 0;
    const o = new ResizeObserver(([e]) => {
      if (e && e.contentRect.width !== largura) {
        largura = e.contentRect.width;
        crescer();
      }
    });
    o.observe(el.current!);
    void document.fonts?.ready.then(crescer);
    return () => o.disconnect();
  }, [crescer]);
  return (
    <Moldura {...{ id, rotulo, semRotulo, ajuda, erro, opcional, className }} conta={valor.length} maximo={resto.maxLength}>
      <div className="ui-caixa">
        <textarea {...resto} id={id} rows={linhas} value={valor} onChange={(e) => aoMudar(e.target.value)} aria-invalid={erro ? true : undefined}
          aria-describedby={juntarIds(ajuda && `${id}-a`, erro && `${id}-e`)}
          ref={(t) => {
            el.current = t;
            if (typeof ref === 'function') ref(t);
            else if (ref) ref.current = t;
          }} />
      </div>
    </Moldura>
  );
}

export interface OpcaoSelecao<V extends string = string> { valor: V; rotulo: string; grupo?: string; desabilitada?: boolean }
export interface SelecaoProps<V extends string = string> extends MolduraProps, Omit<SelectHTMLAttributes<HTMLSelectElement>, 'value' | 'onChange' | 'className' | 'children'> {
  valor: V | '';
  aoMudar: (v: V) => void;
  opcoes: OpcaoSelecao<V>[];
  /** Primeira linha, sem valor: "Escolha uma campanha". */
  vazio?: string;
}

/** O seletor nativo, vestido: no celular abre a roda do sistema. */
export function Selecao<V extends string = string>({ valor, aoMudar, opcoes, vazio, rotulo, semRotulo, ajuda, erro, opcional, className, id: idDado, ...resto }: SelecaoProps<V>) {
  const auto = useId();
  const id = idDado ?? auto;
  const grupos = [...new Set(opcoes.map((o) => o.grupo))];
  const linha = (o: OpcaoSelecao<V>) => <option key={o.valor} value={o.valor} disabled={o.desabilitada}>{o.rotulo}</option>;
  return (
    <Moldura {...{ id, rotulo, semRotulo, ajuda, erro, opcional, className }}>
      <div className="ui-caixa ui-selecao">
        <select {...resto} id={id} value={valor} onChange={(e) => aoMudar(e.target.value as V)} data-vazio={valor === '' || undefined}
          aria-invalid={erro ? true : undefined} aria-describedby={juntarIds(ajuda && `${id}-a`, erro && `${id}-e`)}>
          {vazio !== undefined && <option value="">{vazio}</option>}
          {grupos.map((g) => (g ? <optgroup key={g} label={g}>{opcoes.filter((o) => o.grupo === g).map(linha)}</optgroup> : opcoes.filter((o) => !o.grupo).map(linha)))}
        </select>
        <Icone nome="abaixo" />
      </div>
    </Moldura>
  );
}

export interface InterruptorProps {
  ligado: boolean;
  aoMudar: (v: boolean) => void;
  rotulo: string;
  ajuda?: ReactNode;
  disabled?: boolean;
  className?: string;
}

/** Lua nova desligado, lua cheia ligado. A linha inteira é o alvo. */
export function Interruptor({ ligado, aoMudar, rotulo, ajuda, disabled, className }: InterruptorProps) {
  const id = useId();
  return (
    <button type="button" role="switch" aria-checked={ligado} aria-labelledby={`${id}-r`} aria-describedby={ajuda ? `${id}-a` : undefined}
      disabled={disabled} className={['ui-interruptor', className].filter(Boolean).join(' ')} onClick={() => aoMudar(!ligado)}>
      <span className="ui-interruptor-trilho" aria-hidden="true"><i /></span>
      <span><span id={`${id}-r`}>{rotulo}</span>{ajuda && <span id={`${id}-a`} className="ui-campo-ajuda">{ajuda}</span>}</span>
    </button>
  );
}
