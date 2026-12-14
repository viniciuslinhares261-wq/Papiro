# Papiro

Caderno de leitura privado: estante, notas, revisão em cartões. **Fase 1** (acesso, livros, progresso, notas, CSV, revisão, estante).

## Como rodar

1. **Supabase**: crie um projeto em supabase.com. No *SQL Editor*, execute `supabase/schema.sql`.
2. **Login com Google**:
   - No Google Cloud Console, crie um *OAuth Client ID* do tipo "Web".
   - Em *URIs de redirecionamento autorizados*, coloque `https://SEU-PROJETO.supabase.co/auth/v1/callback`.
   - No Supabase, em *Authentication → Providers → Google*, cole o Client ID e o Secret.
   - Em *Authentication → URL Configuration*, adicione `http://localhost:3000/auth/callback` (e a URL de produção) em *Redirect URLs*.
   - Em *Authentication → Sign In / Providers*, desative o cadastro por e-mail e senha.
3. Copie `.env.example` para `.env.local` e preencha a URL e a chave `anon` do projeto.
4. `npm install` e depois `npm run dev`, em http://localhost:3000.

## Fase 2

Execute também `supabase/fase2.sql` no SQL Editor (depois de `schema.sql`). Ele cria metas, citações e a lista de próximas leituras, e acrescenta a data de conclusão dos livros e o tempo de revisão.

- **Mapa mental** (`/mapa`): livro no centro, temas como ramos, ideias-chave como folhas. Zoom, arrastar, exportação em PNG.
- **Citações** (`/citacoes`): selecione um trecho numa nota e clique em "Citar seleção". Filtros por livro e tema, e modo aleatório.
- **Metas** (`/metas`): livros por ano, páginas por semana, minutos de revisão por dia, sequência e calendário de 12 semanas.
- **Clube do livro** (`/clube`): feed cronológico com filtros. O compartilhamento com convidados está preparado e desligado.
- **Próximas leituras** (`/proximas`): lista com motivo e origem; sugere livros citados nas suas notas e passa para "lendo" com um clique.

## Fase 3

1. Execute `supabase/fase3.sql` (depois de `fase2.sql`).
2. Crie uma chave em console.anthropic.com e coloque em `.env.local` como `ANTHROPIC_API_KEY`. Ela fica só no servidor. Reinicie o `npm run dev`.
3. Para exportar ao Google Docs: no Google Cloud, ative a **Google Drive API** no mesmo projeto do login. Na tela de consentimento OAuth, adicione o escopo `drive.file` e, enquanto o app estiver em modo de teste, seu e-mail como usuário de teste. Na primeira exportação o Papiro pede a permissão ("Conectar Google Drive").

- **Glossário** (`/glossario`): o Claude Haiku sugere conceitos a partir das notas; ficam pendentes até você aprovar, editar ou descartar.
- **Conexões** (`/conexoes`): para cada tag presente em 2 ou mais livros, compara os autores (concordam, discordam, complementam). "Atualizar" só analisa pares novos; "Recalcular tudo" refaz.
- **Pergunte às notas** (`/pergunte`): busca de texto em português nas suas notas (Postgres), depois o Claude Sonnet responde só com elas, citando-as. Sem nota relevante, o servidor responde sem chamar o modelo.
- **Exportar** (`/exportar`): Google Doc por livro ou geral (criado e depois atualizado no mesmo documento), Markdown e PDF (pela impressão do navegador).

## Importação de CSV

Colunas aceitas (com ou sem acento, em qualquer ordem): Livro, Data, Capítulo/página, Nota, Ideia-chave, Pergunta, Resposta, Tags, Próxima revisão, Nº de revisões, Onde posso usar isso. Datas em `dd/mm/aaaa` ou `aaaa-mm-dd`; tags separadas por vírgula ou `;` (máximo 3).

## Notas técnicas

- Os scripts usam `--webpack`: o Turbopack falhou ao resolver arquivos dentro de pastas do OneDrive.
- Segurança: Row Level Security em todas as tabelas e nos buckets `pdfs` e `covers` (privados, URLs assinadas de 1 h).
- Revisão: 1, 3, 7, 14, 30, 60 e 120 dias; "em parte" volta em 2 dias mantendo o degrau; "errei" volta em 1 dia e zera.

## Folha de anotações (marca-texto e comentários)

1. Execute `supabase/fase4.sql` no SQL Editor (depois de `schema.sql`). No modo demonstração as marcações ficam só no navegador.

## Vídeos do Clube do livro

1. Execute `supabase/fase5.sql` no SQL Editor (depois de `schema.sql`). No modo demonstração os vídeos que você adicionar ficam só no navegador.

## Imagens nas notas

1. Execute `supabase/fase6.sql` no SQL Editor (depois de `schema.sql`). No modo demonstração as imagens ficam só no navegador.

## Login por usuário e senha

Sem Supabase, o site publicado na Vercel exige login. Defina `PAPIRO_USUARIO` e `PAPIRO_SENHA` (10 caracteres ou mais) em Settings → Environment Variables na Vercel e publique de novo. No seu computador o login só aparece se essas variáveis estiverem no `.env.local`.
