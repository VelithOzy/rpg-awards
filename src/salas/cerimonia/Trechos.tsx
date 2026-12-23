import './trechos.css';
import { PONTOS } from '@/nucleo/tipos';

/** A barra parada de um indicado: cheia no que veio de primeiras escolhas, hachurada no que veio de segundas. */
export function Trechos({ pontos, primeiras, maior }: { pontos: number; primeiras?: number; maior: number }) {
  const cheio = primeiras === undefined ? pontos : Math.min(pontos, primeiras * PONTOS.primeira);
  const largura = (n: number) => ({ width: `${(n / maior) * 100}%` });
  return (
    <span className="trechos" aria-hidden="true">
      {cheio > 0 && <i style={largura(cheio)} />}
      {pontos > cheio && <i data-segunda="" style={largura(pontos - cheio)} />}
    </span>
  );
}
export const LegendaDosTrechos = () => (
  <p className="trechos-legenda"><span><span className="trechos" aria-hidden="true"><i /></span>1ª escolha, 1 ponto</span><span><span className="trechos" aria-hidden="true"><i data-segunda="" /></span>2ª escolha, meio ponto</span></p>
);
