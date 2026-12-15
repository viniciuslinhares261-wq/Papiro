-- Ordem de cadastro das notas. Rode no SQL Editor do Supabase (ja aplicado no projeto "papiro").
alter table notes add column if not exists seq bigint generated always as identity;
create index if not exists notes_seq_idx on notes (seq);