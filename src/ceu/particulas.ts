import { folego } from '@/ui/folego';
import { ceu, type EfeitoCeu } from './contrato';
import { criarProgramas, type Programa } from './gl';
import { tamanhoDaJanela } from './relogio';
import { SIGILOS } from './sigilos';

/** Tipos de desenho, iguais aos do shader. */
const T = { brasa: 0, estrela: 1, folha: 2, sigilo: 3, risco: 4, anel: 5, clarao: 6 } as const;
type RGB = [number, number, number];

interface Particula {
  tipo: number;
  x: number; y: number; vx: number; vy: number;
  /** Meio tamanho em px, no começo e no fim da vida. */
  tam: number; tamFim: number;
  ang: number; giro: number;
  /** Rotação em torno do próprio eixo: é o que faz a folha brilhar. */
  vira: number; viraV: number;
  cor: RGB; alfa: number;
  idade: number; vida: number;
  /** Fração da vida gasta para aparecer e para sumir. */
  entra: number; sai: number;
  arrasto: number; peso: number; balanco: number;
  semente: number; esticar: number; casa: number;
  /** Faísca de reação: solta brasas ao subir. */
  rastro: number;
}

const VS = /* glsl */ `#version 300 es
layout(location=0) in vec4 a0; layout(location=1) in vec4 a1; layout(location=2) in vec4 a2; layout(location=3) in vec2 a3;
uniform vec2 uTela; uniform float uDpr;
out vec2 vUv; out vec2 vCru; flat out vec4 vCor; flat out vec4 vJ; flat out vec2 vK; flat out float vPx;
void main(){
  vec2 q=vec2(gl_VertexID&1,gl_VertexID>>1)*2.-1.; vCru=q;
  vec2 e=vec2(1.+a3.x,1.); if(a2.x==2.) e.y=max(.10,abs(cos(a2.y)));
  vec2 p=q*a0.z*e; float c=cos(a0.w), s=sin(a0.w); p=mat2(c,s,-s,c)*p+a0.xy;
  vec2 n=p/uTela*2.-1.; gl_Position=vec4(n.x,-n.y,0.,1.);
  vUv=q; vCor=a1; vJ=a2; vK=a3; vPx=1./(a0.z*uDpr);
}`;

