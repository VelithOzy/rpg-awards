import { paraTela, type QuadroCeu } from '@/ceu/contrato';
import { ESTRELAS } from '@/dados/constelacao';
import type { Arcano } from '@/nucleo/tipos';
import { type Cor, type CoresDaHora, lerCor, misturar, tinta } from './cores';
import { ENTRA_E_SAI, MOLA, passagem, SAI } from './curvas';

/**
 * Tudo o que brilha em volta das estrelas: halos, o sopro das notas, as companheiras, o convite e a mira.
 * Cada um já foi um elemento animado, e 60 camadas respirando sozinhas custavam mais placa que o céu inteiro.
 * No canvas das linhas, custam uns desenhos, trinta vezes por segundo.
 */

export interface EstadoDasLuzes {
  arcanos: readonly Arcano[];
  acesas: ReadonlySet<string>;
  quantas: (id: string) => number;
  nascendo: ReadonlySet<string>;
  /** Convite discreto: a próxima da votação. */
  chama: string | null;
  escolhida: string | null;
}
interface Sopro { em: number; dura: number; forca: number; tamanho: number }
interface Estrela {
  id: string;
  lugar: number;
  /** Na fila do mapa. Dá a vez de cada uma surgir e respirar. */
  i: number;
  numero: number;
  papel: Cor;
  tinta: Cor;
  desde: number;
  n: number;
  companheiras: number;
  halo: ReturnType<typeof passagem>;
  canto: ReturnType<typeof passagem>;
  cantaDesde: number;
  nasceEm: number;
  sopros: Sopro[];
  facho?: CanvasGradient;
  irma?: HTMLCanvasElement;
}

/** Raio da estrela, em px, no tamanho `k`. É o `--raio` do CSS. */
export const raioDe = (lugar: number, k: number) => (13 + ESTRELAS[lugar]!.brilho * 9) * k;

const BRANCO: Cor = [255, 255, 255];
const NASCE = 1400;
const VOLTA_DAS_IRMAS = 90_000;
const PONTAS_DA_IRMA = [[50, 4], [58, 42], [96, 50], [58, 58], [50, 96], [42, 58], [4, 50], [42, 42]] as const;
/** Sombra em volta da irmãzinha, em px. */
const NEVOA = 3;
const cresce = (de: number, ate: number, t: number) => de + (ate - de) * t;

