/**
 * Imagens de cada arcano. O gerador (scripts/arte/gerar.mjs) escreve
 * src/dados/arte.gerado.ts; aqui fica só o acesso.
 */
import { ARTE } from './arte.gerado';

export interface Arte {
  /** Larguras disponíveis em public/arte/{id}-{largura}.avif e .webp, em ordem crescente. */
  larguras: number[];
  /** Miniatura embutida (data URI bem pequena) para enquanto carrega. */
  mini: string;
  /** Texto alternativo em português: o que a gravura mostra. */
  alt: string;
  /** Rosto ou objeto principal, em frações da gravura: centro do detalhe ampliado. */
  foco?: { x: number; y: number };
  credito: { obra: string; ano: string; fonte: string };
}

const base = import.meta.env.BASE_URL;

export function arteDe(id: string): (Arte & { srcset: (formato: 'avif' | 'webp') => string; src: string }) | null {
  const a = ARTE[id];
  if (!a) return null;
  return {
    ...a,
    srcset: (f) => a.larguras.map((l) => `${base}arte/${id}-${l}.${f} ${l}w`).join(', '),
    src: `${base}arte/${id}-${a.larguras[Math.min(1, a.larguras.length - 1)]}.webp`,
  };
}

/** Quanto o detalhe amplia a gravura na carta do indicado. Lúcifer é pequeno e escuro no quadro: só de perto se vê o rosto. */
export const zoomDoDetalhe = (id: string) => (id === 'imperador' ? 3 : 1.7);

const vistas = new Set<string>();
/** Baixa antes de precisar (próxima estrela, próxima cena). */
export function preCarregarArte(id: string, sizes = '320px') {
  const a = arteDe(id);
  if (!a || vistas.has(id)) return;
  vistas.add(id);
  const img = new Image();
  img.sizes = sizes;
  img.srcset = a.srcset('avif');
}
