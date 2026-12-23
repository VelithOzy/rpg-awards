/**
 * O dragão do mapa: Draco, de Johannes Hevelius (1690), separado da prancha.
 * Coordenadas em px da miniatura de 3840 do Commons.
 *
 * A cauda original desce e o conjunto fica alto; o mapa é deitado. Ela nasce atrás de uma
 * volta do corpo, então dá para girá-la em torno dessa volta sem deformar um traço sequer.
 * O conjunto é espelhado para a cabeça ficar à direita, no fim da jornada.
 */
import { join } from 'node:path';
import { mkdir, writeFile } from 'node:fs/promises';
import sharp from 'sharp';
import { garantirOriginal } from './baixar.mjs';

import { refazer } from './refazer.mjs';

export const FONTE_DRAGAO = { arquivo: 'Draco Hevelius - Prodromus astronomiae 1690 (5590223).jpg', largura: 3840 };

const desloca = (dx, dy, pontos) => pontos.map(([x, y]) => [x + dx, y + dy]);

const FRENTE = [
  ...desloca(1180, 380, [
    [698, 70], [760, 66], [800, 62], [835, 52], [885, 26], [950, 21], [1020, 24], [1080, 42], [1100, 64], [1130, 60], [1180, 70], [1212, 84],
    [1270, 95], [1325, 125], [1366, 178], [1386, 240], [1387, 272], [1368, 303], [1350, 313], [1335, 285], [1290, 258], [1276, 280], [1240, 297], [1200, 306],
    [1180, 318], [1215, 334], [1229, 343], [1227, 368], [1203, 399], [1150, 419], [1080, 440], [1000, 455], [964, 474], [940, 492], [930, 507],
    [941, 532], [924, 526], [914, 495], [910, 474], [898, 470], [870, 490], [835, 495], [800, 488], [775, 490], [752, 505], [745, 519], [700, 530],
    [620, 535], [560, 527], [541, 523], [540, 560], [550, 600], [575, 650], [605, 710], [620, 770], [618, 832], [600, 902], [565, 962], [538, 993],
    [565, 1000], [620, 1008], [700, 995], [740, 970], [790, 956], [818, 948], [796, 930], [788, 895], [790, 848], [806, 802], [846, 751], [896, 711], [958, 685], [1020, 678], [1150, 675], [1250, 660],
  ]),
  ...desloca(1900, 900, [
    [580, 133], [660, 110], [740, 80], [800, 62], [870, 59], [950, 65], [1032, 87], [1093, 120], [1144, 176], [1177, 248], [1189, 320], [1180, 392], [1154, 444], [1112, 480], [1090, 486],
    [1040, 497], [990, 498], [922, 486], [876, 464], [841, 413], [823, 362], [823, 318], [841, 281], [876, 251], [905, 240], [900, 233], [850, 237], [802, 255], [742, 285], [682, 315], [622, 335], [590, 338],
    [625, 352], [664, 382], [695, 427], [712, 478], [715, 532], [700, 583], [668, 624], [622, 645], [560, 653], [500, 655], [430, 640], [370, 627], [300, 627], [240, 637], [215, 633], [170, 650], [100, 675], [40, 690], [20, 694],
  ]),
  ...desloca(1180, 380, [
    [740, 1200], [700, 1215], [620, 1218], [540, 1205], [470, 1176], [398, 1135], [347, 1094], [330, 1088], [290, 1090], [248, 1085], [177, 1055], [116, 1004], [65, 933], [37, 862], [30, 800],
    [40, 738], [76, 686], [127, 645], [198, 623], [260, 617], [284, 618], [280, 580], [269, 530], [269, 480], [280, 428], [306, 377], [342, 341], [364, 332],
    [362, 290], [363, 230], [379, 179], [406, 131], [458, 100], [530, 82], [600, 78], [662, 90], [704, 114], [716, 124], [705, 100],
  ]),
];

