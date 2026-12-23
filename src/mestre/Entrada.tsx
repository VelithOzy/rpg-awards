import { useEffect, useState } from 'react';
import { abrirDemo, armazem, type Identidade } from '@/nucleo/armazem';
import { avisar, Botao, Icone } from '@/ui';
import { BotaoCopiar } from './pecas';

/** Quem não é mestre para aqui. */
export function Entrada() {
  const [quem, setQuem] = useState<Identidade | null>(null);
  const [entrando, setEntrando] = useState(false);
  useEffect(() => armazem().observarIdentidade(setQuem), []);
  const demo = armazem().modo === 'demo';

  const entrar = async () => {
    setEntrando(true);
    try {
      await armazem().entrarComGoogle();
    } catch (e) {
      const codigo = (e as { code?: string }).code ?? '';
      if (/popup-closed|cancelled/.test(codigo)) return;
      avisar({
        tipo: 'erro',
        texto: /popup-blocked/.test(codigo) ? 'O navegador bloqueou a janela do Google. Libere as janelas deste site e tente de novo.'
          : /unauthorized-domain/.test(codigo) ? 'Este endereço não está liberado no Firebase. Adicione em Authentication, Settings, Authorized domains.'
          : 'Não consegui entrar com o Google. Confira a conexão e tente de novo.',
      });
    } finally {
      setEntrando(false);
    }
  };

  if (quem && !quem.anonimo)
    return (
      <section className="mestre-entrada">
        <Icone nome="cadeado" tamanho="2.75rem" />
        <h1>Falta reconhecer você</h1>
        <p>Você entrou, mas esta conta ainda não é de mestre. Só dá para liberar pelo console do Firebase, uma vez.</p>
        <div className="mestre-uid"><code>{quem.uid}</code><BotaoCopiar texto={quem.uid} rotulo="Copiar" feito="Identificador copiado" variante="principal" /></div>
        <ol>
          <li>Abra o projeto em console.firebase.google.com e entre no Realtime Database.</li>
          <li>Na raiz, crie <code>admins</code>. Dentro dele, uma chave com o identificador acima e o valor <code>true</code>.</li>
          <li>Volte aqui. A mesa abre sozinha.</li>
        </ol>
        <Botao variante="sutil" icone="sair" onClick={() => void armazem().sair()}>Entrar com outra conta</Botao>
      </section>
    );

  return (
    <section className="mestre-entrada">
      <Icone nome="coroa" tamanho="2.75rem" />
      <h1>Mesa do mestre</h1>
      <p>{demo ? 'Esta é a demonstração: tudo o que você mudar fica só neste navegador.' : 'Daqui você abre as fases, cuida dos indicados e conduz a cerimônia.'}</p>
      {quem?.anonimo && <p className="mestre-nota">Você está neste navegador como jogador. Ao entrar como mestre, use o seu link de convite para voltar a jogar.</p>}
      <Botao variante="principal" tamanho="g" gravando={entrando} onClick={() => void entrar()}>{demo ? 'Entrar como mestre' : 'Entrar com Google'}</Botao>
      {!demo && (
        <div className="mestre-ensaio">
          <p>Quer testar antes? A demonstração tem um grupo inventado e fica só nesta aba: nada dela chega aos seus jogadores.</p>
          <Botao icone="olho" onClick={abrirDemo}>Abrir a demonstração</Botao>
        </div>
      )}
      <a href="#/">Voltar ao site</a>
    </section>
  );
}
