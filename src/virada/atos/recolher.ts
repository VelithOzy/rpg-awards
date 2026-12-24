import { POLO } from '@/ceu/contrato';
import type { Ponto } from '@/ceu/projecao';
import { ESTRELAS } from '@/dados/constelacao';
import { acaso, type CriarAto, golpe, lerpar, type PalcoDoAto, passo, prender } from '../ato';
import { telaDoAto } from '../enquadre';
import { marcasDe } from '../roteiro';
import { aquecer, brilho, carta, CAUDA, corpoDoDragao, cubica, dragaoDoMapa, faiscas, luaNaTela, prepararCartas, prepararGravura, PROPORCAO, risco } from './comum';

const VOLTA = Math.PI * 2;
/** Doze pessoas em volta de doze fogueiras. */
const VOZES = 12;
const VELA = '#ffc88a', CHAMA = '#ff9a4d', CLARA = '#fff3dc', PRATA = '#d9c8ff', CORDAO = '#ffe3ae', FUNDO = '#1a1038';
/** `luaRaio` da noite em src/ceu/paletas.ts. */
const LUA = 0.07;
/** Quantas voltinhas de letra tem um sussurro escrito. */
const LETRAS = 11;
/** Altura e bojo de cada tipo de letra. */
const PENA = [[13, 6], [30, 7], [12, 5.5], [11, -1.5], [-20, 6], [15, 7], [0, 0], [10, -1]] as const;

/** Os cantos onde a camada põe o som e o Pular (virada.css), em px: escrita nenhuma passa por cima deles. */
const PE = { esquerda: 210, direita: 140, alto: 66 } as const;

