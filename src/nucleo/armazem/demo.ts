import type { Armazem, Identidade } from './tipos';

type No = Record<string, unknown>;

const CHAVE = 'rpga:demo:arvore';
const CHAVE_ID = 'rpga:demo:identidade';
const VERSAO = 10;
const CARIMBO = { '.sv': 'timestamp' };

const partes = (c: string) => c.split('/').filter(Boolean);
const ehNo = (v: unknown): v is No => typeof v === 'object' && v !== null && !Array.isArray(v);

/** Copia trocando carimbos por hora, tirando nulos e nós vazios, como o RTDB faz. */
function normalizar(v: unknown, agora: number): unknown {
  if (v === undefined || v === null) return null;
  if (!ehNo(v)) {
    if (Array.isArray(v)) throw new Error('Vetores não são permitidos no banco.');
    return v;
  }
  if (v['.sv'] === 'timestamp') return agora;
  const saida: No = {};
  for (const [k, filho] of Object.entries(v)) {
    if (/[.#$[\]/]/.test(k) || k === '') throw new Error(`Chave inválida no banco: "${k}"`);
    const n = normalizar(filho, agora);
    if (n !== null) saida[k] = n;
  }
  return Object.keys(saida).length ? saida : null;
}

export function lerEm(arvore: unknown, caminho: string): unknown {
  let no: unknown = arvore;
  for (const p of partes(caminho)) {
    if (!ehNo(no) || !(p in no)) return null;
    no = no[p];
  }
  return no ?? null;
}

/** Devolve uma árvore nova com o valor no lugar; compartilha os ramos que não mudaram. */
export function gravarEm(arvore: unknown, caminho: string, valor: unknown): unknown {
  const ps = partes(caminho);
  const passo = (no: unknown, i: number): unknown => {
    if (i === ps.length) return valor;
    const base: No = ehNo(no) ? { ...no } : {};
    const filho = passo(base[ps[i]!], i + 1);
    if (filho === null || filho === undefined) delete base[ps[i]!];
    else base[ps[i]!] = filho;
    return Object.keys(base).length ? base : null;
  };
  return passo(arvore, 0) ?? {};
}

/** O que uma aba conta às outras. */
type Recado =
  | { tipo: 'mudou'; origem: string; mudancas: No }
  /** Aba nova: pode ter lido um localStorage ainda não propagado. */
  | { tipo: 'cheguei'; origem: string; revisao: number }
  | { tipo: 'arvore'; origem: string; revisao: number; arvore: unknown; reinicio?: boolean };

/**
 * Banco de mentira para testar tudo sem Firebase. Guarda em localStorage e
 * sincroniza entre abas; a identidade é por aba, então dá para abrir o mestre
 * numa e um jogador em outra.
 */
export function criarArmazemDemo(semente: () => No): Armazem & {
  reiniciar(): void;
  assumirIdentidade(uid: string | null): void;
} {
  /** Muda a cada semente nova; recado de outra origem é de um banco que já não existe. */
  let origem = '';
  let revisao = 0;
  let relogioSalvar: ReturnType<typeof setTimeout> | undefined;
  let arvore: unknown = carregar();
  const ouvintes = new Set<{ caminho: string; ultimo: string; cb: (v: never) => void }>();
  const ouvintesId = new Set<(q: Identidade | null) => void>();
  const pendentes = new Set<string>();
  const ouvintesConexao = new Set<(conectado: boolean) => void>();
  const canal = typeof BroadcastChannel === 'undefined' ? null : new BroadcastChannel('rpga:demo');

  function carregar(): unknown {
    try {
      const bruto = localStorage.getItem(CHAVE);
      if (bruto) {
        const salvo = JSON.parse(bruto) as { v: number; arvore: unknown; origem?: string; revisao?: number };
        if (salvo.v === VERSAO) {
          origem = salvo.origem ?? '';
          revisao = salvo.revisao ?? 0;
          return salvo.arvore;
        }
      }
    } catch {
      /* dado corrompido: recomeça da semente */
    }
    const nova = normalizar(semente(), Date.now()) ?? {};
    origem = Math.random().toString(36).slice(2);
    revisao = 0;
    salvar(nova);
    return nova;
  }
  function salvar(a: unknown) {
    try {
      localStorage.setItem(CHAVE, JSON.stringify({ v: VERSAO, origem, revisao, arvore: a }));
    } catch {
      console.warn('Demonstração: sem espaço para salvar; os dados valem só nesta aba.');
    }
  }
  function avisar() {
    for (const o of [...ouvintes]) {
      const v = lerEm(arvore, o.caminho);
      const texto = JSON.stringify(v);
      if (texto !== o.ultimo) {
        o.ultimo = texto;
        o.cb(v as never);
      }
    }
  }
  const contar = (r: Recado) => canal?.postMessage(r);
  function aplicar(mudancas: No) {
    for (const [caminho, valor] of Object.entries(mudancas)) arvore = gravarEm(arvore, caminho, valor);
    revisao++;
  }
  // O recado leva o dado junto: o localStorage de outra aba demora a chegar
  // aqui, e reler dele traria a versão velha.
  canal?.addEventListener('message', ({ data }: MessageEvent<Recado>) => {
    if (data.tipo === 'arvore' && (data.reinicio || (data.origem === origem && data.revisao > revisao))) {
      ({ origem, revisao, arvore } = data);
      avisar();
    } else if (data.origem !== origem) {
      return;
    } else if (data.tipo === 'cheguei' && data.revisao < revisao) {
      contar({ tipo: 'arvore', origem, revisao, arvore });
    } else if (data.tipo === 'mudou') {
      aplicar(data.mudancas);
      avisar();
      // Duas abas gravando juntas: quem recebe também salva, e o disco converge.
      clearTimeout(relogioSalvar);
      relogioSalvar = setTimeout(() => salvar(arvore), 400);
    }
  });
  contar({ tipo: 'cheguei', origem, revisao });

  let identidade: Identidade | null = null;
  try {
    const bruto = sessionStorage.getItem(CHAVE_ID);
    if (bruto) identidade = JSON.parse(bruto) as Identidade;
  } catch {
    /* segue sem identidade */
  }
  function definirIdentidade(q: Identidade | null) {
    identidade = q;
    try {
      if (q) sessionStorage.setItem(CHAVE_ID, JSON.stringify(q));
      else sessionStorage.removeItem(CHAVE_ID);
    } catch {
      /* sem espaço: vale até recarregar a página */
    }
    ouvintesId.forEach((cb) => cb(q));
  }

  const loja: ReturnType<typeof criarArmazemDemo> = {
    modo: 'demo',
    observar(caminho, aoMudar) {
      const v = lerEm(arvore, caminho);
      const o = { caminho, ultimo: JSON.stringify(v), cb: aoMudar as (v: never) => void };
      ouvintes.add(o);
      queueMicrotask(() => ouvintes.has(o) && aoMudar(lerEm(arvore, caminho) as never));
      return () => void ouvintes.delete(o);
    },
    async ler(caminho) {
      return structuredClone(lerEm(arvore, caminho)) as never;
    },
    async gravar(mudancas) {
      const agora = Date.now();
      const prontas = Object.fromEntries(Object.entries(mudancas).map(([c, v]) => [c, normalizar(v, agora)]));
      aplicar(prontas);
      salvar(arvore);
      contar({ tipo: 'mudou', origem, mudancas: prontas });
      avisar();
    },
    novoId: () => Date.now().toString(36) + Math.random().toString(36).slice(2, 10),
    agora: () => Date.now(),
    carimbo: () => CARIMBO,
    async aoDesconectar(caminho) {
      pendentes.add(caminho);
      return () => void pendentes.delete(caminho);
    },
    observarConexao(cb) {
      ouvintesConexao.add(cb);
      queueMicrotask(() => ouvintesConexao.has(cb) && cb(true));
      return () => void ouvintesConexao.delete(cb);
    },
    observarIdentidade(cb) {
      ouvintesId.add(cb);
      queueMicrotask(() => ouvintesId.has(cb) && cb(identidade));
      return () => void ouvintesId.delete(cb);
    },
    async entrarAnonimo() {
      const q = identidade ?? { uid: `demo-${Math.random().toString(36).slice(2, 10)}`, anonimo: true };
      definirIdentidade(q);
      return q;
    },
    async entrarComGoogle() {
      const q = { uid: 'demo-mestre', anonimo: false };
      definirIdentidade(q);
      return q;
    },
    async sair() {
      definirIdentidade(null);
    },
    assumirIdentidade(uid) {
      definirIdentidade(uid ? { uid, anonimo: uid !== 'demo-mestre' } : null);
    },
    reiniciar() {
      localStorage.removeItem(CHAVE);
      arvore = carregar();
      contar({ tipo: 'arvore', origem, revisao, arvore, reinicio: true });
      avisar();
    },
  };

  if (typeof window !== 'undefined') {
    window.addEventListener('pagehide', () => {
      if (pendentes.size) void loja.gravar(Object.fromEntries([...pendentes].map((c) => [c, null])));
      pendentes.clear();
    });
    // Voltar pelo histórico reaproveita a página congelada: conta como reconexão.
    window.addEventListener('pageshow', (e) => {
      if (e.persisted) ouvintesConexao.forEach((cb) => cb(true));
    });
  }
  return loja;
}
