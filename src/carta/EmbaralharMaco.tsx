import { useEffect, useRef, useState } from 'react';
import { som } from '@/som';
import { useMovimentoReduzido } from '@/ui/useMovimentoReduzido';
import type { EmbaralharMacoProps } from './contrato';
import { animar, Mola } from './fisica';
import { Verso } from './Verso';
import './carta.css';
import './leque.css';

interface Corpo { x: Mola; y: Mola; giro: Mola; z: number }

/** Um corte: metade para cada lado, depois as cartas voltam intercaladas. */
export function EmbaralharMaco({
  largura = 'clamp(8rem, 24vw, 13rem)', ativo = true, cortes, quantidade = 10, comSom = true, aoTerminar, rotulo = 'Baralho', className,
}: EmbaralharMacoProps) {
  const n = Math.max(6, Math.min(14, Math.round(quantidade)));
  const reduzido = useMovimentoReduzido();
  const raiz = useRef<HTMLSpanElement>(null);
  const nos = useRef<(HTMLSpanElement | null)[]>([]);
  const fim = useRef(aoTerminar);
  fim.current = aoTerminar;

  const [corpos] = useState<Corpo[]>(() => Array.from({ length: 14 }, (_, i) => ({
    x: new Mola(0, 260, 24), y: new Mola(-i * 1.4, 260, 24), giro: new Mola(0, 200, 19), z: i,
  })));
  const [quadro] = useState(() => (dt: number) => {
    let segue = false;
    corpos.forEach((k, i) => {
      const el = nos.current[i];
      if (!el) return;
      const a = [k.x.passo(dt, 0.05), k.y.passo(dt, 0.05), k.giro.passo(dt, 0.02)];
      if (a.some(Boolean)) segue = true;
      el.style.transform = `translate3d(${k.x.x.toFixed(2)}px,${k.y.x.toFixed(2)}px,0) rotate(${k.giro.x.toFixed(2)}deg)`;
      el.style.zIndex = String(k.z);
    });
    return segue;
  });
  useEffect(() => void animar(quadro), [quadro, n]);

  const embaralhou = useRef(false);
  useEffect(() => {
    if (!ativo) {
      if (!embaralhou.current) return;
      embaralhou.current = false;
      const t = setTimeout(() => fim.current?.(), 480);
      return () => clearTimeout(t);
    }
    embaralhou.current = true;
    if (reduzido) {
      const t = setTimeout(() => fim.current?.(), 400);
      return () => clearTimeout(t);
    }
    const ts: ReturnType<typeof setTimeout>[] = [];
    const depois = (ms: number, f: () => void) => void ts.push(setTimeout(f, ms));
    let feitos = 0;
    const cortar = () => {
      const w = raiz.current?.clientWidth ?? 160;
      const ordem = corpos.slice(0, n).sort((a, b) => a.z - b.z);
      const meio = Math.floor(n / 2);
      const lado = feitos % 2 ? 1 : -1;
      if (comSom) som.tocar('embaralhar');
      ordem.forEach((k, j) => {
        const cima = j >= meio;
        const q = cima ? j - meio : j;
        k.x.alvo = (cima ? lado : -lado) * (w * 0.56 + q * 1.6);
        k.y.alvo = -q * 1.4 - (cima ? w * 0.08 : 0);
        k.giro.alvo = (cima ? lado : -lado) * (7 + q * 1.1);
      });
      animar(quadro);
      const [baixo, alto] = [ordem.slice(0, meio), ordem.slice(meio)];
      const nova: Corpo[] = [];
      for (let q = 0; q < Math.max(baixo.length, alto.length); q++) nova.push(...[baixo[q], alto[q]].filter((k): k is Corpo => !!k));
      nova.forEach((k, j) => depois(300 + j * 34, () => {
        k.z = j;
        k.x.alvo = 0;
        k.y.alvo = -j * 1.4;
        k.giro.alvo = ((j * 53) % 7 - 3) * 0.35;
        animar(quadro);
      }));
      feitos++;
      depois(300 + n * 34 + 260, () => {
        if (cortes && feitos >= cortes) {
          embaralhou.current = false;
          corpos.forEach((k) => (k.giro.alvo = 0));
          animar(quadro);
          depois(180, () => fim.current?.());
        } else cortar();
      });
    };
    cortar();
    return () => {
      ts.forEach(clearTimeout);
      // Interrompido no meio: o maço se arruma sozinho.
      corpos.slice(0, n).sort((a, b) => a.z - b.z).forEach((k, j) => {
        k.x.alvo = 0;
        k.y.alvo = -j * 1.4;
        k.giro.alvo = 0;
      });
      animar(quadro);
    };
  }, [ativo, cortes, n, comSom, reduzido, corpos, quadro]);

  return (
    <span ref={raiz} className={['maco', className].filter(Boolean).join(' ')} style={{ width: largura }} role="img" aria-label={rotulo}>
      {Array.from({ length: n }, (_, i) => (
        <span key={i} ref={(el) => void (nos.current[i] = el)} className="maco-carta"><span className="maco-face"><Verso /></span></span>
      ))}
    </span>
  );
}