/** Noite: os sussurros sobem do chão como linhas de escrita, giram com as estrelas, dobram-se em cartas e somem num maço atrás da lua. */
export const recolher: CriarAto = (r) => {
  prepararCartas();
  prepararGravura(PRATA);
  const sobe = marcasDe(r, 'luz').map((m) => m.em);
  const fecha = marcasDe(r, 'recolhe')[0]!.em;
  const motivo = marcasDe(r, 'motivo').map((m) => m.em);
  const P = r.preludio;
  /** O maço parte com a primeira nota do título e entra atrás da lua na quarta. */
  const [parte, chega] = [motivo[0]!, motivo[3]!];
  /** A linha da voz `n` se dobra em carta, e a carta pousa no maço; a última pousa no próprio `recolhe`. */
  const pousa = (n: number) => fecha - 0.062 * (VOZES - 1 - n);
  const dobra = (n: number) => pousa(n) - 0.66;
  /** A fogueira de cada um se acende durante a contagem. */
  const fogueira = (n: number) => -P * (0.9 - 0.74 * (n / (VOZES - 1)));

  return {
    virar: { modo: 'desce', ms: 2800, x: 0.5, y: 0 },

    reger(t) {
      const { largura, altura } = telaDoAto(), disco = luaNaTela(largura, altura, LUA), lua = { x: disco.x / largura, y: disco.y / altura };
      const naLua = t > fecha + 1;
      return {
        desce: t < 0 ? 0.2 * passo(t, -P, -0.6) : 0,
        // As estrelas dão uma volta inteira, e o céu acaba onde começou.
        volta: VOLTA * passo(t, -P * 0.7, chega + 0.4),
        rastro: (0.8 - 0.25 * passo(t, 0.5, 2)) * passo(t, -P * 0.75, -0.4) * (1 - passo(t, fecha - 0.1, chega)),
        sombra: t < 0 ? 0.55 * passo(t, -P * 0.8, -0.3) : 0.6 * (1 - passo(t, fecha, chega)),
        clarao: 0.42 * golpe(t, 0, 0.07, 0.3) + 0.3 * golpe(t, fecha, 0.05, 0.26) + 0.24 * golpe(t, chega, 0.1, 0.5),
        feixes: 0.4 * golpe(t, chega, 0.25, 0.45),
        luzEm: t < fecha - 0.4 || naLua ? lua : POLO,
        ondas: [
          { ...lua, raio: Math.max(0, t) * 0.5, forca: t < 0 ? 0 : 0.7 * (1 - passo(t, 0.2, 2.2)) },
          { ...POLO, raio: Math.max(0, t - fecha) * 0.6, forca: 0.75 * golpe(t, fecha, 0.02, 0.4) },
          { ...lua, raio: Math.max(0, t - chega) * 0.45, forca: 0.6 * golpe(t, chega, 0.02, 0.5) },
        ],
      };
    },

    desenhar(t, p) {
      if (t < -P + 0.5) aquecer(p, PRATA);
      const c = cena(p);
      const some = 1 - 0.95 * passo(t, -P * 0.85, -P * 0.2) + 0.95 * passo(t, chega - 0.8, r.texto);
      const nota = (n: number) => motivo.reduce((s, em, i) => s + golpe(t, em + (n % 4) * 0.03, 0.06, 0.34) * (i === 4 ? 1 : 0.55), 0);
      if (t > chega - 1) corpoDoDragao(p, PRATA, 0.5, LUZES, passo(t, chega - 0.6, chega + 1) * (1 - passo(t, r.fim - 3, r.fim - 0.6)));
      dragaoDoMapa(p, some, t > parte ? (n) => Math.min(1, nota(n)) : undefined);
      fogueiras(t, p, c);
      if (t > 0 && t < fecha) trilhos(t, p, c);
      vozes(t, p, c);
      if (t > dobra(0) && t < chega + 0.1) maco(t, p, c);
      luaResponde(t, p);
    },
  };

  // ---------- medidas ----------
  interface Cena { u: number; centro: Ponto; raio: number; alto: number }
  function cena({ largura: L, altura: A }: PalcoDoAto): Cena {
    return { u: Math.min(L * 1.5, A) / 900, centro: { x: POLO.x * L, y: POLO.y * A }, raio: Math.min(A * 0.3, L * 0.41), alto: Math.min(A * 0.27, L * 0.44) };
  }
  /** Espalhadas pelo bosque, fora de ordem, para o olho ter de procurar a próxima. */
  function chao(n: number, { largura: L, altura: A }: PalcoDoAto): Ponto {
    const casa = (n * 5 + 2) % VOZES;
    const x = L * (0.07 + 0.86 * ((casa + 0.5 + 0.5 * (acaso(n) - 0.5)) / VOZES));
    const fundo = x < PE.esquerda || x > L - PE.direita ? Math.min(0.987, 1 - PE.alto / A) : 0.987;
    return { x, y: A * lerpar(0.912, fundo, (((n * 5) % 3) / 2 + 0.2 * acaso(n + 40)) / 1.2) };
  }
  function orbita(n: number) {
    return 0.62 + 0.38 * (((n * 7) % VOZES) / (VOZES - 1));
  }
  /** Onde a luz `n` está: larga o chão, é apanhada pela volta do céu e cai em espiral para o polo. */
  function lugar(n: number, t: number, p: PalcoDoAto, c: Cena): Ponto {
    const idade = t - sobe[n]!, o = chao(n, p);
    if (idade <= 0) return o;
    const aperta = passo(t, fecha - 2.4, fecha + 0.2);
    const a = (n / VOZES) * VOLTA + t * 0.75 + 1.9 * aperta ** 2, d = c.raio * orbita(n) * (1 - 0.42 * aperta);
    const q = { x: c.centro.x + Math.sin(a) * d, y: c.centro.y - Math.cos(a) * d };
    const k = passo(idade, 0, 1.75) ** 0.85;
    // Sai devagar e reto, como fumaça, antes de a volta a levar.
    return { x: lerpar(o.x + Math.sin(idade * 2 + n) * 14 * c.u, q.x, k), y: lerpar(o.y - 90 * c.u * idade, q.y, k) };
  }

  // ---------- o chão ----------
  function fogueiras(t: number, p: PalcoDoAto, c: Cena) {
    const { g } = p;
    g.globalCompositeOperation = 'lighter';
    for (let n = 0; n < VOZES; n++) {
      const o = chao(n, p), acende = passo(t, fogueira(n), fogueira(n) + 0.5), larga = golpe(t, sobe[n]!, 0.05, 0.22);
      const viva = acende * (1 - 0.8 * passo(t, sobe[n]!, sobe[n]! + 2)) * (1 - passo(t, fecha - 1, fecha + 1));
      if (viva <= 0.01 && larga <= 0.01) continue;
      const treme = 0.86 + 0.14 * Math.sin(t * 7.3 + n * 2.1) * Math.sin(t * 4.1 + n);
      brilho(g, o.x, o.y, (34 + 70 * larga) * c.u, CHAMA, (0.5 * treme) * viva + 0.8 * larga);
      brilho(g, o.x, o.y, (9 + 22 * larga) * c.u, CLARA, 0.9 * viva * treme + larga);
      g.fillStyle = VELA;
      g.globalAlpha = 0.9;
      faiscas(g, o.x, o.y, 15 * c.u, prender((t - sobe[n]!) / 0.55), 10, n);
    }
    g.globalCompositeOperation = 'source-over';
  }

  /** Os caminhos por onde as luzes giram, mal riscados, com um pino em cada passagem: o cilindro da caixa de música. */
  function trilhos(t: number, p: PalcoDoAto, c: Cena) {
    const { g } = p, aperta = 1 - 0.42 * passo(t, fecha - 2.4, fecha + 0.2), some = 1 - passo(t, fecha - 1.6, fecha - 0.4);
    g.strokeStyle = p.cores.metal;
    g.lineWidth = 0.8;
    for (let n = 0; n < VOZES; n++) {
      const k = passo(t, sobe[n]! + 0.6, sobe[n]! + 2.6);
      if (k <= 0) continue;
      const a = (n / VOZES) * VOLTA + t * 0.75 - Math.PI / 2;
      g.globalAlpha = 0.3 * k * some;
      g.beginPath();
      g.arc(c.centro.x, c.centro.y, c.raio * orbita(n) * aperta, a - 5.6 * k, a);
      g.stroke();
    }
  }

  // ---------- as vozes ----------
  /** Um sussurro escrito a pena: cada letra é uma laçada curta, alta, de perna para baixo, um arco ou um vão. `v` de 0 a 1 ao longo da linha. */
  function escrita(n: number, v: number, o: Ponto, p: PalcoDoAto): Ponto {
    // Na tela estreita a letra é miúda e a linha não passa da beira.
    const u = Math.min(p.altura / 900, 0.3 + p.largura / 1500), meia = 95 * u;
    const letra = Math.min(LETRAS - 1, Math.floor(v * LETRAS)), fase = (v * LETRAS - letra) * VOLTA;
    const [alta, laco] = PENA[letra ? Math.floor(acaso(n * 13 + letra * 7) * PENA.length) : 1]!;
    const largura = (138 + 50 * acaso(n + 9)) * u, sobe = ((1 - Math.cos(fase)) / 2) * alta * u;
    // Tudo um pouco deitado para a direita, e a linha nunca bem reta.
    return { x: prender(o.x, meia, p.largura - meia) + (v - 0.5) * largura + Math.sin(fase) * laco * u + sobe * 0.35, y: o.y - 26 * u - sobe - Math.sin(v * 5 + n) * 3.5 * u };
  }

  function vozes(t: number, p: PalcoDoAto, c: Cena) {
    const { g } = p;
    g.globalCompositeOperation = 'lighter';
    for (let n = 0; n < VOZES; n++) {
      const em = sobe[n]!, idade = t - em, escreve = passo(t, em - 1.25, em - 0.1), fimDaLinha = 1 - passo(t, dobra(n) + 0.1, dobra(n) + 0.42);
      if (escreve <= 0 || fimDaLinha <= 0) continue;
      const o = chao(n, p), quadro = passo(t, dobra(n) - 0.34, dobra(n) + 0.06);
      const solta = idade < 1.1;
      const N = quadro > 0 ? 40 : solta ? LETRAS * (p.leve ? 5 : 8) : p.leve ? 14 : 26;
      // No voo a linha encurta até virar um risco de luz.
      const cauda = lerpar(0.75, 1, passo(idade, 0.5, 2.5));
      const pontos: Ponto[] = [];
      const alvo = quadro > 0 ? pose(n, t, p, c) : null;
      for (let i = 0; i <= N; i++) {
        const v = i / N;
        if (idade < 0) {
          if (v > escreve) break;
          pontos.push(escrita(n, v, o, p));
          continue;
        }
        let q = lugar(n, t - (1 - v) * cauda, p, c);
        // Desfia da ponta para trás: cada pedaço da letra só larga o chão na sua vez.
        const k = solta ? passo(idade - (1 - v) * 0.5, 0, 0.55) : 1;
        if (k < 1) {
          const e = escrita(n, v, o, p);
          q = { x: lerpar(e.x, q.x, k), y: lerpar(e.y, q.y, k) };
        }
        if (alvo) {
          const b = beirada(v, alvo);
          q = { x: lerpar(q.x, b.x, quadro), y: lerpar(q.y, b.y, quadro) };
        }
        pontos.push(q);
      }
      if (pontos.length < 2) continue;
      const voa = passo(idade, 0.2, 1.6), cor = VELA;
      const perfil = (v: number) => lerpar(0.45 + 0.4 * Math.abs(Math.sin(v * LETRAS * Math.PI)), quadro > 0 ? lerpar(CAUDA(v), 0.5, quadro) : CAUDA(v), voa);
      g.fillStyle = CHAMA;
      g.globalAlpha = 0.3 * fimDaLinha;
      risco(g, pontos, 15 * c.u, perfil);
      g.fillStyle = cor;
      g.globalAlpha = (idade < 0 ? 0.9 : 1) * fimDaLinha;
      risco(g, pontos, lerpar(2.4, 5.6, voa) * Math.max(0.7, c.u), perfil);
      const ponta = pontos.at(-1)!, larga = golpe(t, em, 0.05, 0.3);
      if (quadro < 1) {
        brilho(g, ponta.x, ponta.y, (idade < 0 ? 10 : 36 + 34 * larga) * c.u, VELA, (0.85 + larga) * fimDaLinha * (1 - quadro));
        brilho(g, ponta.x, ponta.y, (idade < 0 ? 3.5 : 9) * c.u, CLARA, fimDaLinha * (1 - quadro));
      }
    }
    g.globalCompositeOperation = 'source-over';
  }

  // ---------- as cartas ----------
  interface Pose extends Ponto { alto: number; giro: number; vira: number }
  /** A carta `n`: nasce onde a luz estava, vira no ar e cai no maço um pouco torta; no fecho todas se alinham. */
  function pose(n: number, t: number, p: PalcoDoAto, c: Cena): Pose {
    const de = lugar(n, Math.min(t, dobra(n) + 0.3), p, c);
    const k = passo(t, dobra(n) + 0.12, pousa(n)) ** 1.25, alinha = passo(t, fecha - 0.02, fecha + 0.1);
    const torta = (acaso(n * 3 + 1) - 0.5) * 0.34 * (1 - alinha), pilha = (n - VOZES / 2) * 0.9 * c.u;
    const rodopio = (n % 2 ? 1 : -1) * 2.1;
    return {
      x: lerpar(de.x, c.centro.x + pilha + torta * 40 * c.u, k), y: lerpar(de.y, c.centro.y - pilha, k) - Math.sin(Math.PI * k) * 26 * c.u,
      alto: lerpar(c.alto * 0.36, c.alto, k), giro: lerpar(rodopio, torta, k), vira: VOLTA * (1 - passo(t, dobra(n), pousa(n) - 0.06)),
    };
  }
  /** Um ponto na beira da carta, dando a volta com `v`. */
  function beirada(v: number, { x, y, alto, giro, vira }: Pose): Ponto {
    const l = alto * PROPORCAO * Math.max(0.03, Math.abs(Math.cos(vira))), meia = l + alto;
    let d = (v * 2 * meia) % (2 * meia), px: number, py: number;
    if (d < l) [px, py] = [d - l / 2, -alto / 2];
    else if ((d -= l) < alto) [px, py] = [l / 2, d - alto / 2];
    else if ((d -= alto) < l) [px, py] = [l / 2 - d, alto / 2];
    else [px, py] = [-l / 2, alto / 2 - (d - l)];
    const [co, s] = [Math.cos(giro), Math.sin(giro)];
    return { x: x + px * co - py * s, y: y + px * s + py * co };
  }

  function maco(t: number, p: PalcoDoAto, c: Cena) {
    const { g } = p, lua = luaNaTela(p.largura, p.altura, LUA);
    // Sobe num arco e encolhe até caber inteiro atrás do disco.
    const k = passo(t, parte - 0.1, chega) ** 1.1;
    const via = cubica(c.centro, { x: c.centro.x + 60 * c.u, y: c.centro.y - 200 * c.u }, { x: lua.x + 190 * c.u, y: lua.y - 40 * c.u }, lua, k);
    const escala = lerpar(1, (lua.raio * 1.25) / c.alto, k ** 0.8), bate = golpe(t, fecha, 0.04, 0.16) + 0.6 * golpe(t, parte, 0.05, 0.3);
    if (t >= fecha && t < fecha + 1.2) {
      g.globalCompositeOperation = 'lighter';
      g.fillStyle = VELA;
      g.globalAlpha = 0.85;
      faiscas(g, c.centro.x, c.centro.y, c.alto * 0.7, (t - fecha + 0.03) / 1.1, p.leve ? 20 : 48, 0.1);
      g.globalCompositeOperation = 'source-over';
    }
    g.save();
    if (k > 0.4) {
      g.beginPath();
      g.rect(0, 0, p.largura, p.altura);
      g.arc(lua.x, lua.y, lua.raio * 0.985, 0, VOLTA);
      g.clip('evenodd');
    }
    const cheio = passo(t, fecha - 0.9, fecha), adeus = 1 - passo(k, 0.7, 1);
    g.globalCompositeOperation = 'lighter';
    brilho(g, via.x, via.y, c.alto * escala * (1.15 + 0.5 * bate), VELA, (0.42 * cheio + 0.5 * bate) * (0.4 + 0.6 * adeus));
    // Um rastro de pó de ouro enquanto sobe.
    if (k > 0) for (let j = 0; j < (p.leve ? 8 : 26); j++) {
      const nasce = lerpar(parte, chega, (j + acaso(j)) / 27), idade = t - nasce;
      if (idade <= 0 || idade > 1.3) continue;
      const kk = passo(nasce, parte - 0.1, chega) ** 1.1;
      const q = cubica(c.centro, { x: c.centro.x + 60 * c.u, y: c.centro.y - 200 * c.u }, { x: lua.x + 190 * c.u, y: lua.y - 40 * c.u }, lua, kk);
      const m = c.alto * lerpar(0.3, 0.05, kk);
      brilho(g, q.x + (acaso(j + 60) - 0.5) * m * 1.6, q.y + (acaso(j + 90) - 0.5) * m + 46 * c.u * idade, 5 * c.u, CLARA, 0.9 * (1 - idade / 1.3));
    }
    g.globalCompositeOperation = 'source-over';
    g.translate(via.x, via.y);
    g.rotate(Math.sin(Math.PI * k) * 0.24 + 0.02 * Math.sin(t * 1.6) * (1 - k));
    g.scale(escala * (1 + 0.05 * bate), escala * (1 + 0.05 * bate));
    g.translate(-c.centro.x, -c.centro.y);
    const deitadas = [...Array(VOZES).keys()].filter((n) => t > dobra(n) - 0.04);
    for (const n of deitadas) {
      const q = pose(n, t, p, c);
      // Sombra fina entre uma carta e outra: é ela que dá espessura ao maço.
      if (t > pousa(n) - 0.3) {
        g.save();
        g.translate(q.x + 1.6 * c.u, q.y + 1.8 * c.u);
        g.rotate(q.giro);
        g.globalAlpha = 0.5 * passo(t, pousa(n) - 0.3, pousa(n));
        g.fillStyle = FUNDO;
        g.fillRect((-q.alto * PROPORCAO) / 2, -q.alto / 2, q.alto * PROPORCAO, q.alto);
        g.restore();
      }
      carta(g, q.x, q.y, q.alto, q.giro, q.vira, passo(t, dobra(n) - 0.04, dobra(n) + 0.16));
    }
    if (t > fecha) amarrar(t, g, { x: c.centro.x + (VOZES / 2 - 1) * 0.9 * c.u, y: c.centro.y - (VOZES / 2 - 1) * 0.9 * c.u }, c.alto);
    g.restore();
  }

  /** O cordão dá a volta no maço, cruza no meio e se fecha em laço. */
  function amarrar(t: number, g: CanvasRenderingContext2D, o: Ponto, alto: number) {
    const l = alto * PROPORCAO, grosso = alto * 0.021;
    const [deitado, empe, laco] = [passo(t, fecha + 0.08, fecha + 0.42), passo(t, fecha + 0.3, fecha + 0.68), passo(t, fecha + 0.6, fecha + 1.05)];
    const tira = (pontos: Ponto[], w = grosso) => {
      for (const [cor, k] of [[FUNDO, 1.9], [CORDAO, 1]] as const) {
        g.fillStyle = cor;
        g.globalAlpha = k > 1 ? 0.6 : 1;
        risco(g, pontos, w * k, (v) => 0.75 + 0.25 * Math.sin(Math.PI * v));
      }
    };
    g.save();
    g.translate(o.x, o.y);
    if (deitado > 0) tira([{ x: -l / 2, y: 0 }, { x: -l / 2 + (l * deitado) / 2, y: 0 }, { x: -l / 2 + l * deitado, y: 0 }]);
    if (empe > 0) tira([{ x: 0, y: -alto / 2 }, { x: 0, y: -alto / 2 + (alto * empe) / 2 }, { x: 0, y: -alto / 2 + alto * empe }]);
    if (laco > 0) {
      const s = alto * 0.17 * laco * (1 + 0.12 * Math.sin(Math.PI * laco));
      for (const lado of [-1, 1]) {
        // A ponta solta e a alça, uma de cada lado do nó.
        tira(Array.from({ length: 10 }, (_, i) => cubica({ x: 0, y: 0 }, { x: lado * s * 0.3, y: s * 0.5 }, { x: lado * s * 0.9, y: s * 0.6 }, { x: lado * s * 0.75, y: s * 1.35 }, i / 9)), grosso * 0.85);
        tira(Array.from({ length: 17 }, (_, i) => cubica({ x: 0, y: 0 }, { x: lado * s * 1.5, y: -s * 1.25 }, { x: lado * s * 2, y: s * 0.35 }, { x: 0, y: 0 }, i / 16)));
      }
      g.fillStyle = CORDAO;
      g.globalAlpha = 1;
      g.beginPath();
      g.ellipse(0, 0, grosso * 1.5 * laco, grosso * 1.25 * laco, 0, 0, VOLTA);
      g.fill();
    }
    g.restore();
  }

  /** A lua guarda o maço: um aro de riscos curtos, como o halo das gravuras. */
  function luaResponde(t: number, p: PalcoDoAto) {
    const f = golpe(t, chega, 0.08, 0.6), k = prender((t - chega) / 1.6);
    if (f < 0.01) return;
    const { g } = p, lua = luaNaTela(p.largura, p.altura, LUA), N = p.leve ? 36 : 84;
    g.globalCompositeOperation = 'lighter';
    g.fillStyle = CLARA;
    g.globalAlpha = Math.min(1, f);
    for (let i = 0; i < N; i++) {
      const a = (i / N) * VOLTA, longo = i % 4 ? 0.2 : 0.42, r0 = lua.raio * (1.1 + 0.16 * k), r1 = r0 + lua.raio * longo * (1 - k * 0.7);
      const [co, s] = [Math.cos(a), Math.sin(a)];
      risco(g, [{ x: lua.x + co * r0, y: lua.y + s * r0 }, { x: lua.x + co * r1, y: lua.y + s * r1 }], 2.4 * Math.max(0.7, lua.raio / 60), (v) => 1 - v);
    }
    g.globalCompositeOperation = 'source-over';
  }
};

const LUZES = ESTRELAS.map((e) => ({ x: e.x, y: e.y, forca: 0 }));
