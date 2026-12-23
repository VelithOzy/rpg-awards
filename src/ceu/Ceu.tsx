/** Provisório: o módulo do céu substitui por WebGL. */
export function Ceu() {
  return <div aria-hidden style={{ position: 'fixed', inset: 0, zIndex: 0, background: 'linear-gradient(var(--fundo) 40%, var(--horizonte))' }} />;
}
