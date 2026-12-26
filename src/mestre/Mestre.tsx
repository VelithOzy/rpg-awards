import { type ComponentType, Suspense, useEffect, useState } from 'react';
import { Link, Redirect, useLocation } from 'wouter';
import { sala } from '@/casca/carregar';
import { ceu } from '@/ceu/contrato';
import { abrirDemo, armazem, sairDaDemo, temFirebase } from '@/nucleo/armazem';
import { useConfig } from '@/nucleo/dados';
import { useSessao } from '@/nucleo/sessao';
import { NOME_DA_FASE } from '@/nucleo/tipos';
import { Botao, BotaoIcone, Carregando, Folha, Icone, type NomeIcone } from '@/ui';
import { Marca } from '@/ui/marca';
import { Entrada } from './Entrada';
import { useEspelhoDoElenco, useEspelhoDosCitados } from './espelho';
import { Geral } from './Geral';
import { useProlongarCerimonia } from './prolongar';
import { RegrasNovas } from './RegrasNovas';
import './mestre.css';

const Direcao = sala(() => import('@/mestre/direcao/Direcao'));

interface Secao { id: string; nome: string; icone: NomeIcone; tela: ComponentType }
const GRUPOS: { nome: string; secoes: Secao[] }[] = [
  { nome: 'A noite', secoes: [{ id: '', nome: 'Visão geral', icone: 'relogio', tela: Geral }] },
  {
    nome: 'Preparar',
    secoes: [
      { id: 'categorias', nome: 'Categorias', icone: 'estrela', tela: sala(() => import('./Categorias')) },
      { id: 'elenco', nome: 'Elenco', icone: 'npc', tela: sala(() => import('./Elenco')) },
      { id: 'jogadores', nome: 'Jogadores', icone: 'jogador', tela: sala(() => import('./Jogadores')) },
    ],
  },
  {
    nome: 'Escolher',
    secoes: [
      { id: 'indicacoes', nome: 'Indicações', icone: 'editar', tela: sala(() => import('./Indicacoes')) },
      { id: 'oraculo', nome: 'Oráculo', icone: 'olho', tela: sala(() => import('@/oraculo/Oraculo')) },
      { id: 'indicados', nome: 'Indicados', icone: 'imagem', tela: sala(() => import('./Indicados')) },
    ],
  },
  {
    nome: 'Revelar',
    secoes: [
      { id: 'apuracao', nome: 'Apuração', icone: 'cadeado', tela: sala(() => import('./Apuracao')) },
      { id: 'direcao', nome: 'Direção', icone: 'jogar', tela: Direcao },
      { id: 'relatorio', nome: 'Relatório', icone: 'campanha', tela: sala(() => import('./relatorio/Relatorio')) },
    ],
  },
];
const SECOES = GRUPOS.flatMap((g) => g.secoes);

export default function Mestre() {
  const { estado, mestre } = useSessao();
  if (estado === 'carregando') return <div className="mestre-espera"><Carregando texto="Abrindo a mesa" /></div>;
  return mestre ? <Casco /> : <Entrada />;
}

function Casco() {
  const [local] = useLocation();
  const { fase } = useConfig();
  const [menu, setMenu] = useState(false);
  useEspelhoDoElenco();
  useEspelhoDosCitados();
  useProlongarCerimonia();
  const id = local.split('/')[2] ?? '';
  const secao = SECOES.find((s) => s.id === id);
  // A ferramenta pede um céu quieto; ao sair, a próxima tela decide o dela.
  useEffect(() => {
    ceu.ajustar({ veu: 0.8, energia: 0.05 });
    // Na noite não dá para esperar por ela, nem depender da rede da hora.
    Direcao.preparar();
    return ceu.acalmar;
  }, []);
  useEffect(() => {
    setMenu(false);
    window.scrollTo(0, 0);
  }, [id]);
  // Colar um convite nesta aba troca o endereço com a mesa ainda na tela, saindo: esse caminho não é dela.
  if (!secao) return local.startsWith('/mestre') ? <Redirect to="/mestre" replace /> : null;
  const Tela = secao.tela;
  return (
    <div className="mestre" data-secao={secao.id || 'geral'}>
      <div className="mestre-barra">
        <BotaoIcone icone="menu" rotulo="Abrir o menu da mesa" dica="nenhuma" onClick={() => setMenu(true)} />
        <strong>{secao.nome}</strong>
        <span>{NOME_DA_FASE[fase].split(':')[0]}</span>
      </div>
      <Marca nome="mestre" />
      <aside className="mestre-lado">
        <p className="mestre-marca">Mesa do mestre</p>
        <Menu atual={secao.id} />
        <Pe />
      </aside>
      <Folha aberta={menu} aoFechar={() => setMenu(false)} titulo="Mesa do mestre"><Menu atual={secao.id} aoIr={() => setMenu(false)} /><Pe /></Folha>
      <div className="mestre-tela">
        <RegrasNovas />
        <Suspense fallback={<div className="mestre-espera"><Carregando texto={`Abrindo ${secao.nome}`} /></div>}><Tela key={secao.id} /></Suspense>
      </div>
    </div>
  );
}

function Menu({ atual, aoIr }: { atual: string; aoIr?: () => void }) {
  return (
    <nav className="mestre-menu" aria-label="Seções da mesa">
      {GRUPOS.map((g) => (
        <div key={g.nome}>
          <p>{g.nome}</p>
          <ul>
            {g.secoes.map((s) => (
              <li key={s.id}>
                <Link href={`/mestre${s.id && `/${s.id}`}`} aria-current={s.id === atual ? 'page' : undefined} onClick={aoIr}><Icone nome={s.icone} />{s.nome}</Link>
              </li>
            ))}
          </ul>
        </div>
      ))}
    </nav>
  );
}

function Pe() {
  const jogadorId = useSessao((s) => s.jogadorId);
  return (
    <div className="mestre-pe">
      {jogadorId && <a href="#/ceu"><Icone nome="estrela" />Ver como jogador</a>}
      {temFirebase && (armazem().modo === 'demo'
        ? <Botao variante="sutil" tamanho="p" icone="voltar" onClick={sairDaDemo}>Sair da demonstração</Botao>
        : <Botao variante="sutil" tamanho="p" icone="olho" onClick={abrirDemo}>Abrir a demonstração</Botao>)}
      <Botao variante="sutil" tamanho="p" icone="sair" onClick={() => void armazem().sair()}>Sair da mesa</Botao>
    </div>
  );
}
