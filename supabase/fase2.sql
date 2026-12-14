-- Papiro · Fase 2 · execute depois de schema.sql

alter table books add column if not exists finished_on date;
alter table review_log add column if not exists seconds int not null default 0;

create table if not exists user_settings (
  user_id uuid primary key default auth.uid() references auth.users on delete cascade,
  books_per_year int not null default 12 check (books_per_year >= 0),
  pages_per_week int not null default 100 check (pages_per_week >= 0),
  review_min_per_day int not null default 10 check (review_min_per_day >= 0),
  feed_sharing boolean not null default false   -- compartilhar o feed com convidados (preparado, desligado)
);

create table if not exists quotes (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  book_id uuid not null references books on delete cascade,
  note_id uuid references notes on delete set null,
  text text not null,
  page text not null default '',
  created_at timestamptz not null default now()
);

create table if not exists reading_list (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  title text not null,
  author text not null default '',
  reason text not null default '',
  source text not null default '',           -- de onde veio a indicação
  from_note_id uuid references notes on delete set null,
  created_at timestamptz not null default now()
);

do $$
declare t text;
begin
  foreach t in array array['user_settings','quotes','reading_list'] loop
    execute format('alter table %I enable row level security', t);
    execute format('drop policy if exists "dono" on %I', t);
    execute format('create policy "dono" on %I for all using (user_id = auth.uid()) with check (user_id = auth.uid())', t);
  end loop;
end $$;
