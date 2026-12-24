import type { Hora } from '@/nucleo/tipos';
import type { Roteiro } from '@/virada/roteiro';
import type { Ambiente, Efeito, GestoDeEstrela, OpcoesEfeito, OpcoesEstrela } from '../contrato';
import { FAIXAS } from '../faixas';
import { PARTITURAS } from '../musica/partituras';
import { Regente } from '../virada/regente';
import type { CenaViva, Harmonia } from './cena';
import { CenaGenerativa } from './cena';
import { CenaFaixa } from './cenaFaixa';
import { Efeitos } from './efeitos';
import { Estrelas } from './estrelas';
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
  private estrelas: Estrelas;
  private regente: Regente;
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

  constructor(private ctx: AudioContext, inicial: EstadoInicial, private aoMudar: () => void, private aoAcorde: (h: Harmonia) => void = () => {}) {
    const movel = matchMedia('(pointer: coarse)').matches || (navigator.hardwareConcurrency ?? 8) <= 4;
    this.est = new Estudio(ctx, { movel, volumes: inicial.volumes });
    this.mudo = inicial.mudo;
    this.efeitos = new Efeitos(this.est, () => this.harmonia(), undefined, () => this.atual?.qual ?? null);
    this.estrelas = new Estrelas(this.est, () => this.harmonia(), () => this.atual?.qual ?? null);
    this.regente = new Regente(this.est, {
      calar: (segundos) => this.calarCasa(segundos),
      aprontar: (hora) => void (this.pronta = { hora, cena: this.montar(hora) }),
      entrar: (hora, segundos) => this.entrarNaHora(hora, segundos),
      voltar: () => {
        this.pronta = null;
        if (this.atual?.qual !== this.desejado) void this.trocar(this.desejado, ++this.vez);
      },
      socorrer: () => this.tocar('revelacao'),
    });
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
    // A cerimônia mora na aurora: é a deixa para aprontar metais, coro e gongo.
    if (qual === 'aurora' || qual === 'suspense' || qual === 'triunfo') void this.efeitos.aquecer('cerimonia');
    clearTimeout(this.espera);
    // Durante a virada só se anota o pedido: quem entra, e quando, é ela que diz.
    if (this.regente.emCena) return void (this.pedidoNaVirada = qual);
    this.vez++;
    this.est.acervo.desistirDoPreparo();
    const agora = performance.now();
    const corrida = agora - this.ultimaTroca < 1200;
    this.ultimaTroca = agora;
    // Foi e voltou antes de a outra música ficar pronta: a que está tocando nem percebe.
    if (this.atual?.qual === qual) return;
    if (corrida) this.espera = setTimeout(() => void this.trocar(qual, this.vez), SOSSEGO);
    else void this.trocar(qual, this.vez);
  }
  private async trocar(qual: Ambiente, vez: number) {
    const cena = await this.montar(qual);
    this.assumir(qual, cena, vez);
  }
  /** A cena pronta para tocar, ou nulo se é silêncio. */
  private async montar(qual: Ambiente): Promise<CenaViva | null> {
    if (qual === 'silencio') return null;
    const p = PARTITURAS[qual];
    const arquivo = FAIXAS[qual];
    if (arquivo) {
      const url = `${import.meta.env.BASE_URL}musica/${encodeURIComponent(arquivo)}`;
      const cena = new CenaFaixa(this.est, url, { tonica: p.tonica, modo: p.modo, acorde: p.progressoes[p.forma[0]!.prog]![0]! });
      try {
        await cena.preparar();
        return cena;
      } catch (e) {
        cena.encerrar();
        console.warn('Faixa própria indisponível, seguindo com a música gerada.', e);
      }
    }
    const cena = new CenaGenerativa(this.est, p, (Math.random() * 2 ** 32) >>> 0);
    await cena.preparar();
    return cena;
  }
  /** Quem demorou a ficar pronto e já não é mais desejado vai embora sem tocar. */
  private assumir(qual: Ambiente, cena: CenaViva | null, vez: number, subida?: number) {
    if (this.vez !== vez) return cena?.encerrar();
    const [entra, sai] = FUSAO[qual] ?? FUSAO_PADRAO;
    // Quem ainda estava saindo de uma troca anterior apressa o passo.
    for (const [velha, { fim }] of this.saindo) if (fim - this.ctx.currentTime > 0.8) this.despedir(velha, 0.8);
    if (this.atual) {
      this.ultimaHarmonia = this.atual.cena.harmonia() ?? this.ultimaHarmonia;
      this.despedir(this.atual.cena, sai);
    }
    this.atual = cena && { qual, cena };
    cena?.entrar(subida ?? (this.saindo.size ? entra : Math.min(entra, 2)));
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
    this.vigiarAcorde();
    this.regente.tique();
  }

  // ---------- harmonia ----------
  private acordeAvisado = '';
  harmonia(): Harmonia | null {
    return this.atual?.cena.harmonia() ?? this.harmoniaDaVirada() ?? this.ultimaHarmonia;
  }
  /** O tique vem a cada 160 ms; o acorde avisa com esse atraso no máximo, e o brilho na tela é mais lento que isso. */
  private vigiarAcorde() {
    const h = this.atual?.cena.harmonia();
    if (!h) return;
    const chave = `${h.tonica}${h.modo}${h.acorde.r}:${h.acorde.t}:${h.acorde.modo ?? ''}`;
    if (chave === this.acordeAvisado) return;
    this.acordeAvisado = chave;
    this.estrelas.aoMudarAcorde(h);
    this.aoAcorde(h);
  }
  estrela(gesto: GestoDeEstrela, o: OpcoesEstrela) {
    if (gesto === 'sair' || this.ativo) this.estrelas.tocar(gesto, o);
  }

  // ---------- a virada ----------
  /** A música da hora nova, compondo-se enquanto a peça ainda toca. */
  private pronta: { hora: Hora; cena: Promise<CenaViva | null> } | null = null;
  private pedidoNaVirada: Ambiente | null = null;

  prepararVirada(r: Roteiro): Promise<void> {
    return this.ativo ? this.regente.preparar(r) : Promise.resolve();
  }
  virada(r: Roteiro, zero: number): () => void {
    if (!this.ativo) return () => {};
    this.pedidoNaVirada = null;
    return this.regente.tocar(r, zero);
  }
  private calarCasa(segundos: number) {
    this.vez++;
    if (!this.atual) return;
    this.ultimaHarmonia = this.atual.cena.harmonia() ?? this.ultimaHarmonia;
    this.despedir(this.atual.cena, segundos);
    this.atual = null;
  }
  private entrarNaHora(hora: Hora, segundos: number) {
    const pedido = this.pedidoNaVirada;
    // Só a cerimônia fura a fila. O suspense do último minuto e a hora antiga podem ter ficado de um servidor atrasado.
    const outro = pedido === 'triunfo' || pedido === 'silencio' ? pedido : null;
    const { pronta } = this;
    this.pronta = null;
    const vez = ++this.vez;
    if (outro) return void this.trocar(outro, vez);
    const cena = pronta?.hora === hora ? pronta.cena : this.montar(hora);
    void cena.then((c) => this.assumir(hora, c, vez, segundos));
  }
  /** Quem toca junto com a virada se afina pela tônica da hora em que ela está. */
  private harmoniaDaVirada(): Harmonia | null {
    const { emCena } = this.regente;
    if (!emCena || performance.now() < emCena.zero) return null;
    const { tonica, modo } = PARTITURAS[emCena.r.hora];
    return { tonica, modo, acorde: { r: 0, t: [0, 2, 4], c: 1 } };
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
      tempo: this.ctx.currentTime, acervo: this.est.acervo.tamanho, desejado: this.desejado, virada: this.regente.medidas(),
    };
  }
  get mesa() {
    return this.est;
  }
  desligar() {
    clearInterval(this.relogio);
    clearTimeout(this.espera);
    clearTimeout(this.dormir);
    this.regente.desligar();
    this.ctx.removeEventListener('statechange', this.aoEstado);
    document.removeEventListener('visibilitychange', this.aoVisibilidade);
    void this.ctx.close();
  }
}
