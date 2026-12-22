-- Voisin: shared board schema for Supabase (PostgreSQL).
-- Paste this whole file in Supabase > SQL Editor and run it once.
-- Title, body and reply text are jsonb: either a plain string, or {"en": "...", "fr": "..."}.

create table if not exists people (
  id         text primary key,
  name       text not null check (char_length(name) between 1 and 40),
  area       text check (char_length(area) <= 60),
  thanks     integer not null default 0,
  created_at timestamptz not null default now()
);

create table if not exists posts (
  id         text primary key,
  type       text not null check (type in ('need', 'offer')),
  cat        text not null check (cat in ('errands', 'tools', 'rides', 'care', 'skills', 'other')),
  title      jsonb not null check (char_length(title::text) <= 400),
  body       jsonb check (char_length(body::text) <= 1600),
  urgent     boolean not null default false,
  done       boolean not null default false,
  author_id  text not null references people (id) on delete cascade,
  created_at timestamptz not null default now()
);

create table if not exists helpers (
  post_id    text not null references posts (id) on delete cascade,
  person_id  text not null references people (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (post_id, person_id)
);

create table if not exists replies (
  id         text primary key,
  post_id    text not null references posts (id) on delete cascade,
  author_id  text not null references people (id) on delete cascade,
  text       jsonb not null check (char_length(text::text) <= 1000),
  created_at timestamptz not null default now()
);

create index if not exists posts_created_idx on posts (created_at desc);
create index if not exists replies_post_idx on replies (post_id);

-- Marks a note as done and thanks everyone who stepped in, in one transaction.
create or replace function mark_done(p_id text) returns void
language plpgsql security definer set search_path = public as $$
begin
  update posts set done = true where id = p_id and done = false;
  if found then
    update people set thanks = thanks + 1
    where id in (select person_id from helpers where post_id = p_id);
  end if;
end $$;

-- Open demo board: there are no accounts, so anyone with the link can read and write.
-- The thanks counter can only change through mark_done().
alter table people  enable row level security;
alter table posts   enable row level security;
alter table helpers enable row level security;
alter table replies enable row level security;

create policy "read people"    on people  for select using (true);
create policy "join"           on people  for insert with check (thanks = 0);
create policy "rename"         on people  for update using (true) with check (true);
create policy "read posts"     on posts   for select using (true);
create policy "post a note"    on posts   for insert with check (done = false);
create policy "remove a note"  on posts   for delete using (true);
create policy "read helpers"   on helpers for select using (true);
create policy "step in"        on helpers for insert with check (true);
create policy "withdraw"       on helpers for delete using (true);
create policy "read replies"   on replies for select using (true);
create policy "reply"          on replies for insert with check (true);

-- Table privileges for the public key. Row level security above still applies.
grant usage on schema public to anon, authenticated;
grant select, insert         on people  to anon, authenticated;
grant select, insert, delete on posts   to anon, authenticated;
grant select, insert, delete on helpers to anon, authenticated;
grant select, insert         on replies to anon, authenticated;
revoke update on people from anon, authenticated;
grant  update (id, name, area) on people to anon, authenticated;
grant  execute on function mark_done(text) to anon, authenticated;
notify pgrst, 'reload schema';

-- Sample neighbors so the board is alive on first visit.
insert into people (id, name, thanks) values
  ('p1', 'Amina', 12), ('p2', 'Jean-Marc', 7), ('p3', 'Sofia', 4),
  ('p4', 'Kenji', 9), ('p5', 'Mrs. Okafor', 15), ('p6', 'Lucas', 2)
on conflict (id) do nothing;

insert into posts (id, type, cat, urgent, done, author_id, created_at, title, body) values
  ('s1', 'need', 'errands', true, false, 'p5', now() - interval '40 minutes',
   '{"en": "Could someone pick up my prescription?", "fr": "Quelqu’un peut-il récupérer mon ordonnance ?"}',
   '{"en": "The pharmacy on the corner closes at 7 pm and my knee is bad today. It is already paid for.", "fr": "La pharmacie du coin ferme à 19 h et mon genou me fait mal aujourd’hui. C’est déjà payé."}'),
  ('s2', 'offer', 'tools', false, false, 'p2', now() - interval '3 hours',
   '{"en": "Drill and ladder to lend", "fr": "Perceuse et échelle à prêter"}',
   '{"en": "Free all week. Ring at number 14, ground floor.", "fr": "Disponibles toute la semaine. Sonnez au 14, rez-de-chaussée."}'),
  ('s3', 'need', 'skills', false, false, 'p4', now() - interval '5 hours',
   '{"en": "Help filling in an online form", "fr": "Aide pour remplir un formulaire en ligne"}',
   '{"en": "It is a housing form and I am not sure about two pages. Twenty minutes with someone patient would do it.", "fr": "C’est un formulaire de logement et deux pages me posent problème. Vingt minutes avec quelqu’un de patient suffiraient."}'),
  ('s4', 'offer', 'rides', false, false, 'p3', now() - interval '1 day',
   '{"en": "Driving to the market on Saturday, 2 seats free", "fr": "Je vais au marché samedi en voiture, 2 places libres"}',
   '{"en": "Leaving at 9, back before noon. Room in the boot for bags.", "fr": "Départ à 9 h, retour avant midi. De la place dans le coffre pour les sacs."}'),
  ('s5', 'need', 'care', false, false, 'p6', now() - interval '28 hours',
   '{"en": "Someone to water my plants for a week", "fr": "Quelqu’un pour arroser mes plantes une semaine"}',
   '{"en": "Away from the 2nd to the 9th. Six plants, twice in the week is enough.", "fr": "Absent du 2 au 9. Six plantes, deux arrosages dans la semaine suffisent."}'),
  ('s6', 'offer', 'care', false, false, 'p1', now() - interval '2 days',
   '{"en": "Coffee and a chat on Thursday afternoons", "fr": "Café et discussion le jeudi après-midi"}',
   '{"en": "New here or just fancy company? My door is open from 3 pm.", "fr": "Nouveau dans le quartier ou envie de compagnie ? Ma porte est ouverte dès 15 h."}'),
  ('s7', 'need', 'tools', false, true, 'p3', now() - interval '3 days',
   '{"en": "Borrow a bike pump", "fr": "Emprunter une pompe à vélo"}',
   '{"en": "Flat tyre before work tomorrow.", "fr": "Pneu à plat avant le travail demain."}')
on conflict (id) do nothing;

insert into helpers (post_id, person_id) values
  ('s1', 'p1'), ('s4', 'p5'), ('s5', 'p2'), ('s5', 'p3'), ('s7', 'p2')
on conflict do nothing;

insert into replies (id, post_id, author_id, created_at, text) values
  ('r1', 's1', 'p1', now() - interval '25 minutes',
   '{"en": "I walk past at 6. I will bring it up to you.", "fr": "Je passe devant à 18 h. Je vous la monte."}'),
  ('r2', 's4', 'p5', now() - interval '20 hours',
   '{"en": "I would love a seat, thank you Sofia.", "fr": "Je prends volontiers une place, merci Sofia."}')
on conflict (id) do nothing;
