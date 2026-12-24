/** Uma curva de tempo do CSS em função, com a conta feita uma vez só: 64 pontos bastam ao olho. */
export function curva(x1: number, y1: number, x2: number, y2: number): (t: number) => number {
  const eixo = (a: number, b: number, s: number) => 3 * a * (1 - s) * (1 - s) * s + 3 * b * (1 - s) * s * s + s * s * s;
  const N = 64;
  const pontos = Float32Array.from({ length: N + 1 }, (_, i) => {
    let [de, ate] = [0, 1];
    for (let n = 0; n < 22; n++) {
      const s = (de + ate) / 2;
      if (eixo(x1, x2, s) < i / N) de = s;
      else ate = s;
    }
    return eixo(y1, y2, (de + ate) / 2);
  });
  return (t) => {
    if (t <= 0) return 0;
    if (t >= 1) return 1;
    const i = Math.floor(t * N);
    return pontos[i]! + (pontos[i + 1]! - pontos[i]!) * (t * N - i);
  };
}
export const ENTRA_E_SAI = curva(0.42, 0, 0.58, 1);
export const SAI = curva(0, 0, 0.58, 1);
export const SUAVE = curva(0.25, 0.1, 0.25, 1);
/** `--mola` de tokens.css. */
export const MOLA = curva(0.2, 0.9, 0.25, 1.08);

/** Um valor que passa ao seguinte como uma `transition` do CSS, a partir de onde estiver. */
export function passagem(valor = 0) {
  let [de, para, em, dura] = [valor, valor, -Infinity, 1];
  const agoraVale = (agora: number) => de + (para - de) * SUAVE((agora - em) / dura);
  return {
    ir(alvo: number, agora: number, ms: number) {
      if (alvo === para) return;
      [de, para, em, dura] = [agoraVale(agora), alvo, agora, ms];
    },
    em: agoraVale,
    passando: (agora: number) => agora - em < dura,
  };
}