const FS = /* glsl */ `#version 300 es
precision highp float;
in vec2 vUv; in vec2 vCru; flat in vec4 vCor; flat in vec4 vJ; flat in vec2 vK; flat in float vPx;
uniform sampler2D uAtlas; uniform float uDia;
out vec4 o;
float ponta(vec2 p,float L,float w){ p=abs(p); float t=1.-p.x/L; return t<=0.?0.:smoothstep(w*t*t+vPx,w*t*t-vPx*.4,p.y)*(.4+.6*t); }
float ac(float n){ return fract(sin(n*91.7+vJ.z*37.1)*4758.5); }
void main(){
  float d=length(vUv), a=0., corpo=0.; vec3 c=vCor.rgb; int t=int(vJ.x+.5);
  if(t==0){ a=exp(-d*d*7.)*.75+smoothstep(.34,.14,d); a*=smoothstep(1.,.75,d); corpo=smoothstep(.3,.1,d); c=mix(c,vec3(1.,.98,.92),corpo*.6*(1.-uDia)); }
  else if(t==1){ vec2 g=mat2(.7071,.7071,-.7071,.7071)*vUv;
    a=max(max(ponta(vUv,1.,.11),ponta(vUv.yx,1.,.11)),.85*max(ponta(g,.56,.075),ponta(g.yx,.56,.075)));
    a+=smoothstep(.13+vPx,.13,d)+exp(-d*7.)*.35*smoothstep(1.,.6,d); a+=.6*smoothstep(vPx*1.4,0.,abs(d-.31)); corpo=min(1.,a); c=mix(c,vec3(1.,.99,.94),smoothstep(.3,0.,d)*(1.-uDia)); }
  else if(t==2){ // Ouro batido: folha de louro com nervura, ou lasca de folha metálica. Clareia quando a face passa pela luz.
    vec2 u=vUv; float s=vJ.z, forma, nerv=0.;
    if(s<.62){ u.y+=.16*(1.-u.x*u.x)*(s-.31)*3.; float w=.50*pow(max(0.,1.-u.x*u.x),.8)*(1.-.28*u.x); forma=abs(u.y)-w;
      nerv=smoothstep(.035+vPx,.0,abs(u.y))*.8+.45*smoothstep(.72,.95,sin((u.x*1.0+abs(u.y)*1.1)*24.)*.5+.5)*step(.05,abs(u.y)); }
    else { vec2 v=mat2(.92,.39,-.39,.92)*u; forma=max(abs(v.x)*.92+.07*sin(v.y*7.+s*40.)+.03*sin(v.y*19.+s*9.),abs(v.y)*1.35+.08*sin(v.x*6.+s*70.)+.03*sin(v.x*17.))-.66;
      nerv=.5*smoothstep(.06,.0,abs(sin(u.x*2.6+u.y*3.4+s*31.))*.5); }
    a=smoothstep(vPx*1.2,-vPx*1.2,forma); corpo=a; float face=cos(vJ.y);
    float onda=.5+.5*sin(u.x*3.2+u.y*2.+s*30.);
    float luz=.66+.36*abs(face)+.22*(onda-.5); float cl=pow(max(0.,cos(vJ.y+onda*.6-.5)),22.);
    c=mix(c,c*c*(1.6-.6*c),.6); c*=luz*(face<0.?vec3(.92,.80,.66):vec3(1.12,1.08,1.)); c*=1.-.34*nerv; c+=vec3(1.,.90,.62)*cl*(1.-.5*nerv); c*=mix(.80,1.,smoothstep(0.,-.10,forma)); }
  else if(t==3){ vec2 u=(vUv*.5+.5); vec2 casa=vec2(mod(vK.y,4.),floor(vK.y/4.)); u=(u+casa)/4.;
    float m=textureLod(uAtlas,u,max(0.,log2(vPx*64.*1.))).a, g=textureLod(uAtlas,u,4.).a; corpo=smoothstep(.35,.65,m);
    a=max(corpo,g*.42); c=mix(c,vec3(1.,.985,.95),corpo*.28*(1.-uDia)); }
  else if(t==4){ float x=vUv.x*.5+.5, w=.55*x*x+.04; a=smoothstep(w,w*.2,abs(vUv.y))*x*x*smoothstep(1.,.93,x); corpo=a*x; c=mix(c,vec3(1.,.98,.93),x*x*.55*(1.-uDia)); }
  else if(t==5){ // Onda: aro fino e um círculo de traços, como o halo de uma estampa.
    float an=atan(vUv.y,vUv.x)/6.2831853, N=96., k=floor(an*N); float comp=.05+.13*ac(k)+.05*step(mod(k,3.),.5);
    float px=vPx*1.2; float q=(d-.80)/comp, lar=.17*(1.-q); float tr=smoothstep(lar+N*vPx/(6.28*d+.01),lar,abs(fract(an*N)-.5))*step(0.,q)*step(q,1.)*(1.-.5*q);
    a=smoothstep(px*1.3,0.,abs(d-.76))+.4*smoothstep(px,0.,abs(d-.735))+tr*.85+.10*smoothstep(.3,.76,d)*step(d,.76)*(1.-uDia); corpo=min(1.,a); }
  else { a=exp(-d*4.2)*.9+.05/(d*d*9.+.05)*.6; a+=(exp(-abs(vUv.y)*60.-abs(vUv.x)*3.)+exp(-abs(vUv.x)*60.-abs(vUv.y)*4.)*.6)*.8; a*=smoothstep(1.,.55,d); c=mix(c,vec3(1.,.985,.94),exp(-d*7.)*(1.-uDia)); }
  a=min(a,1.6)*vCor.a; if(a<.003) discard;
  // vJ.w: quanto a partícula tapa o que está atrás. 0 só soma luz.
  float solido=max(vJ.w,uDia*.85)*clamp(mix(a,corpo*vCor.a,.7),0.,1.);
  o=vec4(c*a,solido);
}`;

