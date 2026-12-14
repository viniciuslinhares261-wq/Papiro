# Roteiro de teste do Papiro (ponta a ponta)

Marque cada passo. Se algo falhar, anote a tela, o que você fez e a mensagem de erro.

## 0. Preparação (uma vez)
- [ ] Supabase: executar `supabase/schema.sql`, depois `fase2.sql`, depois `fase3.sql` (nessa ordem, sem erro).
- [ ] Google Cloud: cliente OAuth Web criado; Google Drive API ativada; escopo `drive.file` e seu e-mail como usuário de teste.
- [ ] Supabase → Authentication: provedor Google ligado; `http://localhost:3000/auth/callback` em Redirect URLs.
- [ ] `.env.local` com URL, chave `anon` e `ANTHROPIC_API_KEY`.
- [ ] `npm install` e `npm run dev`; abrir http://localhost:3000.

## 1. Acesso
- [ ] Sem login, abrir `/estante` leva para `/login`.
- [ ] "Entrar com Google" funciona e cai na estante.
- [ ] Não existe cadastro por e-mail e senha.
- [ ] "Sair" volta ao login.

## 2. Livros e PDF
- [ ] Estante → "Novo livro": **Antifrágil**, autor Nassim Taleb, 500 páginas, status "Lendo", capa por link.
- [ ] Criar o segundo com **o mesmo título que está no CSV**: **A Psicologia Financeira**, Morgan Housel, 300 páginas, capa enviada por upload.
- [ ] Em Antifrágil → "Editar" → enviar um PDF qualquer. Voltar: aparece "Ler PDF" e o leitor abre dentro do site.
- [ ] Em A Psicologia Financeira (sem PDF) aparece "Adicionar PDF".
- [ ] Trocar o PDF de Antifrágil por outro funciona.
- [ ] Verificação de privacidade: copie a URL do PDF aberto, abra numa janela anônima. Deve falhar ou expirar em 1 hora.

## 3. Progresso
- [ ] Em Antifrágil, página atual = 100 → Salvar. Barra mostra 20%.
- [ ] Mensagem de previsão de término aparece (no primeiro dia pode pedir mais dados: normal).
- [ ] Estante mostra a barra de progresso e o filtro "Lendo" / "Quero ler" / "Lido" e a busca funcionam.

## 4. Notas e CSV
- [ ] Notas → "+ Nova nota" manual: preencher tudo, inclusive "Onde posso usar isso?" (a dica aparece).
- [ ] Notas → "Importar CSV" → arquivo `exemplo-notas.csv` (na raiz do projeto), deixando "Usar a coluna Livro". Pré-visualização mostra 5 linhas prontas → importar.
- [ ] Lista de notas está agrupada por Livro → Tema → Ideia-chave, e abre a nota completa.
- [ ] Importar o mesmo CSV escolhendo um livro fixo no seletor também funciona.

## 5. Revisão em cartões
- [ ] Revisão mostra os cartões vencidos (as notas importadas vencem hoje).
- [ ] Virar mostra resposta e nota de origem.
- [ ] Marcar uma como "Acertei", outra "Em parte", outra "Errei".
- [ ] Em Notas, conferir a "Próxima revisão": acertei = amanhã (1 dia); em parte = daqui a 2 dias; errei = amanhã e contagem zerada.
- [ ] No celular (ou janela estreita): deslizar para a direita = acertei, para a esquerda = errei.
- [ ] Ao fim, aparece o placar.

## 6. Mapa mental
- [ ] Mapa mental → Antifrágil: livro no centro, temas nos ramos, ideias nas folhas.
- [ ] Clicar numa folha mostra a nota, a pergunta e a aplicação.
- [ ] Zoom (botões e roda), arrastar, "Centralizar".
- [ ] "Exportar imagem (PNG)" baixa a imagem.
- [ ] Criar uma nota nova em Antifrágil e reabrir o mapa: a ideia aparece.

## 7. Citações
- [ ] Em Notas, abrir uma nota, selecionar uma frase e clicar "Citar seleção".
- [ ] Citações mostra o trecho com autor, livro e página; filtros por livro e tema; "Citação aleatória".

## 8. Metas e sequência
- [ ] Metas: definir 12 livros/ano, 100 páginas/semana, 10 min/dia → Salvar.
- [ ] Após os passos 3 e 5, as barras mostram páginas e minutos; a sequência mostra 1 dia; o calendário marca hoje.

## 9. Clube do livro e próximas leituras
- [ ] Clube do livro lista as notas em ordem cronológica, com filtros por livro e tema; o compartilhamento está desligado e bloqueado.
- [ ] Próximas leituras: a nota do CSV que cita `livro “Antifrágil”` não gera sugestão (já está na estante). Adicione um livro manualmente e clique "Começar a ler": ele vai para a estante como "Lendo".
- [ ] Para testar a sugestão automática, crie uma nota com o texto `Veja o livro “Mindset” sobre isso.` e abra Próximas leituras: deve sugerir "Mindset".

## 10. Glossário (usa a API do Claude)
- [ ] Glossário → "Buscar novos conceitos". Esperado: sugestões como hormese e neomania, pendentes.
- [ ] Aprovar um, editar outro, descartar outro.
- [ ] No verbete aprovado: definição, livro, capítulo e links que abrem a nota certa.

## 11. Conexões (usa a API do Claude)
- [ ] Conexões → "Atualizar conexões". Esperado: tema "risco" ligando Taleb e Housel, com relação e 1 a 2 frases.
- [ ] Grafo e lista mostram o mesmo conteúdo; links levam às notas.
- [ ] Crie um terceiro livro com uma nota com tag "risco" e rode "Atualizar": só os pares novos entram.

## 12. Pergunte às notas (usa a API do Claude)
- [ ] "O que meus livros dizem sobre risco?" → resposta citando livro e capítulo, com lista de notas usadas.
- [ ] "O que meus livros dizem sobre jardinagem?" → "Não encontrei nenhuma nota sua sobre esse assunto."

## 13. Exportação
- [ ] Notas → "Exportar / NotebookLM" → "Conectar Google Drive" → aceitar → volta para Exportar.
- [ ] "Enviar para o NotebookLM": cria o Google Doc; abrir pelo link e conferir capítulo → tema → ideia.
- [ ] Alterar uma nota, enviar de novo: o **mesmo** documento é atualizado.
- [ ] No NotebookLM: adicionar o Doc como fonte e perguntar algo.
- [ ] Baixar Markdown e PDF (impressão → "Salvar como PDF").

## 14. Acessibilidade
- [ ] Navegar só com Tab/Enter: menu, formulários, cartões, mapa.
- [ ] Texto legível no celular, sem rolagem horizontal.

## Isolamento (opcional, importante)
- [ ] Entrar com uma segunda conta Google: estante vazia, sem ver nada da primeira.
