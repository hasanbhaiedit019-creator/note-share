-- Age schema.sql run kore thakle sudhu eita run korun
alter table public.notes drop constraint notes_content_check;
alter table public.notes add constraint notes_content_check check (char_length(content) between 1 and 2000000);
