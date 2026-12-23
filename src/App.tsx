import { lazy, Suspense, useEffect } from 'react';
import { Redirect, Route, Router, Switch } from 'wouter';
import { useHashLocation } from 'wouter/use-hash-location';
import { Ceu } from '@/ceu/Ceu';
import { useCeu } from '@/ceu/contrato';
import { useConfig, useHora } from '@/nucleo/dados';
import { useSessao } from '@/nucleo/sessao';
import Portal from '@/salas/portal/Portal';

const Abobada = lazy(() => import('@/salas/abobada/Abobada'));
const SalaArcano = lazy(() => import('@/salas/arcano/SalaArcano'));
const Caderno = lazy(() => import('@/salas/caderno/Caderno'));
const Cerimonia = lazy(() => import('@/salas/cerimonia/Cerimonia'));
const Salao = lazy(() => import('@/salas/salao/Salao'));
const Mestre = lazy(() => import('@/mestre/Mestre'));

/** A hora do céu vale para a página inteira: cores, música e clima. */
function Hora() {
  const daFase = useHora();
  const forcada = useCeu((s) => s.horaForcada);
  const { titulo } = useConfig();
  const hora = forcada ?? daFase;
  useEffect(() => {
    document.documentElement.dataset.hora = hora;
    const cor = getComputedStyle(document.documentElement).getPropertyValue('--fundo').trim();
    document.querySelector('meta[name=theme-color]')?.setAttribute('content', cor);
  }, [hora]);
  useEffect(() => void (document.title = titulo), [titulo]);
  return null;
}

function SoDentro({ children }: { children: React.ReactNode }) {
  const estado = useSessao((s) => s.estado);
  if (estado === 'carregando') return null;
  return estado === 'dentro' ? children : <Redirect to="/" replace />;
}

export function App() {
  return (
    <Router hook={useHashLocation}>
      <Hora />
      <Ceu />
      <main style={{ position: 'relative', zIndex: 'var(--z-cena)' }}>
        <Suspense fallback={null}>
          <Switch>
            <Route path="/" component={Portal} />
            <Route path="/c/:codigo" component={Portal} />
            <Route path="/mestre/*?" component={Mestre} />
            <Route path="/salao"><SoDentro><Salao /></SoDentro></Route>
            <Route path="/cerimonia"><SoDentro><Cerimonia /></SoDentro></Route>
            <Route path="/ceu"><SoDentro><Abobada /></SoDentro></Route>
            <Route path="/caderno"><SoDentro><Caderno /></SoDentro></Route>
            <Route path="/arcano/:id">{({ id }) => <SoDentro><SalaArcano id={id} /></SoDentro>}</Route>
            <Route><Redirect to="/" replace /></Route>
          </Switch>
        </Suspense>
      </main>
    </Router>
  );
}
