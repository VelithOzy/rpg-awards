import { Component, type ComponentType, lazy, type ReactNode } from 'react';
import { Botao } from '@/ui';
import { escrevendo } from './escrita';

const CHAVE = 'rpga:recarregou';
const INTERVALO = 60_000;

/**
 * Um site publicado de novo troca o nome dos arquivos, e a aba antiga pede um que já não existe.
 * Recarregar resolve, mas no máximo uma vez por minuto: sem rede, viraria um laço.
 */
export function recarregarUmaVez(): boolean {
  if (escrevendo() || !navigator.onLine) return false;
  try {
    if (Date.now() - Number(sessionStorage.getItem(CHAVE) ?? 0) < INTERVALO) return false;
    sessionStorage.setItem(CHAVE, String(Date.now()));
  } catch {
    return false;
  }
  location.reload();
  return true;
}

type Modulo = { default: ComponentType<any> };

const esperar = (ms: number) => new Promise((ok) => setTimeout(ok, ms));

async function buscar<T extends Modulo>(importar: () => Promise<T>): Promise<T> {
  try {
    return await importar();
  } catch {
    // Uma piscada de rede não merece recarregar.
    await esperar(900);
    try {
      return await importar();
    } catch (erro) {
      if (recarregarUmaVez()) return new Promise<T>(() => {});
      throw erro;
    }
  }
}

/** Como `lazy`, com recuperação e `preparar()` para baixar antes da hora. */
export function sala<T extends Modulo>(importar: () => Promise<T>) {
  const Tela = lazy(() => buscar(importar));
  return Object.assign(Tela, { preparar: () => void importar().catch(() => {}) });
}

/**
 * Uma sala quebrada não derruba o céu: os controles continuam e dá para sair dela.
 * Sem `aoVoltar`, é o limite do site inteiro, e só resta recarregar.
 */
export class LimiteDeErro extends Component<{ children: ReactNode; aoVoltar?: () => void }, { erro: Error | null }> {
  override state = { erro: null as Error | null };
  static getDerivedStateFromError(erro: Error) {
    return { erro };
  }
  override componentDidCatch(erro: Error) {
    console.error(erro);
  }
  override render() {
    if (!this.state.erro) return this.props.children;
    return (
      <div className="casca-falha" role="alert">
        <h1>{this.props.aoVoltar ? 'Esta sala não abriu' : 'O site não abriu'}</h1>
        <p>Pode ser a conexão ou uma versão nova do site. O que você já enviou está guardado.</p>
        <div>
          <Botao variante="principal" onClick={() => location.reload()}>Recarregar a página</Botao>
          {this.props.aoVoltar && <Botao onClick={this.props.aoVoltar}>Voltar ao céu</Botao>}
        </div>
      </div>
    );
  }
}
