/** O que cada carta diz quando sai como carta do dia. Voz de cartomante que já mestrou demais. */
export const PRESSAGIOS: Record<string, readonly [string, string, string]> = {
  louco: ['Alguém vai abrir a porta que o mestre não preparou. Abra junto.', 'Hoje o plano ruim é o plano.', 'Você vai confiar em um NPC sem motivo nenhum. Vai dar certo por um tempo.'],
  mago: ['Guarde o seu melhor feitiço. O mestre também está guardando o dele.', 'Uma frase dita na hora certa vale mais que um crítico.', 'Você vai explicar a sua habilidade pela quinta vez. Respire.'],
  sacerdotisa: ['Você já sabe a resposta. Falta admitir que espiou a ficha do outro.', 'O silêncio do mestre significa que sim.', 'Preste atenção no detalhe que ninguém anotou.'],
  imperatriz: ['Vai ter fartura: três tavernas, duas promessas e nenhum troco.', 'Quem cuidar do grupo hoje será lembrado. Ou, pelo menos, curado primeiro.', 'Uma ideia sua vai crescer na mão de outra pessoa. Deixe.'],
  imperador: ['Alguém vai dar uma ordem. Pergunte quem deixou.', 'Um rei cairá, ou pelo menos vai perder a iniciativa.', 'Regra da casa é lei até a próxima sessão.'],
  hierofante: ['Peça conselho a quem tem barba. Se não houver ninguém, ao clérigo.', 'A tradição manda dividir o tesouro. A tradição não estava lá.', 'Um velho sábio vai falar por enigmas. Anote, que cai na prova.'],
  enamorados: ['Uma escolha difícil se aproxima: salvar a vila ou fazer a piada.', 'Vai rolar um clima. Pode ser só chuva mesmo.', 'Dois caminhos, e a mesa vai querer se separar. Não deixe.'],
  carro: ['Siga em frente. O mapa está errado, mas a direção é boa.', 'Aja primeiro hoje. Iniciativa não se empresta.', 'A viagem de três dias vai levar três sessões.'],
  forca: ['Nem todo monstro quer briga. Alguns só querem o seu lanche.', 'Segure o golpe por um turno. O próximo dói mais.', 'A sua paciência vai passar no teste. Por pouco.'],
  eremita: ['Fique para trás um instante. É lá que estava a passagem secreta.', 'A melhor companhia de hoje é uma lanterna com óleo.', 'Alguém vai lembrar uma história antiga. Escute até o fim.'],
  roda: ['A sorte vai virar. Para que lado, ela não disse.', 'Troque de dado. Não ajuda, mas acalma.', 'O que foi, volta. Inclusive aquele goblin.'],
  justica: ['Toda dívida será cobrada, a começar pela da taverna.', 'Leia a regra antes de discutir. Depois discuta mesmo assim.', 'Alguém vai pedir desculpas. Aceite e cobre juros.'],
  enforcado: ['Veja por outro ângulo. De ponta-cabeça, por exemplo.', 'Perder um turno pode salvar a sessão.', 'O sacrifício será lindo. Confira antes se era necessário.'],
  morte: ['Algo termina hoje. Com sorte, é só o pacote de salgadinho.', 'Toda ficha rasgada abre espaço para outra.', 'Deixe um personagem ir. Ele já tinha o discurso pronto.'],
  temperanca: ['Misture com cuidado. Poção com poção não é conta de somar.', 'Metade do dano ainda é dano. Metade da culpa também.', 'Faça um descanso longo antes de responder aquela mensagem.'],
  diabo: ['Leia o contrato. Depois leia o verso do contrato.', 'A oferta é boa demais. Aceite, mas saiba.', 'A tentação do dia é rolar de novo e dizer que o dado caiu no chão.'],
  torre: ['O plano tem oito etapas. Vai cair na segunda.', 'Não encoste na alavanca. Você já encostou.', 'O que desabar hoje já estava rachado.'],
  estrela: ['Um desejo será ouvido. Escreva como um advogado.', 'Depois da pior sessão vem a melhor história.', 'Alguém acredita em você sem ter visto a sua ficha.'],
  lua: ['Nem tudo que brilha no escuro é tesouro. Às vezes são olhos.', 'Você vai sonhar com o chefão. Ele também sonha com você.', 'Desconfie do que parecer óbvio. E do baú que parecer cheio.'],
  sol: ['Hoje tudo passa no teste, até a sua desculpa.', 'Vai dar certo tão fácil que você vai procurar a armadilha.', 'Alguém vai rir de verdade de uma piada sua. Anote a data.'],
  julgamento: ['Um erro antigo pede revanche. Leve poção.', 'Chamaram o seu nome. Confira se foi o grupo.', 'Hora de acertar as contas, de preferência com bônus de proficiência.'],
  mundo: ['Um ciclo se fecha. O mestre já tem ideia para o próximo.', 'Tudo que a mesa começou este ano quer um final. Comece por um.', 'Você está exatamente onde a campanha precisava.'],
  copas: ['Junte três amigos. Um deles vai pedir dado emprestado.', 'Comemore cedo. A parte difícil espera o brinde.', 'O melhor saque de hoje é a companhia.'],
};

/** O d20 do dia, do pior ao melhor. */
const DO_DADO: readonly (readonly [ate: number, fala: string])[] = [
  [1, 'Falha crítica. Fique longe de escadas, alavancas e grupos de mensagem.'],
  [5, 'Baixo. Hoje, deixe outra pessoa arrombar a porta.'],
  [10, 'Dá para o gasto, se ninguém perguntar a dificuldade.'],
  [15, 'Passa. Sem glória, mas passa.'],
  [19, 'Alto. Peça aquilo que você vem adiando pedir.'],
  [20, 'Vinte natural. Hoje o céu está do seu lado.'],
];
export const falaDoDado = (n: number) => DO_DADO.find(([ate]) => n <= ate)![1];
