/**
 * Bancada de medição: renderiza um ambiente ou um efeito fora do tempo real.
 * Nada do site importa este arquivo, então ele não entra no pacote.
 */
import type { Ambiente, Efeito, OpcoesEfeito } from '../contrato';
import { PARTITURAS } from '../musica/partituras';
import { CenaGenerativa } from '../motor/cena';
import { Efeitos } from '../motor/efeitos';
import { Estudio } from '../motor/estudio';

const TAXA = 48000;
type Musica = Exclude<Ambiente, 'silencio'>;

async function emBase64(b: AudioBuffer): Promise<{ canais: string[]; taxa: number }> {
  const canais = await Promise.all(
    Array.from({ length: b.numberOfChannels }, async (_, i) => {
      const url = await new Promise<string>((ok) => {
        const l = new FileReader();
        l.onload = () => ok(l.result as string);
        l.readAsDataURL(new Blob([b.getChannelData(i) as Float32Array<ArrayBuffer>]));
      });
      return url.slice(url.indexOf(',') + 1);
    }),
  );
  return { canais, taxa: b.sampleRate };
}

/** Renderiza a cena avançando o relógio aos poucos, com o mesmo agendamento do uso real. */
export async function ensaiarAmbiente(qual: Musica, segundos: number, semente = 7, efeitos: [Efeito, number, OpcoesEfeito?][] = [], so?: string[]) {
  const ctx = new OfflineAudioContext(2, segundos * TAXA, TAXA);
  const est = new Estudio(ctx, { direto: true });
  await est.montarSalas();
  const p = PARTITURAS[qual];
  // Com `so`, os outros instrumentos calam: serve para medir cada um dentro da mistura.
  const orquestra = Object.fromEntries(Object.entries(p.orquestra).map(([i, c]) => [i, { ...c, ganho: !so || so.includes(i) ? c.ganho : 0 }]));
  const cena = new CenaGenerativa(est, { ...p, orquestra, ...(so && !so.includes('vento') ? { vento: undefined } : {}) }, semente);
  await cena.preparar();
  const fx = new Efeitos(est, () => cena.harmonia(), semente);
  if (efeitos.length) await fx.aquecer(true);
  est.abrir(0.05);
  cena.entrar(1);
  // O contexto fora do tempo real para em múltiplos de 128 amostras.
  const passo = 0.5;
  for (let t = passo; t < segundos; t += passo) {
    void ctx.suspend(t).then(async () => {
      cena.tique(1);
      for (const [e, em, o] of efeitos) if (em >= t && em < t + passo) fx.tocar(e, o, em);
      await new Promise((ok) => setTimeout(ok, 0));
      void ctx.resume();
    });
  }
  return emBase64(await ctx.startRendering());
}

export async function ensaiarEfeito(sequencia: [Efeito, number, OpcoesEfeito?][], segundos: number, semente = 3) {
  const ctx = new OfflineAudioContext(2, segundos * TAXA, TAXA);
  const est = new Estudio(ctx, { direto: true });
  await est.montarSalas();
  const fx = new Efeitos(est, () => null, semente);
  await fx.aquecer(true);
  est.abrir(0.005);
  for (const [e, em, o] of sequencia) {
    if (em < 0.01) fx.tocar(e, o, 0.02);
    else void ctx.suspend(em).then(() => {
      fx.tocar(e, o, ctx.currentTime);
      void ctx.resume();
    });
  }
  return emBase64(await ctx.startRendering());
}

/** Ganho do limitador num sinal baixo, para acertar a compensação do estúdio. */
export async function medirCompensacao() {
  const ctx = new OfflineAudioContext(1, TAXA, TAXA);
  const o = new OscillatorNode(ctx, { frequency: 440 });
  const g = new GainNode(ctx, { gain: 0.01 });
  const c = new DynamicsCompressorNode(ctx, { threshold: -9, knee: 5, ratio: 14, attack: 0.003, release: 0.22 });
  o.connect(g).connect(c).connect(ctx.destination);
  o.start();
  const b = (await ctx.startRendering()).getChannelData(0);
  let pico = 0;
  for (let i = TAXA / 2; i < b.length; i++) pico = Math.max(pico, Math.abs(b[i]!));
  return pico / 0.01;
}