export function criarLuzes() {
  let estrelas: Estrela[] = [];
  let chama: string | null = null;
  let chamaDesde = 0;
  let escolhida: string | null = null;
  let escolhidaDesde = 0;
  /** Do que os pincéis prontos foram feitos. Mudou, refaz. */
  let feitas: { cores: CoresDaHora | null; k: number; dpr: number } = { cores: null, k: 0, dpr: 0 };
  let sopro: CanvasGradient;

  function preparar(g: CanvasRenderingContext2D, cores: CoresDaHora, k: number, dpr: number) {
    if (feitas.cores !== cores) {
      const luz = lerCor(cores.luz);
      sopro = g.createRadialGradient(0, 0, 0, 0, 0, 1);
      sopro.addColorStop(0, tinta(misturar(luz, BRANCO, 0.6)));
      sopro.addColorStop(0.3, tinta(luz, 0.4));
      sopro.addColorStop(0.82, tinta(luz, 0));
      for (const e of estrelas) e.facho = e.irma = undefined;
    } else if (Math.abs(feitas.k - k) > 0.04 || feitas.dpr !== dpr) for (const e of estrelas) e.irma = undefined;
    else return;
    feitas = { cores, k, dpr };
  }
  function fachoDe(g: CanvasRenderingContext2D, e: Estrela) {
    if (e.facho) return e.facho;
    const cor: Cor = feitas.cores!.dia ? [255, 246, 216] : e.papel;
    const f = g.createRadialGradient(0, 0, 0, 0, 0, 1);
    f.addColorStop(0, tinta(cor, 0.62));
    f.addColorStop(0.38, tinta(cor, 0.2));
    f.addColorStop(1, tinta(cor, 0));
    return (e.facho = f);
  }
  function irmaDe(e: Estrela) {
    if (e.irma) return e.irma;
    const { cores, k, dpr } = feitas;
    const lado = 9 + 6 * k;
    const c = document.createElement('canvas');
    c.width = c.height = Math.ceil((lado + 4 * NEVOA) * dpr);
    const g = c.getContext('2d')!;
    const cor = cores!.dia ? misturar(e.tinta, [122, 42, 24], 0.82) : misturar(e.papel, BRANCO, 0.78);
    g.shadowColor = tinta(cor);
    g.shadowBlur = NEVOA * dpr;
    g.fillStyle = tinta(misturar(cor, cores!.dia ? e.tinta : BRANCO, 0.5));
    g.translate(c.width / 2, c.width / 2);
    g.scale((lado * dpr) / 100, (lado * dpr) / 100);
    g.beginPath();
    for (const [x, y] of PONTAS_DA_IRMA) g.lineTo(x - 50, y - 50);
    g.fill();
    return (e.irma = c);
  }
  const achar = (id: string) => estrelas.find((e) => e.id === id);

  return {
    mudar(v: EstadoDasLuzes, agora: number) {
      const antes = new Map(estrelas.map((e) => [e.id, e]));
      estrelas = v.arcanos.map((a, i) => {
        const e = antes.get(a.id) ?? {
          id: a.id, lugar: a.lugar, i, numero: a.numero, papel: lerCor(a.tintas.papel), tinta: lerCor(a.tintas.tinta), desde: agora,
          n: 0, companheiras: 0, halo: passagem(), canto: passagem(), cantaDesde: 0, nasceEm: -Infinity, sopros: [],
        };
        const acesa = v.acesas.has(a.id);
        const quantas = v.quantas(a.id);
        e.i = i;
        e.n = Math.min(6, quantas);
        e.companheiras = acesa ? Math.max(0, Math.min(6, quantas - 1)) : 0;
        e.halo.ir(acesa ? 0.62 + 0.06 * e.n : 0, agora, 900);
        if (v.nascendo.has(a.id)) {
          if (e.nasceEm === -Infinity) e.nasceEm = agora;
        } else e.nasceEm = -Infinity;
        return e;
      });
      if (v.chama !== chama) [chama, chamaDesde] = [v.chama, agora];
      if (v.escolhida !== escolhida) [escolhida, escolhidaDesde] = [v.escolhida, agora];
    },
    /** Um sopro de luz na estrela, no ataque da nota. */
    soprar(id: string, forca: number, em: number, dura: number, tamanho: number) {
      achar(id)?.sopros.push({ em, dura, forca, tamanho });
    },
    /** A nota dura: a luz fica aberta, com um anel que treme no vibrato. */
    cantar(id: string, sim: boolean, agora: number) {
      const e = achar(id);
      e?.canto.ir(sim ? 0.62 : 0, agora, sim ? 120 : 600);
      if (e && sim) e.cantaDesde = agora;
    },
    /** Há algo passando depressa agora? O que só respira não conta. */
    passando(agora: number): boolean {
      // O convite que chega depois dos votos também: quem não vê nada respirar só repinta se alguém avisar.
      if (agora - Math.max(escolhidaDesde, chamaDesde) < 520) return true;
      return estrelas.some((e) => {
        if (e.sopros.length) e.sopros = e.sopros.filter((s) => agora < s.em + s.dura);
        return agora - e.nasceEm < NASCE || agora - e.desde < 900 + e.i * 50 || e.halo.passando(agora) || e.canto.passando(agora) || e.canto.em(agora) > 0 || e.sopros.some((s) => agora >= s.em);
      });
    },
    /** Há algo que respira sem parar? */
    get respira() {
      return !!chama || estrelas.some((e) => e.halo.em(Infinity) > 0);
    },
    /** `quieto`: quem prefere menos movimento só vê a luz abrir e fechar. `respirar` falso para o que nunca termina. */
    pintar(g: CanvasRenderingContext2D, q: QuadroCeu, cores: CoresDaHora, k: number, dpr: number, quieto: boolean, respirar: boolean) {
      preparar(g, cores, k, dpr);
      const { agora } = q;
      const { largura, altura } = q.viewport;
      /** Daqui em diante, 1 vale `r` px em volta da estrela. */
      const mirar = (x: number, y: number, r: number) => g.setTransform(r * dpr, 0, 0, r * dpr, x * dpr, y * dpr);
      const anel = (x: number, y: number, r: number, grosso: number, alfa: number) => {
        if (alfa <= 0 || r <= grosso) return;
        g.setTransform(dpr, 0, 0, dpr, 0, 0);
        g.globalAlpha = alfa;
        g.lineWidth = grosso;
        g.beginPath();
        g.arc(x, y, r - grosso / 2, 0, 7);
        g.stroke();
      };
      // Borda de 1,5 px em pontos inteiros, para baixo, como o CSS faz.
      const borda = Math.max(1, Math.floor(1.5 * dpr)) / dpr;
      g.strokeStyle = cores.luz;
      for (const e of estrelas) {
        const { x, y } = paraTela(q.camera, q.viewport, ESTRELAS[e.lugar]!);
        const raio = raioDe(e.lugar, k);
        const alcance = raio * 11;
        if (x < -alcance || y < -alcance || x > largura + alcance || y > altura + alcance) continue;
        // Surge junto com a rosa (abobada-surge no CSS).
        const veio = quieto ? 1 : MOLA((agora - e.desde - 150 - e.i * 50) / 700);
        if (veio <= 0) continue;
        const tamanho = 0.1 + 0.9 * veio;
        const presenca = Math.min(1, veio);

        if (e.id === chama) {
          const t = ((agora - chamaDesde) / 2800) % 1;
          const [um, dois] = [SAI(t), SAI((t + 0.5) % 1)];
          const r = raio * 1.42 * tamanho;
          const [ra, aa] = respirar ? [cresce(0.7, 1.75, um), 0.95 * (1 - um)] : [1.15, 0.98];
          anel(x, y, r * ra, borda * ra, aa * presenca);
          if (respirar) {
            const rb = ra * cresce(0.8, 1.2, dois);
            anel(x, y, r * rb, borda * rb, aa * 0.8 * (1 - dois) * presenca);
          }
        }

        let brilho = e.halo.em(agora);
        const nasce = (agora - e.nasceEm) / NASCE;
        if (brilho > 0 || (nasce >= 0 && nasce < 1 && !quieto)) {
          let abre = 1;
          if (nasce >= 0 && nasce < 1 && !quieto) {
            const [ida, volta] = [SAI(nasce / 0.3), SAI((nasce - 0.3) / 0.7)];
            abre = nasce < 0.3 ? cresce(0.2, 2.6, ida) : cresce(2.6, 1, volta);
            brilho = nasce < 0.3 ? 1 : cresce(1, brilho, volta);
          } else if (respirar) {
            const passo = ((agora - e.desde) / 1000 + e.i * 0.7) / (3.4 + ESTRELAS[e.lugar]!.brilho * 1.3);
            const vai = passo % 1;
            abre = cresce(0.92, 1.08, ENTRA_E_SAI(Math.floor(passo) % 2 ? 1 - vai : vai));
          }
          mirar(x, y, raio * (2.5 + 0.22 * e.n) * abre * tamanho);
          g.globalAlpha = brilho * presenca;
          g.fillStyle = fachoDe(g, e);
          g.fillRect(-1, -1, 2, 2);
        }

        let [luz, abre] = [e.canto.em(agora), 1];
        // O sopro mais novo manda, como na fila de animações do navegador.
        const s = e.sopros.findLast((p) => agora >= p.em && agora < p.em + p.dura);
        if (s) {
          const t = SAI((agora - s.em) / s.dura);
          const forca = s.forca * (t < 0.14 ? t / 0.14 : (1 - t) / 0.86);
          const vai = quieto ? 1 : s.tamanho * (t < 0.14 ? cresce(0.55, 1, t / 0.14) : cresce(1, 1.3, (t - 0.14) / 0.86));
          abre = (vai * forca + luz) / (forca + luz || 1);
          luz = Math.max(luz, forca);
        }
        if (luz > 0) {
          const r = raio * 1.95 * abre * tamanho;
          mirar(x, y, r);
          g.globalAlpha = luz * presenca;
          g.fillStyle = sopro;
          g.fillRect(-1, -1, 2, 2);
          const treme = agora - e.cantaDesde - 500;
          const passo = treme / 105;
          const vibrato = quieto || treme < 0 || e.canto.em(agora) < 0.6 ? 1 : cresce(0.985, 1.03, ENTRA_E_SAI(Math.floor(passo) % 2 ? 1 - (passo % 1) : passo % 1));
          anel(x, y, r * 0.72 * vibrato, abre, luz * presenca);
        }

        if (e.companheiras) {
          const irma = irmaDe(e);
          const lado = irma.width * (k / feitas.k);
          const volta = !respirar ? 0 : ((agora % VOLTA_DAS_IRMAS) / VOLTA_DAS_IRMAS) * Math.PI * 2;
          for (let i = 0; i < e.companheiras; i++) {
            const a = (((e.numero * 47 + i * 137.5) % 360) * Math.PI) / 180 + volta;
            const longe = raio * 1.32 * (1 + ((i * 0.37) % 0.5)) * tamanho;
            const [c, sn] = [Math.cos(volta) * tamanho, Math.sin(volta) * tamanho];
            g.setTransform(c, sn, -sn, c, (x + Math.sin(a) * longe) * dpr, (y - Math.cos(a) * longe) * dpr);
            g.globalAlpha = presenca;
            g.drawImage(irma, -lado / 2, -lado / 2, lado, lado);
          }
        }

        if (e.id === escolhida) {
          const t = quieto ? 1 : MOLA((agora - escolhidaDesde) / 500);
          const abreMira = cresce(2, 1, t);
          anel(x, y, raio * 1.75 * abreMira, borda * abreMira, Math.min(1, t));
        }
      }
      g.setTransform(dpr, 0, 0, dpr, 0, 0);
      g.globalAlpha = 1;
    },
  };
}
