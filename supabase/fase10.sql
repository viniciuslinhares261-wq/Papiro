-- Imagem de capa dos cursos. APLICAR antes de publicar o site.
alter table courses add column if not exists cover_path text;
