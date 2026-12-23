import type { ButtonHTMLAttributes, ReactNode, Ref } from 'react';
import { som } from '@/som';
import { Icone, type NomeIcone } from './Icone';
import { Carregando } from './Carregando';

export interface BotaoProps extends Omit<ButtonHTMLAttributes<HTMLButtonElement>, 'type'> {
  /** 'principal' uma vez por tela. 'sutil' é só texto. Padrão 'secundaria'. */
  variante?: 'principal' | 'secundaria' | 'sutil' | 'perigo';
  /** Padrão 'm'. 'p' tem 44px de alvo e visual de 36px, para as ferramentas do mestre. */
  tamanho?: 'p' | 'm' | 'g';
  icone?: NomeIcone;
  /** Ícone depois do texto. */
  iconeFim?: NomeIcone;
  /** Trava o botão e troca o ícone pelo eclipse. Mantém o texto e a largura. */
  gravando?: boolean;
  /** Ocupa a largura toda. */
  largo?: boolean;
  /** Padrão true: toca 'toque'. */
  comSom?: boolean;
  type?: 'button' | 'submit';
  children: ReactNode;
  ref?: Ref<HTMLButtonElement>;
}

export function Botao({
  variante = 'secundaria', tamanho = 'm', icone, iconeFim, gravando = false, largo, comSom = true, type = 'button',
  className, children, onClick, ref, ...resto
}: BotaoProps) {
  return (
    <button
      {...resto} ref={ref} type={type} data-variante={variante} data-tamanho={tamanho} data-largo={largo || undefined}
      className={['ui-botao', variante !== 'sutil' && 'ui-chapa', className].filter(Boolean).join(' ')}
      aria-busy={gravando || undefined} aria-disabled={gravando || undefined}
      onClick={(e) => {
        if (gravando) return e.preventDefault();
        if (comSom) som.tocar('toque');
        onClick?.(e);
      }}
    >
      {gravando ? <Carregando tamanho="1.25em" /> : icone && <Icone nome={icone} />}
      <span className="ui-botao-texto">{children}</span>
      {iconeFim && <Icone nome={iconeFim} />}
    </button>
  );
}

export interface BotaoIconeProps extends Omit<ButtonHTMLAttributes<HTMLButtonElement>, 'children' | 'type'> {
  icone: NomeIcone;
  /** Nome para leitor de tela e dica ao pousar o ponteiro. Obrigatório. */
  rotulo: string;
  /** Lado da dica. Padrão 'baixo'. */
  dica?: 'cima' | 'baixo' | 'esquerda' | 'direita' | 'nenhuma';
  /** Com chapa atrás, para flutuar sobre o céu. */
  comFundo?: boolean;
  perigo?: boolean;
  comSom?: boolean;
  ref?: Ref<HTMLButtonElement>;
}

/** Sempre 44x44. */
export function BotaoIcone({ icone, rotulo, dica = 'baixo', comFundo, perigo, comSom = true, className, onClick, ref, ...resto }: BotaoIconeProps) {
  return (
    <button
      {...resto} ref={ref} type="button" aria-label={resto['aria-label'] ?? rotulo} data-perigo={perigo || undefined} data-fundo={comFundo || undefined}
      className={['ui-botao-icone', comFundo && 'ui-chapa', className].filter(Boolean).join(' ')}
      onClick={(e) => {
        if (comSom) som.tocar('toque');
        onClick?.(e);
      }}
    >
      <Icone nome={icone} tamanho="1.5rem" />
      {dica !== 'nenhuma' && <span className="ui-dica" data-lado={dica} aria-hidden="true">{rotulo}</span>}
    </button>
  );
}