const CAUDA = desloca(2100, 1400, [
  [715, -10], [713, 60], [717, 112], [733, 172], [765, 243], [806, 304], [841, 344], [866, 374], [896, 404], [920, 443], [930, 490], [920, 527], [897, 566], [848, 605], [787, 641], [741, 681], [710, 733], [695, 785],
  [698, 832], [720, 882], [750, 942], [775, 992], [787, 1042], [787, 1090], [777, 1127], [751, 1166], [697, 1211], [637, 1241], [577, 1276], [527, 1326], [487, 1366], [438, 1400], [389, 1420], [330, 1430], [260, 1420],
  [198, 1395], [149, 1356], [118, 1310], [92, 1270], [84, 1240], [75, 1270], [71, 1302], [86, 1347], [121, 1398], [173, 1439], [239, 1470], [320, 1485], [401, 1480], [472, 1460], [533, 1424], [593, 1379], [653, 1339], [723, 1299],
  [784, 1264], [834, 1213], [870, 1152], [890, 1091], [898, 1030], [893, 969], [875, 908], [850, 858], [830, 813], [826, 790], [840, 753], [873, 719], [922, 694], [973, 669], [1014, 633], [1050, 571], [1065, 500],
  [1060, 438], [1040, 377], [1004, 326], [954, 276], [925, 247], [905, 198], [890, 139], [885, 80], [890, 20], [900, -25], [800, -40],
]);

/** Fios da rede celeste, a borda graduada e a dobra do livro por cima do corpo: [espessura, ...pontos]. */
const FIOS = [
  [13, [1465, 380], [1704, 796], [1778, 904], [1810, 960], [1924, 1167]],
  [13, [1180, 750], [1923, 1175]],
  [13, [1180, 1181], [1500, 1183], [1923, 1185]],
  [13, [1923, 1182], [1835, 1191], [1681, 1211], [1590, 1234], [1504, 1257], [1453, 1277], [1378, 1310], [1344, 1331], [1287, 1368], [1190, 1423]],
  [13, [1912, 1195], [1778, 1275], [1555, 1387], [1380, 1482], [1180, 1600]],
  [13, [1904, 1234], [1864, 1303], [1813, 1394], [1750, 1503], [1704, 1580], [1673, 1640]],
  [13, [1923, 1175], [2002, 1320], [2097, 1499], [2146, 1580]],
  [13, [1923, 1175], [2016, 1230], [2097, 1287], [2200, 1344], [2314, 1404], [2477, 1494], [2559, 1537], [2630, 1577]],
  [13, [1926, 1173], [2086, 1194], [2151, 1206], [2271, 1230], [2369, 1263], [2455, 1301], [2531, 1342], [2602, 1382], [2700, 1440]],
  [13, [1923, 1173], [2005, 1178], [2150, 1181], [2300, 1174], [2500, 1169], [2580, 1168], [3230, 1160]],
  [13, [1926, 1171], [2330, 940]],
  [13, [2372, 380], [2339, 441], [2297, 519], [2252, 600], [2197, 698], [2135, 798], [2102, 859], [2054, 937]],
  [13, [2763, 930], [2708, 1021], [2658, 1099], [2619, 1168], [2580, 1236], [2545, 1301], [2493, 1396], [2442, 1475], [2401, 1548], [2370, 1600]],
  [13, [1190, 1114], [1238, 1197], [1361, 1406], [1410, 1480]],
  [15, [1922, 400], [1922, 920]],
  [15, [1922, 1330], [1922, 1610]],
  [30, [3108, 1360], [3060, 1540], [3018, 1669], [2973, 1752], [2908, 1861]],
  [13, [2780, 1667], [2985, 1778]],
  [13, [3030, 1740], [3220, 1624]],
  [13, [3037, 1803], [3220, 1903]],
  [13, [3030, 1880], [3043, 1906], [3072, 1977], [3098, 2054], [3110, 2100]],
  [13, [2780, 1527], [2828, 1572]],
  [13, [2690, 2370], [2866, 2371], [3005, 2367]],
  [13, [2745, 2571], [2776, 2624], [2821, 2701], [2845, 2742]],
  [13, [2570, 2748], [2583, 2755], [2680, 2803]],
];

