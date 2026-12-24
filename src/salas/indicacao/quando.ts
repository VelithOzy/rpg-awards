const MIN = 60_000;
const DIA = 86_400_000;

const meiaNoite = (ms: number) => new Date(ms).setHours(0, 0, 0, 0);
/** Dias de calendário, não de 24 horas: o que foi às 23h de ontem é "ontem". */
export const diasEntre = (ms: number, agora: number) => Math.round((meiaNoite(agora) - meiaNoite(ms)) / DIA);

/** "agora mesmo", "há 3 horas", "ontem", "há 5 dias". */
export function haQuanto(ms: number, agora: number): string {
  const min = Math.floor((agora - ms) / MIN);
  if (min < 2) return 'agora mesmo';
  if (min < 60) return `há ${min} minutos`;
  const dias = diasEntre(ms, agora);
  if (dias === 0 || (dias === 1 && min < 6 * 60)) {
    const h = Math.floor(min / 60);
    return h === 1 ? 'há 1 hora' : `há ${h} horas`;
  }
  if (dias === 1) return 'ontem';
  if (dias < 45) return `há ${dias} dias`;
  return `em ${new Date(ms).toLocaleDateString('pt-BR', { day: 'numeric', month: 'long' })}`;
}

/** Título de um dia no caderno: "Hoje", "Ontem", "Quarta, 17 de dezembro". */
export function nomeDoDia(ms: number, agora: number): string {
  const dias = diasEntre(ms, agora);
  if (dias === 0) return 'Hoje';
  if (dias === 1) return 'Ontem';
  const d = new Date(ms);
  const semana = d.toLocaleDateString('pt-BR', { weekday: 'long' }).replace('-feira', '');
  return `${semana[0]!.toUpperCase()}${semana.slice(1)}, ${d.toLocaleDateString('pt-BR', { day: 'numeric', month: 'long' })}`;
}

// Montar o formato custa bem mais que usá-lo, e o caderno pede um por linha.
let cheia: Intl.DateTimeFormat | undefined;
export const dataCheia = (ms: number) => (cheia ??= new Intl.DateTimeFormat('pt-BR', { dateStyle: 'long', timeStyle: 'short' })).format(ms);
