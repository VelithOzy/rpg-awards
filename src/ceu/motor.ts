import type { Hora } from '@/nucleo/tipos';
import { ceu, type EfeitoCeu, medidas, type QuadroCeu, useCeu } from './contrato';
import { criarProgramas, type Programa, sorteio, texturaDeRuido } from './gl';
import { copiar, type Cor, hex, misturar, type Paleta, PALETAS } from './paletas';
import { texturaDoZodiaco } from './zodiaco';
import { FS_CADENTE, FS_CAMPO, FS_CEU, FS_ESTRELA, VS_CADENTE, VS_ESTRELA, VS_TELA } from './sombras';

export interface Motor {
  definirHora(h: Hora): void;
  parar(): void;
}

const prender = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const degrau = (a: number, b: number, v: number) => {
  const t = prender((v - a) / (b - a));
  return t * t * (3 - 2 * t);
};
const entre = (a: number, b: number, t: number) => a + (b - a) * t;

/** Do melhor para o mais leve. `dpr` é teto; `campo` é a fração da resolução CSS usada no ruído. */
const NIVEIS = [
  { dpr: 1.75, campo: 0.36 },
  { dpr: 1.25, campo: 0.3 },
  { dpr: 1, campo: 0.25 },
  { dpr: 0.7, campo: 0.2 },
];
const PASSAGEM = 3.2; // s entre duas horas
const MAX_ESTRELAS = 6000;
const HORIZONTE = 0.9;
const LUZ_DO_ECLIPSE = hex('#ffe0a6');

type Nome = 'campo' | 'ceu' | 'estrela' | 'cadente';
interface Recursos {
  prog: Record<Nome, Programa>;
  ruido: WebGLTexture;
  signos: WebGLTexture;
  campo: WebGLTexture;
  quadro: WebGLFramebuffer;
  estrelas: WebGLVertexArrayObject;
  vazio: WebGLVertexArrayObject;
  campoL: number;
  campoA: number;
}

function semearEstrelas(): Float32Array {
  const s = sorteio(2027), d = new Float32Array(MAX_ESTRELAS * 8);
  for (let i = 0; i < MAX_ESTRELAS; i++) {
    // As camadas vêm misturadas: desenhar só as N primeiras mantém a proporção.
    const c = s(), perto = c > 0.986, meio = !perto && c > 0.86;
    const magnitude = s() ** 3; // Muitas fracas, poucas fortes.
    const tam = perto ? 7 + 9 * magnitude : meio ? 1.7 + 1.9 * magnitude : 1.05 + 1.05 * magnitude;
    const tipo = perto ? (magnitude > 0.22 ? 2 : 1) : 0;
    d.set([s(), s(), s(), perto ? 0.75 + 0.25 * s() : meio ? 0.3 + 0.3 * s() : 0.12 * s(), tam, s(), s(), tipo], i * 8);
  }
  return d;
}

