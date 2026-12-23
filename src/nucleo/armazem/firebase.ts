import { type FirebaseOptions, initializeApp } from 'firebase/app';
import {
  browserLocalPersistence,
  browserPopupRedirectResolver,
  connectAuthEmulator,
  GoogleAuthProvider,
  indexedDBLocalPersistence,
  initializeAuth,
  onAuthStateChanged,
  signInAnonymously,
  signInWithPopup,
  signOut,
  type User,
} from 'firebase/auth';
import {
  connectDatabaseEmulator,
  get,
  getDatabase,
  onDisconnect,
  onValue,
  push,
  ref,
  serverTimestamp,
  update,
} from 'firebase/database';
import type { Armazem, Identidade } from './tipos';

/** Erro com mensagem pronta para a tela; `codigo` é o do Firebase. */
export class ErroDoBanco extends Error {
  override name = 'ErroDoBanco';
  /** No envio que passou do prazo: a resposta que o banco ainda vai dar. Ler o caminho não serve, porque o SDK devolve a gravação local. */
  resposta?: Promise<void>;
  constructor(
    readonly codigo: string,
    mensagem: string,
    causa?: unknown,
  ) {
    super(mensagem, { cause: causa });
  }
}

const MENSAGENS: Record<string, string> = {
  'sem-conexao': 'Sem conexão com o banco. Confira a internet e tente de novo.',
  'conexao-caiu': 'A conexão caiu no meio do envio. Se ela voltar com esta página aberta, o envio termina sozinho.',
  permission_denied: 'O banco recusou esta ação. A fase pode ter mudado ou o convite pode ter sido trocado. Recarregue a página; se continuar, fale com o mestre.',
  'auth/network-request-failed': 'Sem conexão com o servidor de entrada. Confira a internet e tente de novo.',
  'auth/admin-restricted-operation': 'A entrada por convite está desligada no Firebase. O mestre precisa ativar o provedor Anônimo em Authentication.',
  'auth/operation-not-allowed': 'Esta forma de entrar está desligada no Firebase. O mestre precisa ativá-la em Authentication.',
  'auth/configuration-not-found': 'O Authentication ainda não foi ativado no projeto do Firebase.',
  'auth/unauthorized-domain': 'Este endereço não está autorizado no Firebase. Inclua o domínio em Authentication, na lista de domínios autorizados.',
  'auth/popup-blocked': 'O navegador bloqueou a janela do Google. Permita pop-ups para este site e toque de novo.',
  'auth/popup-closed-by-user': 'A janela do Google foi fechada antes de terminar. Toque de novo para entrar.',
  'auth/cancelled-popup-request': 'Já havia uma janela do Google aberta. Termine por ela ou tente de novo.',
  'auth/too-many-requests': 'Muitas tentativas seguidas. Espere um minuto e tente de novo.',
  'auth/invalid-api-key': 'A chave do Firebase está errada. Confira VITE_FIREBASE_API_KEY.',
};
MENSAGENS['auth/api-key-not-valid.-please-pass-a-valid-api-key.'] = MENSAGENS['auth/invalid-api-key']!;

const falha = (codigo: string, causa?: unknown) =>
  new ErroDoBanco(codigo, MENSAGENS[codigo] ?? `O Firebase respondeu com um erro (${codigo}).`, causa);

function traduzir(e: unknown): ErroDoBanco {
  if (e instanceof ErroDoBanco) return e;
  const bruto = e as { code?: string; message?: string } | undefined;
  // `get()` recusa sem código, só com a mensagem.
  const texto = `${bruto?.code ?? ''} ${bruto?.message ?? e}`;
  if (/permission.denied/i.test(texto)) return falha('permission_denied', e);
  if (/client is offline/i.test(texto)) return falha('sem-conexao', e);
  return falha(bruto?.code ?? 'desconhecido', e);
}

/** `undefined` vira apagar e vetor é recusado: igual à demonstração, para o erro aparecer lá também. */
function preparar(v: unknown): unknown {
  if (v === undefined || v === null) return null;
  if (Array.isArray(v)) throw new Error('Vetores não são permitidos no banco.');
  if (typeof v !== 'object') return v;
  return Object.fromEntries(Object.entries(v).map(([k, filho]) => [k, preparar(filho)]));
}

function lerConfiguracao(): FirebaseOptions {
  const env = import.meta.env;
  const campos = {
    apiKey: ['VITE_FIREBASE_API_KEY', env.VITE_FIREBASE_API_KEY],
    authDomain: ['VITE_FIREBASE_AUTH_DOMAIN', env.VITE_FIREBASE_AUTH_DOMAIN],
    databaseURL: ['VITE_FIREBASE_DATABASE_URL', env.VITE_FIREBASE_DATABASE_URL],
    projectId: ['VITE_FIREBASE_PROJECT_ID', env.VITE_FIREBASE_PROJECT_ID],
    appId: ['VITE_FIREBASE_APP_ID', env.VITE_FIREBASE_APP_ID],
  };
  const faltam = Object.values(campos).filter(([, v]) => !v).map(([nome]) => nome);
  if (faltam.length) throw new ErroDoBanco('configuracao', `Faltam variáveis do Firebase: ${faltam.join(', ')}.`);
  return Object.fromEntries(Object.entries(campos).map(([k, [, v]]) => [k, String(v).trim()]));
}

