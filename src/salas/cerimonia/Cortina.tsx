import { useMemo } from 'react';

/** Pregas de larguras desiguais, sempre as mesmas. A barra acompanha cada prega. */
function pano(): string {
  const larguras = [5, 8, 6, 9, 7, 5.5, 8.5, 6.5, 9, 6, 7.5, 8, 5, 9];
  const total = larguras.reduce((a, b) => a + b, 0);
  let x = 0;
  let faixas = '';
  let barra = 'M0 0';
  let galao = '';
  larguras.forEach((l, i) => {
    const w = (l / total) * 1000;
    const base = 966 + ((i * 37) % 13);
    // Cada prega desce um pouco no meio, onde o pano pesa.
    faixas += `<path d="M${x.toFixed(1)} 0h${(w + 0.6).toFixed(1)}V${base}q${(-w / 2).toFixed(1)} 22 ${(-w - 0.6).toFixed(1)} 0z" fill="url(#p${i % 3})"/>`;
    galao += `<path d="M${x.toFixed(1)} ${base - 26}q${(w / 2).toFixed(1)} 22 ${w.toFixed(1)} 0" /><path d="M${x.toFixed(1)} ${base - 14}q${(w / 2).toFixed(1)} 22 ${w.toFixed(1)} 0" stroke-width="7" />`;
    x += w;
  });
  barra += '';
  const prega = (id: number, luz: number, corpo: string) =>
    `<linearGradient id="p${id}"><stop offset="0" stop-color="#1d0412"/><stop offset=".16" stop-color="#430a24"/><stop offset="${luz}" stop-color="${corpo}"/><stop offset="${luz + 0.12}" stop-color="#7a1734"/><stop offset=".84" stop-color="#360719"/><stop offset="1" stop-color="#16030e"/></linearGradient>`;
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1000 1000" preserveAspectRatio="none"><defs>${prega(0, 0.42, '#a02a42')}${prega(1, 0.34, '#8d2039')}${prega(2, 0.5, '#ad3448')}</defs>${faixas}<g fill="none" stroke="#d9a04a" stroke-width="2.5" opacity=".85">${galao}</g></svg>`;
  return `url("data:image/svg+xml,${encodeURIComponent(svg)}")`;
}

/** Fechada na antessala; a abertura a puxa. A troca é uma transição: quem chega depois já a encontra aberta. */
export function Cortina({ fechada, lenta }: { fechada: boolean; lenta: boolean }) {
  const fundo = useMemo(pano, []);
  return (
    <div className="cer-cortina" data-fechada={fechada || undefined} data-lenta={lenta || undefined} aria-hidden="true">
      <i style={{ backgroundImage: fundo }} />
      <i style={{ backgroundImage: fundo }} />
      <span />
    </div>
  );
}