/** Desenha o céu em `tela`. Lança erro se não houver WebGL2 ou se ele for emulado na CPU, que levaria décimos de segundo por quadro. */
export function criarMotor(tela: HTMLCanvasElement, op: { hora: Hora; reduzido: boolean; aoPintar: () => void }): Motor {
  const talvez = tela.getContext('webgl2', { alpha: false, antialias: false, depth: false, stencil: false, failIfMajorPerformanceCaveat: true });
  if (!talvez) throw new Error('sem WebGL2');
  // Nem todo navegador respeita a opção acima; o nome do desenhista entrega a emulação.
  const quem = talvez.getExtension('WEBGL_debug_renderer_info');
  if (quem && /swiftshader|llvmpipe|softpipe|basic render|software/i.test(String(talvez.getParameter(quem.UNMASKED_RENDERER_WEBGL))))
    throw new Error('WebGL2 emulado');
  const gl: WebGL2RenderingContext = talvez;

  let rec: Recursos | null = null;
  let vivo = true;
  let pintou = false;

  // ---------- estado animado ----------
  let de: Paleta = copiar(PALETAS[op.hora]);
  let para: Paleta = PALETAS[op.hora];
  const p: Paleta = copiar(de);
  let passagem = 1;
  const inicial = useCeu.getState();
  let eclipse = inicial.eclipse, energia = inicial.energia, veu = inicial.veu;
  let ecX = 0.5, ecY = 0.4, ecR = 0.15;
  let tempo = 300, relogio = 0, viagem = 0, giro = 0, giroEstrelas = 0;
  let saltoDe = -1e9, saltoMs = 1500;
  const ponteiro = { ax: 0, ay: 0, x: 0, y: 0 };
  const cadentes: { x: number; y: number; dx: number; dy: number; t: number; dura: number; forca: number }[] = [];
  let proximaCadente = 9;
  const acaso = Math.random;

  // ---------- tamanho e qualidade ----------
  let larguraCss = tela.clientWidth || innerWidth, alturaCss = tela.clientHeight || innerHeight;
  let nivel = medidas.nivel, dpr = 1;
  let suja = true;
  function dimensionar() {
    suja = false;
    dpr = Math.min(devicePixelRatio || 1, NIVEIS[nivel]!.dpr);
    // Teto de 4 milhões de pontos: em 4K o céu não precisa de mais.
    dpr = Math.min(dpr, Math.sqrt(4e6 / (larguraCss * alturaCss)));
    const l = Math.max(1, Math.round(larguraCss * dpr)), a = Math.max(1, Math.round(alturaCss * dpr));
    if (tela.width !== l || tela.height !== a) {
      tela.width = l;
      tela.height = a;
    }
    if (rec) {
      const f = NIVEIS[nivel]!.campo;
      rec.campoL = Math.max(64, Math.round(larguraCss * f));
      rec.campoA = Math.max(64, Math.round(alturaCss * f));
      gl.bindTexture(gl.TEXTURE_2D, rec.campo);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, rec.campoL, rec.campoA, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
    }
    medidas.nivel = nivel;
    medidas.dpr = dpr;
  }
  const vigia = new ResizeObserver(() => {
    larguraCss = tela.clientWidth || 1;
    alturaCss = tela.clientHeight || 1;
    suja = true;
    acordar();
  });
  vigia.observe(tela);

  // ---------- recursos (refeitos se a placa derrubar o contexto) ----------
  async function preparar() {
    const prog = await criarProgramas(gl, {
      campo: [VS_TELA, FS_CAMPO], ceu: [VS_TELA, FS_CEU], estrela: [VS_ESTRELA, FS_ESTRELA], cadente: [VS_CADENTE, FS_CADENTE],
    });
    if (!vivo) return;
    const campo = gl.createTexture()!;
    gl.bindTexture(gl.TEXTURE_2D, campo);
    for (const [k, v] of [
      [gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR],
      [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE],
    ] as const) gl.texParameteri(gl.TEXTURE_2D, k, v);
    const quadro = gl.createFramebuffer()!;
    gl.bindFramebuffer(gl.FRAMEBUFFER, quadro);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, campo, 0);

    const estrelas = gl.createVertexArray()!;
    gl.bindVertexArray(estrelas);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, semearEstrelas(), gl.STATIC_DRAW);
    for (const i of [0, 1]) {
      gl.enableVertexAttribArray(i);
      gl.vertexAttribPointer(i, 4, gl.FLOAT, false, 32, i * 16);
      gl.vertexAttribDivisor(i, 1);
    }
    gl.bindVertexArray(null);
    rec = { prog, campo, quadro, estrelas, vazio: gl.createVertexArray()!, ruido: texturaDeRuido(gl), signos: texturaDoZodiaco(gl), campoL: 0, campoA: 0 };
    suja = true;
    medidor = criarMedidor();
    acordar();
  }

  // ---------- medição ----------
  function criarMedidor() {
    const ext = gl.getExtension('EXT_disjoint_timer_query_webgl2') as { TIME_ELAPSED_EXT: number; GPU_DISJOINT_EXT: number } | null;
    if (!ext) return null;
    let q: WebGLQuery | null = null, aberta = false, n = 0;
    return {
      antes() {
        if (q || n++ % 8) return;
        q = gl.createQuery();
        gl.beginQuery(ext.TIME_ELAPSED_EXT, q!);
        aberta = true;
      },
      depois() {
        if (aberta) {
          gl.endQuery(ext.TIME_ELAPSED_EXT);
          aberta = false;
        } else if (q && gl.getQueryParameter(q, gl.QUERY_RESULT_AVAILABLE)) {
          if (!gl.getParameter(ext.GPU_DISJOINT_EXT)) {
            const ms = (gl.getQueryParameter(q, gl.QUERY_RESULT) as number) / 1e6;
            medidas.gpuMs = medidas.gpuMs ? entre(medidas.gpuMs, ms, 0.2) : ms;
          }
          gl.deleteQuery(q);
          q = null;
        }
      },
    };
  }
  let medidor: ReturnType<typeof criarMedidor> = null;

  let anterior = 0, soma = 0, contagem = 0, folga = 0, subidas = 0, carencia = 2500, lento = false;
  function vigiarRitmo(agora: number) {
    const d = agora - anterior;
    anterior = agora;
    if (d > 900 || d <= 0) return; // Aba voltando ou depurador: não conta.
    carencia -= d;
    soma += d;
    if (++contagem < 45) return;
    const media = soma / contagem;
    soma = contagem = 0;
    medidas.msQuadro = media;
    if (carencia > 0) return;
    const { gpuMs } = medidas;
    // Página lenta com céu barato é culpa de outro: baixar o céu não ajudaria.
    const pesado = gpuMs > 11 || (media > 23 && (gpuMs === 0 || gpuMs > 5));
    folga = !pesado && media < 18.5 && gpuMs < 5 ? folga + 1 : 0;
    lento = nivel === NIVEIS.length - 1 && gpuMs > 22;
    if (pesado && nivel < NIVEIS.length - 1) nivel = gpuMs > 30 || media > 60 ? NIVEIS.length - 1 : nivel + 1;
    else if (folga >= 14 && nivel > 0 && subidas < 2) {
      nivel--;
      subidas++;
    } else return;
    folga = 0;
    carencia = 1500;
    medidas.gpuMs = 0;
    suja = true;
  }

  // ---------- quadro ----------
  /** Quanto o astro alto obedece a `astroEm`, e o último lugar pedido. */
  let mandado = 0, astX = 0.5, astY = 0.2;
  const cam = [0, 0], solPos: Cor = [0, 0, 0], luaPos: Cor = [0, 0, 0], polo = [0, 0];

  function desenhar(q: QuadroCeu, dt: number) {
    if (!rec) return;
    if (suja) dimensionar();
    const { prog } = rec;
    const alvo = useCeu.getState();
    const pressa = op.reduzido ? 3 : 1;

    // Molas do que não é câmera.
    if (passagem < 1) {
      passagem = Math.min(1, passagem + (dt / PASSAGEM) * (op.reduzido ? 5 : 1));
      misturar(de, para, degrau(0, 1, passagem), p);
    }
    const falta = alvo.eclipse - eclipse;
    eclipse = Math.abs(falta) < 5e-4 ? alvo.eclipse : eclipse + prender(falta * 5, -0.65 * pressa, 0.27 * pressa) * dt;
    const suave = 1 - Math.exp(-3.2 * pressa * dt);
    energia += (alvo.energia - energia) * suave;
    veu += (alvo.veu - veu) * suave;
    mandado += ((alvo.astroEm ? 1 : 0) - mandado) * (1 - Math.exp(-1.5 * pressa * dt));
    if (alvo.astroEm) [astX, astY] = [alvo.astroEm.x, alvo.astroEm.y];
    const onde = alvo.eclipseEm ?? { x: 0.5, y: 0.4, raio: 0.15 };
    if (eclipse < 0.01) [ecX, ecY, ecR] = [onde.x, onde.y, onde.raio];
    else [ecX, ecY, ecR] = [entre(ecX, onde.x, suave), entre(ecY, onde.y, suave), entre(ecR, onde.raio, suave)];

    const vida = op.reduzido ? 0 : dt;
    tempo += vida * (0.7 + energia * 1.6 + energia * energia * 5);
    relogio += vida;
    const ts = (q.agora - saltoDe) / saltoMs;
    const salto = ts >= 0 && ts < 1 ? degrau(0, 0.34, ts) * (1 - degrau(0.5, 1, ts)) : 0;
    viagem += vida * salto * 1.7;
    giro += vida * (0.00035 + energia * energia * 0.004 + salto * 0.02);
    giroEstrelas += vida * 0.0035;

    const L = larguraCss, A = alturaCss, a = L / A;
    const z = q.camera.zoom, fundo = z ** 0.45;
    cam[0] = (q.camera.x - 800) / 1000;
    cam[1] = (q.camera.y - 500) / 1000;
    ponteiro.x += (ponteiro.ax - ponteiro.x) * (1 - Math.exp(-2.6 * dt));
    ponteiro.y += (ponteiro.ay - ponteiro.y) * (1 - Math.exp(-2.6 * dt));
    const horiz = 0.5 + (HORIZONTE - 0.5) * fundo - cam[1]! * 0.16 * fundo + salto * 0.05 - ponteiro.y * 0.004;
    // Unidade dos astros: acompanha a área da janela, para a lua não sumir num celular em pé.
    const menor = 0.79 * Math.sqrt(a), raioMin = Math.min(L, A) / A;

    /** Astro alto anda pouco com a câmera; perto da serra anda com ela. */
    const situar = (x: number, y: number, r: number, saida: Cor) => {
      const baixo = degrau(0.6, 0.85, y);
      const alto = 0.5 + (y - 0.5) * z ** 0.16 - cam[1]! * 0.07;
      saida[0] = (0.5 + (x - 0.5) * z ** 0.12) * a - cam[0]! * 0.07 - ponteiro.x * 0.003;
      saida[1] = entre(alto, y + horiz - HORIZONTE, baixo);
      saida[2] = r * menor * z ** 0.12;
    };
    const conduzir = (x: number, y: number, r: number, saida: Cor) => {
      const m = mandado * degrau(0.75, 0.6, y);
      situar(entre(x, astX, m), entre(y, astY, m), r, saida);
    };
    conduzir(p.solX, p.solY, p.solRaio, solPos);
    conduzir(p.luaX, p.luaY, p.luaRaio, luaPos);

    // Eclipse: a luz da hora sobe até o palco, e o disco escuro vem do alto à direita.
    const e = eclipse, sobe = degrau(0, 0.3, e);
    if (p.solBrilho < 0.25) {
      // De noite quem é coberta é a lua: a luz nasce de onde ela está.
      const troca = degrau(0.25, 0, p.solBrilho) * degrau(0.02, 0.2, p.luaBrilho);
      for (let i = 0; i < 3; i++) solPos[i] = entre(solPos[i]!, luaPos[i]!, troca * degrau(0, 0.02, e));
    }
    solPos[0] = entre(solPos[0], ecX * a, sobe);
    solPos[1] = entre(solPos[1], ecY, sobe);
    solPos[2] = entre(solPos[2], ecR * raioMin, sobe);
    const longe = 2.2 * (1 - prender((e - 0.12) / 0.88)) ** 1.05;
    const escuro = degrau(0.12, 1, e) ** 1.35, coroa = degrau(0.9, 1, e);
    const solCor = p.solCor.map((v, i) => entre(v, LUZ_DO_ECLIPSE[i]!, sobe));
    const solF = [
      entre(p.solBrilho, 0.95, sobe) * (1 - 0.94 * degrau(0.45, 1, e)),
      Math.max(p.solDisco, degrau(0, 0.1, e)),
      p.solRaios * (1 - degrau(0, 0.25, e)),
      p.feixes * (1 - degrau(0.15, 0.85, e)),
    ];
    const luaF = p.luaBrilho * (1 - degrau(0, 0.14, e));
    const nuvens = p.nuvens * (1 - 0.55 * degrau(0.2, 1, e)) * (1 - 0.5 * salto);
    polo[0] = a / 2 - cam[0]! * 0.3 * z ** 0.3;
    polo[1] = 0.48 - cam[1]! * 0.3 * z ** 0.3;

    const comuns = (g: Programa) => {
      g.usar();
      g.textura('uRuido', 0);
      g.textura('uCampo', 1);
      g.textura('uSignos', 2);
      g.por('uTela', [L, A]);
      g.por('uTempo', tempo);
      g.por('uHoriz', horiz);
      g.por('uCam', cam);
      g.por('uSol', solPos);
      g.por('uLua', luaPos);
      g.por('uNuvens', nuvens);
      g.por('uEnergia', energia);
      g.por('uDpr', tela.width / L);
    };

    medidor?.antes();
    gl.disable(gl.BLEND);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, rec.ruido);
    gl.activeTexture(gl.TEXTURE2);
    gl.bindTexture(gl.TEXTURE_2D, rec.signos);
    gl.bindVertexArray(rec.vazio);

    // 1. Campo de ruído, pequeno.
    gl.activeTexture(gl.TEXTURE1);
    gl.bindTexture(gl.TEXTURE_2D, null);
    gl.bindFramebuffer(gl.FRAMEBUFFER, rec.quadro);
    gl.viewport(0, 0, rec.campoL, rec.campoA);
    comuns(prog.campo);
    prog.campo.por('uRes', [rec.campoL, rec.campoA]);
    prog.campo.por('uZoom', z ** 0.2 * (1 + 0.16 * salto));
    prog.campo.por('uCobertura', p.cobertura);
    prog.campo.por('uVia', p.via);
    const luz = p.solBrilho >= 0.25 || e > 0.05 ? solPos : luaPos;
    prog.campo.por('uLuz', [luz[0], luz[1]]);
    gl.drawArrays(gl.TRIANGLES, 0, 3);

    // 2. Composição.
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.viewport(0, 0, tela.width, tela.height);
    gl.bindTexture(gl.TEXTURE_2D, rec.campo);
    const c = prog.ceu;
    comuns(c);
    c.por('uRes', [tela.width, tela.height]);
    c.por('uMenor', menor);
    c.por('uSemente', op.reduzido ? 0 : (relogio * 60) % 64);
    c.por('uVeu', veu);
    c.por('uGiro', giro);
    c.por('uZenite', p.zenite); c.por('uAlto', p.alto); c.por('uBaixo', p.baixo); c.por('uHorizonte', p.horizonte);
    c.por('uPigA', p.pigmentoA); c.por('uPigB', p.pigmentoB); c.por('uPig', p.pigmento * (1 + energia * 0.7));
    c.por('uNuvemLuz', p.nuvemLuz); c.por('uNuvemSombra', p.nuvemSombra);
    c.por('uTraco', p.traco); c.por('uHachura', p.hachura); c.por('uPapel', p.papel);
    c.por('uMetal', p.metal); c.por('uCarta', p.carta);
    c.por('uSerraLonge', p.serraLonge); c.por('uSerraPerto', p.serraPerto);
    c.por('uNeblina', p.neblina); c.por('uNevoeiro', p.nevoeiro);
    c.por('uSolCor', solCor); c.por('uSolF', solF);
    c.por('uLuaCor', p.luaCor); c.por('uLuaF', [luaF, p.luaFase, p.luaHalo]);
    c.por('uViaF', p.via); c.por('uViaCor', p.viaCor); c.por('uVeuCor', p.veu);
    c.por('uEclipse', degrau(0.02, 0.2, e));
    c.por('uEcl', [escuro, coroa, longe * 0.84, -longe * 0.54]);
    c.por('uAnel', degrau(0.84, 0.955, e) * (1 - degrau(0.972, 0.999, e)));
    c.por('uPolo', polo);
    gl.drawArrays(gl.TRIANGLES, 0, 3);

    // 3. Estrelas, somadas.
    const brilho = entre(p.estrelas, Math.max(p.estrelas, 1), degrau(0.6, 1, e)) * (1 - 0.7 * veu) * (1 + 0.5 * salto);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE);
    if (brilho > 0.01) {
      const s = prog.estrela;
      comuns(s);
      // Ladrilho do tamanho da diagonal: girando, continua cobrindo os cantos.
      const lado = Math.hypot(L, A) * 1.02, base = Math.min(L / 1600, A / 1000) * 1000;
      s.por('uLadrilho', lado);
      s.por('uCamPx', [cam[0]! * base, cam[1]! * base]);
      s.por('uDeriva', [ponteiro.x * 26, ponteiro.y * 18]);
      s.por('uViagem', viagem + Math.log2(Math.max(0.05, z)) * 0.42);
      s.por('uSalto', salto);
      s.por('uBrilho', brilho);
      s.por('uGiroEstrelas', giroEstrelas);
      s.por('uTom', p.metal);
      s.por('uLuaF', luaF);
      s.por('uCoroa', solF[1]!);
      s.por('uRelogio', relogio);
      gl.bindVertexArray(rec.estrelas);
      // Poucas estrelas quer dizer menos estrelas, não só mais fracas.
      const n = Math.min(MAX_ESTRELAS, (lado * lado) / 820) * prender(0.25 + brilho * 0.8);
      gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, Math.round(n));
    }

    // 4. Cadentes.
    gl.bindVertexArray(rec.vazio);
    for (let i = cadentes.length - 1; i >= 0; i--) {
      const k = cadentes[i]!;
      k.t += dt / k.dura;
      if (k.t >= 1) {
        cadentes.splice(i, 1);
        continue;
      }
      const g = prog.cadente, cabeca = 1 - (1 - k.t) ** 1.7, cauda = Math.max(0, cabeca - 0.42 * Math.sin(Math.PI * Math.min(1, k.t + 0.12)));
      g.usar();
      g.por('uTela', [L, A]);
      const larg = 11 * k.forca, comp = Math.hypot(k.dx, k.dy) * (cabeca - cauda);
      g.por('uRisco', [k.x + k.dx * cauda, k.y + k.dy * cauda, k.x + k.dx * cabeca, k.y + k.dy * cabeca]);
      g.por('uLargura', larg);
      g.por('uProporcao', comp / larg);
      g.por('uCor', [1, 0.95, 0.84]);
      g.por('uAlfa', Math.sin(Math.PI * Math.min(1, k.t * 1.05)) ** 0.7 * entre(1, 0.75, p.papel));
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    }
    medidor?.depois();

    if (!pintou) {
      pintou = true;
      op.aoPintar();
    }
    return salto;
  }

  // ---------- laço ----------
  let cancelar: (() => void) | null = null;
  let acumulado = 0, agitado = 0, dormirEm = 0;
  function noQuadro(q: QuadroCeu) {
    vigiarRitmo(q.agora);
    if (!rec || gl.isContextLost()) return;
    acumulado += q.dt;
    const alvo = useCeu.getState();
    const mexendo =
      q.mudou || suja || passagem < 1 || cadentes.length > 0 || q.agora - saltoDe < saltoMs || energia > 0.4 ||
      Math.abs(alvo.eclipse - eclipse) > 1e-3 || Math.abs(alvo.veu - veu) > 0.01 || Math.abs((alvo.astroEm ? 1 : 0) - mandado) > 0.01 ||
      Math.abs(ponteiro.ax - ponteiro.x) + Math.abs(ponteiro.ay - ponteiro.y) > 0.03;
    agitado = mexendo ? 0.4 : agitado - q.dt;
    if (op.reduzido) {
      if (mexendo) dormirEm = q.agora + 300;
      else if (q.agora > dormirEm && pintou) {
        cancelar?.();
        cancelar = null;
        return;
      }
    }
    // Parado, 30 quadros por segundo bastam à cintilação e poupam bateria.
    if (acumulado < (agitado > 0 ? 0.0105 : lento ? 0.2 : 0.0305) && q.dt > 0) return;
    if (!op.reduzido && p.estrelas > 0.3 && eclipse < 0.05 && veu < 0.6) {
      proximaCadente -= acumulado;
      if (proximaCadente < 0) {
        soltarCadente(0.7);
        proximaCadente = 16 + acaso() * 34;
      }
    }
    desenhar(q, Math.min(0.06, acumulado));
    acumulado = 0;
  }
  /** Garante que o laço está rodando (com movimento reduzido ele dorme). */
  function acordar() {
    if (!vivo || !rec) return;
    dormirEm = performance.now() + 400;
    cancelar ??= ceu.aoQuadro(noQuadro);
  }

  function soltarCadente(forca: number) {
    const lado = acaso() < 0.5 ? 1 : -1, ang = 0.32 + acaso() * 0.5, comp = Math.hypot(larguraCss, alturaCss) * (0.3 + acaso() * 0.22);
    cadentes.push({
      x: larguraCss * (lado > 0 ? 0.05 + acaso() * 0.45 : 0.5 + acaso() * 0.45), y: alturaCss * (0.04 + acaso() * 0.26),
      dx: Math.cos(ang) * comp * lado, dy: Math.sin(ang) * comp, t: 0, dura: 0.9 + acaso() * 0.5, forca,
    });
  }

  // ---------- eventos ----------
  const soltos: (() => void)[] = [];
  const ouvir = <T extends EventTarget>(alvo: T, tipo: string, f: (e: never) => void, o?: AddEventListenerOptions) => {
    alvo.addEventListener(tipo, f as EventListener, o);
    soltos.push(() => alvo.removeEventListener(tipo, f as EventListener));
  };
  ouvir(tela, 'webglcontextlost', (e: Event) => {
    e.preventDefault();
    rec = null;
    medidor = null;
    pintou = false;
  });
  ouvir(tela, 'webglcontextrestored', () => void preparar().catch(falhou));
  if (!op.reduzido) {
    ouvir(window, 'pointermove', (e: PointerEvent) => {
      if (e.pointerType === 'touch') return;
      ponteiro.ax = (e.clientX / innerWidth) * 2 - 1;
      ponteiro.ay = (e.clientY / innerHeight) * 2 - 1;
    }, { passive: true });
    // Só onde o aparelho entrega sem perguntar; no iOS exigiria um pedido de permissão.
    const pede = typeof DeviceOrientationEvent !== 'undefined' && 'requestPermission' in DeviceOrientationEvent;
    if (!pede) {
      let b0: number | null = null, g0 = 0;
      ouvir(window, 'deviceorientation', (e: DeviceOrientationEvent) => {
        if (e.beta === null || e.gamma === null) return;
        if (b0 === null) [b0, g0] = [e.beta, e.gamma];
        // O repouso acompanha devagar a mão de quem segura.
        b0 += (e.beta - b0) * 0.01;
        g0 += (e.gamma - g0) * 0.01;
        ponteiro.ax = prender((e.gamma - g0) / 22, -1, 1);
        ponteiro.ay = prender((e.beta - b0) / 22, -1, 1);
      }, { passive: true });
    }
  }
  soltos.push(useCeu.subscribe(acordar));
  soltos.push(
    ceu.aoEfeito((e: EfeitoCeu) => {
      if (op.reduzido) return;
      if (e.tipo === 'salto') {
        saltoMs = prender(e.ms ?? 1500, 300, 12000);
        saltoDe = performance.now();
      } else if (e.tipo === 'cadente' && cadentes.length < 6) soltarCadente(1);
    }),
  );

  function falhou(erro: unknown) {
    if (vivo && !gl.isContextLost()) console.error('Céu:', erro);
  }
  void preparar().catch(falhou);

  return {
    definirHora(h) {
      if (PALETAS[h] === para) return;
      de = copiar(p);
      para = PALETAS[h];
      passagem = 0;
      acordar();
    },
    parar() {
      vivo = false;
      cancelar?.();
      vigia.disconnect();
      soltos.forEach((f) => f());
      rec = null;
      // Sem loseContext: em desenvolvimento o React remonta na mesma tela.
    },
  };
}
