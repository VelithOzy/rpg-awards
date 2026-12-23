import { AnimatePresence, motion } from 'motion/react';
import { useSessao } from '@/nucleo/sessao';
import { Carregando } from '@/ui';

export function Conexao() {
  const conectado = useSessao((s) => s.conectado);
  return (
    <div className="casca-conexao" role="status">
      <AnimatePresence>
        {!conectado && (
          <motion.p initial={{ y: '-160%' }} animate={{ y: 0 }} exit={{ y: '-160%' }} transition={{ type: 'spring', stiffness: 260, damping: 26 }}>
            <Carregando tamanho="1.25rem" />
            <span>Conexão perdida. Tentando voltar; se estiver escrevendo, não feche a página.</span>
          </motion.p>
        )}
      </AnimatePresence>
    </div>
  );
}
