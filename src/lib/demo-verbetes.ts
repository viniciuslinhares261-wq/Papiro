/* Verbetes do modo demonstração, um grupo por livro. Cada definição resume só o que a nota diz;
   o último campo é um pedaço da ideia-chave, que localiza a nota de origem. */
export const VERBETES: [term: string, definition: string, idea: string][] = [
  // Viver com Ousadia
  ["Evitação", "Reação a uma percepção de ameaça que alivia na hora e prejudica no longo prazo, ensinando o cérebro que o único jeito de lidar é fugir.", "Evitar alivia na hora"],
  ["Ciclo PEC", "Pensamento, emoção e comportamento: o que dizemos a nós mesmos afeta o que sentimos e fazemos.", "Ciclo PEC"],
  ["Distorções cognitivas", "Filtros mentais que deformam a realidade, como leitura mental, catastrofização e pensamento dicotômico.", "Distorções cognitivas são filtros"],
  ["Dissonância cognitiva", "Desconforto diante de uma informação que não encaixa nas crenças que já temos.", "a dissonância cognitiva"],
  // Brevidade Inteligente
  ["Provocação", "Abertura potente, de cerca de seis palavras fortes, para capturar a atenção.", "A provocação usa cerca de seis"],
  ["Efeito halo", "Viés em que a aparência ou a estética distorce a avaliação de competência.", "é o efeito halo"],
  // Como convencer alguém em 90 segundos
  ["Sincronia límbica", "Conforto que surge quando se adapta postura, tom e expressões ao outro, já que aprendemos pela cópia.", "a sincronia límbica"],
  ["Comercial de 10 segundos", "A grande ideia dita de forma que a pessoa queira saber mais: o que você faz, para quem e como facilita a vida deles.", "comercial de 10 segundos que provoca"],
  ["Perguntas abertas", "Perguntas que começam por quem, o que ou por que, vão para a emoção e fazem a conversa fluir.", "Perguntas abertas vão para a emoção"],
  ["Congruência", "Corpo, tom de voz e palavras dizendo a mesma coisa; o corpo pesa mais.", "precisam dizer o mesmo"],
  // Como falar em público e encantar pessoas
  ["Ênfase", "Escolha consciente das palavras destacadas, porque ela muda o significado da frase.", "Escolher a palavra enfatizada"],
  ["Regra das três seções", "Dividir a palestra em três seções, cada uma com três partes, para dar fluxo natural.", "Três seções, cada uma"],
  // Como fazer amigos e influenciar pessoas
  ["Reconhecimento", "Apreciação honesta, que faz um bem enorme a quem a recebe.", "Reconhecimento honesto faz um bem"],
  ["Desejo de ser importante", "Para Dewey, o desejo mais profundo da natureza humana; para alguém agir, dê o que ela quer.", "Para alguém agir"],
  ["Crítica", "Ataque ao orgulho que põe a pessoa na defensiva, leva a justificativas e gera ressentimento.", "A crítica coloca na defensiva"],
  // Dominando o Ciclo de Mercado
  ["Risco", "Perda permanente de capital; há também o risco de oportunidade, o de perder ganhos potenciais.", "Risco é perda permanente"],
  ["Regressão à média", "Tendência de os extremos do mercado voltarem ao meio, mesmo que demore.", "Extremos tendem a voltar ao meio"],
  ["Investimento em valor", "Estimar o valor intrínseco, comparar com o preço de mercado e explorar a diferença.", "Investidor em valor explora"],
  // Hábitos Atômicos
  ["Hábito atômico", "Pequeno hábito que compõe um sistema maior, como um átomo compõe uma molécula.", "Pequenos hábitos são os blocos"],
  ["Regra dos dois minutos", "Um hábito novo deve começar por uma versão de menos de dois minutos, como ler uma página.", "menos de dois minutos"],
  ["Hábitos de identidade", "Mudança que começa por decidir quem se quer ser e provar isso com pequenas vitórias.", "Decida quem quer ser"],
  // Nação Dopamina
  ["Adicção", "Consumo contínuo e compulsivo de uma substância ou comportamento, apesar do mal que causa.", "Adicção é consumo compulsivo"],
  ["Dopamina", "Tem mais a ver com motivar a busca pela recompensa (querer) do que com o prazer em si (gostar).", "mais a ver com querer"],
  ["Balança do prazer e do sofrimento", "Os dois são processados em regiões sobrepostas; o prazer inclina a balança para um lado.", "funcionam como uma balança"],
  ["Capitalismo límbico", "Economia da dopamina que aumentou o acesso, a variedade e a potência das drogas e dos estímulos.", "O capitalismo límbico"],
  // O Cérebro Intuitivo
  ["Efeito coquetel", "Perceber o próprio nome em meio ao barulho de uma festa, mostrando que processamos o importante sem saber.", "Ouvimos nosso nome no barulho"],
  ["Cérebro dividido", "Casos em que o paciente obedecia a comandos que não percebeu e inventava outra razão para o que fez.", "Com o cérebro dividido"],
  // Análise Técnica - Cripto Station
  ["Análise técnica", "Análise de um ativo por gráficos, indicadores e padrões, popularizada por Charles Dow.", "Análise técnica lê gráficos"],
  ["Suporte e resistência", "Regiões onde o preço reverte repetidas vezes: suporte é onde para de cair; resistência, onde para de subir.", "Suporte é onde o preço"],
  ["Pivô", "Sinal de reversão: na alta, um topo que não supera o anterior seguido da perda de um nível importante.", "o pivô a sinaliza"],
  ["Ondas de Elliott", "Cinco ondas de impulso a favor da tendência e três de correção.", "Cinco ondas de impulso"],
  // O Futuro do Dinheiro
  ["Moeda fiduciária", "Moeda sem lastro em ouro, baseada na confiança, como o dólar depois de Nixon.", "a moeda virou fiduciária"],
  ["Bitcoin", "Dinheiro digital que permite transações entre desconhecidos sem intermediário.", "O bitcoin permite transações"],
  // O Herói e o Fora da Lei
  ["MVA", "Valor de mercado total da empresa menos o capital total investido nela.", "MVA é valor de mercado"],
  ["BAV", "Estudo amplo e contínuo sobre como o consumidor vê as marcas.", "O BAV estuda"],
  // Rápido e Devagar
  ["Heurística", "Atalho em que, diante de uma pergunta difícil, o Sistema 1 responde a uma mais fácil.", "o Sistema 1 responde a uma mais fácil"],
  ["Viés de disponibilidade", "Julgar a frequência de algo pela facilidade com que os exemplos vêm à memória.", "pela facilidade de lembrar"],
  ["Falácia da conjunção", "Achar dois eventos juntos mais prováveis que um deles sozinho, o que nunca acontece.", "Dois eventos juntos nunca"],
  ["Viés retrospectivo", "Depois do fato, achar que já sabíamos, sem conseguir reconstruir o que pensávamos antes.", "achamos que já sabíamos"],
];
