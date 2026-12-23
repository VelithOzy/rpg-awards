import { create } from 'zustand';
import { armazem, type Cancelar, type Identidade } from './armazem';
import { C } from './caminhos';
import { aoVirar } from './relogio';
import { religarNegados, religarTudo } from './useNo';

export interface EstadoSessao {
  /** `carregando` até saber quem é; `fora` sem sessão válida. */
  estado: 'carregando' | 'fora' | 'dentro';
  uid: string | null;
  /** O mestre também pode ter um jogador, se usar um convite na mesma conta. */
  jogadorId: string | null;
  mestre: boolean;
  conectado: boolean;
}

export const useSessao = create<EstadoSessao>(() => ({
  estado: 'carregando',
  uid: null,
  jogadorId: null,
  mestre: false,
  conectado: true,
}));

let ligada = false;

/** Uma piscada de rede não vira aviso na tela. */
const TOLERANCIA_QUEDA = 2500;
/** Abrir a primeira conexão no celular demora mais, e antes dela não há o que perder. */
const TOLERANCIA_PRIMEIRA = 10_000;
const TENTAR_DE_NOVO = 3000;

/** O banco derruba a escuta quando nega; esta insiste, porque a sessão depende dela. */
function observarInsistindo<T>(caminho: string, aoMudar: (v: T | null) => void): Cancelar {
  let relogio: ReturnType<typeof setTimeout>;
  let soltar: Cancelar = () => {};
  const ligar = () => {
    soltar = armazem().observar<T>(caminho, aoMudar, () => {
      aoMudar(null);
      relogio = setTimeout(ligar, TENTAR_DE_NOVO);
    });
  };
  ligar();
  return () => {
    clearTimeout(relogio);
    soltar();
  };
}

/** Liga a sessão ao armazém. Chamar uma vez, depois de prepararArmazem(). */
export function ligarSessao() {
  if (ligada) return;
  ligada = true;
  let soltar: Cancelar[] = [];
  let uidAnterior: string | null | undefined;

  let queda: ReturnType<typeof setTimeout>;
  let tolerancia = TOLERANCIA_PRIMEIRA;
  armazem().observarConexao((conectado) => {
    clearTimeout(queda);
    if (conectado) {
      tolerancia = TOLERANCIA_QUEDA;
      useSessao.setState({ conectado });
    } else queda = setTimeout(() => useSessao.setState({ conectado }), tolerancia);
  });
  armazem().observarIdentidade((quem: Identidade | null) => {
    const uid = quem?.uid ?? null;
    if (uid === uidAnterior) return;
    const primeira = uidAnterior === undefined;
    uidAnterior = uid;
    soltar.forEach((s) => s());
    soltar = [];
    if (!quem) {
      useSessao.setState({ estado: 'fora', uid: null, jogadorId: null, mestre: false });
      if (!primeira) religarTudo();
      return;
    }
    useSessao.setState({ estado: 'carregando', uid, jogadorId: null, mestre: false });
    if (!primeira) religarTudo();

    let admin: boolean | null = null;
    let jogadorId: string | null | undefined;
    const decidir = () => {
      if (admin === null || jogadorId === undefined) return;
      useSessao.setState({ estado: admin || jogadorId ? 'dentro' : 'fora', jogadorId, mestre: admin });
      religarNegados();
    };
    // A sessão só vale enquanto o convite que a abriu existir e apontar para o
    // mesmo jogador. As regras do banco cobram isso; aqui a tela acompanha na hora.
    let soltarConvite: Cancelar = () => {};
    const aoMudarSessao = (s: { jogadorId: string; codigo?: string } | null) => {
      soltarConvite();
      soltarConvite = () => {};
      if (!s?.codigo) {
        jogadorId = s?.jogadorId ?? null;
        decidir();
        return;
      }
      soltarConvite = observarInsistindo<{ jogadorId: string }>(C.convite(s.codigo), (convite) => {
        jogadorId = convite?.jogadorId === s.jogadorId ? s.jogadorId : null;
        decidir();
      });
    };
    soltar.push(
      observarInsistindo<boolean>(C.admin(quem.uid), (v) => ((admin = v === true), decidir())),
      observarInsistindo(C.sessao(quem.uid), aoMudarSessao),
      () => soltarConvite(),
      // O que o banco negava antes da hora passa a valer quando a fase vira.
      aoVirar(religarNegados),
    );
  });
}
