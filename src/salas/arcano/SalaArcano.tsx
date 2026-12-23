import { lazy } from 'react';
import { Redirect } from 'wouter';
import { useArcano, useConfig } from '@/nucleo/dados';

const Indicacao = lazy(() => import('../indicacao/Indicacao'));
const Votacao = lazy(() => import('../votacao/Votacao'));

/** A mesma estrela muda de função conforme a hora. */
export default function SalaArcano({ id }: { id: string }) {
  const { fase, carregando } = useConfig();
  const arcano = useArcano(id);
  if (carregando) return null;
  if (!arcano?.ativo) return <Redirect to="/ceu" replace />;
  if (fase === 'indicacoes') return <Indicacao key={id} arcano={arcano} />;
  if (fase === 'votacao') return <Votacao key={id} arcano={arcano} />;
  return <Redirect to="/ceu" replace />;
}
