import type { Hora } from '@/nucleo/tipos';
import { anelDoZodiaco, ceu, type EfeitoCeu, medidas, POLO, type QuadroCeu, REPOUSO, regencia, type Regencia, useCeu } from './contrato';
import { criarProgramas, type Programa, sorteio, texturaDeRuido } from './gl';
import { criarHora } from './hora';
import { FASE_DO_LOBO, faseDaLua } from './lua';
import { copiar, type Cor, hex, type Paleta } from './paletas';
import { texturaDoZodiaco } from './zodiaco';
import { BASE, FS_CADENTE, FS_CAMPO, FS_CEU, FS_ESTRELA, FS_RASTRO, regido, VS_CADENTE, VS_ESTRELA, VS_RASTRO, VS_TELA } from './sombras';
import { ANEL, FS_FINAL, SIGNO } from './sombrasRegidas';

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

/** Do melhor para o mais leve. `dpr` é teto; `campo` é a fração da resolução CSS usada no ruído; `rastros` e `passos` são quantos arcos e em quantos pedaços. */
const NIVEIS = [
  { dpr: 1.75, campo: 0.36, rastros: 3600, passos: 30 },
  { dpr: 1.25, campo: 0.3, rastros: 2400, passos: 24 },
  { dpr: 1, campo: 0.25, rastros: 1400, passos: 20 },
  { dpr: 0.7, campo: 0.2, rastros: 700, passos: 16 },
];
const MAX_ESTRELAS = 6000;
const HORIZONTE = 0.9;
const LUZ_DO_ECLIPSE = hex('#ffe0a6');
const LADO_DO_LOBO = -0.4;
/** Para onde aponta o lado aceso, visto do hemisfério sul: crescendo, para a esquerda; minguando, para a direita. */
const LADO_CRESCENTE = Math.PI - 0.38, LADO_MINGUANTE = 0.38;
const LUA_VALE_POR = 600000; // ms
/** Quem para de reger no meio não deixa um tranco: o céu se recolhe neste tempo, em s. */
const RECOLHER = 1.2;
/** Cada casa que acende dá um lampejo que cai a 1/e neste tempo, em s. */
const LAMPEJO = 0.28;
const MODOS = { onda: 0, sobe: 1, desce: 2, fecha: 3 } as const;
const VOLTA = Math.PI * 2;

type Nome = 'campo' | 'ceu' | 'estrela';
/** Uma tela fora da tela, do tamanho do céu. */
interface Chapa { cor: WebGLTexture; quadro: WebGLFramebuffer; l: number; a: number }
/** O que só existe enquanto alguém rege o céu, ou espera pronto para isso. */
interface Regidos { prog: Record<Nome | 'rastro' | 'final', Programa>; signos: WebGLTexture }
interface Recursos {
  prog: Record<Nome | 'cadente', Programa>;
  regidos: Regidos | null;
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
  /** Já houve um céu na tela, mesmo que a placa tenha caído depois. */
  let desenhou = false;

  // ---------- estado animado ----------
  const hora = criarHora(op.hora);
  let mudando = false;
  const inicial = useCeu.getState();
  let eclipse = inicial.eclipse, energia = inicial.energia, veu = inicial.veu;
  let ecX = 0.5, ecY = 0.4, ecR = 0.15;
  let tempo = 300, relogio = 0, viagem = 0, giro = 0, giroEstrelas = 0;
  let saltoDe = -1e9, saltoMs = 1500;
  const ponteiro = { ax: 0, ay: 0, x: 0, y: 0 };
  const cadentes: { x: number; y: number; dx: number; dy: number; t: number; dura: number; forca: number }[] = [];
  let proximaCadente = 9;
  const acaso = Math.random;
  let lua = faseDaLua(Date.now()), luaEm = 0;

