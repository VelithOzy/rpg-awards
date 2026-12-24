import type { Hora } from '@/nucleo/tipos';
import { definirFolego, folego } from '@/ui/folego';
import { movimentoReduzido } from '@/ui/movimento';
import { ceu, regencia, useCeu } from './contrato';
import { criarCronista } from './cronista';
import { sorteio } from './gl';
import { criarHora } from './hora';
import { FASE_DO_LOBO, faseDaLua } from './lua';
import { copiar, type Cor, type Paleta } from './paletas';

const canal = (v: number) => Math.round(255 * (v <= 0.0031308 ? v * 12.92 : 1.055 * v ** (1 / 2.4) - 0.055));
const entre = (a: number, b: number, t: number) => a + (b - a) * t;
const css = (c: Cor, a = 1) => `rgb(${canal(c[0])} ${canal(c[1])} ${canal(c[2])} / ${a})`;

/**
 * Céu sem WebGL2: um quadro parado, com horizonte, serras, estrelas e astro.
 * Só trabalha quando a hora, o eclipse, o lugar do astro ou a janela mudam; o véu é uma folha à parte, que o navegador
 * esmaece sozinho. Da virada de fase faz o que cabe num quadro parado: as tintas passam de uma hora à outra, o astro anda
 * e o clarão lava a tela.
 */
