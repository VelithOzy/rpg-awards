import type { Hora } from '@/nucleo/tipos';
import { anelDoZodiaco, ceu, type EfeitoCeu, medidas, POLO, type QuadroCeu, REPOUSO, regencia, type Regencia, useCeu } from './contrato';
import { definirFolego, type Folego, folego } from '@/ui/folego';
import { criarCronista } from './cronista';
import { criarProgramas, type Programa, placaDeRuido, sorteio, texturaDeRuido } from './gl';
import { criarGovernador } from './governador';
import { criarHora } from './hora';
import { FASE_DO_LOBO, faseDaLua } from './lua';
import { copiar, type Cor, hex, type Paleta } from './paletas';
import { tamanhoDaJanela } from './relogio';
import { texturaDoZodiaco } from './zodiaco';
import { dprDe, escalaRegida, folegoPara, guardarNivel, lembrarNivel, NIVEIS, nivelPara, palpiteDaPlaca, pesoDoFundo } from './niveis';
import {
  BASE, comPecas, FS_CADENTE, FS_CAMPO, FS_CEU, FS_COPIA, FS_ESTRELA, FS_RASTRO, PECAS, regido, TODAS_AS_PECAS, VS_CADENTE, VS_ESTRELA, VS_RASTRO, VS_TELA,
} from './sombras';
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

