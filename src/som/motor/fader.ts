/** Curva de ganho que sabe onde está, mesmo trocada no meio (Firefox não tem cancelAndHoldAtTime). */
export class Fader {
  private de: number;
  private para: number;
  private t0 = 0;
  private dur = 0;

  constructor(private param: AudioParam, inicial: number) {
    this.de = this.para = inicial;
    param.value = inicial;
  }

  valorEm(t: number): number {
    if (t >= this.t0 + this.dur) return this.para;
    if (t <= this.t0) return this.de;
    return this.curva((t - this.t0) / this.dur);
  }
  // Potência constante: um lado sobe em seno enquanto o outro desce em cosseno, sem buraco no meio.
  private curva(x: number): number {
    const sobe = this.para > this.de;
    const k = sobe ? Math.sin((x * Math.PI) / 2) : 1 - Math.cos((x * Math.PI) / 2);
    return this.de + (this.para - this.de) * k;
  }

  ir(alvo: number, t: number, dur: number) {
    const agora = this.valorEm(t);
    this.de = agora;
    this.para = alvo;
    this.t0 = t;
    this.dur = Math.max(0.005, dur);
    this.param.cancelScheduledValues(t);
    this.param.setValueAtTime(agora, t);
    const n = dur > 0.2 ? 12 : 1;
    for (let i = 1; i <= n; i++) this.param.linearRampToValueAtTime(i === n ? alvo : this.curva(i / n), t + (this.dur * i) / n);
  }
}
