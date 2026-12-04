-- FIVE26 — notifications push (Web Push, iPhone 16.4+ avec l'app sur l'écran d'accueil)
create extension if not exists pg_net;

-- Réglages privés : clé VAPID privée et jeton interne. Jamais lisibles par anon/authenticated.
create table if not exists public.five_config (k text primary key, v text not null);
alter table public.five_config enable row level security;
revoke all on public.five_config from public, anon, authenticated;

create table if not exists public.five_push_subs (
  endpoint text primary key,
  club text not null,
  player text not null,
  p256dh text not null,
  auth text not null,
  created_at timestamptz not null default now()
);
create index if not exists five_push_subs_club on public.five_push_subs (club, player);
alter table public.five_push_subs enable row level security;
revoke all on public.five_push_subs from public, anon, authenticated;

-- Un joueur identifié (clé appareil) enregistre ou retire son abonnement.
create or replace function public.five_push_sub(k text, c text, sub jsonb) returns void
language plpgsql volatile security definer set search_path = public, extensions as $$
declare w record; e text := sub->>'endpoint';
begin
  select * into w from five_who(k, c);
  if w.player is null then raise exception 'five26: identifie-toi d''abord' using errcode = '42501'; end if;
  if e is null or e !~ '^https://' or length(e) > 1000 then raise exception 'five26: abonnement invalide' using errcode = '22023'; end if;
  insert into five_push_subs (endpoint, club, player, p256dh, auth)
  values (e, c, w.player, sub->'keys'->>'p256dh', sub->'keys'->>'auth')
  on conflict (endpoint) do update set club = excluded.club, player = excluded.player, p256dh = excluded.p256dh, auth = excluded.auth;
end $$;

create or replace function public.five_push_unsub(endpoint text) returns void
language sql volatile security definer set search_path = public as $$
  delete from five_push_subs where five_push_subs.endpoint = five_push_unsub.endpoint;
$$;

-- Envoi : la fonction edge « five-push » fait le travail, appelée en asynchrone (pg_net).
create or replace function public.five_push_send(c text, players jsonb, title text, body text, url text) returns void
language plpgsql volatile security definer set search_path = public, extensions as $$
declare t text;
begin
  select v into t from five_config where k = 'push_token';
  if t is null then return; end if;
  if not exists (select 1 from five_push_subs s where s.club = c) then return; end if;
  perform net.http_post(
    url := 'https://kddfdchbcmycdtflhxvo.supabase.co/functions/v1/five-push',
    headers := jsonb_build_object('Content-Type', 'application/json', 'x-five-token', t),
    body := jsonb_build_object('club', c, 'players', players, 'title', title, 'body', body, 'url', url));
end $$;

-- Déclencheur : nouveau match, votes ouverts, résultats.
create or replace function public.five_push_on_match() returns trigger
language plpgsql security definer set search_path = public, extensions as $$
declare
  s_new text := new.body->>'status';
  s_old text := case when tg_op = 'UPDATE' then old.body->>'status' else null end;
  c text := new.club; d date; lbl text;
  days text[] := array['dimanche','lundi','mardi','mercredi','jeudi','vendredi','samedi'];
begin
  if s_new is not distinct from s_old then return new; end if;
  if s_new = 'planned' and tg_op = 'INSERT' then
    begin d := (new.body->>'date')::date; exception when others then d := null; end;
    lbl := case when d is null then 'Nouveau five' else 'Five ' || days[extract(dow from d)::int + 1] || ' ' || extract(day from d)::int || coalesce(' · ' || nullif(new.body->>'time', ''), '') end;
    perform five_push_send(c, null, lbl, 'Tu viens ? Un toucher pour répondre.', '/#five');
  elsif s_new = 'voting' then
    perform five_push_send(c, new.body->'participants', 'Votes ouverts',
      format('Chasubles %s – %s T-shirts. Note le match avant les autres.', coalesce(new.body->'score'->>'A', '?'), coalesce(new.body->'score'->>'B', '?')), '/#five');
  elsif s_new = 'closed' and s_old = 'voting' then
    perform five_push_send(c, new.body->'participants', 'Les cartes ont bougé', 'Ta note, ta carte et les awards du soir t’attendent.', '/#five');
  end if;
  return new;
exception when others then
  return new; -- une notification ratée ne bloque jamais une écriture
end $$;

drop trigger if exists five_push_match on public.docs;
create trigger five_push_match after insert or update on public.docs
for each row when (new.parent like 'clubs/%/matches') execute function public.five_push_on_match();

revoke all on function public.five_push_send(text, jsonb, text, text, text), public.five_push_on_match() from public, anon, authenticated;
grant execute on function public.five_push_sub(text, text, jsonb), public.five_push_unsub(text) to anon, authenticated;

-- La fonction edge (rôle service) lit la config, les abonnements et l'identité.
grant select on public.five_config to service_role;
grant select, delete on public.five_push_subs to service_role;
grant execute on function public.five_who(text, text) to service_role;
