import { useEffect, useState } from 'react';
import { Redirect } from 'wouter';
import { sala } from '@/casca/carregar';
import { escrevendo } from '@/casca/escrita';
import { estrelaDe } from '@/casca/camera';
import { useViagem } from '@/casca/viagem';
import { preCarregarArte } from '@/dados/arte';
import { useArcano, useConfig } from '@/nucleo/dados';
import type { Fase } from '@/nucleo/tipos';

const Indicacao = sala(() => import('../indicacao/Indicacao'));
const Votacao = sala(() => import('../votacao/Votacao'));

export default function SalaArcano({ id }: { id: string }) {
  const { fase, carregando } = useConfig();
  return carregando ? null : <Porta id={id} fase={fase} />;
}

/** A mesma estrela muda de função conforme a hora. */
function Porta({ id, fase }: { id: string; fase: Fase }) {
  const arcano = useArcano(id);
  const { vizinhas } = useViagem();
  // A fase com que a sala está aberta. Só acompanha a do evento se não houver texto em jogo:
  // trocar a sala apagaria o que a pessoa está escrevendo.
  const [aberta, setAberta] = useState(fase);
  useEffect(() => {
    if (aberta === fase) return;
    const acompanhar = () => !escrevendo() && setAberta(fase);
    acompanhar();
    const t = setInterval(acompanhar, 1500);
    return () => clearInterval(t);
  }, [fase, aberta]);

  // As cartas ao lado já chegam prontas quando a viagem seguir.
  const { anterior, seguinte } = vizinhas(id);
  useEffect(() => {
    const t = setTimeout(() => [seguinte, anterior].forEach((a) => a && preCarregarArte(a.id)), 1200);
    return () => clearTimeout(t);
  }, [anterior, seguinte]);

  if (!arcano?.ativo || !estrelaDe(id)) return <Redirect to="/ceu" replace />;
  if (aberta === 'indicacoes') return <Indicacao key={id} arcano={arcano} />;
  if (aberta === 'votacao') return <Votacao key={id} arcano={arcano} />;
  return <Redirect to="/ceu" replace />;
}