/** Uma tela fora da tela. O desenho pode ocupar só um canto dela, `usoL` por `usoA`. */
interface Chapa { cor: WebGLTexture; quadro: WebGLFramebuffer; l: number; a: number; usoL: number; usoA: number }
/** Os dois programas do fundo, com as peças que levam. */
interface Fundo { pecas: number; campo: Programa; ceu: Programa }
/** O que só existe enquanto alguém rege o céu, ou espera pronto para isso. Tem todas as peças, então também acode quando falta uma. */
interface Regidos { fundo: Fundo; prog: Record<'estrela' | 'rastro' | 'final', Programa>; signos: WebGLTexture }
interface Recursos {
  fundos: Fundo[];
  prog: Record<'copia' | 'estrela' | 'cadente', Programa>;
  regidos: Regidos | null;
  ruido: WebGLTexture;
  signos: WebGLTexture;
  campo: Chapa;
  estrelas: WebGLVertexArrayObject;
  vazio: WebGLVertexArrayObject;
}
/** Tudo o que um quadro do céu precisa saber, já em unidades de tela. */
interface Cenario {
  p: Paleta; R: Readonly<Regencia>; salto: number; z: number; horiz: number; menor: number;
  sol: Cor; lua: Cor; solCor: number[]; solF: number[]; luaF: number; fase: number; lado: number; luar: number;
  escuro: number; coroa: number; longe: number; nuvens: number; polo: readonly [number, number];
}
/** O fundo seguinte sendo feito aos poucos: retrata o céu em `para` e trabalha de `de` a `ate`, no relógio do céu. */
interface Obra { fundo: Fundo; chapa: Chapa; fatia: number; para: number; de: number; ate: number }
/** As unidades de textura têm dono fixo: assim o fundo pode ser retomado no meio sem refazer as ligações. */
const U = { ruido: 0, campo: 1, signos: 2, de: 3, para: 4, cena: 5, foto: 6, livre: 7 } as const;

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
  const placa = String(talvez.getParameter(quem ? quem.UNMASKED_RENDERER_WEBGL : talvez.RENDERER));
  if (/swiftshader|llvmpipe|softpipe|basic render|software/i.test(placa)) throw new Error('WebGL2 emulado');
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
  let tempo = 300, relogio = 0, viagem = 0, giro = 0, giroEstrelas = 0, pressaDoTempo = 1, pressaDoGiro = 0;
  let saltoDe = -1e9, saltoMs = 1500;
  const ponteiro = { ax: 0, ay: 0, x: 0, y: 0 };
  /** O ponteiro vem da inclinação do aparelho, que nunca para quieta. */
  let naMao = false;
  const cadentes: { x: number; y: number; dx: number; dy: number; t: number; dura: number; forca: number }[] = [];
  let proximaCadente = 9;
  const acaso = Math.random;
  let lua = faseDaLua(Date.now()), luaEm = 0;

  // ---------- regência ----------
  let regida: Readonly<Regencia> = REPOUSO, solto = 0;
  /** A virada em curso, com o céu que havia antes dela: é dele a foto que queima. */
  let virando: { para: Hora; tinta: Paleta | null; regida: Readonly<Regencia> } | null = null;
  let foto: Chapa | null = null, cena: Chapa | null = null, revelada: Chapa | null = null;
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
  /** Uma chapa de `l` por `a`; a de antes serve se tiver a mesma medida. `fina` guarda dez bits por cor: o pontilhado só vem na cópia. */
  function chapa(c: Chapa | null, l = tela.width, a = tela.height, fina = false): Chapa {
    if (c && c.l === l && c.a === a) return c;
    soltar(c);
    const cor = gl.createTexture()!, quadro = gl.createFramebuffer()!;
    gl.activeTexture(gl.TEXTURE0 + U.livre);
    gl.bindTexture(gl.TEXTURE_2D, cor);
    if (fina) gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB10_A2, l, a, 0, gl.RGBA, gl.UNSIGNED_INT_2_10_10_10_REV, null);
    else gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, l, a, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
    for (const k of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, k, gl.LINEAR);
    for (const k of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, k, gl.CLAMP_TO_EDGE);
    gl.bindFramebuffer(gl.FRAMEBUFFER, quadro);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, cor, 0);
    return { cor, quadro, l, a, usoL: l, usoA: a };
  }
  /** Para ler só o canto em uso, sem puxar na borda o que sobrou de antes. */
  const parte = (c: Chapa) => [c.usoL / c.l, c.usoA / c.a, (c.usoL - 0.5) / c.l, (c.usoA - 0.5) / c.a];
  const ligar = (unidade: number, t: WebGLTexture | null) => {
    gl.activeTexture(gl.TEXTURE0 + unidade);
    gl.bindTexture(gl.TEXTURE_2D, t);
  };

  // ---------- tamanho e qualidade ----------
  let larguraCss = tela.clientWidth || innerWidth, alturaCss = tela.clientHeight || innerHeight;
  const lembrado = lembrarNivel(placa);
  /** Começa em `nivel`. O fôlego vai junto: placa fraca assim também não dá conta de compor uma página cheia de camadas. */
  function comecar(nivel: number) {
    definirFolego(Math.min(folego(), folegoPara(nivel)) as Folego);
    return criarGovernador({ nivel, folego: folego() });
  }
  let rege = comecar(Math.max(medidas.nivel, lembrado ?? palpiteDaPlaca(placa), 2 - folego()));
  let suja = true;
  function dimensionar() {
    suja = false;
    const { nivel } = rege, dpr = dprDe(nivel, larguraCss, alturaCss, devicePixelRatio || 1);
    const l = Math.max(1, Math.round(larguraCss * dpr)), a = Math.max(1, Math.round(alturaCss * dpr));
    if (tela.width !== l || tela.height !== a) {
      tela.width = l;
      tela.height = a;
    }
    if (rec) {
      const maior = NIVEIS[0].campo, { campo } = NIVEIS[nivel]!;
      rec.campo = chapa(rec.campo, Math.max(64, Math.round(larguraCss * maior)), Math.max(64, Math.round(alturaCss * maior)));
      rec.campo.usoL = Math.max(64, Math.round(larguraCss * campo));
      rec.campo.usoA = Math.max(64, Math.round(alturaCss * campo));
      ligar(U.campo, rec.campo.cor);
    }
    // Só o último degrau é mais do que as outras telas precisam saber.
    medidas.nivel = Math.min(3, nivel);
    medidas.dpr = dpr;
    ceu.poupar(nivel > 0 || folego() < 2);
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
    hora.andar(0, useCeu.getState(), 1);
    const pecas = pecasDe(hora.tinta, eclipse);
    const programas = Promise.all([
      criarProgramas(gl, { copia: [VS_TELA, FS_COPIA], estrela: [VS_ESTRELA, FS_ESTRELA], cadente: [VS_CADENTE, FS_CADENTE] }),
      criarProgramas(gl, fontesDoFundo(pecas)),
    ]);
    // Enquanto a placa compila, o resto se faz em pedaços, um por tarefa, para o toque não esperar.
    const folga = () => new Promise((r) => setTimeout(r, 0));
    await folga();
    const semeadas = semearEstrelas();
    await folga();
    const acasos = placaDeRuido();
    await folga();
    if (!vivo) return;
    gl.activeTexture(gl.TEXTURE0 + U.livre);
    const signos = texturaDoZodiaco(gl);
    const [prog, fundo] = await programas;
    if (!vivo) return;
    const estrelas = gl.createVertexArray()!;
    gl.bindVertexArray(estrelas);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, semeadas, gl.STATIC_DRAW);
    for (const i of [0, 1]) {
      gl.enableVertexAttribArray(i);
      gl.vertexAttribPointer(i, 4, gl.FLOAT, false, 32, i * 16);
      gl.vertexAttribDivisor(i, 1);
    }
    gl.bindVertexArray(null);
    gl.activeTexture(gl.TEXTURE0 + U.livre);
    rec = { prog, fundos: [{ pecas, ...fundo }], regidos: null, campo: chapa(null, 64, 64), estrelas, vazio: gl.createVertexArray()!, ruido: texturaDeRuido(gl, acasos), signos };
    ligar(U.ruido, rec.ruido);
    suja = true;
    medidor = criarMedidor();
    acordar();
    if (regencia !== REPOUSO) void prepararRegidos();
    else espera = setTimeout(prepararRegidos, 2500);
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
        campo: [VS_TELA, regido(comPecas(FS_CAMPO, TODAS_AS_PECAS))], ceu: [VS_TELA, regido(comPecas(FS_CEU, TODAS_AS_PECAS))],
        estrela: [regido(VS_ESTRELA), FS_ESTRELA], rastro: [regido(VS_RASTRO), FS_RASTRO], final: [VS_TELA, BASE + FS_FINAL],
      });
      // O primeiro uso de um programa custa caro em algumas placas: gasta-se agora, num ponto só, um por vez.
      const ponto = chapa(null, 1, 1);
      for (const g of Object.values(prog)) {
        await new Promise((r) => setTimeout(r, 60));
        if (!vivo || rec !== dono) return;
        gl.bindFramebuffer(gl.FRAMEBUFFER, ponto.quadro);
        gl.viewport(0, 0, 1, 1);
        gl.bindVertexArray(dono.vazio);
        g.usar();
        gl.drawArrays(gl.TRIANGLES, 0, 3);
      }
      soltar(ponto);
      gl.activeTexture(gl.TEXTURE0 + U.livre);
      dono.regidos = { fundo: { pecas: TODAS_AS_PECAS, campo: prog.campo, ceu: prog.ceu }, prog, signos: texturaDoZodiaco(gl, SIGNO, true) };
      acordar();
    } catch (erro) {
      falhou(erro);
    } finally {
      preparando = false;
    }
  }
  const fontesDoFundo = (pecas: number) => ({
    campo: [VS_TELA, comPecas(FS_CAMPO, pecas & PECAS.VIA)], ceu: [VS_TELA, comPecas(FS_CEU, pecas)],
  } as const);
  /** O programa mais enxuto que dá conta das `pecas`. Falta algum? Os regidos têm tudo, e acodem até o certo ficar pronto. */
  function fundoPara(pecas: number): Fundo {
    const { fundos, regidos } = rec!;
    let bom: Fundo | null = null;
    for (const f of fundos) if ((f.pecas & pecas) === pecas && (!bom || f.pecas < bom.pecas)) bom = f;
    if (bom?.pecas !== pecas && !mudando && eclipse === useCeu.getState().eclipse) void compilar(pecas);
    if (bom) return bom;
    if (!regidos) void prepararRegidos();
    return regidos?.fundo ?? fundos[0]!;
  }
  async function compilar(pecas: number) {
    const dono = rec;
    if (!dono || preparando) return;
    preparando = true;
    try {
      const f = await criarProgramas(gl, fontesDoFundo(pecas));
      if (vivo && rec === dono) dono.fundos.push({ pecas, ...f });
    } catch (erro) {
      falhou(erro);
    } finally {
      preparando = false;
    }
  }

  // ---------- medição ----------
  /** Cronômetro da placa, onde o navegador empresta um. Só cerca os desenhos: a espera por um processador lento não entra na conta. */
  function criarMedidor() {
    const ext = gl.getExtension('EXT_disjoint_timer_query_webgl2') as { TIME_ELAPSED_EXT: number; GPU_DISJOINT_EXT: number } | null;
    let q: WebGLQuery | null = null, aoLer = (_: number) => {}, vez = 0;
    return {
      existe: !!ext,
      /** Cronometra um desenho a cada sete, ou este mesmo com `ja`: perguntar à placa também custa. Sete não casa com o ciclo das faixas. */
      cercar(desenho: () => void, ler: (ms: number) => void, ja = false) {
        if (!ext || q || (vez++ % 7 && !ja)) return desenho();
        q = gl.createQuery();
        aoLer = ler;
        gl.beginQuery(ext.TIME_ELAPSED_EXT, q!);
        desenho();
        gl.endQuery(ext.TIME_ELAPSED_EXT);
      },
      ler() {
        if (!q || !gl.getQueryParameter(q, gl.QUERY_RESULT_AVAILABLE)) return;
        const ms = (gl.getQueryParameter(q, gl.QUERY_RESULT) as number) / 1e6;
        gl.deleteQuery(q);
        q = null;
        if (!gl.getParameter(ext!.GPU_DISJOINT_EXT)) aoLer(ms);
      },
    };
  }
  let medidor: ReturnType<typeof criarMedidor> | null = null;
  /** ms de placa por milhão de pontos do fundo, e por cópia para a tela. */
  let porMilhao = 0, porCopia = 0;
  const juntar = (antes: number, ms: number) => (antes ? entre(antes, ms, 0.2) : ms);
  function anotarFundo(ms: number, peso: number) {
    porMilhao = juntar(porMilhao, ms / peso);
    medidas.gpuMs = porMilhao * pesoDoFundo(tela.width * tela.height * NIVEIS[rege.nivel]!.mexendo ** 2, rec ? rec.campo.usoL * rec.campo.usoA : 0);
  }
  /**
   * Na primeira visita com esta placa, um pedaço do céu desenhado algumas vezes com a tela ainda escondida diz em que nível começar.
   * Placa que estava parada demora a acelerar: vale a melhor de algumas medidas, e ainda com desconto.
   */
  function sondar(f: Fundo, c = chapa(null, tela.width, tela.height, true), faltam = 4, melhor = Infinity) {
    const vezes = 4, faixa = Math.ceil(c.usoA / vezes);
    medidor!.cercar(() => {
      for (let i = 0; i < vezes; i++) desenharFundo(f, c, faixa, faixa);
    }, (ms) => {
      melhor = Math.min(melhor, ms);
      // Cabendo com folga já na primeira, não há o que medir de novo.
      const cabe = nivelPara((melhor / pesoDoFundo(c.usoL * faixa * vezes, 0)) * 0.5, larguraCss, alturaCss, devicePixelRatio || 1);
      if (cabe && faltam > 1) return sondar(f, c, faltam - 1, melhor);
      soltar(c);
      guardarNivel(placa, Math.max(cabe, rege.nivel));
      if (cabe <= rege.nivel) return;
      rege = comecar(cabe);
      suja = true;
    }, true);
  }

  /** ms de placa nesta janela, e quantas vezes ela ainda devia o quadro anterior. */
  let trabalho = 0, cerca: WebGLSync | null = null, cercas = 0, atrasadas = 0, carencia = 3000;
  const cronista = criarCronista((janela, ms) => {
    medidas.msQuadro = janela.quadro;
    const carga = trabalho / ms, atraso = cercas ? atrasadas / cercas : 0;
    trabalho = cercas = atrasadas = 0;
    carencia -= ms;
    // Compilar ocupa o aparelho por conta nossa, e passa.
    if (carencia > 0 || preparando) return;
    const { nivel } = rege, e = useCeu.getState();
    if (!rege.julgar({ ...janela, carga, atraso }, regencia !== REPOUSO || regida !== REPOUSO || e.horaForcada !== null || e.eclipse > 0)) return;
    carencia = 1200;
    definirFolego(rege.folego);
    suja = true;
    if (rege.nivel !== nivel) guardarNivel(placa, rege.nivel);
  });
  ceu.vigiar(cronista.quadro);
  /** A placa deu conta do quadro anterior antes deste chegar? */
  function conferirCerca() {
    if (!cerca) return;
    cercas++;
    if (gl.getSyncParameter(cerca, gl.SYNC_STATUS) !== gl.SIGNALED) atrasadas++;
    gl.deleteSync(cerca);
    cerca = null;
  }

  // ---------- quadro ----------
  /** Quanto o astro alto obedece a `astroEm`, e o último lugar pedido. */
  let desenhos = 0, mandado = 0, astX = 0.5, astY = 0.2;
  const cam = [0, 0];
  let pulou = false;

  /** `inteiro`: algo se move, e o fundo se refaz neste quadro. Senão ele vem do que está guardado. */
  function desenhar(q: QuadroCeu, dt: number, inteiro: boolean) {
    if (!rec) return;
    if (suja) {
      dimensionar();
      inteiro = true;
    }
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
    tempo += vida * (pressaDoTempo = 0.7 + energia * 1.6 + energia * energia * 5);
    relogio += vida;
    const ts = (q.agora - saltoDe) / saltoMs;
    const salto = ts >= 0 && ts < 1 ? degrau(0, 0.34, ts) * (1 - degrau(0.5, 1, ts)) : 0;
    viagem += vida * salto * 1.7;
    giro += vida * ((pressaDoGiro = 0.00035 + energia * energia * 0.004) + salto * 0.02);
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

    medidor?.ler();
    const k = montar(q, hora.tinta, R, salto);
    medidas.horizonte = k.horiz;
    if (virando?.tinta && rec.regidos && R.vira!.quanto < 1) {
      // Mudou a forma da janela no meio: a foto se refaz com o céu de antes, já na medida nova.
      const torta = !!foto && Math.abs(foto.l / foto.a / (tela.width / tela.height) - 1) > 0.01;
      if (torta) [foto] = [null, soltar(foto)];
      if (!foto) {
        // O que está guardado é o céu do quadro passado, o de antes: basta copiar, e a troca não custa um céu a mais.
        const velho = montar(q, virando.tinta, virando.regida, salto);
        if (torta || !atual) pintarFundo(velho);
        foto = chapa(null);
        copiarFundo(velho.p, foto.quadro);
        pintarEstrelas(velho);
      }
    }
    // Nos últimos degraus o fundo em movimento vai um quadro sim, outro não: ele anda pouco com a câmera, e as estrelas vão em todos.
    pulou = inteiro && !pulou && rege.nivel > 2 && k.R === REPOUSO && !op.reduzido && atual?.l === tela.width && atual.a === tela.height;
    if (!inteiro) avancar(k);
    else if (!pulou) pintarFundo(k);
    const final = !!rec.regidos && (!!foto || R.clarao > 0.002 || R.ondas.some((o) => o.forca > 0.002));
    if (final) cena = chapa(cena);
    medidor?.cercar(() => copiarFundo(k.p, final ? cena!.quadro : null), (ms) => (porCopia = juntar(porCopia, ms)));
    trabalho += porCopia;
    pintarEstrelas(k);
    if (final) finalizar(R);
    else if (cena && R === REPOUSO) {
      soltar(cena);
      soltar(revelada);
      cena = revelada = null;
    }
    cair(dt, hora.tinta);
    if (desenhos++ % 4 === 0) cerca ??= gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    desenhou = true;

    if (!pintou) {
      pintou = true;
      op.aoPintar();
    }
  }

  // ---------- fundo guardado ----------
  /**
   * Tudo menos estrelas, grão e pontilhado mora numa chapa. Mexendo, ela se refaz a cada quadro. Parado, o céu só deriva: o fundo de
   * daqui a pouco vai sendo feito em faixas, e a tela passa de um para o outro no ritmo em que as nuvens andariam.
   */
  let atual: Chapa | null = null, proxima: Chapa | null = null;
  const livres: Chapa[] = [];
  let obra: Obra | null = null;
  const passagem = { de: 0, ate: 0 };

  const alvoDe = (c: Chapa | null, escala: number) => {
    const nova = chapa(c, tela.width, tela.height, true);
    nova.usoL = Math.max(1, Math.round(nova.l * escala));
    nova.usoA = Math.max(1, Math.round(nova.a * escala));
    return nova;
  };
  const pesoDoCampo = () => pesoDoFundo(0, rec!.campo.usoL * rec!.campo.usoA);
  function desenharCampo(f: Fundo) {
    const { quadro, usoL, usoA } = rec!.campo;
    gl.disable(gl.BLEND);
    gl.bindVertexArray(rec!.vazio);
    f.campo.usar();
    gl.bindFramebuffer(gl.FRAMEBUFFER, quadro);
    gl.viewport(0, 0, usoL, usoA);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }
  function desenharFundo(f: Fundo, c: Chapa, y = 0, altura = c.usoA) {
    gl.disable(gl.BLEND);
    gl.bindVertexArray(rec!.vazio);
    f.ceu.usar();
    gl.bindFramebuffer(gl.FRAMEBUFFER, c.quadro);
    gl.viewport(0, 0, c.usoL, c.usoA);
    gl.enable(gl.SCISSOR_TEST);
    gl.scissor(0, y, c.usoL, altura);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    gl.disable(gl.SCISSOR_TEST);
  }
  /** O fundo inteiro de `k`, agora. */
  function pintarFundo(k: Cenario) {
    const f = k.R !== REPOUSO && rec!.regidos ? rec!.regidos.fundo : fundoPara(pecasDe(k.p, eclipse));
    if (obra) livres.push(obra.chapa);
    if (proxima) livres.push(proxima);
    obra = proxima = null;
    const { parado, mexendo } = NIVEIS[rege.nivel]!;
    atual = alvoDe(atual, op.reduzido ? parado : k.R === REPOUSO ? mexendo : escalaRegida(rege.nivel));
    const c = atual;
    acertarFundo(k, f, c, tempo, giro);
    const peso = pesoDoFundo(c.usoL * c.usoA, rec!.campo.usoL * rec!.campo.usoA);
    const pintar = () => {
      desenharCampo(f);
      desenharFundo(f, c);
    };
    if (pintou) medidor?.cercar(pintar, (ms) => anotarFundo(ms, peso));
    else {
      pintar();
      if (lembrado === null && medidor?.existe) sondar(f);
    }
    trabalho += peso * porMilhao;
  }
  /** Um quadro de céu parado: troca de fundo se chegou a hora, e faz as faixas que o relógio pede do seguinte. */
  function avancar(k: Cenario) {
    const { fatias, passo, parado } = NIVEIS[rege.nivel]!, volta = (fatias + 1) * passo * 1.1;
    if (obra && obra.fatia > fatias && (!proxima || relogio >= passagem.ate)) {
      if (proxima) {
        livres.push(atual!);
        atual = proxima;
      }
      proxima = obra.chapa;
      Object.assign(passagem, { de: relogio, ate: Math.max(obra.para, relogio + volta / 2) });
      obra = null;
    }
    if (!obra) {
      const ate = proxima ? passagem.ate : relogio + volta, para = ate + volta, falta = para - relogio;
      const c = alvoDe(livres.pop() ?? null, parado), f = fundoPara(pecasDe(k.p, eclipse));
      obra = { fundo: f, chapa: c, fatia: 0, para, de: relogio, ate };
      acertarFundo(k, f, c, tempo + falta * pressaDoTempo, giro + falta * pressaDoGiro);
    }
    const { fundo, chapa: c, de, ate } = obra;
    const devidas = Math.min(fatias + 1, Math.max(obra.fatia + 1, Math.ceil(((relogio + passo - de) / (ate - de)) * (fatias + 1))));
    while (obra.fatia < devidas) {
      const i = obra.fatia++ - 1, y = Math.round((c.usoA * i) / fatias), altura = Math.round((c.usoA * (i + 1)) / fatias) - y;
      const peso = i < 0 ? pesoDoCampo() : pesoDoFundo(c.usoL * altura, 0);
      medidor?.cercar(() => (i < 0 ? desenharCampo(fundo) : desenharFundo(fundo, c, y, altura)), (ms) => anotarFundo(ms, peso));
      trabalho += peso * porMilhao;
    }
  }
  /** O que está guardado, esticado para a tela inteira, com o que é do tamanho dela: grão e pontilhado. */
  function copiarFundo(p: Paleta, saida: WebGLFramebuffer | null) {
    const g = rec!.prog.copia, mistura = proxima ? prender((relogio - passagem.de) / (passagem.ate - passagem.de)) : 0;
    gl.disable(gl.BLEND);
    gl.bindVertexArray(rec!.vazio);
    gl.bindFramebuffer(gl.FRAMEBUFFER, saida);
    gl.viewport(0, 0, tela.width, tela.height);
    ligar(U.de, atual!.cor);
    ligar(U.para, proxima?.cor ?? null);
    g.usar();
    g.textura('uRuido', U.ruido);
    g.textura('uDe', U.de);
    g.textura('uPara', U.para);
    g.por('uRes', [tela.width, tela.height]);
    g.por('uDpr', tela.width / larguraCss);
    g.por('uSemente', op.reduzido ? 0 : (relogio * 60) % 64);
    g.por('uPapel', p.papel);
    g.por('uParteDe', parte(atual!));
    if (proxima) g.por('uPartePara', parte(proxima));
    g.por('uMistura', mistura);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }
  /** Que peças do programa esta hora mostra. */
  const pecasDe = (p: Paleta, e: number) =>
    (p.luaBrilho > 0 ? PECAS.LUA : 0) | (p.solDisco > 0 || e > 0 ? PECAS.SOL : 0) | (p.solRaios > 0.01 ? PECAS.RAIOS : 0) |
    (p.feixes > 0.004 ? PECAS.FEIXES : 0) | (p.nevoeiro > 0.3 ? PECAS.NEVOEIRO : 0) | (p.via > 0.004 ? PECAS.VIA : 0) | (e > 0.02 ? PECAS.ECLIPSE : 0);

  /** O céu com as tintas `p` e a regência `R`, em unidades de tela. */
  function montar(q: QuadroCeu, p: Paleta, R: Readonly<Regencia>, salto: number): Cenario {
    const L = larguraCss, A = alturaCss, a = L / A;
    const z = q.camera.zoom, fundo = z ** 0.45, solPos: Cor = [0, 0, 0], luaPos: Cor = [0, 0, 0];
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
    return {
      p, R, salto, z, horiz, menor, sol: solPos, lua: luaPos, solCor, solF, luaF, fase, lado, luar, escuro, coroa, longe, nuvens,
      polo: [a / 2 - cam[0]! * 0.3 * z ** 0.3, 0.48 - cam[1]! * 0.3 * z ** 0.3],
    };
  }

  const comuns = (g: Programa, k: Cenario) => {
    g.usar();
    g.textura('uRuido', U.ruido);
    g.textura('uCampo', U.campo);
    g.por('uParte', parte(rec!.campo));
    g.por('uTela', [larguraCss, alturaCss]);
    g.por('uHoriz', k.horiz);
    g.por('uCam', cam);
    g.por('uSol', k.sol);
    g.por('uLua', k.lua);
    g.por('uNuvens', k.nuvens);
    g.por('uEnergia', energia);
  };
  // O que só a virada usa. Voltas em frações de 360 graus, como a carta conta.
  const reger = (g: Programa, R: Readonly<Regencia>) => {
    g.por('uVolta', [Math.cos(R.volta), Math.sin(R.volta)]);
    g.por('uPoloCeu', [(POLO.x * larguraCss) / alturaCss, POLO.y]);
    g.por('uRastro', R.rastro);
  };

  /** Conta aos dois programas do fundo como é o céu no instante `tempo`. Desenhar vem depois, inteiro ou em faixas. */
  function acertarFundo(k: Cenario, f: Fundo, alvo: Chapa, tempo: number, giro: number) {
    const { p, R, z, menor, polo } = k, e = eclipse, L = larguraCss, A = alturaCss, a = L / A;
    const regidos = f === rec!.regidos?.fundo ? rec!.regidos : null, c = f.ceu, { campo } = rec!;
    ligar(U.signos, regidos?.signos ?? rec!.signos);
    comuns(f.campo, k);
    if (regidos) reger(f.campo, R);
    f.campo.por('uTempo', tempo);
    f.campo.por('uRes', [campo.usoL, campo.usoA]);
    f.campo.por('uZoom', z ** 0.2 * (1 + 0.16 * k.salto));
    f.campo.por('uCobertura', p.cobertura);
    f.campo.por('uVia', p.via);
    const luz = p.solBrilho >= 0.25 || e > 0.05 ? k.sol : k.lua;
    f.campo.por('uLuz', [luz[0], luz[1]]);

    comuns(c, k);
    c.textura('uSignos', U.signos);
    c.por('uTempo', tempo);
    c.por('uDpr', alvo.usoL / L);
    c.por('uRes', [alvo.usoL, alvo.usoA]);
    c.por('uMenor', menor);
    c.por('uVeu', veu);
    c.por('uGiro', giro);
    c.por('uZenite', p.zenite); c.por('uAlto', p.alto); c.por('uBaixo', p.baixo); c.por('uHorizonte', p.horizonte);
    c.por('uPigA', p.pigmentoA); c.por('uPigB', p.pigmentoB); c.por('uPig', p.pigmento * (1 + energia * 0.7));
    c.por('uNuvemLuz', p.nuvemLuz); c.por('uNuvemSombra', p.nuvemSombra);
    c.por('uTraco', p.traco); c.por('uHachura', p.hachura); c.por('uPapel', p.papel);
    c.por('uMetal', p.metal); c.por('uCarta', p.carta);
    c.por('uSerraLonge', p.serraLonge); c.por('uSerraPerto', p.serraPerto);
    c.por('uNeblina', p.neblina); c.por('uNevoeiro', p.nevoeiro);
    c.por('uSolCor', k.solCor); c.por('uSolF', k.solF);
    c.por('uLuaCor', p.luaCor); c.por('uLuaF', [k.luaF, k.fase, p.luaHalo, k.luar]); c.por('uLuaLado', [Math.cos(k.lado), Math.sin(k.lado)]);
    c.por('uViaF', p.via); c.por('uViaCor', p.viaCor); c.por('uVeuCor', p.veu);
    c.por('uEclipse', degrau(0.02, 0.2, e));
    c.por('uEcl', [k.escuro, k.coroa, k.longe * 0.84, -k.longe * 0.54]);
    c.por('uAnel', degrau(0.84, 0.955, e) * (1 - degrau(0.972, 0.999, e)));
    c.por('uPolo', polo);
    if (regidos) {
      reger(c, R);
      const volta = [Math.cos(R.volta), Math.sin(R.volta)], poloCeu = [POLO.x * a, POLO.y];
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
  }

  /** Há estrela à vista? */
  let cintila = true;
  /** As estrelas, somadas ao que estiver no quadro. */
  function pintarEstrelas(k: Cenario) {
    const { p, R, salto, z } = k, e = eclipse, L = larguraCss, A = alturaCss;
    const regidos = R === REPOUSO ? null : rec!.regidos, prog = regidos?.prog ?? rec!.prog;
    // Eclipse, sombra e longa exposição mostram as estrelas que a hora esconde.
    const mostra = Math.max(degrau(0.6, 1, e), R.sombra, R.rastro * 0.8 * (1 - p.papel));
    const brilho = entre(p.estrelas, Math.max(p.estrelas, 1), mostra) * (1 - 0.7 * veu) * (1 + 0.5 * salto);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE);
    cintila = brilho > 0.01;
    if (cintila) {
      // Ladrilho do tamanho da diagonal: girando, continua cobrindo os cantos.
      const lado = Math.hypot(L, A) * 1.02, base = Math.min(L / 1600, A / 1000) * 1000;
      const semear = (s: Programa) => {
        comuns(s, k);
        s.por('uDpr', tela.width / L);
        s.por('uLadrilho', lado);
        s.por('uCamPx', [cam[0]! * base, cam[1]! * base]);
        s.por('uDeriva', [ponteiro.x * 26, ponteiro.y * 18]);
        s.por('uViagem', viagem + Math.log2(Math.max(0.05, z)) * 0.42);
        s.por('uSalto', salto);
        s.por('uBrilho', brilho);
        s.por('uGiroEstrelas', giroEstrelas);
        s.por('uTom', p.metal);
        s.por('uLuaF', k.luaF);
        s.por('uCoroa', k.solF[1]!);
        s.por('uRelogio', relogio);
        if (regidos) reger(s, R);
      };
      semear(prog.estrela);
      gl.bindVertexArray(rec!.estrelas);
      // Poucas estrelas quer dizer menos estrelas, não só mais fracas.
      const n = Math.min(MAX_ESTRELAS, (lado * lado) / 820) * prender(0.25 + brilho * 0.8);
      gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, Math.round(n));
      if (regidos && R.rastro > 0.004) {
        const { rastros, passos } = NIVEIS[rege.nivel]!;
        semear(regidos.prog.rastro);
        regidos.prog.rastro.por('uPassos', passos);
        gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, (passos + 1) * 2, Math.round(Math.min(n, rastros)));
      }
    }
  }

  /** Ondas, foto em brasa e clarão, da cena pronta para a tela. */
  function finalizar(R: Readonly<Regencia>) {
    const g = rec!.regidos!.prog.final, p = hora.tinta, a = larguraCss / alturaCss, v = R.vira;
    // Sem folga, ela sai menor e se estica depois: por ponto, custa quase o que custa o céu.
    const escala = escalaRegida(rege.nivel);
    const l = Math.round(tela.width * escala), h = Math.round(tela.height * escala);
    if (escala < 1) revelada = chapa(revelada, l, h);
    gl.disable(gl.BLEND);
    gl.bindFramebuffer(gl.FRAMEBUFFER, escala < 1 ? revelada!.quadro : null);
    gl.viewport(0, 0, l, h);
    gl.bindVertexArray(rec!.vazio);
    ligar(U.cena, cena!.cor);
    ligar(U.foto, foto?.cor ?? null);
    g.usar();
    g.textura('uRuido', U.ruido);
    g.textura('uCena', U.cena);
    g.textura('uFoto', U.foto);
    g.por('uTela', [larguraCss, alturaCss]);
    g.por('uRes', [l, h]);
    g.por('uDpr', l / larguraCss);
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
    if (escala === 1) return;
    gl.bindFramebuffer(gl.READ_FRAMEBUFFER, revelada!.quadro);
    gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, null);
    gl.blitFramebuffer(0, 0, l, h, 0, 0, tela.width, tela.height, gl.COLOR_BUFFER_BIT, gl.LINEAR);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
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
  /** A câmera do último fundo. */
  const olhava = { x: 0, y: 0, zoom: 0 };
  function noQuadro(q: QuadroCeu) {
    if (!rec || gl.isContextLost()) return;
    conferirCerca();
    acumulado += q.dt;
    const alvo = useCeu.getState();
    const regendo = regencia !== REPOUSO || regida !== REPOUSO;
    const aponta = Math.abs(ponteiro.ax - ponteiro.x) + Math.abs(ponteiro.ay - ponteiro.y) > 0.03;
    const { nivel } = rege, { x, y, zoom } = q.camera;
    const movendo =
      regendo || suja || mudando || x !== olhava.x || y !== olhava.y || zoom !== olhava.zoom || q.agora - saltoDe < saltoMs || energia > 0.4 ||
      Math.abs(alvo.eclipse - eclipse) > 1e-3 || Math.abs(alvo.veu - veu) > 0.01 || Math.abs((alvo.astroEm ? 1 : 0) - mandado) > 0.01 ||
      // Com folga, a serra e os astros acompanham o ponteiro ao pé da letra; sem ela, só as estrelas, e o fundo vai atrás.
      (aponta && !nivel && !naMao);
    const mexendo = movendo || cadentes.length > 0 || (aponta && (naMao ? !nivel : nivel < 3));
    agitado = mexendo ? 0.4 : agitado - q.dt;
    if (op.reduzido) {
      if (mexendo) dormirEm = q.agora + 300;
      else if (q.agora > dormirEm && pintou) {
        cancelar?.();
        cancelar = null;
        return;
      }
    }
    // Parado, 30 quadros por segundo bastam à cintilação e poupam bateria. De dia nada cintila, e quem tem pouca folga fica com metade.
    if (acumulado < (agitado > 0 ? 0.0105 : NIVEIS[nivel]!.passo * (cintila || !nivel ? 1 : 2)) && q.dt > 0) return;
    if (!op.reduzido && !regendo && hora.tinta.estrelas > 0.3 && eclipse < 0.05 && veu < 0.6) {
      proximaCadente -= acumulado;
      if (proximaCadente < 0) {
        soltarCadente(0.7);
        proximaCadente = 16 + acaso() * 34;
      }
    }
    desenhar(q, Math.min(0.06, acumulado), movendo || op.reduzido || !atual);
    Object.assign(olhava, q.camera);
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
    rec = foto = cena = revelada = atual = proxima = obra = null;
    livres.length = 0;
    medidor = cerca = null;
    pintou = false;
  });
  ouvir(tela, 'webglcontextrestored', () => void preparar().catch(falhou));
  if (!op.reduzido) {
    ouvir(window, 'pointermove', (e: PointerEvent) => {
      if (e.pointerType === 'touch') return;
      const { largura, altura } = tamanhoDaJanela();
      ponteiro.ax = (e.clientX / largura) * 2 - 1;
      ponteiro.ay = (e.clientY / altura) * 2 - 1;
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
        naMao = true;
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
      cronista.parar();
      ceu.vigiar(null);
      ceu.poupar(false);
      vigia.disconnect();
      soltos.forEach((f) => f());
      rec = null;
      // Sem loseContext: em desenvolvimento o React remonta na mesma tela.
    },
  };
}
