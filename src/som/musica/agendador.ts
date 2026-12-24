import type { Compositor } from './compositor';
import type { Compasso, Evento } from './partitura';
import type { Acorde } from './teoria';

export interface EventoMarcado extends Evento {
  /** Segundos no relógio do áudio. */
  quando: number;
  segundos: number;
}
interface Marcado {
  inicio: number;
  fim: number;
  compasso: Compasso;
}

/**
 * Transforma compassos em eventos com hora marcada. Compõe bem à frente (para dar
 * tempo de sintetizar os instrumentos) e entrega só o que cabe na janela.
 */
export class Agendador {
  private fila: EventoMarcado[] = [];
  private compassos: Marcado[] = [];
  private fim: number;

  constructor(private compositor: Compositor, inicio: number) {
    this.fim = inicio;
  }

  /** Compõe até `ate` e devolve só os eventos novos. */
  compor(ate: number): EventoMarcado[] {
    const novos: EventoMarcado[] = [];
    while (this.fim < ate) {
      const c = this.compositor.proximoCompasso();
      for (const e of c.eventos) novos.push({ ...e, quando: this.fim + e.batida * c.batida, segundos: e.dur * c.batida });
      this.compassos.push({ inicio: this.fim, fim: this.fim + c.segundos, compasso: c });
      this.fim += c.segundos;
    }
    if (novos.length) this.fila = [...this.fila, ...novos].sort((a, b) => a.quando - b.quando);
    return novos;
  }

  /** Tira da fila o que começa antes de `ate`. */
  colher(ate: number): EventoMarcado[] {
    let i = 0;
    while (i < this.fila.length && this.fila[i]!.quando < ate) i++;
    return this.fila.splice(0, i);
  }

  /** Atraso grande (aba travada): empurra o que falta em vez de tocar tudo de uma vez. */
  empurrar(segundos: number) {
    for (const e of this.fila) e.quando += segundos;
    for (const c of this.compassos) {
      c.inicio += segundos;
      c.fim += segundos;
    }
    this.fim += segundos;
  }

  get proximo(): number {
    return this.fila[0]?.quando ?? this.fim;
  }
  get pendentes(): number {
    return this.fila.length;
  }

  /** O compasso que soa em `t`, para afinar os efeitos. Esquece os que já passaram. */
  compassoEm(t: number): Compasso | null {
    while (this.compassos.length > 1 && this.compassos[0]!.fim <= t) this.compassos.shift();
    return this.compassos[0]?.compasso ?? null;
  }

  /** O compasso que soa em `t`, até quando dura o acorde dele e qual vem depois. */
  gradeEm(t: number): { inicio: number; passo: number; ate: number; depois: Acorde } | null {
    const agora = this.compassoEm(t);
    if (!agora) return null;
    const muda = this.compassos.find((c) => c.compasso.acorde !== agora.acorde);
    const { inicio } = this.compassos[0]!;
    return { inicio, passo: agora.batida / 2, ate: muda?.inicio ?? this.fim, depois: muda?.compasso.acorde ?? agora.acorde };
  }
}
