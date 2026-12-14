-- Imagens nas notas. Rode depois de schema.sql, no SQL Editor do Supabase.
create table if not exists note_images (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  book_id uuid not null references books on delete cascade,
  note_id uuid not null references notes on delete cascade,
  path text not null,
  caption text not null default '',
  created_at timestamptz not null default now()
);
create index if not exists note_images_book on note_images (book_id);

alter table note_images enable row level security;
drop policy if exists "dono" on note_images;
create policy "dono" on note_images for all using (user_id = auth.uid()) with check (user_id = auth.uid());

-- Bucket privado: a primeira pasta do caminho é o id do usuário.
insert into storage.buckets (id, name, public) values ('notas','notas',false) on conflict (id) do nothing;
drop policy if exists "dono_notas" on storage.objects;
create policy "dono_notas" on storage.objects for all
  using (bucket_id = 'notas' and (storage.foldername(name))[1] = auth.uid()::text)
  with check (bucket_id = 'notas' and (storage.foldername(name))[1] = auth.uid()::text);
