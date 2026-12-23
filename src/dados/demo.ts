/** Provisório: o módulo de backend preenche com dados fictícios completos. */
export function semearDemo(): Record<string, unknown> {
  return {
    admins: { 'demo-mestre': true },
    edicoes: { '2027': { config: { titulo: 'RPG Awards 2027', fase: 'indicacoes', maxIndicacoes: 3, mostrarPlacar: true } } },
  };
}
