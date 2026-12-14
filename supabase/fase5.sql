-- Vídeos do Clube do livro. Rode depois de schema.sql, no SQL Editor do Supabase.
create table if not exists videos (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  book_id uuid not null references books on delete cascade,
  youtube_id text not null check (youtube_id ~ '^[A-Za-z0-9_-]{11}$'),
  title text not null default '',
  created_at timestamptz not null default now()
);
create index if not exists videos_book on videos (book_id);

alter table videos enable row level security;
drop policy if exists "dono" on videos;
create policy "dono" on videos for all using (user_id = auth.uid()) with check (user_id = auth.uid());