const ESPERA_CONEXAO = 8_000;
const ESPERA_ENVIO = 15_000;

/** `nome` separa instâncias nos testes; o site usa uma só. */
export async function criarArmazemFirebase(nome?: string): Promise<Armazem> {
  const app = initializeApp(lerConfiguracao(), nome);
  // O resolvedor de janelas baixa um iframe do Google; só a mesa do mestre precisa dele adiantado.
  const naMesa = globalThis.location?.hash.startsWith('#/mestre');
  const auth = initializeAuth(app, {
    persistence: [indexedDBLocalPersistence, browserLocalPersistence],
    ...(naMesa ? { popupRedirectResolver: browserPopupRedirectResolver } : {}),
  });
  auth.languageCode = 'pt-BR';
  const db = getDatabase(app);
  if (import.meta.env.VITE_FIREBASE_EMULADOR === '1') {
    connectAuthEmulator(auth, 'http://127.0.0.1:9099', { disableWarnings: true });
    connectDatabaseEmulator(db, '127.0.0.1', 9000);
  }

  let desvio = 0;
  let conectado = false;
  onValue(ref(db, '.info/serverTimeOffset'), (s) => void (desvio = Number(s.val()) || 0));
  onValue(ref(db, '.info/connected'), (s) => void (conectado = s.val() === true));

  /**
   * O SDK guarda gravações feitas sem rede e a promessa fica pendente para
   * sempre. Melhor recusar logo, sem deixar um voto fantasma na fila.
   */
  async function exigirConexao() {
    if (conectado) return;
    await new Promise<void>((ok, erro) => {
      let soltar = () => {};
      const relogio = setTimeout(() => (soltar(), erro(falha('sem-conexao'))), ESPERA_CONEXAO);
      soltar = onValue(ref(db, '.info/connected'), (s) => {
        if (s.val() !== true) return;
        clearTimeout(relogio);
        queueMicrotask(() => soltar());
        ok();
      });
    });
  }
  const comPrazo = <T>(p: Promise<T>): Promise<T> => {
    let relogio: ReturnType<typeof setTimeout>;
    const prazo = new Promise<never>((_, erro) => {
      relogio = setTimeout(() => erro(falha('conexao-caiu')), ESPERA_ENVIO);
    });
    return Promise.race([p, prazo]).finally(() => clearTimeout(relogio));
  };

  const identidade = (u: User): Identidade => ({ uid: u.uid, anonimo: u.isAnonymous });

  return {
    modo: 'firebase',
    observar(caminho, aoMudar, aoFalhar) {
      return onValue(
        ref(db, caminho),
        (s) => aoMudar(s.val()),
        (e) => aoFalhar?.(traduzir(e)),
      );
    },
    async ler(caminho) {
      try {
        await exigirConexao();
        return (await comPrazo(get(ref(db, caminho)))).val();
      } catch (e) {
        throw traduzir(e);
      }
    },
    async gravar(mudancas) {
      const pronto = preparar(mudancas) as Record<string, unknown>;
      try {
        await exigirConexao();
      } catch (e) {
        throw traduzir(e);
      }
      const resposta = update(ref(db), pronto).catch((e) => Promise.reject(traduzir(e)));
      await comPrazo(resposta).catch((e: ErroDoBanco) => {
        if (e.codigo === 'conexao-caiu') e.resposta = resposta;
        throw e;
      });
    },
    novoId: () => push(ref(db)).key!,
    agora: () => Date.now() + desvio,
    carimbo: () => serverTimestamp(),
    async aoDesconectar(caminho) {
      const alvo = onDisconnect(ref(db, caminho));
      try {
        await exigirConexao();
        await comPrazo(alvo.remove());
      } catch (e) {
        throw traduzir(e);
      }
      return () => void alvo.cancel().catch(() => {});
    },
    observarConexao: (aoMudar) => onValue(ref(db, '.info/connected'), (s) => aoMudar(s.val() === true)),

    observarIdentidade: (aoMudar) => onAuthStateChanged(auth, (u) => aoMudar(u && identidade(u))),
    async entrarAnonimo() {
      try {
        await auth.authStateReady();
        return identidade(auth.currentUser ?? (await signInAnonymously(auth)).user);
      } catch (e) {
        throw traduzir(e);
      }
    },
    async entrarComGoogle() {
      const google = new GoogleAuthProvider();
      google.setCustomParameters({ prompt: 'select_account' });
      try {
        return identidade((await signInWithPopup(auth, google, browserPopupRedirectResolver)).user);
      } catch (e) {
        throw traduzir(e);
      }
    },
    sair: () => signOut(auth),
  };
}
