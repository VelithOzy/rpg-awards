import { ceu, limitarCamera, MARGENS_PADRAO, zoomInicial } from '@/ceu/contrato';
import type { Camera } from '@/ceu/contrato';
import { ARCANO_POR_ID } from '@/dados/arcanos';
import { ESTRELAS, type Estrela, MUNDO } from '@/dados/constelacao';
import { som } from '@/som';
import type { Rota } from './rotas';

export const estrelaDe = (arcanoId: string | undefined): Estrela | undefined =>
  arcanoId ? ESTRELAS[ARCANO_POR_ID[arcanoId]?.numero ?? -1] : undefined;

const reduzido = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
export const emPe = () => window.innerHeight > window.innerWidth;

const ZOOM_NA_ESTRELA = 3.1;

/** Onde a pessoa deixou o mapa. Volta do caderno para o mesmo lugar. */
let deixada: Camera | null = null;
export const lembrarCamera = (c: Camera | null) => void (deixada = c);

/** O mapa com a estrela à vista: inteiro na tela deitada, perto dela no celular em pé. */
export function enquadreDoMapa(foco?: { x: number; y: number }): Camera {
  const vp = ceu.viewport();
  const zoom = zoomInicial(vp, 0.8);
  const c = foco && emPe() ? { ...foco, zoom } : { x: MUNDO.largura / 2, y: MUNDO.altura / 2, zoom };
  return limitarCamera(c, vp, 0.04);
}

let escala: ReturnType<typeof setTimeout>;

/**
 * Toda viagem entre salas passa por aqui, inclusive a do botão Voltar do navegador:
 * a câmera obedece à rota, não ao botão que levou até ela.
 */
export function dirigirCamera(de: Rota | null, para: Rota) {
  clearTimeout(escala);
  ceu.acalmar();
  const passo = de ? 'voo' : 'corte';
  const { largura, altura } = MUNDO;
  if (para.sala !== 'ceu') ceu.ajustar({ margens: MARGENS_PADRAO });
  switch (para.sala) {
    case 'portal':
      ceu.mirar(largura / 2, altura * 0.46, 0.62, passo);
      return;
    case 'ceu': {
      const daqui = estrelaDe(de?.arcanoId);
      const c = (de?.sala === 'caderno' && deixada) || enquadreDoMapa(daqui);
      ceu.mirar(c.x, c.y, c.zoom, passo);
      if (daqui) som.tocar('viagem', { volume: 0.6 });
      return;
    }
    case 'arcano': {
      const e = estrelaDe(para.arcanoId);
      if (!e) return;
      const saida = estrelaDe(de?.arcanoId);
      if (de) {
        som.tocar('viagem', { lado: Math.max(-1, Math.min(1, (e.x - (saida?.x ?? largura / 2)) / 600)) });
        ceu.efeito({ tipo: 'salto', ms: 900 });
      }
      if (saida && !reduzido()) {
        // De estrela a estrela, a câmera recua, vê a linha do dragão e mergulha de novo.
        ceu.mirar((saida.x + e.x) / 2, (saida.y + e.y) / 2, 1.7, 'voo');
        escala = setTimeout(() => ceu.mirar(e.x, e.y, ZOOM_NA_ESTRELA, 'voo'), 320);
      } else ceu.mirar(e.x, e.y, ZOOM_NA_ESTRELA, passo);
      return;
    }
    case 'caderno':
      ceu.mirar(largura * 0.62, altura * 0.3, 1.7, passo);
      return;
    case 'mestre':
      ceu.mirar(largura / 2, altura / 2, 1, passo);
      return;
    case 'salao':
    case 'cerimonia':
      ceu.mirar(largura / 2, altura * 0.42, 1.2, passo);
  }
}

/**
 * Segundos entre a sala que sai e a que entra. A saída é curta; o resto é céu aberto,
 * para a viagem ser vista. As salas não precisam saber disso.
 */
export function tempoDeSaida(de: Rota | null, para: Rota): { sumir: number; ceuAberto: number } {
  if (reduzido()) return { sumir: 0.12, ceuAberto: 0 };
  if (para.sala === 'arcano') return de?.sala === 'arcano' ? { sumir: 0.22, ceuAberto: 0.48 } : { sumir: 0.34, ceuAberto: 0.24 };
  if (de?.sala === 'arcano' && para.sala === 'ceu') return { sumir: 0.24, ceuAberto: 0.06 };
  return { sumir: 0.24, ceuAberto: 0 };
}
