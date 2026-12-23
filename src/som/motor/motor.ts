import type { Ambiente, Efeito, OpcoesEfeito } from '../contrato';
import { FAIXAS } from '../faixas';
import { PARTITURAS } from '../musica/partituras';
import type { CenaViva, Harmonia } from './cena';
import { CenaGenerativa } from './cena';
import { CenaFaixa } from './cenaFaixa';
import { Efeitos } from './efeitos';
import { Estudio, type Volumes } from './estudio';

/** Fusões em segundos: [quem entra, quem sai]. O triunfo não pede licença. */
const FUSAO: Partial<Record<Ambiente, readonly [number, number]>> = {
  suspense: [3.2, 3.6], triunfo: [0.7, 1.8], silencio: [0, 3.5],
};
const FUSAO_PADRAO = [3.8, 5.8] as const;
/** Quem passeia depressa pelas fases só ouve a última: trocas seguidas esperam este silêncio, em ms. */
const SOSSEGO = 260;

export interface EstadoInicial {
  volumes: Volumes;
  mudo: boolean;
}

export class Motor {
  private est: Estudio;
  private efeitos: Efeitos;
  private atual: { qual: Ambiente; cena: CenaViva } | null = null;
  private saindo = new Map<CenaViva, { fim: number; timer: ReturnType<typeof setTimeout> }>();
  private desejado: Ambiente = 'silencio';
  /** Sobe a cada pedido: quem ficou pronto fora da vez não toca. */
  private vez = 0;
  private ultimaTroca = -Infinity;
  private espera: ReturnType<typeof setTimeout> | undefined;
  private relogio: ReturnType<typeof setInterval>;
  private ultimaHarmonia: Harmonia | null = null;
  private mudo: boolean;
  private dormir: ReturnType<typeof setTimeout> | undefined;

  constructor(private ctx: AudioContext, inicial: EstadoInicial, private aoMudar: () => void) {
    const movel = matchMedia('(pointer: coarse)').matches || (navigator.hardwareConcurrency ?? 8) <= 4;
    this.est = new Estudio(ctx, { movel, volumes: inicial.volumes });
    this.mudo = inicial.mudo;
    this.efeitos = new Efeitos(this.est, () => this.atual?.cena.harmonia() ?? this.ultimaHarmonia);
    void this.efeitos.aquecer('primeiros');
    void this.est.montarSalas();
    this.est.usarSalaDeEfeitos();
    void this.efeitos.aquecer('cotidiano');
    this.relogio = setInterval(() => this.tique(), 160);
    ctx.addEventListener('statechange', this.aoEstado);
    document.addEventListener('visibilitychange', this.aoVisibilidade);
    this.acertar(1.2);
  }

  get ativo() {
    return this.ctx.state === 'running' && !this.mudo;
  }

