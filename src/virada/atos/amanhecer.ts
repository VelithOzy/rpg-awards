import { acaso, type CriarAto, golpe, lerpar, type PalcoDoAto, passo, prender } from '../ato';
import { telaDoAto } from '../enquadre';
import { marcasDe } from '../roteiro';
import { brilho, corpoDoDragao, cubica, faiscas, linhasDoDragao, luaNaTela, prepararGravura, raioNoMapa, risco, rosa } from './comum';
import { APAGADA_MENOR, ensaiar, lugarDoMundo, mapaApagado, mundoNaJanela } from './corpo';
import { atrasDaSerra, serraEm } from './serra';
import { desenharSol } from './sol';
import { dragaoQueVoa, folhasDeOuro, pontoDoVoo, type Voo } from './voo';

const VOLTA = Math.PI * 2;
const OURO = '#ffcf72', CLARO = '#fff6d8', BRONZE = '#8a4d17', OURO_VELHO = '#d9942e';
/** O vale por onde o sol sai, em fração da janela. */
const VALE = { x: 0.505, y: 0.845 };
/** Onde o sol reina enquanto o dragão voa, em unidades de mundo. */
const TRONO = { x: 800, y: 296 };
/** `solRaio` do dia em src/ceu/paletas.ts. */
const SOL_DO_CEU = 0.07;
const RISCOS = 64;

