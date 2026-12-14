-- Marca-texto e comentários da folha de anotações. Rode depois de schema.sql, no SQL Editor do Supabase.
create table if not exists marks (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  book_id uuid not null references books on delete cascade,
  note_id uuid not null references notes on delete cascade,
  start_pos int not null default 0,
  end_pos int not null default 0,
  color text not null default '',
  comment text not null default '',
  created_at timestamptz not null default now()
);
create index if not exists marks_book on marks (book_id);

alter table marks enable row level security;
drop policy if exists "dono" on marks;
create policy "dono" on marks for all using (user_id = auth.uid()) with check (user_id = auth.uid());