  // ---------- regência ----------
  let regida: Readonly<Regencia> = REPOUSO, solto = 0;
  /** A virada em curso, com o céu que havia antes dela: é dele a foto que queima. */
  let virando: { para: Hora; tinta: Paleta | null; regida: Readonly<Regencia> } | null = null;
  let foto: Chapa | null = null, cena: Chapa | null = null;
  const lampejos = new Float32Array(12), acesas = new Float32Array(12);

  /** A regência deste quadro. Largada no meio, volta ao repouso aos poucos, a volta do céu pelo caminho mais curto. */
  function regenciaDeAgora(dt: number): Readonly<Regencia> {
    if (regencia !== REPOUSO) {
      solto = 0;
      return (regida = regencia);
    }
    if (regida === REPOUSO) return REPOUSO;
    solto += dt / RECOLHER;
    if (solto >= 1 || op.reduzido) return (regida = REPOUSO);
    const k = 1 - degrau(0, 1, solto), v = regida.vira, resto = regida.volta - Math.round(regida.volta / VOLTA) * VOLTA;
    return {
      rastro: regida.rastro * k, volta: resto * k, astrolabio: regida.astrolabio * k, anel: regida.anel * k, casas: regida.casas * k,
      sombra: regida.sombra * k, clarao: regida.clarao * k, feixes: regida.feixes * k, luzEm: regida.luzEm, desce: regida.desce * k, tamanho: entre(1, regida.tamanho, k),
      ondas: regida.ondas.map((o) => ({ ...o, forca: o.forca * k })), vira: v && { ...v, quanto: entre(1, v.quanto, k) },
    };
  }

  /** Enquanto há virada, a hora é a dela. `antes` é a regência do quadro anterior, que é a que a foto mostra. */
  function virarHora(R: Readonly<Regencia>, antes: Readonly<Regencia>) {
    const { vira } = R;
    if (!vira) {
      if (!virando) return;
      virando = null;
      soltar(foto);
      foto = null;
      hora.devolver();
      return;
    }
    if (virando?.para !== vira.para) {
      virando = { para: vira.para, tinta: desenhou ? copiar(hora.tinta) : null, regida: antes === REPOUSO ? REPOUSO : { ...antes, vira: null } };
      soltar(foto);
      foto = null;
    }
    // Sem os programas prontos não há como queimar: as tintas passam de uma hora à outra.
    if (rec?.regidos || !virando.tinta) hora.tomar(vira.para);
    else hora.tomar(vira.para, virando.tinta, prender(vira.quanto));
    if (vira.quanto >= 1) {
      soltar(foto);
      foto = null;
    }
  }

