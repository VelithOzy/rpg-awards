import { medidas, POLO } from '@/ceu/contrato';
import type { Ponto } from '@/ceu/projecao';
import { acaso, type CriarAto, golpe, lerpar, type PalcoDoAto, passo, prender } from '../ato';
import { telaDoAto } from '../enquadre';
import { marcasDe } from '../roteiro';
import { lacre, prepararLacre, RAIO_DA_CERA } from './cera';
import { brilho, carta, corpoDoDragao, faiscas, linhasDoDragao, luaNaTela, prepararCartas, pontilhado, prepararGravura, PROPORCAO, raioNoMapa, risco, rosa } from './comum';
import { APAGADA_MENOR, ensaiar, ESTRELA_NO_CORPO, fachosDoCorpo, fagulhas, FOGO, labaredas, lugarDoMundo, mapaApagado } from './corpo';
import { bocaDoLobo, lobo } from './lobo';
import { atrasDaSerra, cobrirATerra, picoEntre, riscarACrista } from './serra';

const VOLTA = Math.PI * 2;
const CINZAS = [[1.3, 7.1]] as const;
/** O penhasco do lobo, com o topo em y = 0, nas unidades dele. */
const PEDRA = new Path2D('M-66 22L-60 9L-54 4L-50 0L-37 1L-24 -1L-9 1L6 -1L22 0L38 -1L50 0L55 4L58 11L68 17L76 30L40 40L-50 42Z');
const BRASA = '#ff6f2e', OURO = '#ffc774', CLARO = '#fff0cf', CINZA = '#8fa39b', PRATA = '#dcebe4', BREU = '#020605', MARFIM = '#efdcb4', SANGUE = '#5c1526';
/** Onde o lacre pequeno fica, no lombo do dragão, em unidades de mundo. */
const LEMBRANCA = { x: 1008, y: 478, raio: 50 };
/** `luaRaio` da hora do lobo em src/ceu/paletas.ts. */
const LUA = 0.075;
/** O uivo: quanto a cabeça ergue e quanto ar sai, no compasso da voz (ver a música do ato). */
const FOLEGO = [[0, 0.25], [0.26, 0.85], [0.55, 1], [0.78, 0.62], [1, 0.12]] as const;
const folego = (u: number) => {
  const i = FOLEGO.findIndex(([em]) => em >= u);
  if (u < 0 || i < 0) return 0;
  const [a, b] = [FOLEGO[Math.max(0, i - 1)]!, FOLEGO[i]!];
  return lerpar(a[1], b[1], prender((u - a[0]) / (b[0] - a[0] || 1)));
};

/** A lua atrás do monte, o monte, e o pico onde o outro lobo responde. */
interface Cena { largura: number; altura: number; horizonte: number; lua: ReturnType<typeof luaNaTela>; cresce: number; raio: number; pico: Ponto; y: number; longe: Ponto }

