/**
 * Sabe se a pessoa está no meio de um texto, em qualquer campo do site, sem que as
 * telas precisem avisar. Serve para nada (mudança de fase, versão nova) engolir o que ela escreveu.
 */
const tocados = new Set<HTMLInputElement | HTMLTextAreaElement>();

const DE_TEXTO = new Set(['text', '']);
const ehTexto = (el: EventTarget | null): el is HTMLInputElement | HTMLTextAreaElement =>
  el instanceof HTMLTextAreaElement || (el instanceof HTMLInputElement && DE_TEXTO.has(el.type) && !el.closest('[data-nao-guardar]'));

let ligada = false;
export function observarEscrita() {
  if (ligada) return;
  ligada = true;
  document.addEventListener('input', (e) => void (ehTexto(e.target) && tocados.add(e.target)), true);
  window.addEventListener('beforeunload', (e) => {
    if (textosEmAberto().some((t) => t.length > 12)) e.preventDefault();
  });
}

/** O que está escrito e ainda não foi enviado. Campo enviado fica vazio ou some da tela. */
export function textosEmAberto(): string[] {
  for (const el of tocados) if (!el.isConnected || !el.value.trim()) tocados.delete(el);
  return [...tocados].map((el) => el.value.trim());
}
export const escrevendo = () => textosEmAberto().length > 0;

/** Atalhos de uma tecla não disparam enquanto a pessoa digita. */
export function digitandoEm(alvo: EventTarget | null): boolean {
  return alvo instanceof HTMLElement && (alvo.isContentEditable || !!alvo.closest('input, textarea, select, [role=textbox]'));
}
