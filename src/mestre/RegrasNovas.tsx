import { useCallback, useEffect, useState } from 'react';
import { armazem } from '@/nucleo/armazem';
import { C } from '@/nucleo/caminhos';
import { Botao, Icone } from '@/ui';
import { copiar } from './pecas';
import { useRegras } from './regras';

const env = import.meta.env;
const enderecoDasRegras = () => {
  const banco = /^https?:\/\/([^./]+)/.exec(env.VITE_FIREBASE_DATABASE_URL ?? '')?.[1];
  return `https://console.firebase.google.com/project/${env.VITE_FIREBASE_PROJECT_ID}/database/${banco}/rules`;
};

/** As regras do banco são publicadas à mão. Quando o site muda e elas ficam para trás, só o mestre pode resolver. */
export function RegrasNovas() {
  const velhas = useRegras((s) => s.velhas);
  const [vendo, setVendo] = useState(false);
  const conferir = useCallback(async () => {
    if (armazem().modo === 'demo') return;
    setVendo(true);
    // Sem rede não dá para saber: só a recusa do banco acusa regra velha.
    await armazem().ler(C.versaoDasRegras).then(() => useRegras.setState({ velhas: false }), (e: { codigo?: string }) => void (e.codigo === 'permission_denied' && useRegras.setState({ velhas: true })));
    setVendo(false);
  }, []);
  useEffect(() => void conferir(), [conferir]);
  if (!velhas) return null;
  return (
    <section className="regras-novas" role="alert">
      <h2><Icone nome="alerta" />Falta publicar as regras novas do banco</h2>
      <p>O site mudou e as regras no Firebase ainda são as antigas. Indicar e votar funciona, mas o nome que uma pessoa escreve não aparece para as outras, e o Elenco não aceita os grupos, até você publicar.</p>
      <ol>
        <li><Botao tamanho="p" variante="principal" icone="copiar" onClick={() => void import('../../database.rules.json?raw').then((m) => copiar(m.default, 'Regras copiadas'))}>Copiar as regras novas</Botao></li>
        <li><a href={enderecoDasRegras()} target="_blank" rel="noreferrer">Abrir as regras no Firebase</a>, apagar tudo o que está lá, colar e tocar em Publicar.</li>
        <li><Botao tamanho="p" gravando={vendo} onClick={() => void conferir()}>Já publiquei</Botao></li>
      </ol>
    </section>
  );
}