  // ---------- música ----------
  ambiente(qual: Ambiente) {
    if (qual === this.desejado) return;
    this.desejado = qual;
    this.vez++;
    this.est.acervo.desistirDoPreparo();
    // A cerimônia mora na aurora: é a deixa para aprontar metais, coro e gongo.
    if (qual === 'aurora' || qual === 'suspense' || qual === 'triunfo') void this.efeitos.aquecer('cerimonia');
    clearTimeout(this.espera);
    const agora = performance.now();
    const corrida = agora - this.ultimaTroca < 1200;
    this.ultimaTroca = agora;
    // Foi e voltou antes de a outra música ficar pronta: a que está tocando nem percebe.
    if (this.atual?.qual === qual) return;
    if (corrida) this.espera = setTimeout(() => void this.trocar(qual, this.vez), SOSSEGO);
    else void this.trocar(qual, this.vez);
  }
  private async trocar(qual: Ambiente, vez: number) {
    if (qual === 'silencio') return this.assumir(qual, null, vez);
    const p = PARTITURAS[qual];
    const arquivo = FAIXAS[qual];
    if (arquivo) {
      const url = `${import.meta.env.BASE_URL}musica/${encodeURIComponent(arquivo)}`;
      const cena = new CenaFaixa(this.est, url, { tonica: p.tonica, modo: p.modo, acorde: p.progressoes[p.forma[0]!.prog]![0]! });
      try {
        await cena.preparar();
        return this.assumir(qual, cena, vez);
      } catch (e) {
        cena.encerrar();
        console.warn('Faixa própria indisponível, seguindo com a música gerada.', e);
        if (this.vez !== vez) return;
      }
    }
    const cena = new CenaGenerativa(this.est, p, (Math.random() * 2 ** 32) >>> 0);
    await cena.preparar();
    this.assumir(qual, cena, vez);
  }
  /** Quem demorou a ficar pronto e já não é mais desejado vai embora sem tocar. */
  private assumir(qual: Ambiente, cena: CenaViva | null, vez: number) {
    if (this.vez !== vez) return cena?.encerrar();
    const [entra, sai] = FUSAO[qual] ?? FUSAO_PADRAO;
    // Quem ainda estava saindo de uma troca anterior apressa o passo.
    for (const [velha, { fim }] of this.saindo) if (fim - this.ctx.currentTime > 0.8) this.despedir(velha, 0.8);
    if (this.atual) {
      this.ultimaHarmonia = this.atual.cena.harmonia() ?? this.ultimaHarmonia;
      this.despedir(this.atual.cena, sai);
    }
    this.atual = cena && { qual, cena };
    cena?.entrar(this.saindo.size ? entra : Math.min(entra, 2));
  }
  private despedir(cena: CenaViva, segundos: number) {
    clearTimeout(this.saindo.get(cena)?.timer);
    cena.sair(segundos);
    const fim = this.ctx.currentTime + segundos + 0.05;
    const conferir = () => {
      // Com o contexto suspenso o tempo do áudio não anda; espera ele voltar.
      if (this.ctx.state === 'running' && this.ctx.currentTime >= fim) {
        cena.encerrar();
        this.saindo.delete(cena);
      } else this.saindo.set(cena, { fim, timer: setTimeout(conferir, 500) });
    };
    this.saindo.set(cena, { fim, timer: setTimeout(conferir, segundos * 1000 + 100) });
  }
  private tique() {
    if (this.ctx.state !== 'running') return;
    this.atual?.cena.tique();
    // Uma cena que sai continua tocando até sumir: parar no meio da frase denuncia o corte.
    for (const c of this.saindo.keys()) c.tique();
  }

  // ---------- efeitos ----------
  tocar(qual: Efeito, opcoes?: OpcoesEfeito) {
    if (this.ctx.state !== 'running' || this.mudo) return;
    this.efeitos.tocar(qual, opcoes);
  }

  // ---------- controles ----------
  volumes(v: Volumes) {
    this.est.volumes(v);
  }
  definirMudo(m: boolean) {
    this.mudo = m;
    this.acertar(m ? 0.12 : 0.5);
  }

  /** A cerimônia pode estar sendo transmitida de uma aba em segundo plano: essa não se cala. */
  private get emCerimonia() {
    return this.desejado === 'suspense' || this.desejado === 'triunfo' || location.hash.startsWith('#/cerimonia');
  }
  private aoVisibilidade = () => this.acertar(document.hidden ? 0.9 : 1.6);
  private aoEstado = () => {
    // No iOS uma ligação deixa o contexto em 'interrupted'; ao voltar, tenta de novo.
    if ((this.ctx.state as string) === 'interrupted' && !document.hidden) this.ctx.resume().catch(() => {});
    this.aoMudar();
  };
  /** Abre ou fecha o som conforme mudo e visibilidade, e suspende o processador quando ninguém ouve. */
  acertar(segundos: number) {
    clearTimeout(this.dormir);
    if (this.mudo || (document.hidden && !this.emCerimonia)) {
      this.est.fechar(segundos);
      this.dormir = setTimeout(() => void this.ctx.suspend().catch(() => {}), segundos * 1000 + 250);
    } else {
      void this.ctx.resume().then(() => this.est.abrir(segundos)).catch(() => {});
    }
  }

  /** Para diagnóstico e testes no navegador. */
  medidas() {
    return {
      vozes: this.est.vozesVivas, saindo: this.saindo.size, atual: this.atual?.qual ?? 'silencio', estado: this.ctx.state,
      tempo: this.ctx.currentTime, acervo: this.est.acervo.tamanho, desejado: this.desejado,
    };
  }
  get mesa() {
    return this.est;
  }
  desligar() {
    clearInterval(this.relogio);
    clearTimeout(this.espera);
    clearTimeout(this.dormir);
    this.ctx.removeEventListener('statechange', this.aoEstado);
    document.removeEventListener('visibilitychange', this.aoVisibilidade);
    void this.ctx.close();
  }
}