const FLOATS = 14;
const MAX = 1600;
const CASA = 128; // px de cada sigilo no atlas 4x4

/** Lê qualquer cor CSS, inclusive `var(--nome)`. */
function leitorDeCor() {
  const c = document.createElement('canvas');
  c.width = c.height = 1;
  const x = c.getContext('2d', { willReadFrequently: true });
  return (cor: string | undefined, padrao: string): RGB => {
    if (!x) return [1, 0.85, 0.5];
    const estilo = getComputedStyle(document.documentElement);
    const pronta = (cor ?? padrao).replace(/var\((--[\w-]+)[^)]*\)/g, (_, n: string) => estilo.getPropertyValue(n).trim());
    x.fillStyle = '#ffd98a'; // Fica se a cor for inválida.
    x.fillStyle = pronta;
    x.fillRect(0, 0, 1, 1);
    const [r, g, b] = x.getImageData(0, 0, 1, 1).data;
    return [r! / 255, g! / 255, b! / 255];
  };
}

/** Quanto de cada explosão e de cada chuva, conforme o fôlego. */
const QUANTAS = [0.45, 0.75, 1] as const;

/**
 * Partículas acima do conteúdo. Placa e programa só são pedidos no primeiro efeito, ou quando a página já descansou:
 * na abertura, disputariam com o céu.
 */
export function criarParticulas(novaTela: () => HTMLCanvasElement, reduzido: boolean) {
  let pincel: ReturnType<typeof criarPincel> | null = null;
  const pegar = () => (pincel ??= criarPincel(novaTela(), reduzido));
  const espera = setTimeout(() => ('requestIdleCallback' in window ? requestIdleCallback(() => vivo && pegar(), { timeout: 5000 }) : pegar()), 5000);
  let vivo = true;
  const soltar = ceu.aoEfeito((e) => {
    if (e.tipo !== 'salto' && e.tipo !== 'cadente') pegar().receber(e);
  });
  return {
    parar() {
      vivo = false;
      clearTimeout(espera);
      soltar();
      pincel?.parar();
    },
  };
}