/** Estrelas e letras da prancha por cima do corpo: [x, y, raio]. O mapa acende as suas nos mesmos lugares. */
const SINAIS = [
  [1667, 638, 27], [1678, 603, 14], [1746, 711, 27], [1713, 681, 21], [1806, 791, 29], [1784, 818, 16], [1633, 837, 30],
  [1993, 418, 36], [2198, 483, 35], [2160, 631, 33], [1995, 686, 33], [2369, 642, 33],
  [1290, 1207, 26], [1325, 1210, 16], [1516, 1183, 31], [1504, 1140, 14], [1574, 1273, 34], [1620, 1277, 17], [1343, 1350, 30], [1386, 1340, 18],
  [1521, 1397, 30], [1549, 1369, 13], [1465, 1439, 35], [1455, 1393, 16], [1692, 1439, 33], [1734, 1440, 15], [1837, 1423, 33], [1881, 1431, 16],
  [1634, 1531, 33], [1604, 1563, 14], [1967, 1479, 32], [1992, 1525, 32], [2011, 1472, 17], [2024, 1303, 32], [2182, 1187, 36], [2168, 1144, 16],
  [2261, 1173, 26], [2344, 1182, 28], [2390, 1164, 17], [2500, 1070, 35], [2543, 1082, 17], [2415, 1316, 26], [2457, 1297, 21], [2324, 1408, 35], [2283, 1360, 16],
  [2697, 1002, 36], [2750, 1008, 17], [2896, 1153, 36], [2941, 1138, 17], [3071, 1149, 24],
  [3011, 1712, 40], [2982, 1675, 16], [2933, 1722, 22], [3034, 1779, 27], [3063, 1784, 12], [2892, 2237, 35], [2942, 2244, 15], [2922, 2519, 35], [2186, 2650, 30],
];

const VOLTA = { x: 2905, y: 1230 };
/** Aproxima a cauda da volta, para não abrir fresta na emenda. */
const ENCAIXE = 11;
const GIRO_CAUDA = (-75 * Math.PI) / 180;
const CAIXA = { x: 1130, y: 340, l: 2130, a: 2580 };

const noFrente = ([x, y]) => [x, y];
const naCauda = ([x, y]) => {
  const c = Math.cos(GIRO_CAUDA), s = Math.sin(GIRO_CAUDA), dx = x - VOLTA.x, dy = y - ENCAIXE - VOLTA.y;
  return [VOLTA.x + dx * c - dy * s, VOLTA.y + dx * s + dy * c];
};
/** Limites do conjunto montado, com a folga em volta. */
const LIMITES = (() => {
  const p = [...FRENTE, ...CAUDA.map(naCauda)], xs = p.map((q) => q[0]), ys = p.map((q) => q[1]), f = 14;
  return { x0: Math.min(...xs) - f, x1: Math.max(...xs) + f, y0: Math.min(...ys) - f, y1: Math.max(...ys) + f };
})();

/** Onde a gravura fica no mundo 1600x1000 do mapa. */
export const NO_MUNDO = (() => {
  const l = LIMITES.x1 - LIMITES.x0, a = LIMITES.y1 - LIMITES.y0, k = Math.min(1500 / l, 900 / a);
  return { x: Math.round((1600 - l * k) / 2), y: Math.round((1000 - a * k) / 2), largura: Math.round(l * k), altura: Math.round(a * k), escala: k };
})();
/** De um ponto da prancha para o mundo do mapa. */
export function paraOMundo(parte, ponto) {
  const [x, y] = (parte === 'cauda' ? naCauda : noFrente)(ponto);
  return [Math.round(NO_MUNDO.x + (LIMITES.x1 - x) * NO_MUNDO.escala), Math.round(NO_MUNDO.y + (y - LIMITES.y0) * NO_MUNDO.escala)];
}

const VEU = 0.13;
const suave = (a, b, v) => { const t = Math.max(0, Math.min(1, (v - a) / (b - a))); return t * t * (3 - 2 * t); };

