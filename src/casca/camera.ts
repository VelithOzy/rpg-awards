import { ceu, escalaDe, limitarCamera, MARGENS_PADRAO, zoomInicial } from '@/ceu/contrato';
import type { Camera } from '@/ceu/contrato';
import { tracarVoo } from '@/ceu/relogio';
import { ARCANO_POR_ID } from '@/dados/arcanos';
import { ESTRELAS, type Estrela, MUNDO } from '@/dados/constelacao';
import { som } from '@/som';
import { movimentoReduzido } from '@/ui/movimento';
import type { Rota } from './rotas';

export const estrelaDe = (arcanoId: string | undefined): Estrela | undefined =>
  arcanoId ? ESTRELAS[ARCANO_POR_ID[arcanoId]?.lugar ?? -1] : undefined;

export const emPe = () => window.innerHeight > window.innerWidth;

const ZOOM_NA_ESTRELA = 3.1;

/** Onde a pessoa deixou o mapa. Volta do caderno para o mesmo lugar. */
let deixada: Camera | null = null;
export const lembrarCamera = (c: Camera | null) => void (deixada = c);

/**
 * No mapa, de uma estrela a outra. Com menos movimento a câmera não viaja, mas também não pula:
 * o mapa se apaga e volta a acender no lugar novo.
 */
export function voarAteEstrela(e: { x: number; y: number }, zoom: number) {
  const mapa = movimentoReduzido() ? document.querySelector('.abobada-mapa') : null;
  if (!mapa) return ceu.mirar(e.x, e.y, zoom, 'estrela');
  const vez = ++dissolucao;
  void mapa.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 130, fill: 'forwards' }).finished.then((saida) => {
    if (vez === dissolucao) ceu.mirar(e.x, e.y, zoom, 'corte');
    mapa.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 260, easing: 'ease-out' });
    saida.cancel();
  });
}
let dissolucao = 0;

/** O mapa com a estrela à vista: inteiro na tela deitada, perto dela no celular em pé. */
export function enquadreDoMapa(foco?: { x: number; y: number }): Camera {
  const vp = ceu.viewport();
  const zoom = zoomInicial(vp, 0.8);
  const c = foco && emPe() ? { ...foco, zoom } : { x: MUNDO.largura / 2, y: MUNDO.altura / 2, zoom };
  return limitarCamera(c, vp, 0.04);
}

/** A mola que suaviza o voo chega um pouco depois dele. Medido: a imagem para de crescer aos olhos por volta daqui. */
const ATRASO_DA_MOLA = 0.1;
/** Segundos até a câmera pousar, para a nota pousar com ela. */
function tempoDoVoo(para: Camera): number {
  if (movimentoReduzido()) return 0.4;
  const vp = ceu.viewport();
  const { lados = 0, direita = 0 } = vp.margens ?? {};
  const visivel = (vp.largura - 2 * lados - direita) / escalaDe(vp);
  return tracarVoo(ceu.cameraAtual(), para, visivel).segundos + ATRASO_DA_MOLA;
}

/**
 * Toda viagem entre salas passa por aqui, inclusive a do botão Voltar do navegador:
 * a câmera obedece à rota, não ao botão que levou até ela.
 */
export function dirigirCamera(de: Rota | null, para: Rota) {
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
      if (daqui) som.tocar('viagem', { volume: 0.6, dura: tempoDoVoo(c) });
      ceu.mirar(c.x, c.y, c.zoom, daqui ? 'estrela' : passo);
      return;
    }
    case 'arcano': {
      const e = estrelaDe(para.arcanoId);
      if (!e) return;
      const saida = estrelaDe(de?.arcanoId);
      if (de) {
        som.tocar('viagem', { lado: Math.max(-1, Math.min(1, (e.x - (saida?.x ?? largura / 2)) / 600)), dura: tempoDoVoo({ x: e.x, y: e.y, zoom: ZOOM_NA_ESTRELA }) });
        ceu.efeito({ tipo: 'salto', ms: 900 });
      }
      // De estrela a estrela, a câmera recua, vê a linha do dragão e mergulha de novo.
      ceu.mirar(e.x, e.y, ZOOM_NA_ESTRELA, de ? 'estrela' : 'corte');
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
  if (movimentoReduzido()) return { sumir: 0.12, ceuAberto: 0 };
  if (para.sala === 'arcano') return de?.sala === 'arcano' ? { sumir: 0.22, ceuAberto: 0.48 } : { sumir: 0.34, ceuAberto: 0.24 };
  if (de?.sala === 'arcano' && para.sala === 'ceu') return { sumir: 0.24, ceuAberto: 0.06 };
  return { sumir: 0.24, ceuAberto: 0 };
}
