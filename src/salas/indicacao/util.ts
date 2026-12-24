import { useEffect, useState } from 'react';
import type { Tintas } from '@/nucleo/tipos';
import { avisar } from '@/ui';

export const vestir = (t: Tintas) => ({ '--papel': t.papel, '--tinta': t.tinta, '--realce': t.realce }) as React.CSSProperties;

export function useMidiaCss(consulta: string): boolean {
  const [bate, setBate] = useState(() => matchMedia(consulta).matches);
  useEffect(() => {
    const m = matchMedia(consulta);
    const mudou = () => setBate(m.matches);
    mudou();
    m.addEventListener('change', mudou);
    return () => m.removeEventListener('change', mudou);
  }, [consulta]);
  return bate;
}

/** O teclado virtual cobre a página sem avisar o CSS; aqui ele vira `--teclado` e `data-teclado` em <html>. */
export function useTeclado() {
  useEffect(() => {
    const vv = window.visualViewport;
    if (!vv) return;
    const raiz = document.documentElement;
    const medir = () => {
      const t = Math.round(window.innerHeight - vv.height - vv.offsetTop);
      const aberto = t > 120 && vv.scale < 1.05;
      const abriu = aberto && !raiz.hasAttribute('data-teclado');
      if (!aberto && !raiz.hasAttribute('data-teclado')) return;
      // Mexer em <html> refaz o estilo da página toda: só com o teclado de verdade.
      raiz.toggleAttribute('data-teclado', aberto);
      if (aberto) raiz.style.setProperty('--teclado', `${t}px`);
      else raiz.style.removeProperty('--teclado');
      // Agora se sabe quanto sobrou de tela: o campo em uso vai para o alto dela.
      if (abriu) requestAnimationFrame(() => document.activeElement?.closest('.escrita .ui-campo')?.scrollIntoView({ block: 'start', behavior: 'smooth' }));
    };
    medir();
    vv.addEventListener('resize', medir);
    vv.addEventListener('scroll', medir);
    return () => {
      vv.removeEventListener('resize', medir);
      vv.removeEventListener('scroll', medir);
      raiz.removeAttribute('data-teclado');
      raiz.style.removeProperty('--teclado');
    };
  }, []);
}

export async function copiar(texto: string) {
  try {
    await navigator.clipboard.writeText(texto);
    avisar({ texto: 'Texto copiado.', chave: 'copia' });
  } catch {
    avisar({ tipo: 'erro', texto: 'O navegador não deixou copiar. Selecione o texto e copie à mão.', chave: 'copia' });
  }
}

/**
 * Nome digitado na busca só vira escolha ao sair do campo, e sair faz o formulário crescer: o botão fugia de baixo do dedo
 * e o toque se perdia. O botão de enviar segura o foco (`segurarFoco`) e o envio confirma o nome antes. Devolve se confirmou.
 */
export function confirmarDigitado(raiz: HTMLElement | null): boolean {
  const campo = document.activeElement;
  if (!(campo instanceof HTMLInputElement) || campo.getAttribute('role') !== 'combobox' || !campo.value.trim() || !raiz?.contains(campo)) return false;
  campo.blur();
  return true;
}
export const segurarFoco = (e: { preventDefault(): void }) => e.preventDefault();

export const mensagemDe = (erro: unknown) => (erro instanceof Error && erro.message ? erro.message : 'Algo deu errado. Tente de novo.');

/** Atalhos de sala não valem com uma folha por cima, nem com o foco num campo. */
export function atalhoLivre(e: KeyboardEvent): boolean {
  if (e.defaultPrevented || e.ctrlKey || e.metaKey || e.altKey || e.shiftKey || document.documentElement.dataset.folha !== undefined) return false;
  const alvo = e.target as Element | null;
  return !alvo?.closest?.('input, textarea, select, [role=tablist], [role=listbox], .casca-topo');
}
