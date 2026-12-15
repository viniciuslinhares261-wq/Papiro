-- Cursos e anotações. Rode depois de schema.sql, no SQL Editor do Supabase.
create table if not exists courses (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  title text not null,
  provider text not null default '',
  url text not null default '',
  status text not null default 'fazendo' check (status in ('quero','fazendo','concluido')),
  lessons_total int not null default 0,
  lessons_done int not null default 0,
  created_at timestamptz not null default now()
);
create table if not exists course_notes (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  course_id uuid not null references courses on delete cascade,
  lesson text not null default '',
  body text not null,
  created_at timestamptz not null default now()
);
create index if not exists course_notes_course on course_notes (course_id);

alter table courses enable row level security;
alter table course_notes enable row level security;
drop policy if exists "dono" on courses;
create policy "dono" on courses for all using (user_id = auth.uid()) with check (user_id = auth.uid());
drop policy if exists "dono" on course_notes;
create policy "dono" on course_notes for all using (user_id = auth.uid())
  with check (user_id = auth.uid() and exists (select 1 from courses c where c.id = course_id and c.user_id = auth.uid()));