export function criarReserva(tela: HTMLCanvasElement, op: { hora: Hora; aoPintar: () => void }) {
  const c = tela.getContext('2d', { alpha: false });
  const hora = criarHora(op.hora);
  let pedido = 0, { eclipse } = useCeu.getState();
  const folha = document.createElement('div');
  folha.className = 'ceu-veu';
  tela.after(folha);
  function velar(p: Paleta) {
    folha.style.backgroundColor = css(p.veu);
    folha.style.opacity = String(useCeu.getState().veu * 0.75);
  }

  // Quem chegou aqui desenha a página inteira no processador.
  if (folego() === 2) definirFolego(1);
  ceu.poupar(true);
  const cronista = criarCronista(({ quadro }) => quadro > 24 && ++lentas > 2 && definirFolego(0));
  let lentas = 0;
  ceu.vigiar(cronista.quadro);

  /** As estrelas não se mexem: ficam prontas numa folha, refeita quando muda a janela ou o tanto que brilham. */
  let estrelas: { folha: HTMLCanvasElement; feita: string } | null = null;
  function semear(L: number, A: number, k: number, brilho: number): HTMLCanvasElement {
    const feita = `${L},${A},${k},${brilho.toFixed(2)}`;
    if (estrelas?.feita === feita) return estrelas.folha;
    const folha = estrelas?.folha ?? document.createElement('canvas'), g = folha.getContext('2d')!, s = sorteio(7), horiz = A * 0.9;
    folha.width = L * k;
    folha.height = A * k;
    g.scale(k, k);
    for (let i = 0; i < 420 * brilho; i++) {
      const x = s() * L, y = s() * horiz * 0.9, m = s() ** 4;
      g.fillStyle = css([1, 0.92, 0.8], (0.25 + 0.75 * m) * brilho * (1 - y / horiz));
      g.beginPath();
      g.arc(x, y, 0.6 + 1.3 * m, 0, 7);
      g.fill();
    }
    estrelas = { folha, feita };
    return folha;
  }

  function pintar(p: Paleta) {
    if (!c) return;
    const L = tela.clientWidth || innerWidth, A = tela.clientHeight || innerHeight, k = Math.min(devicePixelRatio || 1, folego() ? 1.5 : 1);
    const l = Math.round(L * k), a = Math.round(A * k);
    if (tela.width !== l || tela.height !== a) [tela.width, tela.height] = [l, a];
    c.setTransform(k, 0, 0, k, 0, 0);
    // Cada peça com a sua semente: a serra não muda com o número de estrelas nem com a coroa.
    const s = sorteio(7), monte = sorteio(11), menor = Math.min(L, A), horiz = A * 0.9;
    const g = c.createLinearGradient(0, 0, 0, horiz);
    [p.zenite, p.alto, p.baixo, p.horizonte].forEach((cor, i) => g.addColorStop([0, 0.5, 0.84, 1][i]!, css(cor)));
    c.fillStyle = g;
    c.fillRect(0, 0, L, A);
    const halo = (x: number, y: number, r: number, cor: Cor, f: number) => {
      const h = c.createRadialGradient(x, y, 0, x, y, r);
      h.addColorStop(0, css(cor, f));
      h.addColorStop(0.4, css(cor, f * 0.35));
      h.addColorStop(1, css(cor, 0));
      c.fillStyle = h;
      c.fillRect(0, 0, L, A);
    };
    // Como no céu de verdade: o astro alto vai para onde a tela pediu, o da serra fica.
    const lugar = useCeu.getState().astroEm;
    const situar = (x: number, y: number) => {
      const onde = lugar && y < 0.68 ? lugar : { x, y };
      return { x: onde.x, y: onde.y + regencia.desce };
    };
    const sol = situar(p.solX, p.solY);
    if (p.solBrilho > 0.1) halo(sol.x * L, sol.y * A, A * 0.6, p.solCor, 0.55 * p.solBrilho * (1 - eclipse));
    c.fillStyle = `rgb(3 5 14 / ${(p.papel ? 0.93 : 0.86) * eclipse})`;
    c.fillRect(0, 0, L, A);
    const brilho = Math.max(p.estrelas, eclipse > 0.7 ? 1 : 0);
    if (brilho > 0.005) c.drawImage(semear(L, A, k, brilho), 0, 0, L, A);
    const disco = (x: number, y: number, r: number, cor: string) => {
      c.fillStyle = cor;
      c.beginPath();
      c.arc(x, y, r, 0, 7);
      c.fill();
    };
    if (eclipse > 0.02) {
      const o = useCeu.getState().eclipseEm ?? { x: 0.5, y: 0.4, raio: 0.15 }, x = o.x * L, y = o.y * A, r = o.raio * menor;
      halo(x, y, r * 3.6, [1, 0.72, 0.4], 0.8);
      // Traços da coroa, como no céu de verdade.
      const coroa = Math.max(0, (eclipse - 0.85) / 0.15);
      c.lineWidth = 1.2;
      for (let i = 0; coroa > 0 && i < 150; i++) {
        const a = (i / 150) * 6.2832, l = r * (1.25 + 1.5 * s() * (0.45 + 0.55 * Math.abs(Math.cos(a - 0.35)))) * (0.6 + 0.4 * coroa);
        const t = c.createLinearGradient(x + Math.cos(a) * r, y + Math.sin(a) * r, x + Math.cos(a) * l, y + Math.sin(a) * l);
        t.addColorStop(0, css([1, 0.92, 0.78], 0.8 * coroa));
        t.addColorStop(1, css([1, 0.62, 0.3], 0));
        c.strokeStyle = t;
        c.beginPath();
        c.moveTo(x + Math.cos(a) * r, y + Math.sin(a) * r);
        c.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l);
        c.stroke();
      }
      disco(x, y, r, '#ffe9bd');
      const d = 2.2 * r * (1 - Math.max(0, (eclipse - 0.12) / 0.88));
      c.save();
      c.beginPath();
      c.arc(x, y, r * 1.02, 0, 7);
      c.clip();
      disco(x + d * 0.84, y - d * 0.54, r * 1.025, css(p.zenite));
      c.restore();
    } else if (p.solDisco > 0 && sol.y < 1) disco(sol.x * L, sol.y * A, p.solRaio * menor, css(p.solCor));
    else if (p.luaBrilho > 0) {
      const lua = situar(p.luaX, p.luaY), x = lua.x * L, y = lua.y * A, r = p.luaRaio * menor;
      halo(x, y, r * 5, p.luaCor, 0.3);
      disco(x, y, r, css(p.luaCor.map((v, i) => entre(p.alto[i]!, v, 0.12)) as Cor, p.luaBrilho));
      // Meio disco do lado aceso, mais ou menos a meia elipse do terminador. No hemisfério sul a crescente acende à esquerda.
      const { iluminada, crescente } = faseDaLua(Date.now()), fase = p.luaPropria > 0.95 ? FASE_DO_LOBO : iluminada, t = 1 - 2 * fase;
      c.save();
      c.translate(x, y);
      if (crescente && p.luaPropria <= 0.95) c.scale(-1, 1);
      c.fillStyle = css(p.luaCor, p.luaBrilho);
      c.beginPath();
      c.arc(0, 0, r, -Math.PI / 2, Math.PI / 2);
      c.ellipse(0, 0, Math.abs(t) * r, r, 0, Math.PI / 2, -Math.PI / 2, t > 0);
      c.fill();
      c.restore();
    }
    for (const [cor, base, alt] of [[p.serraLonge, 0.02, 0.075], [p.serraPerto, -0.035, 0.07]] as const) {
      const f = monte() * 9;
      c.fillStyle = css(cor.map((v) => v * (1 - 0.8 * eclipse)) as Cor);
      c.beginPath();
      c.moveTo(0, A);
      for (let x = 0; x <= L + 6; x += 6) {
        const u = x / A, n = 0.5 + 0.28 * Math.sin(u * 4.1 + f) + 0.15 * Math.sin(u * 9.7 + f * 3) + 0.07 * Math.sin(u * 23 + f * 5);
        c.lineTo(x, horiz - A * (base + alt * n));
      }
      c.lineTo(L, A);
      c.fill();
    }
    velar(p);
    if (regencia.clarao > 0.01) {
      const { x, y } = regencia.luzEm, f = Math.min(1, regencia.clarao);
      halo(x * L, y * A, Math.hypot(L, A) * (0.25 + 0.75 * f), p.luz, f);
      c.fillStyle = css(p.luz, f * f * 0.8);
      c.fillRect(0, 0, L, A);
    }
    op.aoPintar();
  }

  const reduzido = movimentoReduzido();
  let antesMs = 0, pintadoEm = 0;
  let virando: { para: Hora; tinta: Paleta } | null = null;
  function passo(agora: number) {
    pedido = 0;
    // Pintar isto custa caro sem placa: doze vezes por segundo bastam, e no eclipse, que é lento, também.
    if (agora - pintadoEm < 80) return pedir();
    pintadoEm = agora;
    const { vira } = regencia;
    if (vira) {
      if (virando?.para !== vira.para) virando = { para: vira.para, tinta: copiar(hora.tinta) };
      hora.tomar(vira.para, virando.tinta, vira.quanto);
    } else if (virando) {
      virando = null;
      hora.devolver();
    }
    const dt = antesMs ? Math.min(0.5, (agora - antesMs) / 1000) : 1 / 60;
    const alvo = useCeu.getState(), de = alvo.eclipse - eclipse;
    const v = dt * (reduzido ? 2 : de < 0 ? 0.65 : 0.27);
    eclipse = Math.abs(de) < v ? alvo.eclipse : eclipse + Math.sign(de) * v;
    const mudando = !virando && hora.andar(dt, alvo, reduzido ? 20 : 1);
    pintar(hora.tinta);
    const falta = mudando || eclipse !== alvo.eclipse;
    antesMs = falta ? agora : 0;
    if (falta) pedir();
  }
  const pedir = () => void (pedido ||= requestAnimationFrame(passo));
  let antes = useCeu.getState();
  const soltar = useCeu.subscribe((e) => {
    if (e.veu !== antes.veu) velar(hora.tinta);
    if (e.eclipse !== antes.eclipse || e.eclipseEm !== antes.eclipseEm || e.astroEm !== antes.astroEm || e.caminho !== antes.caminho) pedir();
    antes = e;
  });
  const largar = ceu.aoReger(pedir);
  const vigia = new ResizeObserver(pedir);
  vigia.observe(tela);
  pedir();
  return {
    definirHora(h: Hora) {
      hora.mudar(h);
      pedir();
    },
    parar() {
      cancelAnimationFrame(pedido);
      cronista.parar();
      ceu.vigiar(null);
      ceu.poupar(false);
      folha.remove();
      vigia.disconnect();
      soltar();
      largar();
    },
  };
}
