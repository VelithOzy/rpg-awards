/** O mínimo de WebGL2 que o céu e as partículas dividem. */

type Valor = number | readonly number[] | Float32Array;

/** Guarda `v` em `antes` e diz se mudou: repetir à placa o que ela já sabe custa caro num processador fraco. */
export function mudou(antes: Float32Array, v: Valor): boolean {
  if (typeof v === 'number') {
    // A placa guarda em 32 bits: abaixo disso não há mudança.
    const f = Math.fround(v);
    return antes[0] !== f && ((antes[0] = f), true);
  }
  let sim = false;
  for (let i = 0; i < v.length; i++) {
    const f = Math.fround(v[i]!);
    if (antes[i] !== f) {
      antes[i] = f;
      sim = true;
    }
  }
  return sim;
}

export interface Programa {
  usar(): void;
  por(nome: string, v: Valor): void;
  textura(nome: string, unidade: number): void;
}

/**
 * Compila sem travar a página: com KHR_parallel_shader_compile, espera o driver
 * terminar antes de perguntar qualquer coisa (perguntar antes bloqueia a thread).
 */
export async function criarProgramas<K extends string>(
  gl: WebGL2RenderingContext,
  fontes: Record<K, readonly [vs: string, fs: string]>,
): Promise<Record<K, Programa>> {
  const paralelo = gl.getExtension('KHR_parallel_shader_compile') as { COMPLETION_STATUS_KHR: number } | null;
  const prontos = Object.entries(fontes).map(([nome, par]) => {
    const [vs, fs] = par as readonly [string, string];
    const p = gl.createProgram()!;
    const partes = ([[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]] as const).map(([tipo, fonte]) => {
      const s = gl.createShader(tipo)!;
      gl.shaderSource(s, fonte);
      gl.compileShader(s);
      gl.attachShader(p, s);
      return s;
    });
    gl.linkProgram(p);
    return { nome, p, partes };
  });
  if (paralelo) {
    while (!gl.isContextLost() && prontos.some(({ p }) => !gl.getProgramParameter(p, paralelo.COMPLETION_STATUS_KHR)))
      await new Promise((r) => setTimeout(r, 12));
  }
  const saida = {} as Record<K, Programa>;
  for (const { nome, p, partes } of prontos) {
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) {
      if (gl.isContextLost()) throw new Error('contexto perdido');
      throw new Error(`${nome}: ${partes.map((s) => gl.getShaderInfoLog(s)).join('\n')}${gl.getProgramInfoLog(p) ?? ''}`);
    }
    partes.forEach((s) => gl.deleteShader(s));
    const locais = new Map<string, { onde: WebGLUniformLocation; tipo: number; antes: Float32Array }>();
    for (let i = 0; i < (gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS) as number); i++) {
      const u = gl.getActiveUniform(p, i)!;
      locais.set(u.name, { onde: gl.getUniformLocation(p, u.name)!, tipo: u.type, antes: new Float32Array(4 * u.size).fill(NaN) });
    }
    saida[nome as K] = {
      usar: () => gl.useProgram(p),
      por(n, v) {
        const l = locais.get(n);
        // O compilador tira o que não é usado.
        if (!l || !mudou(l.antes, v)) return;
        if (typeof v === 'number') gl.uniform1f(l.onde, v);
        else if (l.tipo === gl.FLOAT_VEC2) gl.uniform2fv(l.onde, v as number[]);
        else if (l.tipo === gl.FLOAT_VEC3) gl.uniform3fv(l.onde, v as number[]);
        else gl.uniform4fv(l.onde, v as number[]);
      },
      textura(n, unidade) {
        const l = locais.get(n);
        if (l && mudou(l.antes, unidade)) gl.uniform1i(l.onde, unidade);
      },
    };
  }
  return saida;
}

/** Gerador com semente: o céu é o mesmo para todo mundo, em toda visita. */
export function sorteio(semente: number) {
  let a = semente >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** 256x256 de acaso. */
export function placaDeRuido(): Uint8Array {
  const s = sorteio(22), dados = new Uint8Array(256 * 256 * 4);
  for (let i = 0; i < dados.length; i++) dados[i] = s() * 256;
  return dados;
}
/** O acaso repetível nas bordas: um único acesso com filtro linear vira ruído suave. */
export function texturaDeRuido(gl: WebGL2RenderingContext, dados: Uint8Array): WebGLTexture {
  const t = gl.createTexture()!;
  gl.bindTexture(gl.TEXTURE_2D, t);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, 256, 256, 0, gl.RGBA, gl.UNSIGNED_BYTE, dados);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  return t;
}