/** Hora do lobo: o fogo vira lacre, o dragão se apaga, e alguma coisa uiva. */
export const selar: CriarAto = (r) => {
  prepararGravura();
  prepararCartas();
  void prepararLacre();
  const P = r.preludio, b = r.batida;
  const selo = marcasDe(r, 'selo')[0]!.em, silencio = marcasDe(r, 'silencio')[0]!, uivo = marcasDe(r, 'uivo')[0]!;
  const motivo = marcasDe(r, 'motivo').map((m) => m.em);
  const apaga: number[] = [];
  for (const m of marcasDe(r, 'apaga')) apaga[m.n!] = m.em;
  const [primeira, ultima] = [apaga[22]!, apaga[0]!];
  /** Fração do corpo que ainda arde: o frio desce do olho à cauda, e passa por cada estrela na nota dela. */
  const vivo = (t: number) => {
    if (t <= primeira) return 1;
    for (let n = 22; n > 0; n--) if (t < apaga[n - 1]!) return lerpar(ESTRELA_NO_CORPO[n]!, ESTRELA_NO_CORPO[n - 1]!, (t - apaga[n]!) / (apaga[n - 1]! - apaga[n]!));
    return -0.02;
  };
  /** A lua enorme atrás do monte: quanto cresce e onde fica o centro dela. O monte é o mais alto perto do lugar dela. */
  const cena = (largura: number, altura: number) => {
    if (feita?.largura === largura && feita.altura === altura && feita.horizonte === medidas.horizonte) return feita;
    const lua = luaNaTela(largura, altura, LUA), cresce = largura < altura ? 2.7 : 2.35, raio = lua.raio * cresce;
    const pico = picoEntre({ largura, altura }, Math.max(raio * 0.72, lua.x - raio * 0.55), lua.x + raio * 0.55);
    return (feita = { largura, altura, horizonte: medidas.horizonte, lua, cresce, raio, pico, y: pico.y - raio * 0.62, longe: picoEntre({ largura, altura }, largura * 0.76, largura * 0.95) });
  };
  let feita: Cena | undefined;
  const luaSobe = (t: number) => passo(t, ultima - 1.2, uivo.em - 0.1);
  /** No último fôlego do uivo ela se solta do monte e vai para o lugar de sempre: o título nasce onde ela estava, e não se lê sobre ela. */
  const luaVai = (t: number) => passo(t, uivo.ate! - 0.75, r.titulo + 0.8);
  /** O lobo desce logo atrás, pela mesma razão. */
  const loboVai = (t: number) => passo(t, uivo.ate! - 0.25, r.titulo + 0.25);

  // ---------- o fogo que fecha ----------
  const FECHA = { x: POLO.x, y: POLO.y, ms: 2900 };
  /** A borda da foto que queima, na direção `a`, em px. A mesma conta do céu (`fecha` em src/ceu/sombrasRegidas.ts). */
  const borda = (p: PalcoDoAto, t: number, a: number, s: { x: number; y: number }) => {
    const d = (1 + 0.05 * Math.sin(a * 5 + t * 1.3) + 0.045 * Math.sin(a * 8 - t * 2.1)) * (1 - (passo(t, 0, FECHA.ms / 1000) * 1.4 - 0.2)), c = Math.cos(a), e = Math.sin(a);
    const l = Math.max(0, d) / Math.sqrt(0.45 * Math.max(c * c, e * e) + 0.275);
    s.x = p.largura * (FECHA.x + Math.max(FECHA.x, 1 - FECHA.x) * c * l);
    s.y = p.altura * (FECHA.y + Math.max(FECHA.y, 1 - FECHA.y) * e * l);
  };
  function fogoQueFecha(p: PalcoDoAto, t: number) {
    if (t < 0.05 || t > selo) return;
    const { g } = p, n = p.leve ? 200 : 460, forca = passo(t, 0.05, 0.5) * (1 - passo(t, selo - 0.25, selo));
    const c = { x: FECHA.x * p.largura, y: FECHA.y * p.altura }, alto = Math.min(p.altura * 0.24, p.largura * 0.3);
    const aperta = 1 - passo(t, 0.6, selo - 0.2);
    // O leito de brasa por baixo das línguas.
    const s0 = { x: 0, y: 0 };
    g.globalCompositeOperation = 'lighter';
    for (let i = 0; i < 44; i++) {
      borda(p, t, (i / 44) * VOLTA, s0);
      brilho(g, s0.x, s0.y, alto * 0.95, BRASA, 0.42 * forca);
    }
    g.globalCompositeOperation = 'source-over';
    labaredas(p, t, n, (i, s) => {
      const a = ((i + acaso(i)) / n) * VOLTA;
      // Conforme a moldura aperta, menos línguas: apertadas, elas virariam uma mancha só.
      if (acaso(i + 77) > 0.25 + 0.75 * aperta) return false;
      borda(p, t, a, s);
      if (s.x < -60 || s.x > p.largura + 60 || s.y < -60 || s.y > p.altura + 90) return false;
      // As línguas sobem, como todo fogo, e pendem para dentro: é o centro que as puxa.
      const dx = c.x - s.x, dy = c.y - s.y, l = Math.hypot(dx, dy) || 1, ax = (dx / l) * 0.5, ay = (dy / l) * 0.25 - 0.9, m = Math.hypot(ax, ay) || 1;
      s.ax = ax / m;
      s.ay = ay / m;
      s.h = alto * (0.35 + 0.75 * acaso(i + 13) ** 1.5) * forca * prender(l / (alto * 1.6), 0.3, 1);
      return true;
    }, FOGO, 0.95);
    g.globalCompositeOperation = 'lighter';
    fagulhas(g, t, p.leve ? 50 : 150, (j, s) => {
      const em = 0.1 + (selo - 0.5) * acaso(j + 21);
      borda(p, em, acaso(j + 40) * VOLTA, s);
      return em;
    }, { sobe: p.altura * 0.2, vida: 1.2, cor: [CLARO, BRASA] });
    g.globalCompositeOperation = 'source-over';
  }

  // ---------- o lacre ----------
  function oLacre(p: PalcoDoAto, t: number) {
    const arte = lacre();
    if (!arte || t < 0.8 || t > r.fim) return;
    const { g } = p, o = lugarDoMundo(p);
    const grande = Math.min(p.altura * 0.3, p.largura * 0.42), pequeno = LEMBRANCA.raio * o.k * (p.largura < p.altura ? 1.5 : 1);
    const vai = passo(t, selo + b * 0.75, primeira + 0.3);
    const cx = lerpar(p.largura * POLO.x, o.x + LEMBRANCA.x * o.k, vai), cy = lerpar(p.altura * POLO.y, o.y + LEMBRANCA.y * o.k, vai);
    const raio = grande * (pequeno / grande) ** vai;
    const lado = (raio / RAIO_DA_CERA) * 2;

    if (t < selo) {
      // A cera junta-se no meio do céu, gorda e viva.
      const cresce = passo(t, 0.8, selo - 0.15), treme = 1 + 0.03 * Math.sin(t * 11) * cresce;
      const [w, h] = [lado * 0.86 * cresce * treme, (lado * 0.86 * cresce) / treme];
      g.globalCompositeOperation = 'lighter';
      brilho(g, cx, cy, raio * 2.6 * cresce, BRASA, 0.55 * cresce);
      g.globalCompositeOperation = 'source-over';
      g.save();
      g.translate(cx, cy);
      g.rotate(0.5 * (1 - cresce));
      g.globalAlpha = prender(cresce * 6);
      g.drawImage(arte.poca, -w / 2, -h / 2, w, h);
      g.restore();
      sinete(p, t, cx, cy, raio);
      return;
    }
    const dt = t - selo, bate = 2 ** (-dt / 0.09), esfria = passo(t, selo + 0.15, primeira);
    const cai = passo(t, r.texto + 0.4, r.fim - 1.4);
    const nota = Math.max(...motivo.map((em) => golpe(t, em, 0.05, 0.3)));
    const calorDoGolpe = golpe(t, selo, 0.03, 0.4);
    g.globalCompositeOperation = 'lighter';
    brilho(g, cx, cy, raio * (2.4 + 2.2 * calorDoGolpe), BRASA, 0.85 * calorDoGolpe + 0.3 * (1 - esfria) + 0.28 * nota * (1 - cai));
    g.globalCompositeOperation = 'source-over';
    if (cai <= 0) {
      const l = lado * (1 + 0.1 * bate);
      g.globalAlpha = 1;
      if (esfria < 1) g.drawImage(arte.quente, cx - l / 2, cy - l / 2, l, l);
      g.globalAlpha = esfria;
      if (esfria > 0) g.drawImage(arte.fria, cx - l / 2, cy - l / 2, l, l);
    } else cacos(g, arte.fria, cx, cy, lado, cai, t);
    // Uma luz atravessa o relevo a cada nota do motivo.
    if (nota > 0.02 && cai < 0.3) {
      g.fillStyle = CLARO;
      g.globalAlpha = 0.8 * nota;
      const ultimaNota = motivo.reduce((m, em) => (em <= t ? em : m), 0);
      faiscas(g, cx, cy, raio * 1.25, prender((t - ultimaNota) / 0.7), 12, 0.2);
    }
    if (dt < 1.3) respingos(p, dt, cx, cy, grande);
    if (dt < 0.5) sinete(p, t, cx, cy, grande);
  }
  /** O sinete de bronze: desce de quem olha para o céu, bate, e sobe de volta. */
  function sinete(p: PalcoDoAto, t: number, x: number, y: number, raio: number) {
    const { g } = p, desce = prender((t - (selo - 0.42)) / 0.42), sobe = prender((t - selo - 0.05) / 0.4);
    const alfa = t < selo ? passo(t, selo - 0.42, selo - 0.16) : 1 - passo(sobe, 0.1, 0.9);
    if (alfa <= 0) return;
    const R = raio * 0.72 * (t < selo ? 1 + 2.4 * (1 - desce) ** 2 * (1 - 0.4 * desce) : 1 + 1.7 * sobe * sobe);
    g.globalAlpha = 0.94 * alfa;
    g.fillStyle = '#120b08';
    g.beginPath();
    g.arc(x, y, R, 0, VOLTA);
    g.fill();
    // De longe é só sombra; o bronze aparece quando chega perto.
    g.globalAlpha = 0.94 * alfa * (t < selo ? desce ** 3 : 1);
    g.strokeStyle = '#c98a44';
    for (const [f, l] of [[0.985, 0.03], [0.9, 0.008], [0.62, 0.008], [0.3, 0.014]] as const) {
      g.lineWidth = Math.max(0.8, R * l);
      g.beginPath();
      g.arc(x, y, R * f, 0, VOLTA);
      g.stroke();
    }
    // Serrilha do punho.
    g.lineWidth = Math.max(0.6, R * 0.007);
    for (let i = 0; i < 72; i++) {
      const a = (i / 72) * VOLTA, c = Math.cos(a), s = Math.sin(a), d = i % 3 ? 0.8 : 0.7;
      g.beginPath();
      g.moveTo(x + c * R * 0.88, y + s * R * 0.88);
      g.lineTo(x + c * R * d, y + s * R * d);
      g.stroke();
    }
  }
  /** Gotas que o golpe espirra: saem num raio, esticam, e esfriam no ar. */
  function respingos(p: PalcoDoAto, dt: number, x: number, y: number, raio: number) {
    const { g } = p, n = p.leve ? 16 : 34;
    for (const quente of [true, false]) {
      g.beginPath();
      for (let i = 0; i < n; i++) {
        const vida = 0.5 + 0.7 * acaso(i + 71), u = dt / vida;
        if (u >= 1 || (u < 0.45) !== quente) continue;
        const a = ((i + acaso(i + 5)) / n) * VOLTA, v = raio * (0.5 + 1.1 * acaso(i + 17) ** 2), sai = 1 - (1 - u) ** 2.4;
        const px = x + Math.cos(a) * (raio * 0.9 + v * sai), py = y + Math.sin(a) * (raio * 0.9 + v * sai) + raio * 0.7 * u * u;
        const w = raio * (0.012 + 0.034 * acaso(i + 29) ** 2) * (1 - u ** 3), longo = w * (1 + 5 * (1 - u) ** 2), [c, s] = [Math.cos(a), Math.sin(a)];
        g.moveTo(px - s * w, py + c * w);
        g.quadraticCurveTo(px + c * w * 1.6, py + s * w * 1.6, px + s * w, py - c * w);
        g.quadraticCurveTo(px - c * longo * 0.4, py - s * longo * 0.4, px - c * longo, py - s * longo);
        g.quadraticCurveTo(px - c * longo * 0.4, py - s * longo * 0.4, px - s * w, py + c * w);
      }
      g.globalAlpha = 1;
      g.fillStyle = quente ? FOGO.meio : '#a32a2c';
      g.fill();
    }
  }
  /** O lacre pequeno racha e cai em pedaços. */
  function cacos(g: CanvasRenderingContext2D, arte: HTMLCanvasElement, x: number, y: number, lado: number, cai: number, t: number) {
    const N = 9;
    for (let i = 0; i < N; i++) {
      const u = prender(cai * 1.9 - 0.9 * acaso(i + 3));
      if (u >= 1) continue;
      const canto = (j: number) => ((j + 0.55 * acaso((j % N) + 60)) / N) * VOLTA, [a, z] = [canto(i), canto(i + 1)], m = (a + z) / 2;
      g.save();
      g.translate(x + Math.cos(m) * lado * 0.07 * prender(u * 5) , y + Math.sin(m) * lado * 0.07 * prender(u * 5) + lado * 2.4 * u * u);
      g.rotate((acaso(i + 8) - 0.5) * 1.8 * u * u + 0.004 * Math.sin(t * 9));
      g.beginPath();
      g.moveTo(0, 0);
      g.lineTo(Math.cos(a) * lado * 0.3, Math.sin(a) * lado * 0.3);
      g.lineTo(Math.cos(a + 0.08) * lado * 0.6, Math.sin(a + 0.08) * lado * 0.6);
      g.lineTo(Math.cos(m) * lado * 0.7, Math.sin(m) * lado * 0.7);
      g.lineTo(Math.cos(z + 0.08) * lado * 0.6, Math.sin(z + 0.08) * lado * 0.6);
      g.lineTo(Math.cos(z) * lado * 0.3, Math.sin(z) * lado * 0.3);
      g.clip();
      g.globalAlpha = 1 - u ** 1.5;
      g.drawImage(arte, -lado / 2, -lado / 2, lado, lado);
      g.restore();
    }
  }

  // ---------- as cartas ----------
  /** Quando a carta do lugar `n` se fecha, e quando ela arde. */
  const fecha = (n: number) => -P * (0.88 - 0.5 * (n / 22)), arde = (n: number) => -P * (0.3 - 0.16 * acaso(n + 2));
  function asCartas(p: PalcoDoAto, t: number) {
    if (t >= 0) return;
    const { g } = p, alto = 74 * p.escala * (p.largura < p.altura ? 1.15 : 1);
    for (const n of p.lugares) {
      const nasce = passo(t, -P, -P * 0.95), vira = Math.PI * (1 - passo(t, fecha(n), fecha(n) + 0.42));
      const u = passo(t, arde(n), arde(n) + 0.95), s = p.estrela(n);
      if (u >= 1) continue;
      const giro = 0.1 * Math.sin(n * 2.4) + 0.05 * Math.sin(t * 0.9 + n), pulo = Math.sin(vira) * alto * 0.16;
      const h = alto * (0.7 + 0.3 * nasce) * (1 - 0.9 * u) * (1 + 0.1 * golpe(t, fecha(n) + 0.42, 0.04, 0.12)), y = s.y - pulo;
      if (vira > Math.PI / 2) rosto(g, s.x, y, h, giro, vira, nasce);
      else carta(g, s.x, y, h, giro, vira, nasce);
      if (u > 0) {
        // Arde de dentro: a carta vira brasa enquanto a estrela a engole.
        g.globalCompositeOperation = 'lighter';
        brilho(g, s.x, y, alto * (0.9 + 0.5 * Math.sin(Math.PI * u)), BRASA, 0.9 * Math.sin(Math.PI * u));
        g.globalCompositeOperation = 'source-over';
      }
    }
  }
  /** A frente aberta, em marfim: só uma estrela, que o nome de quem ganhou voto é segredo. */
  function rosto(g: CanvasRenderingContext2D, x: number, y: number, alto: number, giro: number, vira: number, alfa: number) {
    const c = Math.max(0.03, Math.abs(Math.cos(vira))), l = alto * PROPORCAO;
    g.save();
    g.translate(x, y);
    g.rotate(giro);
    g.scale(c, 1);
    g.globalAlpha = alfa;
    g.fillStyle = MARFIM;
    g.beginPath();
    g.roundRect(-l / 2, -alto / 2, l, alto, l * 0.06);
    g.fill();
    g.strokeStyle = SANGUE;
    g.lineWidth = Math.max(0.6, l * 0.025);
    g.strokeRect(-l * 0.41, -alto * 0.44, l * 0.82, alto * 0.88);
    rosa(g, 0, 0, l * 0.36, '#c98a34', SANGUE, alfa);
    g.restore();
  }

  // ---------- o dragão ----------
  function oDragao(p: PalcoDoAto, t: number) {
    const { g } = p, resta = vivo(t), carrega = t < 0 ? 0.25 + 0.75 * passo(t, -P * 0.9, -0.5) : 1;
    if (t < silencio.em) {
      // A gravura em brasa até onde ainda há calor; o resto já é cinza.
      const respira = 0.9 + 0.1 * Math.sin((t / b) * Math.PI);
      if (resta > 0) {
        g.globalCompositeOperation = 'lighter';
        corpoDoDragao(p, BRASA, (t < 0 ? 0.5 : 0.8) * carrega * respira, t < primeira ? [] : fachosDoCorpo(0, resta), t < primeira ? 1 : 0);
        g.globalCompositeOperation = 'source-over';
      }
      if (t > primeira) corpoDoDragao(p, CINZA, 0.42 * (1 - passo(t, ultima - 0.6, silencio.em)), fachosDoCorpo(Math.max(0, resta), 1, (s) => 1 - 0.75 * passo(s - resta, 0.1, 0.6)));
    }
    // As linhas: brasa que esfria por onde a escuridão passou.
    const fim = passo(t, r.titulo, r.titulo + 2.6);
    g.lineCap = 'round';
    linhasDoDragao(p, () => 1, (a, z, i) => {
      const morta = prender((t - (apaga[i] ?? 0) + 0.08) / 0.5), forca = t < 0 ? 0.35 + 0.45 * carrega : 0.85;
      if (morta < 1) {
        g.strokeStyle = BRASA;
        for (const [l, alfa] of [[7, 0.16], [1.8, 0.9]] as const) {
          g.lineWidth = l * prender(p.escala / 0.8, 0.6, 1);
          g.globalAlpha = alfa * forca * (1 - morta);
          g.beginPath();
          g.moveTo(a.x, a.y);
          g.lineTo(z.x, z.y);
          g.stroke();
        }
      }
      const cinza = morta * 0.34 * (1 - passo(t, silencio.em - 0.4, silencio.em));
      if (cinza <= 0) return;
      g.strokeStyle = CINZA;
      g.globalAlpha = cinza;
      pontilhado(g, a, z, CINZAS);
    });
    const chega = passo(t, r.fim - 3.5, r.fim - 0.5);
    mapaApagado(p, chega, fim * 0.8);
    for (const n of p.lugares) {
      const q = p.estrela(n), raio = raioNoMapa(n, p.escala), idade = t - apaga[n]!;
      if (idade < 0) {
        const viva = t < 0 ? passo(t, arde(n) + 0.5, arde(n) + 1) : 1;
        g.globalCompositeOperation = 'lighter';
        brilho(g, q.x, q.y, raio * 3.2, BRASA, 0.7 * viva * carrega);
        g.globalCompositeOperation = 'source-over';
        rosa(g, q.x, q.y, raio * 1.2, CLARO, BRASA, viva);
        continue;
      }
      // O último clarão da brasa, e depois metal frio.
      const ultimo = golpe(t, apaga[n]!, 0.03, 0.09), nota = Math.max(...motivo.map((em, k) => golpe(t, em + Math.abs(n - (4 + k * 4)) * 0.03, 0.05, 0.32)));
      const cor = prender(idade / 0.45), presa = 0.5 * (1 - passo(t, silencio.em - 0.3, silencio.em + 0.1)) + 0.09;
      g.globalCompositeOperation = 'lighter';
      brilho(g, q.x, q.y, raio * (3 + 3 * ultimo), BRASA, 0.95 * ultimo + 0.5 * (1 - cor));
      brilho(g, q.x, q.y, raio * 3.4, PRATA, 0.42 * nota * fim);
      g.globalCompositeOperation = 'source-over';
      if (cor < 1) rosa(g, q.x, q.y, raio * (1.2 + 0.5 * ultimo), CLARO, BRASA, 1 - cor);
      if (fim < 1) rosa(g, q.x, q.y, raio * 0.92, CINZA, BREU, cor * presa * (1 - fim));
      rosa(g, q.x, q.y, raio * (1 + 0.3 * nota) * lerpar(1, APAGADA_MENOR, chega), PRATA, CINZA, fim * (1 - chega));
      fumo(p, q.x, q.y, raio, idade, n);
    }
  }
  /** Um fio de fumaça por estrela apagada. */
  function fumo(p: PalcoDoAto, x: number, y: number, raio: number, idade: number, n: number) {
    const u = idade / 1.9;
    if (u <= 0.02 || u >= 1) return;
    const { g } = p, longo = raio * 7 * (1 - (1 - u) ** 2), pontos = [];
    for (let j = 0; j <= 12; j++) {
      const v = j / 12, h = longo * (0.25 * u + v * (1 - 0.25 * u));
      pontos.push({ x: x + Math.sin(v * 5 + n * 1.7 - idade * 2.6) * raio * 0.75 * v * (0.4 + u), y: y - raio * 0.5 - h });
    }
    g.fillStyle = CINZA;
    g.globalAlpha = 0.6 * (1 - u) ** 1.3;
    risco(g, pontos, raio * (0.32 + 0.5 * u), (v) => Math.sin(Math.PI * v ** 0.7));
  }

  // ---------- o lobo ----------
  /** O escuro que engole o céu quando o dragão se apaga, com um furo onde está a lua; e a luz que ela ganha com o uivo. */
  function oBreu(p: PalcoDoAto, t: number) {
    const fundo = passo(t, primeira + 0.6, silencio.em) * (1 - passo(t, uivo.ate! - 0.6, r.titulo + 1));
    if (fundo <= 0) return;
    const { g } = p, { lua, cresce, raio, y } = cena(p.largura, p.altura), cy = lerpar(y + 0.42 * p.altura * (1 - luaSobe(t)), lua.y, luaVai(t)), R = lerpar(raio, raio / cresce, luaVai(t));
    const d = g.createRadialGradient(lua.x, cy, R * 0.98, lua.x, cy, R * 2.6);
    d.addColorStop(0, 'rgb(2 6 5 / 0)');
    d.addColorStop(0.35, 'rgb(2 6 5 / 0.6)');
    d.addColorStop(1, BREU);
    g.globalAlpha = 0.86 * fundo;
    g.fillStyle = d;
    g.fillRect(0, 0, p.largura, p.altura);
    // A terra inteira vira silhueta.
    g.globalAlpha = 0.85 * fundo;
    cobrirATerra(g, p, BREU);
    // A face escura da lua clareia: é contra ela que o lobo se recorta.
    const cheia = luaSobe(t) * (0.2 + 0.5 * passo(t, uivo.em - 0.3, uivo.em + 1.1)) * (1 - luaVai(t));
    if (cheia > 0.003) atrasDaSerra(p, { x: lua.x, y: cy, raio: R }, (c) => {
      c.globalAlpha = cheia;
      c.fillStyle = PRATA;
      c.beginPath();
      c.arc(lua.x, cy, R * 0.985, 0, VOLTA);
      c.fill();
    });
  }
  function oLobo(p: PalcoDoAto, t: number) {
    if (t < silencio.em - 0.4 || t > r.titulo + 0.5) return;
    const { g } = p, { raio, pico, longe } = cena(p.largura, p.altura);
    const some = 1 - passo(t, uivo.ate!, r.titulo + 0.5);
    // O contorno frio da serra, para o preto ter forma.
    const lume = luaSobe(t) * some;
    for (const [meia, alfa] of [[0.9, 0.26], [1.8, 0.13], [3.4, 0.07]] as const) {
      g.globalAlpha = alfa * lume;
      riscarACrista(g, p, PRATA, 1, pico.x - raio * meia, pico.x + raio * meia);
    }
    const escala = raio / 118, dt = t - uivo.em, dura = uivo.ate! - uivo.em;
    const sobe = passo(dt, -0.35, 0.5) * (1 - passo(dt, dura * 0.94, dura + 0.6)), abre = passo(dt, 0, 0.2) * (1 - passo(dt, dura * 0.86, dura));
    // Ele entra andando de trás do monte, no silêncio.
    const chega = passo(t, silencio.em - 0.4, silencio.em + 0.55) * (1 - loboVai(t)), x = pico.x - 4 * escala, pes = pico.y + 1 * escala + (1 - chega) * 90 * escala;
    const respira = 0.012 * Math.sin(t * 2.2);
    // A pedra em que ele pisa: a crista ali é fina demais para quatro patas.
    g.save();
    g.translate(x, pico.y);
    g.scale(escala, escala);
    g.globalAlpha = passo(t, silencio.em - 0.4, silencio.em) * some;
    g.fillStyle = BREU;
    g.fill(PEDRA);
    g.restore();
    const ergue = 0.1 + 0.9 * sobe + respira;
    // Só o que passa da crista aparece: ele sobe e desce por trás dela.
    if (chega < 1) atrasDaSerra(p, { x, y: pes - 50 * escala, raio: 80 * escala }, (c) => lobo(c, x, pes, escala, ergue, abre, BREU));
    else lobo(g, x, pes, escala, ergue, abre, BREU);
    if (dt > 0) {
      const boca = bocaDoLobo(sobe);
      // Os anéis seguem de onde a voz saiu, não de onde a boca está agora.
      const m = bocaDoLobo(1);
      aneis(p, dt, dura, x + m.x * escala, pes + m.y * escala, m.giro, p.altura * (p.largura < p.altura ? 0.3 : 0.52), 0.85);
      // O bafo na noite fria.
      for (let i = 0; i < (p.leve ? 5 : 10); i++) {
        const em = (i / 10) * dura * 0.85, u = (dt - em) / 1.5;
        if (u <= 0 || u >= 1) continue;
        const a = m.giro + (acaso(i + 3) - 0.5) * 0.6, d = raio * 0.55 * (1 - (1 - u) ** 2);
        brilho(g, x + boca.x * escala + Math.cos(a) * d + raio * 0.12 * u, pes + boca.y * escala + Math.sin(a) * d, raio * (0.06 + 0.24 * u), PRATA, 0.2 * folego(em / dura) * (1 - u) ** 1.5 * Math.min(1, u * 8));
      }
    }
    // O outro, de longe, responde.
    const responde = uivo.em + b * 1.5, e = escala * 0.3;
    if (t > responde - 0.7) {
      const vem = passo(t, responde - 0.7, responde) * some, s = passo(t, responde - 0.2, responde + 0.3);
      atrasDaSerra(p, { x: longe.x, y: longe.y, raio: raio * 0.6 }, (c) => brilho(c, longe.x, longe.y, raio * 0.6, PRATA, 0.34 * vem));
      lobo(g, longe.x, longe.y + 1, -e, s, 1, BREU, vem);
      const m = bocaDoLobo(1);
      if (t > responde) aneis(p, t - responde, uivo.ate! - responde, longe.x - m.x * e, longe.y + m.y * e, Math.PI - m.giro, p.altura * 0.17, 0.6);
    }
  }
  const ARCOS = 22;
  /** Os anéis do uivo: finos atrás, cheios para onde a voz vai, e tortos quando ela treme. */
  function aneis(p: PalcoDoAto, dt: number, dura: number, x: number, y: number, giro: number, longe: number, alfa: number) {
    const { g } = p, cada = p.leve ? 0.3 : 0.2;
    g.strokeStyle = PRATA;
    g.lineCap = 'butt';
    for (let em = 0; em < Math.min(dt, dura * 0.95); em += cada) {
      const u = (dt - em) / 2.3, f = folego(em / dura);
      if (u >= 1) continue;
      const R = longe * (0.04 + 0.96 * u ** 0.8), c = Math.cos(giro), s = Math.sin(giro), cx = x + c * R * 0.5, cy = y + s * R * 0.5, w = (1.2 + 3.4 * f) * (1 - u) + 0.5;
      g.globalAlpha = alfa * f * (1 - u) ** 1.6 * Math.min(1, u * 14);
      if (g.globalAlpha < 0.004) continue;
      // Em arcos, cada um da sua largura: a lua crescente num recorte só obriga a placa integrada a recortá-la no processador.
      for (let i = 0; i < ARCOS; i++) {
        const de = -Math.PI + (i / ARCOS) * VOLTA, meio = de + Math.PI / ARCOS, grosso = w * 0.5 * (1 + Math.cos(meio));
        if (grosso < 0.06) continue;
        g.lineWidth = grosso;
        g.beginPath();
        g.arc(cx, cy, Math.max(0.1, R - grosso / 2), giro + de, giro + de + VOLTA / ARCOS);
        g.stroke();
      }
    }
  }

  return {
    virar: { modo: 'fecha', ...FECHA },

    reger(t) {
      if (t < 0) {
        const k = passo(t, -P, -0.55);
        return { sombra: 0.8 * passo(t, -P, -P * 0.2), rastro: 0.95 * k ** 1.4, volta: -1.1 * k * k, astrolabio: 0.42 * passo(t, -P, -P * 0.5) * (1 - passo(t, -1.6, -0.3)), anel: -0.6 * k, clarao: 0 };
      }
      const { lua, cresce, y } = cena(telaDoAto().largura, telaDoAto().altura), [sobe, vai] = [luaSobe(t), luaVai(t)];
      const baixo = (y - lua.y) / telaDoAto().altura, ondas = [];
      if (t >= selo && t < selo + 2.6) ondas.push({ x: POLO.x, y: POLO.y, raio: 0.2 + 0.85 * (t - selo) ** 0.8, forca: 2 ** (-(t - selo) / 0.55) });
      if (t >= selo + 0.16 && t < selo + 2.4) ondas.push({ x: POLO.x, y: POLO.y, raio: 0.14 + 0.62 * (t - selo - 0.16) ** 0.8, forca: 0.5 * 2 ** (-(t - selo) / 0.45) });
      return {
        sombra: 1 - passo(t, uivo.ate! - 0.2, r.texto),
        desce: lerpar(lerpar(baixo + 0.42, baixo, sobe), 0, vai),
        tamanho: lerpar(cresce, 1, vai),
        clarao: 0.3 * golpe(t, selo, 0.03, 0.14),
        luzEm: POLO,
        ondas,
      };
    },

    desenhar: ensaiar([0.9, selo + 0.1, primeira + 0.6, uivo.em + 1], (t, p) => {
      const { g } = p;
      // O golpe sacode o céu inteiro, e só ele.
      const tranco = golpe(t, selo, 0.01, 0.1) * p.altura * 0.011;
      if (tranco > 0.2) g.translate(Math.sin(t * 71) * tranco, Math.cos(t * 83) * tranco);
      oBreu(p, t);
      oDragao(p, t);
      if (t < 0) {
        g.globalCompositeOperation = 'lighter';
        const n = p.leve ? 110 : 340, o = lugarDoMundo(p);
        // Brasas sobem das estrelas, cada vez mais, e prendem a respiração antes do zero.
        fagulhas(g, t, n, (j, s) => {
          const casa = Math.floor(acaso(j + 90) * 23), q = p.estrela(casa);
          s.x = q.x + (acaso(j + 91) - 0.5) * 30 * o.k;
          s.y = q.y;
          return p.lugares.has(casa) ? -P + (P - 0.6) * ((j + 1) / n) ** 0.55 : Infinity;
        }, { sobe: 190 * o.k + 40, vida: 2, cor: [CLARO, BRASA], fino: 2 });
        g.globalCompositeOperation = 'source-over';
      }
      asCartas(p, t);
      fogoQueFecha(p, t);
      oLacre(p, t);
      if (t > primeira && t < uivo.em) {
        // Cinza que cai, devagar, de onde o corpo esteve.
        const n = p.leve ? 40 : 120;
        fagulhas(g, t, n, (j, s) => {
          const casa = Math.floor(acaso(j + 50) * 23), q = p.estrela(casa);
          s.x = q.x + (acaso(j + 51) - 0.5) * 90 * p.escala;
          s.y = q.y + 10 * p.escala;
          return apaga[casa]! + acaso(j + 52) * 0.5;
        }, { sobe: -70 * p.escala - 16, vida: 2.6, cor: [OURO, CINZA], alfa: 0.75, fino: 1.6 });
      }
      oLobo(p, t);
    }),
  };
};
