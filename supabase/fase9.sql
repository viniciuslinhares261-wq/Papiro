-- Livros fixados. Ja aplicado no projeto "papiro".
alter table books add column if not exists pinned boolean not null default false;