/** Dia: o sol inteiro, o dragão que levanta voo e a chuva de ouro. */
export const amanhecer: CriarAto = (r) => {
  prepararGravura();
  const P = r.preludio, b = r.batida;
  const nasce = marcasDe(r, 'sol')[0]!, motivo = marcasDe(r, 'motivo').map((m) => m.em), [alto, resolve] = [nasce.ate!, motivo.at(-1)!];
  /** Um tempo antes da sexta nota, tudo se recolhe e espera. */
  const puxa = resolve - b;
  /** Cada acorde empurra o sol mais um pouco para cima. São sete, um por tempo. */
  const acordes = Array.from({ length: 7 }, (_, i) => nasce.em + i * b);
  const subiu = (t: number) => acordes.reduce((s, em) => s + passo(t, em, em + b * 1.05), 0) / acordes.length;
  /** Depois da sexta nota ele encolhe e vai para o lugar de todo dia. */
  const parte = (t: number) => passo(t, resolve + 0.35, r.fim - 1.6);

  /** O sol em px. Serve a `desenhar` e a `reger`, que não recebe o palco. */
  const solEm = (t: number, largura: number, altura: number) => {
    const casa = luaNaTela(largura, altura, SOL_DO_CEU), trono = mundoNaJanela(TRONO.x, TRONO.y), vai = parte(t), sobe = subiu(t);
    const grande = Math.min(altura * 0.128, largura * 0.165), R = grande * (casa.raio / grande) ** vai;
    const baixo = serraEm({ largura, altura }, VALE.x * largura) + grande * 1.35;
    return { x: lerpar(lerpar(VALE.x * largura, trono.x * largura, sobe), casa.x, vai), y: lerpar(lerpar(baixo, trono.y * altura, sobe), casa.y, vai), R, grande, casa };
  };

  /** Até onde a manhã já queimou a aurora, em px a partir do vale. A mesma conta do céu (`onda` em src/ceu/sombrasRegidas.ts). */
  const VIRA = 2400;
  const manha = (t: number, largura: number, altura: number) => {
    const longe = Math.hypot((VALE.x * largura) / altura, VALE.y), folga = 0.26 / longe;
    return t >= VIRA / 1000 ? Infinity : (passo(t, 0, VIRA / 1000) * (1 + 2 * folga) - folga) * longe * altura;
  };

  // ---------- o voo ----------
  const decola = alto - b * 2, some = { de: alto + b * 3, ate: puxa + b * 0.5 };
  const voo: Voo = { andou: 0, tamanho: 1, nada: 0, desfez: 0, asa: 0, bate: 0 };
  /** O voo no instante `t`, sempre no mesmo objeto. */
  const vooEm = (t: number) => {
    const u = prender((t - decola) / (some.ate - decola));
    voo.andou = 0.86 * (0.35 * u ** 2.2 + 0.65 * passo(u, 0, 1.15) / 0.94);
    voo.tamanho = lerpar(1, 0.5, passo(t, decola + b, some.de + b * 0.5));
    voo.nada = passo(t, decola, decola + b * 2);
    voo.desfez = passo(t, some.de, some.ate) ** 0.9;
    voo.asa = passo(t, decola + b * 0.2, decola + b * 1.6);
    // Uma batida de asa a cada dois tempos; a descida, que é o esforço, cai na nota.
    const f = (((t - alto) / (b * 2)) % 1 + 1) % 1;
    voo.bate = f < 0.32 ? 1 - 1.55 * passo(f, 0, 0.32) : -0.55 + 1.55 * passo(f, 0.32, 1);
    return voo;
  };

  function oSol(p: PalcoDoAto, t: number) {
    const fica = 1 - passo(t, r.fim - 1.5, r.fim - 0.5);
    if (t < 0.1 || fica <= 0) return;
    const { x, y, R, grande } = solEm(t, p.largura, p.altura), vai = parte(t), sobe = subiu(t);
    const nota = Math.max(...motivo.map((em) => golpe(t, em, 0.06, 0.28))), acorde = Math.max(...acordes.map((em) => golpe(t, em, 0.08, 0.3)));
    const recolhe = passo(t, puxa - 0.1, resolve - 0.08) * (1 - passo(t, resolve - 0.08, resolve + 0.06));
    const reina = passo(t, alto - 0.3, alto + 0.25) * (1 - vai);
    const pintar = (g: CanvasRenderingContext2D) => {
      brilho(g, x, y, R * (5.2 + 1.2 * nota), '#fff3c4', 0.85 * (1 - 0.7 * vai) * fica * prender(sobe * 5 + 0.3));
      // Riscos de buril que enchem o céu a partir dele, longos e curtos.
      const corre = 0.25 * sobe + 0.75 * reina + 0.18 * nota;
      if (corre * (1 - vai) > 0.01) {
        const n = p.leve ? RISCOS / 2 : RISCOS, giro = t * 0.012;
        g.fillStyle = OURO_VELHO;
        g.globalAlpha = 0.7 * (1 - vai) ** 2;
        // Os de baixo param antes do lugar do título.
        for (let i = 0; i < n; i++) {
          const a = (i / n) * VOLTA + giro, c = Math.cos(a), s = Math.sin(a), r0 = R * (2.36 + 0.1 * (i % 2)), quer = grande * (i % 4 === 0 ? 4.2 : i % 2 ? 1.5 : 2.6) * corre * (1 - 0.5 * recolhe) * (0.94 + 0.06 * Math.sin(t * 1.7 + i * 2.1)), l = s > 0 ? Math.min(quer, Math.max(0, (p.miolo.y - y) / s - r0)) : quer, w = grande * (i % 4 ? 0.008 : 0.014);
          risco(g, [{ x: x + c * r0, y: y + s * r0 }, { x: x + c * (r0 + l), y: y + s * (r0 + l) }], w * 2, (u) => 1 - u);
        }
      }
      const raios = prender(sobe * 1.05) * (1 + 0.07 * acorde * (1 - reina) + 0.1 * nota) * (1 - 0.3 * recolhe);
      desenharSol(g, x, y, R * (1 + 0.025 * nota - 0.03 * recolhe), raios, passo(t, alto - 0.04, alto + 0.28), t * 0.03, 0.05 * Math.sin(t * 0.8), fica);
    };
    if (sobe < 1) atrasDaSerra(p, { x, y, raio: Math.max(R * 6.4, grande * 6.7) }, pintar);
    else pintar(p.g);
  }

  /** A sexta nota: um só anel, que sai do sol, atravessa o céu e se aquieta. */
  function oAnel(p: PalcoDoAto, t: number) {
    const u = (t - resolve) / 2.6;
    if (u <= 0 || u >= 1) return;
    const { g } = p, { x, y, grande } = solEm(resolve, p.largura, p.altura), longe = Math.hypot(p.largura, p.altura) * 0.62;
    const R = lerpar(grande, longe, 1 - (1 - u) ** 2.6), forca = (1 - u) ** 1.3, w = grande * (0.05 + 0.1 * (1 - u) ** 3);
    g.strokeStyle = OURO_VELHO;
    for (const [f, l, a] of [[1, w, 0.9], [0.972, w * 0.22, 0.8], [0.93, w * 0.1, 0.6]] as const) {
      g.lineWidth = Math.max(0.6, l);
      g.globalAlpha = a * forca;
      g.beginPath();
      g.arc(x, y, R * f, 0, VOLTA);
      g.stroke();
    }
    // Os graus do anel, um para cada categoria e três riscos entre elas.
    g.lineWidth = Math.max(0.6, w * 0.14);
    g.globalAlpha = 0.75 * forca;
    for (let i = 0; i < 92; i++) {
      const a = (i / 92) * VOLTA - VOLTA / 4 + u * 0.1, r0 = R * 0.93, r1 = R * (i % 4 ? 0.945 : 0.965);
      g.beginPath();
      g.moveTo(x + Math.cos(a) * r0, y + Math.sin(a) * r0);
      g.lineTo(x + Math.cos(a) * r1, y + Math.sin(a) * r1);
      g.stroke();
    }
    g.strokeStyle = CLARO;
    g.lineWidth = Math.max(0.6, w * 0.3);
    g.globalAlpha = 0.9 * forca;
    g.beginPath();
    g.arc(x, y, R * 1.004, 0, VOLTA);
    g.stroke();
  }

  /** No prelúdio a aurora entrega a luz dela ao dragão: fios que saem do vale e se prendem nas estrelas. */
  function aEntrega(p: PalcoDoAto, t: number) {
    if (t >= 0) return;
    const { g } = p, n = p.leve ? 50 : 130, x0 = VALE.x * p.largura, y0 = VALE.y * p.altura;
    g.globalCompositeOperation = 'lighter';
    g.fillStyle = OURO;
    for (let i = 0; i < n; i++) {
      // Cada vez mais, e todos chegam antes do silêncio.
      const em = -P + 0.4 + (P - 2.6) * ((i + 1) / n) ** 0.6, dura = 1.5 + 0.4 * acaso(i + 4), u = (t - em) / dura;
      if (u <= 0 || u >= 1) continue;
      const q = p.estrela(Math.floor(acaso(i + 12) * 23)), a = { x: x0 + (acaso(i + 1) - 0.5) * p.largura * 0.12, y: y0 }, abre = (acaso(i + 7) - 0.5) * p.largura * 0.35;
      const c1 = { x: a.x + abre, y: lerpar(y0, q.y, 0.45) }, c2 = { x: q.x + abre * 0.4, y: q.y + p.altura * 0.12 }, k = u * u * (3 - 2 * u), pontos = [];
      for (let j = 0; j <= 9; j++) pontos.push(cubica(a, c1, c2, q, Math.max(0, k - 0.34 * (1 - j / 9))));
      g.globalAlpha = 0.85 * Math.min(1, u * 5) * Math.min(1, (1 - u) * 6);
      risco(g, pontos, Math.max(2, 5 * p.escala), (v) => v * v);
    }
    g.globalCompositeOperation = 'source-over';
  }

  function asEstrelas(p: PalcoDoAto, t: number) {
    const { g } = p, frente = manha(t, p.largura, p.altura), longe = Math.hypot(p.largura, p.altura);
    // Num celular em pé as estrelas ficam juntas, e os halos somados cegariam.
    const miudo = prender(p.escala / 0.6, 0.35, 1);
    const carga = passo(t, -P, -0.6), chega = passo(t, r.fim - 3, r.fim - 0.5);
    // As linhas: luz de noite, tinta de dia.
    g.lineCap = 'round';
    g.strokeStyle = OURO;
    g.lineWidth = 1.6;
    g.globalAlpha = (0.25 + 0.6 * carga) * (1 - passo(t, 0.6, 1.8));
    if (t < 1.8) linhasDoDragao(p, () => 1, (a, z) => {
      g.beginPath();
      g.moveTo(a.x, a.y);
      g.lineTo(z.x, z.y);
      g.stroke();
    });
    mapaApagado(p, chega, 0.8 * passo(t, 0.7, 2.2));
    for (const n of p.lugares) {
      const q = p.estrela(n), raio = raioNoMapa(n, p.escala);
      // A luz sai do vale e alcança cada estrela na sua vez.
      const dia = frente === Infinity ? 1 : prender((frente - Math.hypot(q.x - VALE.x * p.largura, q.y - VALE.y * p.altura)) / 40);
      const nota = Math.max(...motivo.map((em, k) => golpe(t, em + (k === motivo.length - 1 ? 0.1 + (Math.hypot(q.x - p.largura / 2, q.y - p.altura * 0.4) / longe) * 0.9 : Math.abs(n - 4 * k) * 0.02), 0.06, 0.3)));
      if (dia < 1) {
        g.globalCompositeOperation = 'lighter';
        brilho(g, q.x, q.y, raio * (2.6 + 2 * carga), OURO, (0.25 + 0.6 * carga) * (1 - dia) * miudo);
        g.globalCompositeOperation = 'source-over';
        rosa(g, q.x, q.y, raio * (1 + 0.25 * carga), CLARO, OURO, 1 - dia);
      }
      if (dia <= 0) continue;
      g.fillStyle = OURO_VELHO;
      g.globalAlpha = 0.9;
      faiscas(g, q.x, q.y, raio * 1.3, nota > 0.05 ? prender(1 - nota) : 0);
      rosa(g, q.x, q.y, raio * lerpar(1.12 + 0.4 * nota, APAGADA_MENOR, chega), OURO_VELHO, BRONZE, dia * (1 - chega));
    }
  }

  /** Onde e quando cada folha se solta do corpo. Não muda durante o ato, e refazer o voo por folha era metade da conta do quadro. */
  let feitas: { x: number; y: number; em: number }[] = [];
  const soltas = (n: number) => feitas.length === n ? feitas : (feitas = Array.from({ length: n }, (_, j) => {
    const f = (j + acaso(j)) / n, em = some.de + (some.ate - some.de) * passoInverso(f ** (1 / 0.9)), q = pontoDoVoo(vooEm(em), f, em);
    return { x: q.x + (acaso(j + 31) - 0.5) * 60, y: q.y + (acaso(j + 32) - 0.5) * 60, em };
  }));

  return {
    virar: { modo: 'onda', ms: VIRA, ...VALE },

    reger(t) {
      if (t < 0) {
        const k = passo(t, -P, -0.55);
        return { sombra: 0.72 * passo(t, -P, -P * 0.15), rastro: 0.9 * k ** 1.5, volta: -0.9 * k * k, astrolabio: 0.4 * passo(t, -P, -P * 0.5) * (1 - passo(t, -1.5, -0.3)), anel: 0.5 * k, desce: 0.13 * passo(t, -P * 0.8, -0.4), feixes: 0.4 * (1 - passo(t, -P, -P * 0.3)), luzEm: VALE };
      }
      const { largura, altura } = telaDoAto(), { x, y, casa } = solEm(t, largura, altura), em = { x: x / largura, y: y / altura }, chega = passo(t, r.fim - 2.6, r.fim - 1.4), ondas = [];
      if (t < 2.6) ondas.push({ ...VALE, raio: 0.05 + 0.85 * t ** 0.8, forca: 0.9 * 2 ** (-t / 0.7) });
      if (t >= alto && t < alto + 2) ondas.push({ ...em, raio: 0.2 + 0.7 * (t - alto) ** 0.8, forca: 0.5 * 2 ** (-(t - alto) / 0.5) });
      if (t >= resolve && t < resolve + 3) ondas.push({ ...em, raio: 0.16 + 0.8 * (t - resolve) ** 0.75, forca: 2 ** (-(t - resolve) / 0.75) });
      return {
        // A manhã clareia com o sol, acorde por acorde.
        sombra: 0.5 * (1 - subiu(t)),
        clarao: 0.62 * golpe(t, 0, 0.05, 0.3) + 0.24 * golpe(t, alto, 0.06, 0.3) + 0.5 * golpe(t, resolve, 0.06, 0.4),
        feixes: 0.5 * golpe(t, 0, 0.1, 1) + 0.35 * subiu(t) * (1 - parte(t)),
        luzEm: em,
        // O sol do céu fica escondido, um ponto na altura do nosso, até os dois se encontrarem.
        tamanho: lerpar(0.004, 1, chega),
        desce: (y - casa.y) / altura,
        astrolabio: 0.3 * passo(t, alto - 1, alto + 1) * (1 - passo(t, resolve + 0.5, r.fim - 1)),
        anel: 0.1 * t,
        ondas: ondas.slice(-3),
      };
    },

    desenhar: ensaiar([1.3, alto, some.de + 0.5, resolve + 0.4], (t, p) => {
      const { g } = p;
      aEntrega(p, t);
      // ---------- o dragão ainda preso às estrelas ----------
      if (t < decola + 0.5) {
        const carga = passo(t, -P * 0.95, -0.6), R = manha(t, p.largura, p.altura), [x, y] = [VALE.x * p.largura, VALE.y * p.altura];
        // Do lado de lá da queima ele é luz na noite; do lado de cá, tinta no papel do dia.
        if (R < Infinity) {
          g.save();
          g.beginPath();
          g.rect(0, 0, p.largura, p.altura);
          g.arc(x, y, Math.max(0, R), 0, VOLTA, true);
          g.clip();
          g.globalCompositeOperation = 'lighter';
          corpoDoDragao(p, OURO, 0.12 + 0.75 * carga * prender(p.escala / 0.6, 0.6, 1), [], 1);
          g.restore();
        }
        if (R > 0) {
          g.save();
          if (R < Infinity) {
            g.beginPath();
            g.arc(x, y, R, 0, VOLTA);
            g.clip();
          }
          corpoDoDragao(p, BRONZE, 0.6 + 0.25 * passo(t, 1.5, decola - 0.2) - 0.85 * passo(t, decola, decola + 0.4), [], 1);
          g.restore();
        }
      }
      asEstrelas(p, t);
      const voa = t > decola - 0.35 && t < some.ate, v = vooEm(t), nitido = passo(t, decola - 0.35, decola + 0.15);
      if (voa) dragaoQueVoa(p, t, v, nitido, false);
      oSol(p, t);
      if (voa) dragaoQueVoa(p, t, v, nitido, true);
      oAnel(p, t);
      if (t > some.de) {
        const o = lugarDoMundo(p), n = p.leve ? 110 : 320;
        folhasDeOuro(g, t, n, (j, s) => {
          const q = soltas(n)[j]!;
          s.x = o.x + q.x * o.k;
          s.y = o.y + q.y * o.k;
          return q.em;
        }, { cai: p.altura * 0.085, chao: p.miolo.y, vida: 4.6, tamanho: Math.max(4, 11 * p.escala), alfa: 1 - passo(t, r.fim - 1.6, r.fim - 0.4) });
      }
      // Depois da sexta nota chove do céu inteiro, por onde o anel passou.
      if (t > resolve) {
        folhasDeOuro(g, t, p.leve ? 60 : 170, (j, s) => {
          s.x = acaso(j + 61) * p.largura;
          s.y = (acaso(j + 62) * 0.46 - 0.04) * p.altura;
          return resolve + (Math.abs(s.x - p.largura / 2) / p.largura) * 1.3 + 2.4 * acaso(j + 63) ** 1.6;
        }, { cai: p.altura * 0.07, chao: p.miolo.y, vida: 3, tamanho: Math.max(4, 10 * p.escala), alfa: 1 - passo(t, r.fim - 1.6, r.fim - 0.4) });
      }
    }),
  };
};
/** O inverso de `passo` entre 0 e 1. */
const passoInverso = (y: number) => 0.5 - Math.sin(Math.asin(1 - 2 * prender(y)) / 3);
