-- Papiro · Fase 3 · execute depois de fase2.sql

create table if not exists glossary_terms (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  term text not null,
  definition text not null default '',
  status text not null default 'pendente' check (status in ('pendente','aprovado','descartado')),
  book_id uuid references books on delete set null,
  chapter text not null default '',
  created_at timestamptz not null default now()
);

create table if not exists glossary_term_notes (
  term_id uuid not null references glossary_terms on delete cascade,
  note_id uuid not null references notes on delete cascade,
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  primary key (term_id, note_id)
);

create table if not exists connections (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  theme text not null,
  book_a uuid not null references books on delete cascade,
  book_b uuid not null references books on delete cascade,
  relation text not null check (relation in ('concorda','discorda','complementa')),
  summary text not null,
  created_at timestamptz not null default now()
);

create table if not exists connection_notes (
  connection_id uuid not null references connections on delete cascade,
  note_id uuid not null references notes on delete cascade,
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  primary key (connection_id, note_id)
);

create table if not exists drive_exports (
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  scope text not null,                 -- 'geral' ou o id do livro
  doc_id text not null,
  synced_at timestamptz not null default now(),
  primary key (user_id, scope)
);

do $$
declare t text;
begin
  foreach t in array array['glossary_terms','glossary_term_notes','connections','connection_notes','drive_exports'] loop
    execute format('alter table %I enable row level security', t);
    execute format('drop policy if exists "dono" on %I', t);
    execute format('create policy "dono" on %I for all using (user_id = auth.uid()) with check (user_id = auth.uid())', t);
  end loop;
end $$;

-- Busca nas notas do próprio usuário (RLS vale: a função roda com as permissões de quem chama).
-- p_query: palavras ligadas por " | " (ex.: "risco | incerteza").
create or replace function search_notes(p_query text, p_limit int default 12)
returns table (id uuid, book_id uuid, book_title text, author text, chapter_page text, key_idea text,
               body text, question text, answer text, use_case text, tags text[], rank real)
language sql stable security invoker as $$
  with q as (select to_tsquery('portuguese', p_query) as tsq)
  select n.id, n.book_id, b.title, b.author, n.chapter_page, n.key_idea, n.body, n.question, n.answer, n.use_case, n.tags,
         ts_rank(to_tsvector('portuguese', n.body || ' ' || n.key_idea || ' ' || n.question || ' ' || n.answer || ' ' || n.use_case || ' ' || array_to_string(n.tags, ' ')), q.tsq) as rank
  from notes n join books b on b.id = n.book_id, q
  where to_tsvector('portuguese', n.body || ' ' || n.key_idea || ' ' || n.question || ' ' || n.answer || ' ' || n.use_case || ' ' || array_to_string(n.tags, ' ')) @@ q.tsq
  order by rank desc
  limit p_limit;
$$;