async function molde(formas) {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${CAIXA.l}" height="${CAIXA.a}" viewBox="${CAIXA.x} ${CAIXA.y} ${CAIXA.l} ${CAIXA.a}"><rect x="0" y="0" width="9999" height="9999"/>${formas}</svg>`;
  return sharp(Buffer.from(svg)).extractChannel(0).raw().toBuffer();
}
const pontos = (p) => p.map((q) => q.join()).join(' ');
const silhueta = (p, folga) => `<polygon points="${pontos(p)}" fill="#fff" stroke="#fff" stroke-width="${folga}" stroke-linejoin="round"/>`;

/** A dobra do livro comeu uma tira do ventre e as metades não se encontram: aproxima as duas, sem degrau. */
function fecharDobra(img) {
  const { x: X, y: Y, l: L } = CAIXA, original = img.slice();
  for (let x = 1790; x < 1990; x++) {
    const peso = x < 1922 ? 0.65 * suave(1790, 1922, x) : -0.35 * (1 - suave(1922, 1990, x));
    for (let y = 1335; y < 1640; y++) {
      const falha = 26 - 14 * Math.max(0, Math.min(1, (y - 1370) / 215));
      const b = y + peso * falha - Y, j = Math.floor(b), v = b - j, n = j * L + x - X;
      img[(y - Y) * L + x - X] = original[n] * (1 - v) + original[n + L] * v;
    }
  }
}

/** Tinta (0 a 1) da prancha inteira, já sem a rede celeste, estrelas e letras. */
async function tintaLimpa(original) {
  const { x, y, l: L, a: A } = CAIXA;
  const recorte = sharp(original).extract({ left: x, top: y, width: L, height: A }).greyscale();
  const cinza = await recorte.clone().raw().toBuffer();
  // Papel: o tom claro da vizinhança, para a sombra da dobra e as manchas não virarem tinta.
  const p = await sharp(await recorte.clone().resize({ width: L / 10 }).png().toBuffer()).median(9).dilate(3).blur(4).resize(L, A, { fit: 'fill' }).greyscale().raw().toBuffer();
  const img = new Float32Array(L * A);
  for (let i = 0; i < img.length; i++) img[i] = 1 - cinza[i] / Math.max(150, p[i]);

  fecharDobra(img);

  const corpo = await molde(silhueta(FRENTE, 26) + silhueta(CAUDA, 26));
  const riscos = await molde(FIOS.map(([e, ...q]) => `<polyline points="${pontos(q)}" fill="none" stroke="#fff" stroke-width="${e}"/>`).join('')
    + SINAIS.map(([a, b, r]) => `<circle cx="${a}" cy="${b}" r="${r}" fill="#fff"/>`).join(''));
  const falta = new Uint8Array(L * A), serve = new Uint8Array(L * A);
  for (let i = 0; i < falta.length; i++) { serve[i] = corpo[i] > 127 ? 1 : 0; falta[i] = serve[i] && riscos[i] > 40 ? 1 : 0; }
  refazer(img, falta, serve, L, A, { alcance: 90 });
  return img;
}

