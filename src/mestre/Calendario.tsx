import { useMemo, useState } from 'react';
import { conferirAgenda, faseEm, MARCOS } from '@/nucleo/agenda';
import { api } from '@/nucleo/api';
import { armazem } from '@/nucleo/armazem';
import type { Agenda, Config, Marco } from '@/nucleo/tipos';
import { Botao, Campo, confirmar } from '@/ui';
import { FASE } from './fases';
import { conta, useGravar } from './pecas';
import { sugerirDatas } from './sugestao';

/** datetime-local fala a hora daqui, sem fuso. */
const paraCampo = (t?: number) => (t ? new Date(t - new Date(t).getTimezoneOffset() * 60_000).toISOString().slice(0, 16) : '');
const doCampo = (v: string) => (v ? new Date(v).getTime() : undefined);
export const porExtenso = (t: number) =>
  `${new Date(t).toLocaleDateString('pt-BR', { weekday: 'long', day: 'numeric', month: 'long' })}, às ${new Date(t).toLocaleTimeString('pt-BR', { hour: 'numeric', minute: '2-digit' }).replace(/^0(\d)/, '$1').replace(/:00$/, 'h').replace(':', 'h')}`;

const PARES: { nome: string; abre: Marco; fecha: Marco; rotulos: [string, string] }[] = [
  { nome: 'Indicações', abre: 'indicacoesAbrem', fecha: 'indicacoesFecham', rotulos: ['Abrem', 'Fecham'] },
  { nome: 'Votação', abre: 'votacaoAbre', fecha: 'votacaoFecha', rotulos: ['Começa', 'Termina'] },
  { nome: 'Cerimônia', abre: 'cerimoniaAbre', fecha: 'cerimoniaFecha', rotulos: ['Começa', 'Termina'] },
];
const HORA = 3_600_000;
const duracao = (ms: number) => (ms >= 48 * HORA ? conta(Math.round(ms / (24 * HORA)), 'dia', 'dias') : conta(Math.round(ms / HORA), 'hora', 'horas'));

/** Prazos guardados antes de existir a agenda viram o rascunho dela. */
function herdar(config: Config): Agenda {
  const p = (config as { prazos?: { indicacoes?: number; votacao?: number; cerimonia?: number } }).prazos;
  return p ? { ...(p.indicacoes && { indicacoesFecham: p.indicacoes }), ...(p.votacao && { votacaoFecha: p.votacao }), ...(p.cerimonia && { cerimoniaAbre: p.cerimonia }) } : {};
}

/** As seis datas da edição. A noite anda sozinha por elas. */
export function Calendario({ config }: { config: Config }) {
  const [rascunho, setRascunho] = useState<Partial<Record<Marco, string>>>(() => (config.agenda ? {} : Object.fromEntries(Object.entries(herdar(config)).map(([m, t]) => [m, paraCampo(t)]))));
  const [gravando, gravar] = useGravar();
  const agenda = useMemo(() => {
    const a: Agenda = {};
    for (const m of MARCOS) {
      // Campo intocado guarda os segundos de quem abriu a fase à mão.
      const t = rascunho[m] === undefined || rascunho[m] === paraCampo(config.agenda?.[m]) ? config.agenda?.[m] : doCampo(rascunho[m]);
      if (t) a[m] = t;
    }
    return a;
  }, [rascunho, config.agenda]);
  const erros = conferirAgenda(agenda);
  const mudou = MARCOS.some((m) => agenda[m] !== config.agenda?.[m]);
  const faltam = MARCOS.filter((m) => !agenda[m]).length;

  const guardar = async () => {
    const nova = faseEm(agenda, armazem().agora());
    const ok = nova === config.fase || await confirmar({
      titulo: `Isso muda a noite para ${FASE[nova].nome.toLowerCase()} agora`, texto: `${FASE[nova].muda} Nada do que já foi enviado se perde.`, acao: 'Guardar e mudar', perigo: false,
    });
    if (ok && await gravar(() => api.salvarAgenda(agenda), 'Calendário guardado')) setRascunho({});
  };
  return (
    <section className="mestre-bloco calendario">
      <h2>Calendário</h2>
      <p className="mestre-apoio">A noite muda de hora sozinha em cada data, para todos ao mesmo tempo. Uma data vazia espera você marcar ou avançar à mão.</p>
      <div className="calendario-pares">
        {PARES.map(({ nome, abre, fecha, rotulos }) => (
          <fieldset key={nome}>
            <legend>{nome}</legend>
            {([abre, fecha] as const).map((m, i) => (
              <Campo key={m} type="datetime-local" rotulo={rotulos[i]!} aria-label={`${nome}: ${rotulos[i]!.toLowerCase()}`} valor={rascunho[m] ?? paraCampo(config.agenda?.[m])}
                aoMudar={(v) => setRascunho((r) => ({ ...r, [m]: v }))} ajuda={agenda[m] ? porExtenso(agenda[m]) : 'Sem data'} erro={erros[m]} />
            ))}
            <p className="mestre-nota">{agenda[abre] && agenda[fecha] && agenda[fecha] > agenda[abre] ? `${duracao(agenda[fecha] - agenda[abre])} de ${nome.toLowerCase()}` : ' '}</p>
          </fieldset>
        ))}
      </div>
      <div className="mestre-acoes">
        <Botao variante="principal" disabled={!mudou || Object.keys(erros).length > 0} gravando={gravando} onClick={() => void guardar()}>Guardar calendário</Botao>
        {faltam > 0 && <Botao onClick={() => setRascunho((r) => ({ ...r, ...Object.fromEntries(Object.entries(sugerirDatas(agenda, armazem().agora())).map(([m, t]) => [m, paraCampo(t)])) }))}>Sugerir {faltam === MARCOS.length ? 'datas' : 'as que faltam'}</Botao>}
        {mudou && <Botao variante="sutil" onClick={() => setRascunho({})}>Desfazer</Botao>}
      </div>
    </section>
  );
}
