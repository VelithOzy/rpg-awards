import { useEffect, useRef, useState } from 'react';

export interface ContagemProps {
  /** Instante final, em ms (epoch). */
  ate: number;
  /** Antes dos números: "As indicações fecham em". */
  rotulo?: string;
  /** No lugar dos números quando o tempo acaba. Padrão "Chegou a hora". */
  textoFim?: string;
  aoAcabar?: () => void;
  /** Agora em ms. Passe a hora do servidor na cerimônia. Padrão Date.now. */
  agora?: () => number;
  /** 'linha' cabe numa frase: "2 dias e 4 horas". */
  forma?: 'grande' | 'linha';
  className?: string;
}

const plural = (n: number, um: string, varios: string) => `${n} ${n === 1 ? um : varios}`;

function partes(falta: number) {
  const s = Math.max(0, Math.ceil(falta / 1000));
  return { d: Math.floor(s / 86400), h: Math.floor(s / 3600) % 24, m: Math.floor(s / 60) % 60, s: s % 60 };
}
function porExtenso({ d, h, m, s }: ReturnType<typeof partes>) {
  const p = d ? [plural(d, 'dia', 'dias'), h && plural(h, 'hora', 'horas')] : h ? [plural(h, 'hora', 'horas'), m && plural(m, 'minuto', 'minutos')] : m >= 1 ? [plural(m, 'minuto', 'minutos'), m < 5 && s && plural(s, 'segundo', 'segundos')] : [plural(s, 'segundo', 'segundos')];
  return p.filter(Boolean).join(' e ');
}

export function Contagem({ ate, rotulo, textoFim = 'Chegou a hora', aoAcabar, agora = Date.now, forma = 'grande', className }: ContagemProps) {
  const [falta, setFalta] = useState(() => ate - agora());
  const refs = useRef({ aoAcabar, agora });
  refs.current = { aoAcabar, agora };
  useEffect(() => {
    let t: ReturnType<typeof setTimeout>;
    let acabou = ate - refs.current.agora() <= 0;
    const bater = () => {
      const f = ate - refs.current.agora();
      setFalta(f);
      if (f <= 0) {
        if (!acabou) refs.current.aoAcabar?.();
        acabou = true;
        return;
      }
      // Acerta o passo com a virada do segundo; setInterval acumula atraso.
      t = setTimeout(bater, (f % 1000) + 15);
    };
    bater();
    return () => clearTimeout(t);
  }, [ate]);

  const p = partes(falta);
  const classe = ['ui-contagem', className].filter(Boolean).join(' ');
  if (falta <= 0) return <span className={classe} data-forma={forma}><span className="ui-contagem-fim" role="status">{textoFim}</span></span>;
  const lido = [rotulo, porExtenso(p)].filter(Boolean).join(' ');
  if (forma === 'linha') return <span className={classe} data-forma="linha">{lido}</span>;
  const casas: [number, string][] = [[p.d, p.d === 1 ? 'dia' : 'dias'], [p.h, p.h === 1 ? 'hora' : 'horas'], [p.m, 'min'], [p.s, 'seg']];
  return (
    <div className={classe} data-forma="grande" role="timer" aria-label={lido}>
      {rotulo && <span className="ui-contagem-rotulo" aria-hidden="true">{rotulo}</span>}
      <span className="ui-contagem-casas" aria-hidden="true">
        {casas.slice(Math.min(3, casas.findIndex(([v]) => v > 0))).map(([v, u]) => (
          <span key={u[0] === 'd' ? 'd' : u[0] === 'h' ? 'h' : u}><b key={v}>{u.startsWith('dia') ? v : String(v).padStart(2, '0')}</b><small>{u}</small></span>
        ))}
      </span>
    </div>
  );
}