/** Monta as duas partes e devolve a tinta em 8 bits na largura pedida. */
async function montar(img, largura) {
  const { x: X, y: Y, l: L, a: A } = CAIXA;
  const frente = await molde(silhueta(FRENTE, 10)), cauda = await molde(silhueta(CAUDA, 8));
  // Véu recuado e desfocado, para a borda dele não competir com o contorno gravado.
  const recuar = (m) => sharp(m, { raw: { width: L, height: A, channels: 1 } }).blur(16).extractChannel(0).raw().toBuffer();
  const veuFrente = await recuar(frente), veuCauda = await recuar(cauda);
  const k = (LIMITES.x1 - LIMITES.x0) / largura, altura = Math.round((LIMITES.y1 - LIMITES.y0) / k);
  const saida = Buffer.alloc(largura * altura);
  const amostra = (m, x, y) => {
    const a = x - X, b = y - Y, i = Math.floor(a), j = Math.floor(b);
    if (i < 0 || j < 0 || i >= L - 1 || j >= A - 1) return 0;
    const u = a - i, v = b - j, n = j * L + i;
    return (m[n] * (1 - u) + m[n + 1] * u) * (1 - v) + (m[n + L] * (1 - u) + m[n + L + 1] * u) * v;
  };
  const c = Math.cos(-GIRO_CAUDA), s = Math.sin(-GIRO_CAUDA), Q = 3;
  for (let j = 0; j < altura; j++) for (let i = 0; i < largura; i++) {
    let t = 0, dentro = 0;
    for (let v = 0; v < Q; v++) for (let u = 0; u < Q; u++) {
      const x = LIMITES.x1 - (i + (u + 0.5) / Q) * k, y = LIMITES.y0 + (j + (v + 0.5) / Q) * k;
      const f = amostra(frente, x, y) / 255;
      let tom = f > 0 ? f * amostra(img, x, y) : 0;
      let corpo = f > 0 ? f * suave(0.55, 0.97, amostra(veuFrente, x, y) / 255) : 0;
      if (f < 1) {
        const dx = x - VOLTA.x, dy = y - VOLTA.y, a = VOLTA.x + dx * c - dy * s, b = VOLTA.y + ENCAIXE + dx * s + dy * c;
        const m = amostra(cauda, a, b) / 255;
        if (m > 0) corpo += (1 - f) * m * suave(0.45, 0.9, amostra(veuCauda, a, b) / 255);
        if (m > 0) tom += (1 - f) * m * amostra(img, a, b);
      }
      t += tom;
      dentro += corpo;
    }
    // Um véu leve no corpo dá massa ao bicho; sem ele o lado claro some no céu.
    const veu = (VEU * dentro) / (Q * Q);
    saida[j * largura + i] = Math.round(255 * (veu + (1 - veu) * suave(0.06, 0.46, t / (Q * Q))));
  }
  return { saida, largura, altura };
}

/** As 23 estrelas sobre o corpo, da ponta da cauda ao olho. Quase todas são estrelas que Hevelius marcou. */
export const ESTRELAS_NA_PRANCHA = [
  ['cauda', 2186, 2654], ['cauda', 2400, 2853], ['cauda', 2660, 2750], ['cauda', 2922, 2519], ['cauda', 2880, 2237], ['cauda', 3050, 1960], ['cauda', 3000, 1700], ['cauda', 2956, 1456],
  ['frente', 2896, 1153], ['frente', 2697, 1002], ['frente', 2500, 1070], ['frente', 2182, 1187], ['frente', 2024, 1303], ['frente', 2324, 1408], ['frente', 1980, 1500],
  ['frente', 1692, 1439], ['frente', 1465, 1439], ['frente', 1290, 1207], ['frente', 1574, 1273], ['frente', 1620, 850], ['frente', 1667, 638], ['frente', 1995, 686], ['frente', 2127, 526],
];

export async function gerarDragao({ originais, destino, larguras = [1600, 900] }) {
  await mkdir(destino, { recursive: true });
  const img = await tintaLimpa(await garantirOriginal(originais, 'dragao', FONTE_DRAGAO));
  for (const l of larguras) {
    const { saida, largura, altura } = await montar(img, l);
    // A cor não importa (é máscara), mas branco deixa a imagem útil também como <img> no céu.
    const rgba = Buffer.alloc(largura * altura * 4, 255);
    for (let i = 0; i < saida.length; i++) rgba[i * 4 + 3] = saida[i];
    const arquivo = join(destino, `dragao-${l}.webp`);
    const webp = await sharp(rgba, { raw: { width: largura, height: altura, channels: 4 } }).webp({ quality: 40, alphaQuality: 62, effort: 6 }).toBuffer();
    await writeFile(arquivo, webp);
    console.log(`dragao-${l}.webp ${largura}x${altura} ${(webp.length / 1024).toFixed(0)}KB`);
  }
}
