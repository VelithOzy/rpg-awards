import { Router } from 'wouter';
import { useHashLocation } from 'wouter/use-hash-location';
import { Casca } from '@/casca/Casca';

export function App() {
  return (
    <Router hook={useHashLocation}>
      <Casca />
    </Router>
  );
}
