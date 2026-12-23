import { MARCOS } from '@/nucleo/agenda';
import type { Agenda, Marco } from '@/nucleo/tipos';

/** Três semanas para indicar, três dias para montar, uma semana para votar. */
const PASSO: Record<Marco, { dias: number; hora: number }> = {
  indicacoesAbrem: { dias: 1, hora: 20 }, indicacoesFecham: { dias: 21, hora: 22 },
  votacaoAbre: { dias: 3, hora: 20 }, votacaoFecha: { dias: 7, hora: 22 },
  cerimoniaAbre: { dias: 2, hora: 20 }, cerimoniaFecha: { dias: 0, hora: 23 },
};
const SABADO = 6;

/** Preenche só as datas vazias, em ordem. A cerimônia cai num sábado. */
export function sugerirDatas(agenda: Agenda, agora: number): Agenda {
  const nova: Agenda = {};
  let antes = agora;
  MARCOS.forEach((m, i) => {
    if (!agenda[m]) {
      const d = new Date(antes);
      d.setDate(d.getDate() + PASSO[m].dias);
      d.setHours(PASSO[m].hora, 0, 0, 0);
      if (m === 'cerimoniaAbre') d.setDate(d.getDate() + ((SABADO - d.getDay() + 7) % 7));
      if (m === 'cerimoniaFecha') d.setTime(antes + 4 * 3_600_000);
      // Encostado numa data que já existe, fica no meio do caminho.
      const depois = MARCOS.slice(i + 1).map((x) => agenda[x]).find(Boolean);
      nova[m] = depois && d.getTime() >= depois ? Math.round((antes + depois) / 2 / 60_000) * 60_000 : d.getTime();
    }
    antes = agenda[m] ?? nova[m]!;
  });
  return nova;
}
