/** Molas e luz da carta. Um só laço de quadros para tudo, fora do React. */

type Quadro = (dt: number) => boolean;
const ativos = new Set<Quadro>();
let ultimo = 0;
let pedido = 0;

function laco(agora: number) {
  // Aba em segundo plano devolve um salto enorme; daqui para cima a cena só anda mais devagar.
  const dt = Math.min(0.12, (agora - ultimo) / 1000 || 0.016);
  ultimo = agora;
  for (const q of ativos) if (!q(dt)) ativos.delete(q);
  pedido = ativos.size ? requestAnimationFrame(laco) : 0;
}

/** Chama `q` a cada quadro até ela devolver false. Repetir a mesma função não duplica. */
export function animar(q: Quadro): () => void {
  ativos.add(q);
  if (!pedido) {
    ultimo = performance.now();
    pedido = requestAnimationFrame(laco);
  }
  return () => void ativos.delete(q);
}

export class Mola {
  v = 0;
  alvo: number;
  constructor(
    public x: number,
    public rigidez = 170,
    public atrito = 20,
  ) {
    this.alvo = x;
  }
  /** Avança e diz se ainda se move. */
  passo(dt: number, folga = 0.001): boolean {
    // Passos de no máximo 16ms: estável com molas duras, e no tempo do relógio em aparelho lento.
    const partes = Math.max(2, Math.ceil(dt / 0.016));
    const h = dt / partes;
    for (let i = 0; i < partes; i++) {
      this.v += (this.rigidez * (this.alvo - this.x) - this.atrito * this.v) * h;
      this.x += this.v * h;
    }
    if (Math.abs(this.alvo - this.x) < folga && Math.abs(this.v) < folga * 12) {
      this.saltar(this.alvo);
      return false;
    }
    return true;
  }
  saltar(x: number) {
    this.x = this.alvo = x;
    this.v = 0;
  }
}

// ---------- giroscópio ----------
type OuvinteDeInclinacao = (x: number, y: number) => void;
const ouvintes = new Set<OuvinteDeInclinacao>();
let base: { b: number; g: number } | null = null;

function aoInclinar(e: DeviceOrientationEvent) {
  if (e.beta === null || e.gamma === null) return;
  base ??= { b: e.beta, g: e.gamma };
  // O repouso acompanha devagar a posição em que a pessoa segura o aparelho.
  base.b += (e.beta - base.b) * 0.01;
  base.g += (e.gamma - base.g) * 0.01;
  const x = Math.max(-1, Math.min(1, (e.gamma - base.g) / 22));
  const y = Math.max(-1, Math.min(1, (e.beta - base.b) / 22));
  for (const o of ouvintes) o(x, y);
}

export function assinarGiroscopio(o: OuvinteDeInclinacao): () => void {
  if (!ouvintes.size) window.addEventListener('deviceorientation', aoInclinar);
  ouvintes.add(o);
  return () => {
    ouvintes.delete(o);
    if (!ouvintes.size) window.removeEventListener('deviceorientation', aoInclinar);
  };
}

/**
 * iPhone só libera o giroscópio com uma pergunta do sistema, dentro de um toque.
 * Nos outros aparelhos não faz falta. Devolve se está liberado.
 */
export async function pedirGiroscopio(): Promise<boolean> {
  const D = window.DeviceOrientationEvent as unknown as { requestPermission?: () => Promise<string> } | undefined;
  if (!D) return false;
  if (!D.requestPermission) return true;
  return (await D.requestPermission().catch(() => 'denied')) === 'granted';
}
