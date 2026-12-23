import { create } from 'zustand';
import { armazem, type Cancelar, type Identidade } from './armazem';
import { C } from './caminhos';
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

/** Liga a sessão ao armazém. Chamar uma vez, depois de prepararArmazem(). */
export function ligarSessao() {
  if (ligada) return;
  ligada = true;
  let soltar: Cancelar[] = [];
  let uidAnterior: string | null | undefined;

  armazem().observarConexao((conectado) => useSessao.setState({ conectado }));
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
    soltar.push(
      armazem().observar<boolean>(C.admin(quem.uid), (v) => ((admin = v === true), decidir()), () => ((admin = false), decidir())),
      armazem().observar<{ jogadorId: string }>(
        C.sessao(quem.uid),
        (v) => ((jogadorId = v?.jogadorId ?? null), decidir()),
        () => ((jogadorId = null), decidir()),
      ),
      armazem().observar(C.fase, () => religarNegados()),
    );
  });
}