  function soltar(c: Chapa | null) {
    if (!c) return;
    gl.deleteFramebuffer(c.quadro);
    gl.deleteTexture(c.cor);
  }
  /** Uma chapa do tamanho da tela; a de antes serve se tiver a mesma medida. */
  function chapa(c: Chapa | null): Chapa {
    if (c && c.l === tela.width && c.a === tela.height) return c;
    soltar(c);
    const cor = novaTextura(gl.CLAMP_TO_EDGE), quadro = gl.createFramebuffer()!;
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, tela.width, tela.height, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
    gl.bindFramebuffer(gl.FRAMEBUFFER, quadro);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, cor, 0);
    return { cor, quadro, l: tela.width, a: tela.height };
  }
  function novaTextura(borda: number): WebGLTexture {
    const t = gl.createTexture()!;
    gl.activeTexture(gl.TEXTURE1);
    gl.bindTexture(gl.TEXTURE_2D, t);
    for (const [k, v] of [
      [gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, borda], [gl.TEXTURE_WRAP_T, borda],
    ] as const) gl.texParameteri(gl.TEXTURE_2D, k, v);
    return t;
  }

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
    const campo = novaTextura(gl.CLAMP_TO_EDGE);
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
    rec = { prog, regidos: null, campo, quadro, estrelas, vazio: gl.createVertexArray()!, ruido: texturaDeRuido(gl), signos: texturaDoZodiaco(gl), campoL: 0, campoA: 0 };
    suja = true;
    medidor = criarMedidor();
    acordar();
    if (regencia !== REPOUSO) void prepararRegidos();
    else espera = setTimeout(prepararRegidos, 500);
  }
  let espera: ReturnType<typeof setTimeout>, preparando = false;
  /** O segundo jogo de programas chega depois do primeiro céu, sem atrasá-lo, e antes de qualquer virada. */
  async function prepararRegidos() {
    clearTimeout(espera);
    const dono = rec;
    if (!vivo || !dono || dono.regidos || preparando) return;
    preparando = true;
    try {
      const prog = await criarProgramas(gl, {
        campo: [VS_TELA, regido(FS_CAMPO)], ceu: [VS_TELA, regido(FS_CEU)], estrela: [regido(VS_ESTRELA), FS_ESTRELA],
        rastro: [regido(VS_RASTRO), FS_RASTRO], final: [VS_TELA, BASE + FS_FINAL],
      });
      if (!vivo || rec !== dono) return;
      // O primeiro uso de um programa custa caro em algumas placas: gasta-se agora, num ponto só.
      gl.bindFramebuffer(gl.FRAMEBUFFER, dono.quadro);
      gl.viewport(0, 0, 1, 1);
      gl.bindVertexArray(dono.vazio);
      gl.activeTexture(gl.TEXTURE1);
      gl.bindTexture(gl.TEXTURE_2D, null);
      for (const g of Object.values(prog)) {
        g.usar();
        gl.drawArrays(gl.TRIANGLES, 0, 3);
      }
      gl.activeTexture(gl.TEXTURE3);
      dono.regidos = { prog, signos: texturaDoZodiaco(gl, SIGNO, true) };
      acordar();
    } catch (erro) {
      falhou(erro);
    } finally {
      preparando = false;
    }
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
    const alvo = useCeu.getState();
    const pressa = op.reduzido ? 3 : 1;
    const antes = regida, R = regenciaDeAgora(dt);
    if (R !== REPOUSO && !rec.regidos) void prepararRegidos();

    // Molas do que não é câmera.
    virarHora(R, antes);
    mudando = !virando && hora.andar(dt, alvo, op.reduzido ? 5 : 1);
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

    cam[0] = (q.camera.x - 800) / 1000;
    cam[1] = (q.camera.y - 500) / 1000;
    ponteiro.x += (ponteiro.ax - ponteiro.x) * (1 - Math.exp(-2.6 * dt));
    ponteiro.y += (ponteiro.ay - ponteiro.y) * (1 - Math.exp(-2.6 * dt));

    for (let i = 0; i < 12; i++) {
      const acesa = prender(R.casas - i);
      lampejos[i] = lampejos[i]! * Math.exp(-dt / LAMPEJO) + Math.max(0, acesa - acesas[i]!);
      acesas[i] = acesa;
    }
    if (q.agora - luaEm > LUA_VALE_POR) [lua, luaEm] = [faseDaLua(Date.now()), q.agora];

    medidor?.antes();
    if (virando?.tinta && rec.regidos && R.vira!.quanto < 1) {
      // Mudou a forma da janela no meio: a foto se refaz com o céu de antes, já na medida nova.
      if (foto && Math.abs(foto.l / foto.a / (tela.width / tela.height) - 1) > 0.01) [foto] = [null, soltar(foto)];
      if (!foto) {
        foto = chapa(null);
        pintar(q, virando.tinta, virando.regida, salto, foto.quadro);
      }
    }
    const final = !!rec.regidos && (!!foto || R.clarao > 0.002 || R.ondas.some((o) => o.forca > 0.002));
    if (final) cena = chapa(cena);
    pintar(q, hora.tinta, R, salto, final ? cena!.quadro : null);
    if (final) finalizar(R);
    else if (cena && R === REPOUSO) [cena] = [null, soltar(cena)];
    cair(dt, hora.tinta);
    medidor?.depois();
    desenhou = true;

    if (!pintou) {
      pintou = true;
      op.aoPintar();
    }
  }

  /** O céu inteiro, com as tintas `p` e a regência `R`, em `saida` (`null` é a tela). */
  function pintar(q: QuadroCeu, p: Paleta, R: Readonly<Regencia>, salto: number, saida: WebGLFramebuffer | null) {
    if (!rec) return;
    const L = larguraCss, A = alturaCss, a = L / A;
    const z = q.camera.zoom, fundo = z ** 0.45;
    const regidos = R === REPOUSO ? null : rec.regidos, prog = regidos?.prog ?? rec.prog;
    const horiz = 0.5 + (HORIZONTE - 0.5) * fundo - cam[1]! * 0.16 * fundo + salto * 0.05 - ponteiro.y * 0.004;
    medidas.horizonte = horiz;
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
    solPos[1] += R.desce;
    luaPos[1] += R.desce;
    solPos[2] *= R.tamanho;
    luaPos[2] *= R.tamanho;
    if (R.astrolabio > 0) for (const astro of [solPos, luaPos]) {
      // Num celular em pé a lua cairia em cima de uma casa: ela se afasta até a beira do anel.
      const vx = astro[0] - POLO.x * a, vy = astro[1] - POLO.y, longe = Math.hypot(vx, vy);
      const falta = Math.max(0, anelDoZodiaco(L, A).fora / A + astro[2] * 1.2 - longe) * R.astrolabio * degrau(0.72, 0.6, astro[1]);
      if (longe > 0.01) {
        astro[0] += (vx / longe) * falta;
        astro[1] += (vy / longe) * falta;
      }
    }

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
    // A votação dura dias, e neles a lua é a de verdade: só na véspera da hora do lobo ela afina.
    const propria = degrau(0.9, 1, p.luaPropria);
    const luaF = p.luaBrilho * (1 - degrau(0, 0.14, e)), fase = entre(lua.iluminada, FASE_DO_LOBO, propria);
    const lado = entre(lua.crescente ? LADO_CRESCENTE : LADO_MINGUANTE, LADO_DO_LOBO, propria);
    // Lua fina ilumina menos o céu em volta; a do lobo já nasceu com a luz que tem.
    const luar = entre(entre(0.3, 1, degrau(0, 0.5, fase)), 1, propria);
    const nuvens = p.nuvens * (1 - 0.55 * degrau(0.2, 1, e)) * (1 - 0.5 * salto) * (1 - R.sombra);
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

    // O que só a virada usa. Voltas em frações de 360 graus, como a carta conta.
    const volta = [Math.cos(R.volta), Math.sin(R.volta)], poloCeu = [POLO.x * a, POLO.y];
    const reger = (g: Programa) => {
      g.por('uVolta', volta);
      g.por('uPoloCeu', poloCeu);
      g.por('uRastro', R.rastro);
    };

    gl.disable(gl.BLEND);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, rec.ruido);
    gl.activeTexture(gl.TEXTURE2);
    gl.bindTexture(gl.TEXTURE_2D, regidos?.signos ?? rec.signos);
    gl.bindVertexArray(rec.vazio);

    // 1. Campo de ruído, pequeno.
    gl.activeTexture(gl.TEXTURE1);
    gl.bindTexture(gl.TEXTURE_2D, null);
    gl.bindFramebuffer(gl.FRAMEBUFFER, rec.quadro);
    gl.viewport(0, 0, rec.campoL, rec.campoA);
    comuns(prog.campo);
    if (regidos) reger(prog.campo);
    prog.campo.por('uRes', [rec.campoL, rec.campoA]);
    prog.campo.por('uZoom', z ** 0.2 * (1 + 0.16 * salto));
    prog.campo.por('uCobertura', p.cobertura);
    prog.campo.por('uVia', p.via);
    const luz = p.solBrilho >= 0.25 || e > 0.05 ? solPos : luaPos;
    prog.campo.por('uLuz', [luz[0], luz[1]]);
    gl.drawArrays(gl.TRIANGLES, 0, 3);

    // 2. Composição.
    gl.bindFramebuffer(gl.FRAMEBUFFER, saida);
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
    c.por('uLuaCor', p.luaCor); c.por('uLuaF', [luaF, fase, p.luaHalo, luar]); c.por('uLuaLado', [Math.cos(lado), Math.sin(lado)]);
    c.por('uViaF', p.via); c.por('uViaCor', p.viaCor); c.por('uVeuCor', p.veu);
    c.por('uEclipse', degrau(0.02, 0.2, e));
    c.por('uEcl', [escuro, coroa, longe * 0.84, -longe * 0.54]);
    c.por('uAnel', degrau(0.84, 0.955, e) * (1 - degrau(0.972, 0.999, e)));
    c.por('uPolo', polo);
    if (regidos) {
      reger(c);
      const astro = R.astrolabio, giros = R.volta / VOLTA, anel = R.anel / VOLTA;
      // A carta de repouso gira com o céu; inteira, assenta centrada no polo, do tamanho que cabe na janela.
      const px = polo[0]! - poloCeu[0]!, py = polo[1]! - poloCeu[1]!, assenta = 1 - Math.max(astro, prender(R.rastro * 2));
      c.por('uCartaC', [poloCeu[0]! + (px * volta[0]! - py * volta[1]!) * assenta, poloCeu[1]! + (px * volta[1]! + py * volta[0]!) * assenta]);
      c.por('uCartaM', entre(menor, anelDoZodiaco(L, A).fora / ANEL.fora / A, astro));
      // A deriva lenta da carta se desfaz até a divisa mais próxima, e o signo do alto fica sendo o que estava lá.
      const signo = Math.round(giro * 12), deriva = (giro - signo / 12) * (1 - astro);
      c.por('uCartaG', [giros - deriva, giros + anel - deriva, giros + giro * 0.6, giros + anel + (giro * 9 + 0.6) / VOLTA]);
      c.por('uSigno', signo);
      for (let i = 0; i < 12; i++) luzDasCasas[i] = prender(R.casas - i) * (1 + lampejos[i]! * 1.3);
      c.por('uCasas[0]', luzDasCasas);
      c.por('uAstro', astro);
      c.por('uSombra', R.sombra);
      c.por('uFeixes', R.feixes);
      c.por('uLuzEm', [R.luzEm.x * a, R.luzEm.y]);
      c.por('uLuz', p.luz);
    }
    gl.drawArrays(gl.TRIANGLES, 0, 3);

    // 3. Estrelas, somadas.
    // Eclipse, sombra e longa exposição mostram as estrelas que a hora esconde.
    const mostra = Math.max(degrau(0.6, 1, e), R.sombra, R.rastro * 0.8 * (1 - p.papel));
    const brilho = entre(p.estrelas, Math.max(p.estrelas, 1), mostra) * (1 - 0.7 * veu) * (1 + 0.5 * salto);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE);
    if (brilho > 0.01) {
      // Ladrilho do tamanho da diagonal: girando, continua cobrindo os cantos.
      const lado = Math.hypot(L, A) * 1.02, base = Math.min(L / 1600, A / 1000) * 1000;
      const semear = (s: Programa) => {
        comuns(s);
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
        if (regidos) reger(s);
      };
      semear(prog.estrela);
      gl.bindVertexArray(rec.estrelas);
      // Poucas estrelas quer dizer menos estrelas, não só mais fracas.
      const n = Math.min(MAX_ESTRELAS, (lado * lado) / 820) * prender(0.25 + brilho * 0.8);
      gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, Math.round(n));
      if (regidos && R.rastro > 0.004) {
        const { rastros, passos } = NIVEIS[nivel]!;
        semear(regidos.prog.rastro);
        regidos.prog.rastro.por('uPassos', passos);
        gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, (passos + 1) * 2, Math.round(Math.min(n, rastros)));
      }
    }
  }

  /** Ondas, foto em brasa e clarão, da cena pronta para a tela. */
  function finalizar(R: Readonly<Regencia>) {
    const g = rec!.regidos!.prog.final, p = hora.tinta, a = larguraCss / alturaCss, v = R.vira;
    gl.disable(gl.BLEND);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.viewport(0, 0, tela.width, tela.height);
    gl.bindVertexArray(rec!.vazio);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, rec!.ruido);
    gl.activeTexture(gl.TEXTURE1);
    gl.bindTexture(gl.TEXTURE_2D, cena!.cor);
    gl.activeTexture(gl.TEXTURE2);
    gl.bindTexture(gl.TEXTURE_2D, foto?.cor ?? null);
    g.usar();
    g.textura('uRuido', 0);
    g.textura('uCena', 1);
    g.textura('uFoto', 2);
    g.por('uTela', [larguraCss, alturaCss]);
    g.por('uRes', [tela.width, tela.height]);
    g.por('uDpr', tela.width / larguraCss);
    g.por('uTempo', tempo);
    g.por('uHoriz', HORIZONTE);
    g.por('uSemente', op.reduzido ? 0 : (relogio * 60) % 64);
    g.por('uPapel', p.papel);
    g.por('uLuz', p.luz);
    g.por('uMetal', p.metal);
    ondas.fill(0);
    R.ondas.slice(0, 3).forEach((o, i) => ondas.set([o.x * a, o.y, o.raio, o.forca], i * 4));
    g.por('uOndas[0]', ondas);
    g.por('uClarao', R.clarao);
    g.por('uLuzEm', [R.luzEm.x * a, R.luzEm.y]);
    if (v && foto) {
      const longe = Math.hypot(Math.max(v.x, 1 - v.x) * a, Math.max(v.y, 1 - v.y));
      g.por('uVira', [v.x * a, v.y, v.quanto, MODOS[v.modo]]);
      g.por('uAlcance', { onda: longe, sobe: HORIZONTE, desce: 1, fecha: Math.min(1, a) * 0.6 }[v.modo]);
    } else g.por('uVira', [0, 0, 1, 0]);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }
  const ondas = new Float32Array(12), luzDasCasas = new Float32Array(12);

  /** Estrelas cadentes, sempre por último e somadas. */
  function cair(dt: number, p: Paleta) {
    if (!rec || !cadentes.length) return;
    const L = larguraCss, A = alturaCss;
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE);
    gl.bindVertexArray(rec.vazio);
    for (let i = cadentes.length - 1; i >= 0; i--) {
      const k = cadentes[i]!;
      k.t += dt / k.dura;
      if (k.t >= 1) {
        cadentes.splice(i, 1);
        continue;
      }
      const g = rec.prog.cadente, cabeca = 1 - (1 - k.t) ** 1.7, cauda = Math.max(0, cabeca - 0.42 * Math.sin(Math.PI * Math.min(1, k.t + 0.12)));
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
  }

  // ---------- laço ----------
  let cancelar: (() => void) | null = null;
  let acumulado = 0, agitado = 0, dormirEm = 0;
  function noQuadro(q: QuadroCeu) {
    vigiarRitmo(q.agora);
    if (!rec || gl.isContextLost()) return;
    acumulado += q.dt;
    const alvo = useCeu.getState();
    const regendo = regencia !== REPOUSO || regida !== REPOUSO;
    const mexendo =
      regendo || q.mudou || suja || mudando || cadentes.length > 0 || q.agora - saltoDe < saltoMs || energia > 0.4 ||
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
    if (!op.reduzido && !regendo && hora.tinta.estrelas > 0.3 && eclipse < 0.05 && veu < 0.6) {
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
    clearTimeout(espera);
    rec = foto = cena = null;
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
  soltos.push(useCeu.subscribe(acordar), ceu.aoReger(acordar));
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
      hora.mudar(h);
      mudando = true;
      acordar();
    },
    parar() {
      vivo = false;
      clearTimeout(espera);
      cancelar?.();
      vigia.disconnect();
      soltos.forEach((f) => f());
      rec = null;
      // Sem loseContext: em desenvolvimento o React remonta na mesma tela.
    },
  };
}
