import { MARCOS } from '@/nucleo/agenda';
import { type Agenda, type Fase, FASES } from '@/nucleo/tipos';

const H = 3_600_000, DIA = 24 * H;
/** Quanto dura cada fase na edição de mentira. */
const DURA: Record<Fase, number> = { vespera: 6 * DIA, indicacoes: 21 * DIA, montagem: 4 * DIA, votacao: 9 * DIA, apuracao: 3 * DIA, cerimonia: 4 * H, encerrado: 0 };

/** Uma edição inteira em volta de agora, com a fase pedida em curso. `faltam` diz quanto resta dela; sem isso, pouco mais da metade. */
export function agendaDeExemplo(fase: Fase, agora: number, faltam = DURA[fase] * 0.56): Agenda {
  const k = FASES.indexOf(fase);
  const agenda: Agenda = {};
  let t = agora + faltam;
  for (let i = k; i < MARCOS.length; i++) {
    agenda[MARCOS[i]!] = t;
    t += DURA[FASES[i + 1]!];
  }
  t = agora - Math.max(1000, DURA[fase] - faltam);
  for (let i = k - 1; i >= 0; i--) {
    agenda[MARCOS[i]!] = t;
    t -= DURA[FASES[i]!];
  }
  return agenda;
}
