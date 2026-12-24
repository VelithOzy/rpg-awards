/**
 * Desenha a moldura, o verso, o lacre e o fundo de reserva do baralho.
 * Rode com `node src/carta/arte/gerar.mjs` depois de mexer no desenho.
 * Arquivos *-tinta e *-metal são máscaras: a cor vem do CSS, nas tintas de cada arcano.
 */
import { writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import sharp from 'sharp';

const AQUI = dirname(fileURLToPath(import.meta.url));
const f = (n) => String(Math.round(n * 10) / 10);
const P = (x, y) => `${f(x)} ${f(y)}`;
const { sin, cos, PI, hypot, max, min, abs, sqrt } = Math;
const rad = (g) => (g * PI) / 180;
const polar = (cx, cy, r, g) => [cx + r * cos(rad(g)), cy + r * sin(rad(g))];
const svg = (w, h, miolo, extra = '') =>
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" ${extra}>${miolo}</svg>`;
const salvar = (nome, s) => writeFileSync(join(AQUI, nome), s);
/** As máscaras da frente saem já desenhadas: traçar a filigrana de novo em cada carta e a cada passo da luz custava mais que o resto da mesa. */
const mascara = (nome, h, miolo, largura = 832) =>
  sharp(Buffer.from(svg(700, h, miolo, `width="${largura}" height="${Math.round((largura * h) / 700)}"`))).webp({ lossless: true, effort: 6 }).toFile(join(AQUI, nome));
const linha = (d, e = 2, o = '') => `<path d="${d}" fill="none" stroke="#000" stroke-width="${e}" ${o}/>`;
const cheio = (d, o = '') => `<path d="${d}" ${o}/>`;
const poli = (pts) => `M${pts.map((p) => P(...p)).join('L')}Z`;

/** Sorteio com semente: o desenho sai igual toda vez. */
function sorteio(s) {
  return () => {
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Hachura de gravura dentro de um polígono convexo. */
function hachura(pts, angulo, passo) {
  const [c, s] = [cos(rad(angulo)), sin(rad(angulo))];
  const rot = pts.map(([x, y]) => [x * c + y * s, -x * s + y * c]);
  const ys = rot.map((p) => p[1]);
  let d = '';
  for (let y = min(...ys) + passo / 2; y < max(...ys); y += passo) {
    const xs = [];
    rot.forEach((a, i) => {
      const b = rot[(i + 1) % rot.length];
      if (a[1] <= y !== b[1] <= y) xs.push(a[0] + ((y - a[1]) / (b[1] - a[1])) * (b[0] - a[0]));
    });
    if (xs.length < 2) continue;
    const [x1, x2] = [min(...xs), max(...xs)];
    if (x2 - x1 < 2) continue;
    d += `M${P(x1 * c - y * s, x1 * s + y * c)}L${P(x2 * c - y * s, x2 * s + y * c)}`;
  }
  return d;
}

function estrela(cx, cy, r, pontas = 4, dentro = 0.24, giro = -90) {
  const pts = [];
  for (let i = 0; i < pontas * 2; i++) pts.push(polar(cx, cy, i % 2 ? r * dentro : r, giro + (i * 180) / pontas));
  return poli(pts);
}

/** Parte acesa da lua. `f0` 0 nova, 1 cheia; `lado` 1 acende à direita. */
function lua(cx, cy, r, f0, lado) {
  const rx = abs(1 - 2 * f0) * r;
  const varre = (f0 > 0.5) === (lado > 0) ? 1 : 0;
  return `M${P(cx, cy - r)}A${f(r)} ${f(r)} 0 0 ${lado > 0 ? 1 : 0} ${P(cx, cy + r)}A${f(rx)} ${f(r)} 0 0 ${varre} ${P(cx, cy - r)}Z`;
}

/** Retângulo com cantos em concha, a mesma forma dos botões do site. */
function concha(x, y, w, h, r) {
  return `M${P(x + r, y)}H${f(x + w - r)}A${r} ${r} 0 0 0 ${P(x + w, y + r)}V${f(y + h - r)}A${r} ${r} 0 0 0 ${P(x + w - r, y + h)}H${f(x + r)}A${r} ${r} 0 0 0 ${P(x, y + h - r)}V${f(y + r)}A${r} ${r} 0 0 0 ${P(x + r, y)}Z`;
}

// ---------------------------------------------------------------- trilho graduado
const R = 46;
function trilho() {
  const [a, b] = [17, 39];
  let d = '';
  const marcas = (de, ate, faz) => {
    const n = Math.round((ate - de) / 9);
    for (let i = 1; i < n; i++) faz(de + ((ate - de) * i) / n, i % 10 === 0 ? 1 : i % 5 === 0 ? 0.62 : 0.34);
  };
  const alt = b - a;
  marcas(R + 24, 1200 - R - 24, (y, t) => {
    d += `M${P(b, y)}H${f(b - alt * t)}M${P(700 - b, y)}H${f(700 - b + alt * t)}`;
  });
  marcas(R + 24, 700 - R - 24, (x, t) => {
    d += `M${P(x, b)}V${f(b - alt * t)}M${P(x, 1200 - b)}V${f(1200 - b + alt * t)}`;
  });
  const cantos = [[0, 0], [700, 0], [0, 1200], [700, 1200]]
    .map(([x, y]) => estrela(x + (x ? -24 : 24), y + (y ? -24 : 24), 15, 4, 0.26))
    .join('');
  return (
    linha(concha(a, a, 700 - 2 * a, 1200 - 2 * a, R - 14), 1.8) +
    linha(concha(b, b, 700 - 2 * b, 1200 - 2 * b, R - 10), 3.2) +
    linha(d, 1.5) +
    cheio(cantos)
  );
}
const trilhoTinta = () =>
  `<path fill-rule="evenodd" d="M0 0H700V1200H0Z${concha(39, 39, 622, 1122, R - 10)}"/>`;

// ---------------------------------------------------------------- medalhão d20
/** Dado de vinte faces cortado como joia: doze facetas em volta da face do número. */
function dado(cx, cy, r, ri, passo = 4.2) {
  const fora = Array.from({ length: 6 }, (_, k) => polar(cx, cy, r, -90 + k * 60));
  const dentro = Array.from({ length: 6 }, (_, k) => polar(cx, cy, ri, -60 + k * 60));
  let finas = '';
  let arestas = '';
  for (let k = 0; k < 6; k++) {
    const j = (k + 1) % 6;
    const a = [fora[k], dentro[k], dentro[(k + 5) % 6]];
    const b = [fora[k], fora[j], dentro[k]];
    // Luz de cima à esquerda: facetas de lá ficam limpas, as opostas fecham em traço.
    const sombra = (g) => (1 - cos(rad(g + 125))) / 2;
    const [ga, gb] = [-90 + k * 60, -60 + k * 60];
    if (sombra(ga) > 0.2) finas += hachura(a, ga, passo / (0.35 + sombra(ga)));
    if (sombra(gb) > 0.2) finas += hachura(b, gb, passo / (0.35 + sombra(gb)));
    arestas += `M${P(...fora[k])}L${P(...dentro[k])}M${P(...fora[k])}L${P(...dentro[(k + 5) % 6])}`;
  }
  return { corpo: poli(fora), face: poli(dentro), finas, arestas };
}

// ---------------------------------------------------------------- topo
const MY = 146;
const bordaTopo = (o = 0) => {
  const y = (n) => f(n - o);
  return `M39 ${y(118)}C104 ${y(118)} 158 ${y(112)} 206 ${y(146)}C252 ${y(178)} 272 ${y(268)} 350 ${y(268)}C428 ${y(268)} 448 ${y(178)} 494 ${y(146)}C542 ${y(112)} 596 ${y(118)} 661 ${y(118)}`;
};
function topo() {
  const d = dado(350, MY, 100, 68);
  const fases = [[238, 98, 17, 0.8], [186, 80, 14.5, 0.5], [140, 77, 12, 0.2]];
  let luas = '';
  let aros = '';
  for (const [x, y, r, fase] of fases) {
    for (const lado of [1, -1]) {
      const cx = lado > 0 ? x : 700 - x;
      luas += lua(cx, y, r - 2.6, fase, lado);
      aros += `<circle cx="${cx}" cy="${y}" r="${r}" fill="none" stroke="#000" stroke-width="1.6"/>`;
    }
  }
  const pontos = [[105, 78, 5], [80, 80, 3], [595, 78, 5], [620, 80, 3]].map(([x, y, r]) => estrela(x, y, r * 1.7)).join('');
  // Raios curtos saindo do dado para a borda.
  let raios = '';
  for (let g = 18; g <= 162; g += 6) {
    const dentro = 100 / cos(rad(((g % 60) + 60) % 60 - 30)) * cos(rad(30)) + 7;
    raios += `M${P(...polar(350, MY, dentro, g))}L${P(...polar(350, MY, dentro + (g % 12 === 6 ? 7 : 3.4), g))}`;
  }
  return {
    tinta: cheio(`${bordaTopo()}V0H39Z`),
    metal:
      linha(bordaTopo(), 3.4) + linha(bordaTopo(9), 1.3) +
      cheio(luas) + aros + cheio(pontos) + linha(raios, 1.6) +
      linha(d.finas, 1.25) + linha(d.arestas, 1.8) + linha(d.corpo, 3.6, 'stroke-linejoin="round"') +
      linha(d.face, 2.8, 'stroke-linejoin="round"'),
  };
}

// ---------------------------------------------------------------- olho do dragão, borda da placa do nome
const bordaOlho = (o = 0) => {
  const y = (n) => f(n + o);
  return `M39 ${y(128)}C120 ${y(128)} 176 ${y(122)} 226 ${y(84)}C262 ${y(56)} 288 ${y(6)} 350 ${y(6)}C412 ${y(6)} 438 ${y(56)} 474 ${y(84)}C524 ${y(122)} 580 ${y(128)} 661 ${y(128)}`;
};
function olho() {
  const [cx, cy, w, h] = [350, 98, 72, 30];
  const amendoa = `M${P(cx - w, cy)}C${P(cx - w * 0.45, cy - h * 1.35)} ${P(cx + w * 0.45, cy - h * 1.35)} ${P(cx + w, cy)}C${P(cx + w * 0.45, cy + h * 1.15)} ${P(cx - w * 0.45, cy + h * 1.15)} ${P(cx - w, cy)}Z`;
  const palpebra = `M${P(cx - w * 0.86, cy - 15)}C${P(cx - w * 0.4, cy - h * 1.72)} ${P(cx + w * 0.4, cy - h * 1.72)} ${P(cx + w * 0.86, cy - 15)}`;
  let raios = '';
  for (let g = -156; g <= -24; g += 11) {
    const longo = Math.round((g + 156) / 11) % 2 === 0;
    const ini = 47 + 26 * abs(cos(rad(g))) ** 2;
    raios += `M${P(...polar(cx, cy, ini, g))}L${P(...polar(cx, cy, ini + (longo ? 21 : 11), g))}`;
  }
  let iris = '';
  for (let g = 0; g < 360; g += 15) iris += `M${P(...polar(cx, cy - 1, 11, g))}L${P(...polar(cx, cy - 1, 19.5, g))}`;
  const fenda = `M${P(cx, cy - 20)}Q${P(cx + 8, cy - 1)} ${P(cx, cy + 18)}Q${P(cx - 8, cy - 1)} ${P(cx, cy - 20)}Z`;
  const lados = [1, -1].map((l) => {
    const X = (x) => cx + l * x;
    return (
      cheio(lua(X(122), cy + 12, 11, 0.24, -l)) +
      cheio(estrela(X(164), cy + 30, 9) + estrela(X(212), cy + 44, 6) + estrela(X(268), cy + 50, 9)) +
      linha(`M${P(X(172), cy + 33)}L${P(X(206), cy + 43)}M${P(X(219), cy + 45)}L${P(X(259), cy + 49)}`, 1.3)
    );
  }).join('');
  return {
    tinta: cheio(`${bordaOlho()}V172H39Z`),
    metal:
      linha(bordaOlho(), 3.4) + linha(bordaOlho(9), 1.3) + linha(amendoa, 3) + linha(palpebra, 1.8) + linha(raios, 1.8) +
      `<circle cx="${cx}" cy="${cy - 1}" r="21.5" fill="none" stroke="#000" stroke-width="2.4"/>` + linha(iris, 1.3) + cheio(fenda) + lados,
  };
}

// ---------------------------------------------------------------- versões pequenas: menos traço, mais peso
function pequena() {
  const d = dado(350, 168, 132, 100, 9);
  return {
    tinta: cheio(d.corpo),
    metal: linha(concha(26, 26, 648, 1148, 40), 7) + linha(d.corpo, 9, 'stroke-linejoin="round"') + linha(d.arestas, 5),
  };
}

// ---------------------------------------------------------------- verso
function catmull(pts, n) {
  const out = [];
  const g = (i) => pts[max(0, min(pts.length - 1, i))];
  for (let i = 0; i < pts.length - 1; i++) {
    const [a, b, c, d] = [g(i - 1), g(i), g(i + 1), g(i + 2)];
    for (let k = 0; k < n; k++) {
      const t = k / n;
      out.push([0, 1].map((e) => 0.5 * (2 * b[e] + (c[e] - a[e]) * t + (2 * a[e] - 5 * b[e] + 4 * c[e] - d[e]) * t * t + (3 * b[e] - a[e] - 3 * c[e] + d[e]) * t ** 3)));
    }
  }
  out.push(pts.at(-1));
  return out;
}
/** Reamostra em passos iguais e devolve ponto, normal e t (0 a 1). */
function andar(pts, passo) {
  const acc = [0];
  for (let i = 1; i < pts.length; i++) acc.push(acc[i - 1] + hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
  const total = acc.at(-1);
  const n = Math.round(total / passo);
  const out = [];
  let j = 1;
  for (let i = 0; i <= n; i++) {
    const s = (total * i) / n;
    while (j < pts.length - 1 && acc[j] < s) j++;
    const t = (s - acc[j - 1]) / (acc[j] - acc[j - 1] || 1);
    const [a, b] = [pts[j - 1], pts[j]];
    const [dx, dy] = [b[0] - a[0], b[1] - a[1]];
    const m = hypot(dx, dy) || 1;
    out.push({ x: a[0] + dx * t, y: a[1] + dy * t, nx: -dy / m, ny: dx / m, tx: dx / m, ty: dy / m, t: i / n });
  }
  return out;
}

function serpe() {
  // Cauda embaixo à direita, meia volta pela direita do eclipse, corpo em S até o alto.
  const eixo = catmull(
    [[196, 742], [262, 800], [360, 822], [462, 790], [536, 706], [562, 600], [540, 494], [470, 418], [372, 392], [262, 376], [176, 322], [150, 238], [202, 158], [292, 128], [364, 150], [398, 204]],
    16,
  );
  const pontos = andar(eixo, 4);
  const larg = (t) => 3 + 31 * sin(min(1, t * 1.55) * PI * 0.5) ** 1.15 - 11 * max(0, (t - 0.72) / 0.28) ** 1.4;
  const lado = (p, k) => [p.x + p.nx * larg(p.t) * k, p.y + p.ny * larg(p.t) * k];
  const corpo = poli([...pontos.map((p) => lado(p, 1)), ...pontos.map((p) => lado(p, -1)).reverse()]);
  // Dorso é o lado de fora da curva principal.
  const D = -1;
  let espinhos = '';
  for (const p of andar(eixo, 19)) {
    if (p.t < 0.06 || p.t > 0.955) continue;
    const h = 5 + larg(p.t) * 0.52;
    const b = lado(p, D * 0.94);
    espinhos += poli([[b[0] + p.tx * 8, b[1] + p.ty * 8], [b[0] + p.nx * D * h - p.tx * 9, b[1] + p.ny * D * h - p.ty * 9], [b[0] - p.tx * 8, b[1] - p.ty * 8]]);
  }
  let escamas = '';
  let ventre = '';
  andar(eixo, 11.5).forEach((p, i) => {
    if (p.t < 0.05 || p.t > 0.975) return;
    const w = larg(p.t);
    const filas = w > 26 ? 4 : w > 18 ? 3 : 2;
    const [k0, k1] = [D * 0.9, -D * 0.28];
    for (let q = 0; q < filas; q++) {
      const desl = i % 2 ? 0.5 : 0;
      const a = k0 + ((k1 - k0) * (q + desl)) / filas;
      const b = k0 + ((k1 - k0) * (q + 1 + desl)) / filas;
      if (abs(b) > 0.93 || (D < 0 ? b > k1 + 0.02 : b < k1 - 0.02)) continue;
      const [A, B] = [lado(p, a), lado(p, b)];
      const m = lado(p, (a + b) / 2);
      escamas += `M${P(...A)}Q${P(m[0] - p.tx * 13, m[1] - p.ty * 13)} ${P(...B)}`;
    }
    const [v0, v1] = [lado(p, -D * 0.36), lado(p, -D * 0.97)];
    ventre += `M${P(...v0)}Q${P((v0[0] + v1[0]) / 2 - p.tx * 5, (v0[1] + v1[1]) / 2 - p.ty * 5)} ${P(...v1)}`;
  });
  const faixa = `M${pontos.filter((p) => p.t > 0.04 && p.t < 0.985).map((p) => P(...lado(p, -D * 0.33))).join('L')}`;
  // Ponta da cauda em folha.
  const c = pontos[0];
  const cauda = `M${P(c.x + 6, c.y + 8)}C${P(c.x - 14, c.y - 2)} ${P(c.x - 26, c.y - 22)} ${P(c.x - 22, c.y - 52)}C${P(c.x + 2, c.y - 38)} ${P(c.x + 18, c.y - 20)} ${P(c.x + 6, c.y + 8)}Z`;
  return { corpo, espinhos, escamas, ventre, faixa, cauda, fim: pontos.at(-1) };
}

/** Cabeça de perfil, olhando para +x; o pescoço entra em (0,0). */
const CABECA = {
  atras: 'M-20 -20C-44 -30 -68 -27 -90 -10C-74 -42 -38 -50 -8 -38ZM-10 8C-34 14 -56 32 -64 60C-50 49 -40 47 -30 51C-27 40 -16 35 0 36ZM34 40C30 54 18 64 2 67C12 57 17 50 17 40Z',
  chifre: 'M-6 -30C-32 -52 -70 -58 -112 -42C-82 -80 -20 -78 18 -40Z',
  mandibula: 'M-30 18L18 14C34 20 52 25 70 27L75 16L81 28C92 29 101 27 109 20C115 34 102 43 84 44C56 47 30 44 8 36C-8 30 -20 25 -30 22Z',
  topo: 'M-30 -21C-20 -34 -2 -42 16 -41L27 -51C33 -42 43 -35 56 -31C74 -26 92 -27 106 -34C120 -39 133 -29 132 -16C131 -7 124 -2 116 -2L109 9L102 -1C90 2 78 1 66 4L60 15L54 6C43 9 33 13 20 16C4 22 -14 24 -30 21Z',
  lingua: 'M34 20C60 25 84 14 104 13C116 12 124 20 138 14M112 13C122 10 128 6 138 2',
  olho: 'M22 -20C31 -32 47 -32 58 -20C47 -14 32 -13 22 -20Z',
  traços: 'M12 -30C28 -38 46 -34 62 -24M112 -20C116 -25 122 -24 124 -18M104 -26C94 -21 80 -20 68 -22M-24 -8C-16 -4 -6 -3 2 -8M-20 8C-12 12 0 11 8 5M0 -16C8 -10 18 -8 28 -8M66 -10C80 -6 96 -7 110 -10M-90 -10C-66 -26 -42 -30 -22 -26M-58 50C-46 34 -30 24 -12 20M-34 48C-28 36 -18 28 -6 26M-104 -46C-74 -62 -36 -60 0 -38M14 28C34 36 60 38 84 35',
};

function verso() {
  const COR = { campo: '#84203b', fundo: '#2a0c29', creme: '#f4d2ae', sombra: '#5d1331' };
  const s = serpe();
  const [cx, cy] = [350, 600];
  const e = (d, a) => `<path d="${d}" ${a}/>`;
  const cab = s.fim;
  const ang = 58;
  const dragao = `<g stroke="${COR.fundo}" stroke-linejoin="round">
    ${e(s.espinhos, `fill="${COR.creme}" stroke-width="2.200"`)}
    ${e(s.cauda, `fill="${COR.creme}" stroke-width="2.200"`)}
    ${e(s.corpo, `fill="${COR.creme}" stroke-width="3.200"`)}
    ${e(s.escamas, 'fill="none" stroke-width="1.700"')}
    ${e(s.ventre, 'fill="none" stroke-width="1.500"')}
    ${e(s.faixa, 'fill="none" stroke-width="1.500"')}
    <g transform="translate(${f(cab.x - 6)} ${f(cab.y - 8)}) rotate(${ang}) scale(1.04)">
      ${e(CABECA.atras, `fill="${COR.creme}" stroke-width="2.400"`)}
      ${e(CABECA.lingua, `fill="none" stroke-width="7" stroke-linecap="round"`)}${e(CABECA.lingua, `fill="none" stroke="#f0a63c" stroke-width="3" stroke-linecap="round"`)}
      ${e(CABECA.mandibula, `fill="${COR.creme}" stroke-width="2.800"`)}
      ${e(CABECA.topo, `fill="${COR.creme}" stroke-width="3"`)}
      ${e(CABECA.chifre, `fill="${COR.creme}" stroke-width="2.800"`)}
      ${e(CABECA.traços, 'fill="none" stroke-width="1.700" stroke-linecap="round"')}
      ${e(CABECA.olho, `fill="${COR.fundo}" stroke-width="1"`)}<ellipse cx="42" cy="-21" rx="3" ry="6.500" fill="#f0a63c"/>
    </g></g>`;
  // Campo: raios finos do eclipse até a borda, como fundo de gravura.
  let raiosCampo = '';
  for (let g = 0; g < 360; g += 2.5) {
    const longe = 720;
    raiosCampo += `M${P(...polar(cx, cy, 176 + (Math.round(g / 2.5) % 2) * 22, g))}L${P(...polar(cx, cy, longe, g))}`;
  }
  // Onze estrelas por metade: vinte e duas, uma para cada arcano.
  const meia = [[92, 118], [86, 214], [92, 438], [146, 470], [486, 88], [570, 132], [606, 222], [566, 318], [522, 392], [622, 420], [220, 84]];
  const estrelas = [...meia, ...meia.map(([x, y]) => [700 - x, 1200 - y])];
  const ligas = (m) => [[1, 0], [0, 10], [4, 5], [5, 6], [6, 7], [7, 8], [2, 3], [7, 9]].map(([a, b]) => `M${P(...m[a])}L${P(...m[b])}`).join('');
  const giro = (x) => `<g transform="rotate(180 350 600)">${x}</g>`;

  const colorido =
    `<defs><clipPath id="j"><path d="${concha(39, 39, 622, 1122, R - 10)}"/></clipPath></defs>` +
    `<path fill="${COR.fundo}" d="M0 0H700V1200H0Z"/><path fill="${COR.campo}" d="${concha(39, 39, 622, 1122, R - 10)}"/>` +
    `<g clip-path="url(#j)"><path d="${raiosCampo}" stroke="${COR.sombra}" stroke-width="2.600" fill="none"/></g>` +
    `<circle cx="350" cy="600" r="160" fill="${COR.fundo}"/>` +
    dragao + giro(dragao);
  salvar('verso.svg', svg(700, 1200, colorido));

  // Coroa solar: comprimento em soma de senos, simétrica a 180 graus.
  let coroa = '';
  for (let i = 0; i < 180; i++) {
    const g = i * 2;
    const a = rad(g);
    const c = 112 + 17 * abs(cos(3 * a)) ** 3 + 11 * abs(sin(5 * a)) ** 2 + (i % 2 ? 0 : 7);
    coroa += `M${P(...polar(cx, cy, 95, g))}L${P(...polar(cx, cy, c, g))}`;
  }
  let anel = '';
  for (let i = 0; i < 22; i++) anel += estrela(...polar(cx, cy, 151, (i * 360) / 22), 6, 4, 0.3, (i * 360) / 22);
  const metal =
    trilho() +
    linha(coroa, 2) +
    `<g fill="none" stroke="#000"><circle cx="350" cy="600" r="92" stroke-width="3.600"/><circle cx="350" cy="600" r="85" stroke-width="1.200"/></g>` +
    cheio(anel) +
    cheio(estrelas.map(([x, y], i) => estrela(x, y, i % 11 === 5 || i % 11 === 1 ? 15 : 10, 4, 0.24)).join('')) +
    linha(ligas(estrelas.slice(0, 11)) + ligas(estrelas.slice(11)), 1.3) +
    cheio(lua(350, 600, 62, 0.13, 1), 'transform="rotate(-28 350 600)"') + cheio(lua(350, 600, 62, 0.13, -1), 'transform="rotate(-28 350 600)"') +
    cheio(estrela(350, 600, 30, 4, 0.2));
  // O metal que passa por trás dos dragões precisa ser recortado.
  const tapa = `<mask id="m" maskUnits="userSpaceOnUse" x="0" y="0" width="700" height="1200"><path fill="#fff" d="M0 0H700V1200H0Z"/><g fill="#000">${[0, 180].map((g) => `<g transform="rotate(${g} 350 600)"><path stroke="#000" stroke-width="7" d="${s.corpo}${s.espinhos}${s.cauda}"/><g transform="translate(${f(cab.x - 6)} ${f(cab.y - 8)}) rotate(${ang}) scale(1.04)"><path stroke="#000" stroke-width="7" d="${CABECA.atras}${CABECA.chifre}${CABECA.topo}${CABECA.mandibula}"/></g></g>`).join('')}</g></mask>`;
  salvar('verso-metal.svg', svg(700, 1200, `<defs>${tapa}</defs><g mask="url(#m)">${metal}</g>`));
}

// ---------------------------------------------------------------- lacre
function lacre() {
  const sorte = sorteio(77);
  const fases = Array.from({ length: 4 }, () => sorte() * 6.28);
  const borda = (r, amp) => {
    const pts = [];
    for (let g = 0; g < 360; g += 6) {
      const a = rad(g);
      pts.push(polar(100, 100, r + amp * (0.5 * sin(3 * a + fases[0]) + 0.34 * sin(5 * a + fases[1]) + 0.26 * sin(8 * a + fases[2]) + (g > 60 && g < 110 ? 0.7 * sin(((g - 60) / 50) * PI) : 0)), g));
    }
    let d = '';
    pts.forEach((p, i) => {
      const n = pts[(i + 1) % pts.length];
      const m = [(p[0] + n[0]) / 2, (p[1] + n[1]) / 2];
      d += i ? `Q${P(...p)} ${P(...m)}` : `M${P(...m)}`;
    });
    const [p, n] = [pts[0], pts[1]];
    return `${d}Q${P(...p)} ${P((p[0] + n[0]) / 2, (p[1] + n[1]) / 2)}Z`;
  };
  const gotas = `<defs><radialGradient id="a" cx=".36" cy=".28" r=".85"><stop offset="0" stop-color="#e2505a"/><stop offset=".42" stop-color="#b32437"/><stop offset="1" stop-color="#6b0f22"/></radialGradient></defs>
      <path d="${borda(86, 9)}" fill="#3a0613" fill-opacity=".45" transform="translate(3 6)"/><path d="${borda(86, 9)}" fill="url(#a)"/>
      <path d="${borda(80, 8)}" fill="none" stroke="#ff9a94" stroke-opacity=".45" stroke-width="2.500" transform="translate(-1.500 -2)"/>
      <path d="M40 60C50 42 68 31 88 28" fill="none" stroke="#ffd6cc" stroke-opacity=".85" stroke-width="7" stroke-linecap="round"/><path d="M128 158C142 152 152 142 158 130" fill="none" stroke="#ff9a94" stroke-opacity=".35" stroke-width="5" stroke-linecap="round"/>`;
  salvar('cera.svg', svg(200, 200, gotas));
  // Ouro e prata das duas escolhas. O campo fica liso: "1ª" e "2ª" são texto, gravado pelo CSS.
  const metais = {
    primeira: { a: ['#ffe596', '#dd9d2d', '#7a4710'], b: ['#e2a737', '#d99c30', '#f4c765'], fundo: '#3a1f06', fresta: '#6e410d', luz: '#fff3c4' },
    segunda: { a: ['#fbfcff', '#aab7cf', '#505d7a'], b: ['#a3b0c9', '#aebad1', '#dbe3f2'], fundo: '#141b30', fresta: '#48546f', luz: '#ffffff' },
  };
  for (const [nome, { a, b, fundo, fresta, luz }] of Object.entries(metais)) {
    const cores = `<defs><radialGradient id="a" cx=".36" cy=".28" r=".85"><stop offset="0" stop-color="${a[0]}"/><stop offset=".42" stop-color="${a[1]}"/><stop offset="1" stop-color="${a[2]}"/></radialGradient>
      <radialGradient id="b" cx=".64" cy=".76" r=".85"><stop offset="0" stop-color="${b[2]}"/><stop offset=".6" stop-color="${b[1]}"/><stop offset="1" stop-color="${b[0]}"/></radialGradient></defs>`;
    const massa = `<path d="${borda(86, 9)}" fill="${fundo}" fill-opacity=".45" transform="translate(3 6)"/><path d="${borda(86, 9)}" fill="url(#a)"/>
      <path d="${borda(80, 8)}" fill="none" stroke="${luz}" stroke-opacity=".6" stroke-width="2.500" transform="translate(-1.500 -2)"/>`;
    const reflexo = `<path d="M38 58C48 40 66 29 86 26" fill="none" stroke="#fff" stroke-opacity=".85" stroke-width="6" stroke-linecap="round"/>`;
    salvar(`cera-${nome}.svg`, svg(200, 200, cores + massa + reflexo));
    const perolas = Array.from({ length: 24 }, (_, k) => polar(100, 100, 55, k * 15)).map(([x, y]) => `<circle cx="${f(x)}" cy="${f(y)}" r="1.900"/>`).join('');
    salvar(`lacre-${nome}.svg`, svg(200, 200,
      `${cores}${massa}<circle cx="100" cy="100" r="64" fill="${fresta}"/><circle cx="101.500" cy="102.500" r="63" fill="${luz}" fill-opacity=".6"/>
      <circle cx="100" cy="100" r="62" fill="url(#b)"/><g fill="${fresta}" fill-opacity=".75">${perolas}</g>${reflexo}`));
  }
  const d = dado(100, 100, 45, 27);
  // Face do d20: triângulo central, como o dado de verdade.
  const tri = [polar(100, 100, 24, -90), polar(100, 100, 24, 30), polar(100, 100, 24, 150)];
  const fora = Array.from({ length: 6 }, (_, k) => polar(100, 100, 45, -90 + k * 60));
  const L = (a, b) => `M${P(...a)}L${P(...b)}`;
  const arestas = poli(tri) + L(tri[0], fora[0]) + L(tri[0], fora[1]) + L(tri[0], fora[5]) + L(tri[1], fora[1]) + L(tri[1], fora[2]) + L(tri[1], fora[3]) + L(tri[2], fora[3]) + L(tri[2], fora[4]) + L(tri[2], fora[5]);
  const fenda = 'M100 87Q105.500 100 100 113Q94.500 100 100 87Z';
  const relevo = (cor, dx, dy, op) =>
    `<g transform="translate(${dx} ${dy})" fill="none" stroke="${cor}" stroke-opacity="${op}" stroke-linejoin="round"><path stroke-width="3.400" d="${d.corpo}"/><path stroke-width="2.400" d="${arestas}"/></g>`;
  salvar(
    'lacre.svg',
    svg(200, 200,
      `<defs><radialGradient id="a" cx=".36" cy=".28" r=".85"><stop offset="0" stop-color="#e2505a"/><stop offset=".42" stop-color="#b32437"/><stop offset="1" stop-color="#6b0f22"/></radialGradient>
      <radialGradient id="b" cx=".64" cy=".74" r=".8"><stop offset="0" stop-color="#c93347"/><stop offset=".6" stop-color="#a01c30"/><stop offset="1" stop-color="#7a1226"/></radialGradient></defs>
      <path d="${borda(86, 9)}" fill="#3a0613" fill-opacity=".45" transform="translate(3 6)"/>
      <path d="${borda(86, 9)}" fill="url(#a)"/>
      <path d="${borda(80, 8)}" fill="none" stroke="#ff9a94" stroke-opacity=".55" stroke-width="2.500" transform="translate(-1.500 -2)"/>
      <circle cx="100" cy="100" r="62" fill="#4b0917"/><circle cx="101.500" cy="102.500" r="61" fill="#ef7a78" fill-opacity=".5"/>
      <circle cx="100" cy="100" r="60" fill="url(#b)"/>
      ${relevo('#4d0816', 1.6, 2.2, 0.85)}${relevo('#ffb0a6', -1, -1.3, 0.75)}${relevo('#d8404f', 0, 0, 1)}
      <path d="${fenda}" fill="#4d0816" fill-opacity=".9"/><path d="${fenda}" fill="none" stroke="#ffb0a6" stroke-opacity=".6" stroke-width="1" transform="translate(-.8 -.8)"/>
      <path d="M38 58C48 40 66 29 86 26" fill="none" stroke="#ffd6cc" stroke-opacity=".8" stroke-width="5" stroke-linecap="round"/>`,
    ),
  );
}

// ---------------------------------------------------------------- fundo de reserva: lua sobre serras, só com linhas de espessura variável
function reserva() {
  const w = 700;
  const h = 1200;
  const n = 78;
  const serra = (x, base, amp, k, fase) => base + amp * (0.6 * sin(x * k + fase) + 0.3 * sin(x * k * 2.7 + fase * 2) + 0.18 * sin(x * k * 6.1 + fase));
  const escuro = (x, y) => {
    const d = hypot(x - 350, y - 430);
    if (y > serra(x, 990, 60, 0.011, 1.2)) return 0.96;
    if (y > serra(x, 850, 70, 0.0125, 4)) return 0.62 + 0.2 * sin(x * 0.05 + y * 0.09);
    if (d < 190) {
      const luz = ((x - 350) * 0.7 + (y - 430) * 0.7) / 190;
      const cratera = [[300, 380, 34], [410, 470, 46], [330, 520, 24], [420, 350, 20]].some(([a, b, r]) => hypot(x - a, y - b) < r) ? 0.16 : 0;
      return max(0.03, 0.06 + 0.42 * max(0, luz) ** 1.5 + cratera);
    }
    const halo = max(0, 1 - (d - 190) / 420);
    return 0.86 - 0.5 * halo ** 1.6 + 0.07 * sin(y * 0.02 + 3 * sin(x * 0.008));
  };
  let d = '';
  for (let i = 0; i < n; i++) {
    const y0 = (i + 0.5) * (h / n);
    const cima = [];
    const baixo = [];
    for (let x = -8; x <= w + 8; x += 18) {
      const y = y0 + 4 * sin(x * 0.012 + i * 0.16);
      const e = (escuro(x, y) * (h / n)) / 2;
      cima.push(`${Math.round(x)} ${f(y - e)}`);
      baixo.push(`${Math.round(x)} ${f(y + e)}`);
    }
    d += `M${cima.join('L')}L${baixo.reverse().join('L')}Z`;
  }
  salvar('reserva.svg', svg(w, h, cheio(d), 'preserveAspectRatio="xMidYMid slice"'));
}

/** Grão do papel: pontos claros e escuros quase transparentes, em ladrilho. */
async function grao() {
  const n = 180;
  const sorte = sorteio(9);
  const buf = Buffer.alloc(n * n * 4);
  for (let i = 0; i < n * n; i++) {
    const v = sorte() + sorte() - 1;
    const c = v > 0 ? 255 : 0;
    buf.set([c, c, c, Math.round(abs(v) ** 1.5 * 38)], i * 4);
  }
  await sharp(buf, { raw: { width: n, height: n, channels: 4 } }).webp({ quality: 40, alphaQuality: 45 }).toFile(join(AQUI, 'grao.webp'));
}

/** Resplendor atrás da vencedora. */
function aura() {
  let d = '';
  for (let i = 0; i < 44; i++) {
    const g = (i * 360) / 44;
    const [r, meia] = i % 4 === 0 ? [498, 1.5] : i % 2 ? [390, 0.7] : [446, 1.1];
    d += `M${P(...polar(500, 500, 180, g - meia))}L${P(...polar(500, 500, r, g))}L${P(...polar(500, 500, 180, g + meia))}Z`;
  }
  salvar('aura.svg', svg(1000, 1000, cheio(d)));
}
/** Sem a graduação, que vira ruído abaixo de 200px. */
const trilhoMedio = () => linha(concha(17, 17, 666, 1166, R - 14), 3.2) + linha(concha(39, 39, 622, 1122, R - 10), 5.5);

const t = topo();
const o = olho();
const p = pequena();
await mascara('trilho-metal.webp', 1200, trilho());
await mascara('trilho-medio.webp', 1200, trilhoMedio());
await mascara('trilho-tinta.webp', 1200, trilhoTinta());
await mascara('topo-tinta.webp', 280, t.tinta);
await mascara('topo-metal.webp', 280, t.metal);
await mascara('olho-tinta.webp', 172, o.tinta);
await mascara('olho-metal.webp', 172, o.metal);
await mascara('pequena-tinta.webp', 1200, p.tinta, 360);
await mascara('pequena-metal.webp', 1200, p.metal, 360);
verso();
aura();
lacre();
reserva();
await grao();
