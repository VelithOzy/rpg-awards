import { GRAVURA_DRAGAO } from '@/dados/constelacao';
import type { Ponto } from './desenho';

export interface Luz extends Ponto { forca: number }

/** Alcance de cada estrela acesa sobre a gravura, em unidades de mundo. */
const ALCANCE = 215;

/**
 * A gravura do dragão, revelada pelas estrelas: um canvas em coordenadas de mundo
 * que a câmera só transforma. Redesenha apenas quando a luz muda.
 */
export function criarGravura(tela: HTMLCanvasElement) {
  const def = GRAVURA_DRAGAO;
  if (!def) return null;
  const pequena = Math.max(window.innerWidth, window.innerHeight) * window.devicePixelRatio < 1100;
  const escala = (pequena ? 900 : 1600) / def.largura;
  tela.width = Math.round(def.largura * escala);
  tela.height = Math.round(def.altura * escala);
  Object.assign(tela.style, { left: `${def.x}px`, top: `${def.y}px`, width: `${def.largura}px`, height: `${def.altura}px` });
  const g = tela.getContext('2d')!;

  const facho = document.createElement('canvas');
  facho.width = facho.height = 256;
  const f = facho.getContext('2d')!;
  const grad = f.createRadialGradient(128, 128, 0, 128, 128, 128);
  grad.addColorStop(0, 'rgba(0,0,0,1)');
  grad.addColorStop(0.42, 'rgba(0,0,0,0.8)');
  grad.addColorStop(1, 'rgba(0,0,0,0)');
  f.fillStyle = grad;
  f.fillRect(0, 0, 256, 256);

  let ultima = '';
  const img = new Image();
  let pronta = false;
  img.decoding = 'async';
  img.src = pequena ? def.srcPequeno : def.src;
  img.decode().then(() => void (pronta = true), () => console.warn('A gravura do dragão não carregou.'));

  return {
    /**
     * `inteira` 0 a 1: além das estrelas, o quanto o corpo todo aparece. `cor` é a da tinta.
     * Falso enquanto a imagem não chegou.
     */
    desenhar(luzes: Luz[], inteira: number, cor: string): boolean {
      if (!pronta) return false;
      const assinatura = `${cor};${inteira.toFixed(3)};${luzes.map((l) => `${l.x | 0},${l.y | 0},${l.forca.toFixed(3)}`).join(';')}`;
      if (assinatura === ultima) return true;
      ultima = assinatura;
      g.globalCompositeOperation = 'source-over';
      g.globalAlpha = 1;
      g.clearRect(0, 0, tela.width, tela.height);
      for (const l of luzes) {
        const r = ALCANCE * escala * (0.35 + 0.65 * l.forca);
        g.globalAlpha = l.forca;
        g.drawImage(facho, (l.x - def.x) * escala - r, (l.y - def.y) * escala - r, r * 2, r * 2);
      }
      g.globalAlpha = inteira;
      if (inteira > 0) g.fillRect(0, 0, tela.width, tela.height);
      // Só o alfa da gravura e o da luz interessam: a cor entra por cima dos dois, sem um segundo canvas para a tinta.
      g.globalAlpha = 1;
      g.globalCompositeOperation = 'source-in';
      g.drawImage(img, 0, 0, tela.width, tela.height);
      g.fillStyle = cor;
      g.fillRect(0, 0, tela.width, tela.height);
      return true;
    },
  };
}
