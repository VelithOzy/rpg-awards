/**
 * Refaz trechos apagados copiando retalhos vizinhos que continuam os traços da borda
 * (método de Criminisi, 2004). Serve para tirar fios e letras de cima de uma hachura
 * sem borrar: um desfoque deixaria manchas cinza entre as linhas.
 *
 * @param img Float32Array de cinza (0 a 1), alterado no lugar
 * @param falta Uint8Array: 1 onde refazer
 * @param serve Uint8Array: 1 de onde se pode copiar
 */
export function refazer(img, falta, serve, L, A, { meio = 7, alcance = 60 } = {}) {
  const N = L * A, conf = new Float32Array(N);
  const buraco = Uint8Array.from(falta);
  // Só copia de retalhos inteiros: soma acumulada diz se o quadrado está limpo.
  const soma = new Int32Array((L + 1) * (A + 1));
  for (let y = 0; y < A; y++) for (let x = 0, s = 0; x < L; x++) {
    const i = y * L + x;
    conf[i] = falta[i] ? 0 : 1;
    s += falta[i] || !serve[i] ? 1 : 0;
    soma[(y + 1) * (L + 1) + x + 1] = soma[y * (L + 1) + x + 1] + s;
  }
  const limpo = (x, y) => {
    const a = x - meio, b = y - meio, c = x + meio + 1, d = y + meio + 1;
    return a >= 0 && b >= 0 && c <= L && d <= A && soma[d * (L + 1) + c] - soma[b * (L + 1) + c] - soma[d * (L + 1) + a] + soma[b * (L + 1) + a] === 0;
  };
  const naBorda = (i) => buraco[i] && (!buraco[i - 1] || !buraco[i + 1] || !buraco[i - L] || !buraco[i + L]);
  const prioridade = (i) => {
    const x = i % L, y = (i / L) | 0;
    let c = 0, melhor = 0, n = 0;
    for (let v = -meio; v <= meio; v++) for (let u = -meio; u <= meio; u++) {
      const j = (y + v) * L + x + u;
      n++;
      if (buraco[j]) continue;
      c += conf[j];
      if (buraco[j - 1] || buraco[j + 1] || buraco[j - L] || buraco[j + L]) continue;
      const gx = img[j + 1] - img[j - 1], gy = img[j + L] - img[j - L], g = gx * gx + gy * gy;
      if (g > melhor) melhor = g;
    }
    return (c / n) * (0.02 + Math.sqrt(melhor));
  };
  const fila = new Map();
  const margem = meio + 2;
  const dentro = (i) => { const x = i % L, y = (i / L) | 0; return x > margem && y > margem && x < L - margem && y < A - margem; };
  for (let i = 0; i < N; i++) if (buraco[i]) { if (!dentro(i)) { buraco[i] = 0; continue; } if (naBorda(i)) fila.set(i, prioridade(i)); }

  const du = [], dv = [];
  while (fila.size) {
    let alvo = -1, topo = -1;
    for (const [i, p] of fila) if (p > topo) { topo = p; alvo = i; }
    const x = alvo % L, y = (alvo / L) | 0;
    du.length = dv.length = 0;
    const val = [];
    for (let v = -meio; v <= meio; v++) for (let u = -meio; u <= meio; u++) {
      const j = (y + v) * L + x + u;
      if (!buraco[j]) { du.push(u); dv.push(v); val.push(img[j]); }
    }
    let melhor = Infinity, mx = -1, my = -1;
    for (let raio = alcance; mx < 0 && raio < 500; raio *= 2) {
      for (let b = Math.max(meio, y - raio); b <= Math.min(A - meio - 1, y + raio); b++) for (let a = Math.max(meio, x - raio); a <= Math.min(L - meio - 1, x + raio); a++) {
        if (!limpo(a, b)) continue;
        let e = 0.0006 * Math.hypot(a - x, b - y);
        for (let k = 0; k < val.length && e < melhor; k++) { const d = img[(b + dv[k]) * L + a + du[k]] - val[k]; e += d * d; }
        if (e < melhor) { melhor = e; mx = a; my = b; }
      }
    }
    if (mx < 0) { for (const i of fila.keys()) buraco[i] = 0; break; }
    const c = topo > 0 ? Math.min(1, val.length / (2 * meio + 1) ** 2) : 0;
    for (let v = -meio; v <= meio; v++) for (let u = -meio; u <= meio; u++) {
      const j = (y + v) * L + x + u;
      if (!buraco[j]) continue;
      img[j] = img[(my + v) * L + mx + u];
      conf[j] = c * 0.9;
      buraco[j] = 0;
      fila.delete(j);
    }
    for (let v = -meio * 2 - 1; v <= meio * 2 + 1; v++) for (let u = -meio * 2 - 1; u <= meio * 2 + 1; u++) {
      const j = (y + v) * L + x + u;
      if (j > L && j < N - L && naBorda(j)) fila.set(j, prioridade(j));
    }
  }
}
