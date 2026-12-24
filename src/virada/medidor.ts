import type { Folego } from '@/ui/folego';

/** Até onde a tela do ato desce num aparelho que sofre: primeiro a nitidez, que em cena quase não se nota, depois as partículas. */
const DEGRAUS = [{ dpr: 2, leve: false }, { dpr: 1.5, leve: false }, { dpr: 1.25, leve: true }, { dpr: 1, leve: true }, { dpr: 0.75, leve: true }] as const;
const PARTIDA: Record<Folego, number> = { 2: 0, 1: 1, 0: 3 };
/** O céu já desceu dois níveis: a placa não dá conta, e o ato vai junto. */
const SOFRENDO = 3;
/** Uma janela de medida, em quadros, e o quanto um quadro pode durar sem ser lento (menos de 50 por segundo). */
const JANELA = 24, LENTO = 20;

/**
 * O fotômetro do ato: conta os quadros lentos e desce um degrau quando a maioria foi lenta. Nunca sobe no meio da cena,
 * para a imagem não ficar indo e vindo, e um tranco sozinho não conta. Se descer não adiantou, o que segura é outra coisa
 * (o celular em economia de bateria roda a 30 por gosto): para ali e não estraga mais nada.
 */
export function criarMedidor() {
  let medido = 0, quadros = 0, lentos = 0, soma = 0, antes = Infinity, parou = false;
  const degrau = (folego: Folego, nivel: number) => Math.min(DEGRAUS.length - 1, Math.max(PARTIDA[folego], nivel >= 2 ? SOFRENDO : 0) + medido);
  return {
    /** `ms` desde o último desenho. Devolve a densidade da tela e se as partículas rareiam. */
    andar(ms: number, tela: number, folego: Folego, nivel: number): { dpr: number; leve: boolean } {
      // Mais que isto é aba que voltou ou página presa: não diz nada da placa.
      if (ms > 0 && ms < 250 && !parou) {
        quadros++;
        soma += ms;
        if (ms > LENTO) lentos++;
        if (quadros === JANELA) {
          const media = soma / quadros;
          if (lentos > JANELA * 0.6) {
            if (media > antes * 0.93) parou = true;
            else {
              antes = media;
              const agora = degrau(folego, nivel), de = DEGRAUS[agora]!;
              // Numa tela de densidade 1, os primeiros degraus não mudam nada: pula até um que mude.
              for (let i = agora + 1; i < DEGRAUS.length; i++) {
                const d = DEGRAUS[i]!;
                medido++;
                if (Math.min(d.dpr, tela) < Math.min(de.dpr, tela) || d.leve !== de.leve) break;
              }
            }
          }
          quadros = lentos = soma = 0;
        }
      }
      const { dpr, leve } = DEGRAUS[degrau(folego, nivel)]!;
      return { dpr: Math.min(dpr, tela), leve };
    },
  };
}