/** O laço só existe enquanto houver o que mostrar. */
function criarPincel(tela: HTMLCanvasElement, reduzido: boolean) {
  const caixa = tela.parentElement!;
  const talvez = tela.getContext('webgl2', { alpha: true, premultipliedAlpha: true, antialias: false, depth: false });
  if (!talvez) return { receber() {}, parar() {} };
  const gl: WebGL2RenderingContext = talvez;
  const lerCor = leitorDeCor();
  const ruido = Math.random;
  const faixa = (a: number, b: number) => a + ruido() * (b - a);

  let prog: Programa | null = null;
  let vao: WebGLVertexArrayObject | null = null, buffer: WebGLBuffer | null = null, atlas: WebGLTexture | null = null;
  const dados = new Float32Array(MAX * FLOATS);
  let n = 0;
  const vivas: Particula[] = [];
  const cometas: { de: [number, number]; meio: [number, number]; para: [number, number]; cor: RGB; t: number; dura: number; solta: number }[] = [];
  const chuvas: { ate: number; ritmo: number; sobra: number; cores: RGB[] }[] = [];
  const casas = new Map<string, number>();
  let proximaCasa = 0;
  let pedido = 0, ultimo = 0, vivo = true, L = 0, A = 0;

  async function preparar() {
    const { p } = await criarProgramas(gl, { p: [VS, FS] });
    if (!vivo) return;
    vao = gl.createVertexArray();
    gl.bindVertexArray(vao);
    buffer = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
    gl.bufferData(gl.ARRAY_BUFFER, dados.byteLength, gl.DYNAMIC_DRAW);
    [4, 4, 4, 2].forEach((tam, i) => {
      gl.enableVertexAttribArray(i);
      gl.vertexAttribPointer(i, tam, gl.FLOAT, false, FLOATS * 4, i * 16);
      gl.vertexAttribDivisor(i, 1);
    });
    atlas = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, atlas);
    gl.texStorage2D(gl.TEXTURE_2D, 5, gl.RGBA8, CASA * 4, CASA * 4);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    casas.clear();
    proximaCasa = 0;
    prog = p;
    if (vivas.length || cometas.length || chuvas.length) acordar();
  }

  /** Desenha o sigilo no atlas uma vez e devolve a casa. Com 16 ocupadas, recicla a mais antiga. */
  function casaDe(sigilo: string): number {
    const caminho = SIGILOS[sigilo] ?? sigilo;
    const ja = casas.get(caminho);
    if (ja !== undefined) return ja;
    const c = document.createElement('canvas');
    c.width = c.height = CASA;
    const x = c.getContext('2d')!;
    // Folga em volta para o brilho não encostar no vizinho.
    const folga = 26, k = (CASA - folga * 2) / 24;
    x.setTransform(k, 0, 0, k, folga, folga);
    x.fillStyle = '#fff';
    x.fill(new Path2D(caminho), 'evenodd');
    const casa = proximaCasa++ % 16;
    for (const [nome, i] of casas) if (i === casa) casas.delete(nome);
    casas.set(caminho, casa);
    gl.bindTexture(gl.TEXTURE_2D, atlas);
    gl.texSubImage2D(gl.TEXTURE_2D, 0, (casa % 4) * CASA, Math.floor(casa / 4) * CASA, gl.RGBA, gl.UNSIGNED_BYTE, c);
    gl.generateMipmap(gl.TEXTURE_2D);
    return casa;
  }

  const criar = (p: Partial<Particula> & Pick<Particula, 'tipo' | 'x' | 'y' | 'tam' | 'cor' | 'vida'>) => {
    if (vivas.length >= MAX - 200) return;
    vivas.push({
      vx: 0, vy: 0, tamFim: p.tam, ang: 0, giro: 0, vira: 0, viraV: 0, alfa: 1, idade: 0, entra: 0.05, sai: 0.5,
      arrasto: 0, peso: 0, balanco: 0, semente: ruido(), esticar: 0, casa: 0, rastro: 0, ...p,
    });
  };
  const clarear = (c: RGB, t: number): RGB => c.map((v) => v + (1 - v) * t) as RGB;

  function folha(x: number, y: number, vx: number, vy: number, cor: RGB, vida: number, tam: number) {
    criar({
      tipo: T.folha, x, y, vx, vy, cor, vida, tam, ang: ruido() * 6.3, giro: faixa(-1.4, 1.4), vira: ruido() * 6.3,
      viraV: faixa(2.2, 6.5) * (ruido() < 0.5 ? -1 : 1), entra: 0.02, sai: 0.12, balanco: faixa(18, 46),
    });
  }

  function explodir(x: number, y: number, cor: RGB, forca: number) {
    const forte = Math.min(2.2, Math.max(0.2, forca)), r = Math.sqrt(forte), f = forte * QUANTAS[folego()], ouro = lerCor('#ffc95c', '#ffd98a');
    criar({ tipo: T.clarao, x, y, tam: 190 * r, tamFim: 300 * r, cor, vida: 0.85, entra: 0.06, sai: 0.92, alfa: 0.95 });
    criar({ tipo: T.anel, x, y, tam: 24 * r, tamFim: 240 * r, cor: clarear(cor, 0.25), vida: 1.05, entra: 0.02, sai: 0.8, alfa: 0.8, giro: 0.35 });
    for (let i = 0; i < 60 * f; i++) {
      const a = ruido() * 6.2832, v = faixa(220, 1150) * r;
      criar({
        tipo: T.risco, x: x + Math.cos(a) * 10, y: y + Math.sin(a) * 10, vx: Math.cos(a) * v, vy: Math.sin(a) * v, ang: a, tam: faixa(2.4, 5.2),
        tamFim: 1, cor: ruido() < 0.35 ? ouro : clarear(cor, ruido() * 0.4), vida: faixa(0.5, 1.3), arrasto: 2.4, peso: 130, esticar: 6,
      });
    }
    for (let i = 0; i < 16 * f; i++) {
      const a = ruido() * 6.2832, v = faixa(140, 720) * r;
      criar({
        tipo: T.estrela, x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, ang: faixa(-0.3, 0.3), giro: faixa(-0.8, 0.8), tam: faixa(9, 24),
        tamFim: 3, cor: ruido() < 0.5 ? ouro : clarear(cor, 0.3), vida: faixa(0.9, 1.9), arrasto: 2.1, peso: 26, entra: 0.12, sai: 0.55,
      });
    }
    for (let i = 0; i < 80 * f; i++) {
      const a = ruido() * 6.2832, v = faixa(30, 620) * r;
      criar({
        tipo: T.brasa, x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, tam: faixa(3, 9), tamFim: 1.2, cor: ruido() < 0.4 ? ouro : clarear(cor, ruido() * 0.4),
        vida: faixa(0.8, 2.2), arrasto: 1.8, peso: -16, balanco: 12, sai: 0.7,
      });
    }
    for (let i = 0; i < 16 * f; i++) {
      const a = faixa(-3, -0.14), v = faixa(180, 620) * r;
      folha(x, y, Math.cos(a) * v, Math.sin(a) * v, ouro, faixa(1.4, 2.6), faixa(6, 13));
      Object.assign(vivas[vivas.length - 1]!, { arrasto: 1.6, peso: 260, sai: 0.35 });
    }
  }

  function receber(e: Exclude<EfeitoCeu, { tipo: 'salto' | 'cadente' }>) {
    medir();
    if (e.tipo === 'explosao') {
      const cor = lerCor(e.cor, 'var(--luz)');
      if (reduzido) criar({ tipo: T.clarao, x: e.x, y: e.y, tam: 150, cor, vida: 0.7, entra: 0.3, sai: 0.7, alfa: 0.7 });
      else explodir(e.x, e.y, cor, e.forca ?? 1);
    } else if (e.tipo === 'cometa') {
      const cor = lerCor(e.cor, 'var(--luz)');
      if (reduzido) criar({ tipo: T.clarao, x: e.para.x, y: e.para.y, tam: 90, cor, vida: 0.9, entra: 0.3, sai: 0.6, alfa: 0.8 });
      else {
        const dx = e.para.x - e.de.x, dy = e.para.y - e.de.y, dist = Math.hypot(dx, dy) || 1;
        // Arco para o lado que sobe: o voto é lançado, não empurrado.
        const lado = dx >= 0 ? 1 : -1, arco = Math.min(260, dist * 0.26);
        cometas.push({
          de: [e.de.x, e.de.y], para: [e.para.x, e.para.y], cor, t: 0, dura: Math.max(0.2, (e.ms ?? 1100) / 1000), solta: 0,
          meio: [(e.de.x + e.para.x) / 2 + (dy / dist) * lado * arco, (e.de.y + e.para.y) / 2 - (dx / dist) * lado * arco],
        });
        criar({ tipo: T.clarao, x: e.de.x, y: e.de.y, tam: 60, tamFim: 90, cor, vida: 0.4, entra: 0.1, sai: 0.8, alfa: 0.7 });
      }
    } else if (e.tipo === 'chuva') {
      const cores = (e.cores?.length ? e.cores : ['#ffd76e', '#f0b03c', '#fff0bf', '#d98a35']).map((c) => lerCor(c, '#ffd76e'));
      if (reduzido) {
        for (let i = 0; i < 26; i++) {
          folha(ruido() * L, ruido() * A * 0.8, 0, 0, cores[i % cores.length]!, 2.6, faixa(6, 11));
          Object.assign(vivas[vivas.length - 1]!, { giro: 0, viraV: 0, balanco: 0, entra: 0.25, sai: 0.35 });
        }
      } else {
        const s = Math.max(0.3, (e.ms ?? 5000) / 1000);
        chuvas.push({ ate: s, ritmo: Math.min(120, 26 + L * 0.058) * QUANTAS[folego()], sobra: 10, cores });
      }
    } else {
      const cor = lerCor(e.cor, 'var(--luz)');
      const p = { tipo: T.sigilo, cor, tam: faixa(36, 48), casa: -1, semente: ruido() };
      const x = e.x ?? faixa(0.08, 0.92) * L;
      // A casa só existe depois que o programa compila; até lá, guarda o nome.
      nomes.set(p.semente, e.sigilo);
      if (reduzido) criar({ ...p, x, y: A * faixa(0.62, 0.8), vida: 1.6, entra: 0.2, sai: 0.4 });
      else {
        const vida = faixa(2.5, 3.5);
        criar({ ...p, x, y: A + 30, vy: (-A * faixa(0.62, 0.92)) / vida, vida, entra: 0.08, sai: 0.36, ang: faixa(-0.25, 0.25), giro: faixa(-0.12, 0.12), balanco: faixa(14, 34), rastro: 1 });
      }
    }
    acordar();
  }
  const nomes = new Map<number, string>();

  function medir() {
    ({ largura: L, altura: A } = tamanhoDaJanela());
  }
  function dimensionar() {
    medir();
    const k = Math.min(devicePixelRatio || 1, L * A > 2.2e6 || folego() < 2 ? 1 : 1.5), w = Math.round(L * k), h = Math.round(A * k);
    if (tela.width !== w || tela.height !== h) {
      tela.width = w;
      tela.height = h;
    }
    return k;
  }

  /** x, y, meio tamanho, ângulo, cor, alfa, tipo, virada, semente, solidez, esticar, casa. */
  function por(x: number, y: number, tam: number, ang: number, c: RGB, alfa: number, tipo: number, vira: number, sem: number, solidez: number, esticar: number, casa: number) {
    if (n >= MAX) return;
    const i = n++ * FLOATS;
    dados[i] = x; dados[i + 1] = y; dados[i + 2] = tam; dados[i + 3] = ang;
    dados[i + 4] = c[0]; dados[i + 5] = c[1]; dados[i + 6] = c[2]; dados[i + 7] = alfa;
    dados[i + 8] = tipo; dados[i + 9] = vira; dados[i + 10] = sem; dados[i + 11] = solidez;
    dados[i + 12] = esticar; dados[i + 13] = casa;
  }

  function andar(dt: number, agora: number) {
    for (let i = chuvas.length - 1; i >= 0; i--) {
      const c = chuvas[i]!;
      c.ate -= dt;
      c.sobra += c.ritmo * dt;
      while (c.sobra >= 1) {
        c.sobra--;
        const perto = ruido() ** 2.2, vy = faixa(95, 150) + 130 * perto;
        folha(faixa(-0.05, 1.05) * L, -24, faixa(-14, 30), vy, c.cores[Math.floor(ruido() * c.cores.length)]!, (A + 80) / vy, 6 + 13 * perto);
      }
      if (c.ate <= 0) chuvas.splice(i, 1);
    }

    for (let i = cometas.length - 1; i >= 0; i--) {
      const c = cometas[i]!;
      c.t += dt / c.dura;
      const ease = (t: number) => (t < 0.5 ? 3.2 * t ** 2.7 : 1 - (2 * (1 - t)) ** 2.1 / 2);
      const em = (t: number): [number, number] => {
        const u = Math.min(1, Math.max(0, t)), k = 1 - u;
        return [0, 1].map((j) => k * k * c.de[j]! + 2 * k * u * c.meio[j]! + u * u * c.para[j]!) as [number, number];
      };
      const cabeca = Math.min(1, Math.max(0, ease(Math.min(1, c.t))));
      if (c.t >= 1.25) {
        cometas.splice(i, 1);
        continue;
      }
      if (c.t >= 1 && c.solta >= 0) {
        // Pouso: aro, clarão e umas poucas fagulhas.
        c.solta = -1;
        const [x, y] = c.para;
        criar({ tipo: T.clarao, x, y, tam: 120, tamFim: 170, cor: c.cor, vida: 0.7, entra: 0.08, sai: 0.88, alfa: 0.9 });
        criar({ tipo: T.anel, x, y, tam: 10, tamFim: 78, cor: clarear(c.cor, 0.3), vida: 0.9, entra: 0.03, sai: 0.8, alfa: 0.85, giro: 0.4 });
        criar({ tipo: T.estrela, x, y, tam: 34, tamFim: 12, cor: clarear(c.cor, 0.5), vida: 1.1, entra: 0.08, sai: 0.7 });
        for (let k = 0; k < 16; k++) {
          const a = ruido() * 6.2832, v = faixa(50, 300);
          criar({ tipo: T.risco, x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, ang: a, tam: faixa(1.2, 2.4), tamFim: 0.6, cor: c.cor, vida: faixa(0.4, 0.9), arrasto: 3, esticar: 4 });
        }
      }
      // Cauda: contas próximas o bastante para lerem como um fio contínuo.
      const comprimento = 0.30 * Math.sin(Math.PI * Math.min(1, c.t * 0.98 + 0.02)) + 0.04, contas = 74;
      const some = c.t > 1 ? 1 - (c.t - 1) / 0.25 : 1;
      let [ax, ay] = em(cabeca);
      for (let k = 1; k < contas; k++) {
        const f = k / contas, [x, y] = em(cabeca - comprimento * f);
        const dx = ax - x, dy = ay - y, passo = Math.hypot(dx, dy), tam = 8.5 * (1 - f) ** 1.3 + 1;
        por((ax + x) / 2, (ay + y) / 2, tam, Math.atan2(dy, dx), clarear(c.cor, 0.45 * (1 - f)), 0.34 * (1 - f) ** 1.4 * some, T.brasa, 0, 0, 0, passo / tam, 0);
        ax = x; ay = y;
      }
      if (c.t < 1) {
        const [x, y] = em(cabeca), [px, py] = em(cabeca - 0.02);
        por(x, y, 40, 0, c.cor, 0.75, T.clarao, 0, 0, 0, 0, 0);
        por(x, y, 20 + 2.5 * Math.sin(agora * 0.03), agora * 0.0016, clarear(c.cor, 0.6), 1, T.estrela, 0, 0, 0.3, 0, 0);
        c.solta += dt * 95;
        while (c.solta > 1) {
          c.solta--;
          criar({
            tipo: ruido() < 0.14 ? T.estrela : T.brasa, x: x + faixa(-5, 5), y: y + faixa(-5, 5), vx: (px - x) * 2 + faixa(-26, 26), vy: (py - y) * 2 + faixa(-20, 32),
            tam: faixa(1.5, 4), tamFim: 0.6, cor: clarear(c.cor, ruido() * 0.6), vida: faixa(0.4, 1.2), arrasto: 1.4, peso: 34, sai: 0.8,
          });
        }
      }
    }

    for (let i = vivas.length - 1; i >= 0; i--) {
      const p = vivas[i]!;
      p.idade += dt;
      const t = p.idade / p.vida;
      if (t >= 1) {
        if (p.tipo === T.sigilo) nomes.delete(p.semente);
        // Troca com a última: a ordem não importa e evita deslocar o vetor.
        vivas[i] = vivas[vivas.length - 1]!;
        vivas.pop();
        continue;
      }
      const freio = Math.exp(-p.arrasto * dt);
      p.vx *= freio;
      p.vy = p.vy * freio + p.peso * dt;
      const onda = Math.cos(p.idade * 2.1 + p.semente * 40) * p.balanco;
      p.x += (p.vx + onda) * dt;
      p.y += p.vy * dt;
      p.ang += p.giro * dt;
      p.vira += p.viraV * dt;
      let ang = p.ang, esticar = 0, tam = p.tamFim + (p.tam - p.tamFim) * (1 - t);
      if (p.tipo === T.anel || p.tipo === T.clarao) tam = p.tam + (p.tamFim - p.tam) * (1 - (1 - t) ** 3);
      if (p.tipo === T.risco) {
        ang = Math.atan2(p.vy, p.vx);
        esticar = p.esticar * Math.min(3, 0.25 + Math.hypot(p.vx, p.vy) / 260);
      }
      let alfa = p.alfa * Math.min(1, t / p.entra) * Math.min(1, (1 - t) / p.sai) ** 1.3;
      if (p.tipo === T.sigilo) {
        const nasce = Math.min(1, t / p.entra);
        // Chega com um leve exagero, como carimbo.
        if (!reduzido) tam *= nasce < 1 ? 0.4 + 0.75 * nasce : 1 + 0.15 * Math.exp(-(t - p.entra) * 16);
        ang += onda * 0.006;
        if (p.casa < 0 && prog) p.casa = casaDe(nomes.get(p.semente) ?? 'faisca');
        if (p.casa < 0) alfa = 0;
        p.rastro += p.rastro ? dt * 9 : 0;
        if (p.rastro > 2) {
          p.rastro--;
          criar({ tipo: T.brasa, x: p.x + faixa(-9, 9), y: p.y + 20, vy: 20, tam: faixa(1.5, 3.5), tamFim: 0.6, cor: p.cor, vida: faixa(0.5, 1.1), sai: 0.8, alfa: 0.8 });
        }
      }
      if (p.tipo === T.estrela) alfa *= 0.8 + 0.2 * Math.sin(p.idade * 17 + p.semente * 30);
      por(p.x, p.y, tam, ang, p.cor, alfa, p.tipo, p.vira, p.semente, p.tipo === T.folha ? 1 : p.tipo === T.sigilo ? 0.55 : 0, esticar, p.casa);
    }
  }

  function quadro(agora: number) {
    pedido = 0;
    if (!vivo || !prog || gl.isContextLost()) return;
    // Sem folga, uma tela de 120 Hz não paga o dobro.
    if (ultimo && folego() < 2 && agora - ultimo < 10.5) {
      pedido = requestAnimationFrame(quadro);
      return;
    }
    const dt = ultimo ? Math.min(0.05, (agora - ultimo) / 1000) : 1 / 60;
    ultimo = agora;
    caixa.hidden = false;
    const k = dimensionar();
    n = 0;
    andar(dt, agora);
    gl.viewport(0, 0, tela.width, tela.height);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT);
    if (n) {
      gl.enable(gl.BLEND);
      gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
      prog.usar();
      prog.por('uTela', [L, A]);
      prog.por('uDpr', k);
      prog.por('uDia', document.documentElement.dataset.hora === 'dia' ? 1 : 0);
      prog.textura('uAtlas', 0);
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, atlas);
      gl.bindVertexArray(vao);
      gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
      gl.bufferSubData(gl.ARRAY_BUFFER, 0, dados, 0, n * FLOATS);
      gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, n);
    }
    if (vivas.length || cometas.length || chuvas.length) pedido = requestAnimationFrame(quadro);
    else {
      caixa.hidden = true;
      ultimo = 0;
    }
  }
  function acordar() {
    if (prog && !pedido) {
      ultimo = 0;
      pedido = requestAnimationFrame(quadro);
    }
  }

  const aoPerder = (e: Event) => {
    e.preventDefault();
    prog = null;
    vivas.length = cometas.length = 0;
    caixa.hidden = true;
  };
  const preparado = () => void preparar().catch((e: unknown) => !gl.isContextLost() && console.error('Partículas:', e));
  tela.addEventListener('webglcontextlost', aoPerder);
  tela.addEventListener('webglcontextrestored', preparado);
  preparado();
  return {
    receber,
    parar() {
      vivo = false;
      cancelAnimationFrame(pedido);
      tela.removeEventListener('webglcontextlost', aoPerder);
      tela.removeEventListener('webglcontextrestored', preparado);
      caixa.hidden = true;
    },
  };
}
