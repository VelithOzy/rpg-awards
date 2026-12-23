import { AnimatePresence, motion } from 'motion/react';
import { type ReactNode, useEffect, useId, useRef, useState } from 'react';

interface BalaoProps {
  /** Nome do painel para leitor de tela. */
  rotulo: string;
  lado?: 'direita' | 'esquerda';
  /** Recebe o que o botão precisa para abrir e dizer se está aberto. */
  botao: (p: { onClick: () => void; 'aria-expanded': boolean; 'aria-controls': string }) => ReactNode;
  children: (fechar: () => void) => ReactNode;
}

/** Painel pequeno preso a um botão do topo. Fecha com Esc, toque fora, saída do foco ou troca de sala. */
export function Balao({ rotulo, lado = 'direita', botao, children }: BalaoProps) {
  const [aberto, setAberto] = useState(false);
  const id = useId();
  const caixa = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!aberto) return;
    const fora = (e: PointerEvent) => !caixa.current?.contains(e.target as Node) && setAberto(false);
    const tecla = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      e.preventDefault();
      e.stopPropagation();
      setAberto(false);
      caixa.current?.querySelector('button')?.focus();
    };
    const mudouDeSala = () => setAberto(false);
    document.addEventListener('pointerdown', fora, true);
    window.addEventListener('hashchange', mudouDeSala);
    document.addEventListener('keydown', tecla, true);
    return () => {
      document.removeEventListener('pointerdown', fora, true);
      window.removeEventListener('hashchange', mudouDeSala);
      document.removeEventListener('keydown', tecla, true);
    };
  }, [aberto]);
  return (
    <div ref={caixa} className="casca-balao" data-lado={lado}
      onBlur={(e) => e.relatedTarget && !caixa.current?.contains(e.relatedTarget) && setAberto(false)}>
      {botao({ onClick: () => setAberto((a) => !a), 'aria-expanded': aberto, 'aria-controls': id })}
      <AnimatePresence>
        {aberto && (
          <motion.div id={id} role="group" aria-label={rotulo} className="casca-balao-corpo ui-chapa"
            initial={{ opacity: 0, scale: 0.86, y: -10 }} animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.94, transition: { duration: 0.12 } }} transition={{ type: 'spring', stiffness: 420, damping: 30 }}>
            {children(() => setAberto(false))}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
