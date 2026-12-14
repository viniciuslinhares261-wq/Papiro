-- Papiro · Fase 1 · esquema do banco (Supabase / Postgres)
-- Cole no SQL Editor do Supabase e execute uma vez.

create table if not exists books (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  title text not null,
  author text not null default '',
  cover_url text,            -- link externo
  cover_path text,           -- arquivo no bucket privado "covers"
  total_pages int check (total_pages > 0),
  current_page int not null default 0 check (current_page >= 0),
  started_on date,
  status text not null default 'quero_ler' check (status in ('quero_ler','lendo','lido')),
  pdf_path text,             -- arquivo no bucket privado "pdfs"
  created_at timestamptz not null default now()
);

create table if not exists notes (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  book_id uuid not null references books on delete cascade,
  note_date date not null default current_date,
  chapter_page text not null default '',          -- "Cap. 1 – Nome, p. 45"
  body text not null default '',                  -- nota original
  key_idea text not null default '',              -- ideia-chave (uma linha)
  question text not null default '',
  answer text not null default '',
  tags text[] not null default '{}' check (cardinality(tags) <= 3), -- tags[1] = tema principal
  next_review date not null default current_date,
  review_count int not null default 0,
  review_step int not null default 0,             -- índice em 1,3,7,14,30,60,120
  use_case text not null default '',              -- "Onde posso usar isso?"
  created_at timestamptz not null default now()
);
create index if not exists notes_book_idx on notes (book_id);
create index if not exists notes_due_idx on notes (user_id, next_review);

create table if not exists review_log (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  note_id uuid not null references notes on delete cascade,
  result text not null check (result in ('acertei','em_parte','errei')),
  reviewed_at timestamptz not null default now()
);

create table if not exists reading_log (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  book_id uuid not null references books on delete cascade,
  read_on date not null default current_date,
  pages int not null check (pages > 0)
);
create index if not exists reading_log_idx on reading_log (user_id, read_on);

create table if not exists activity_days (
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  day date not null,
  read boolean not null default false,
  reviewed boolean not null default false,
  primary key (user_id, day)
);

-- Cada usuário só enxerga e altera as próprias linhas.
do $$
declare t text;
begin
  foreach t in array array['books','notes','review_log','reading_log','activity_days'] loop
    execute format('alter table %I enable row level security', t);
    execute format('drop policy if exists "dono" on %I', t);
    execute format('create policy "dono" on %I for all using (user_id = auth.uid()) with check (user_id = auth.uid())', t);
  end loop;
end $$;

-- Armazenamento privado: a primeira pasta do caminho é o id do usuário.
insert into storage.buckets (id, name, public) values ('pdfs','pdfs',false), ('covers','covers',false)
on conflict (id) do nothing;

do $$
declare b text;
begin
  foreach b in array array['pdfs','covers'] loop
    execute format('drop policy if exists "dono_%s" on storage.objects', b);
    execute format($p$create policy "dono_%s" on storage.objects for all
      using (bucket_id = %L and (storage.foldername(name))[1] = auth.uid()::text)
      with check (bucket_id = %L and (storage.foldername(name))[1] = auth.uid()::text)$p$, b, b, b);
  end loop;
end $$;
