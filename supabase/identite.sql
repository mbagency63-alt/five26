-- FIVE26 · Identité des joueurs (lien personnel + code PIN), contrôlée côté serveur.
-- Les écritures passent uniquement par les fonctions five_put / five_del, qui vérifient la clé du joueur.
-- Lecture des données inchangée (ouverte). Les clés ne sont jamais stockées en clair (empreinte SHA-256).

create table if not exists public.five_members (
  club text not null,
  player text not null,
  role text not null default 'joueur' check (role in ('joueur', 'admin')),
  pin_hash text,
  fails int not null default 0,
  locked_until timestamptz,
  primary key (club, player)
);
create table if not exists public.five_keys (
  key_hash text primary key,
  club text not null,
  player text not null,
  kind text not null default 'device' check (kind in ('device', 'link')),
  created_at timestamptz not null default now(),
  revoked boolean not null default false
);
create index if not exists five_keys_member_idx on public.five_keys (club, player);
alter table public.five_members enable row level security;
alter table public.five_keys enable row level security;
revoke all on public.five_members, public.five_keys from anon, authenticated;

-- Écriture directe sur docs fermée : seules five_put / five_del écrivent.
drop policy if exists "five26 ajout" on public.docs;
drop policy if exists "five26 modif" on public.docs;
drop policy if exists "five26 suppression" on public.docs;
revoke insert, update, delete on public.docs from anon, authenticated;

create or replace function public.five_h(k text) returns text
language sql immutable set search_path = public, extensions as $$
  select encode(extensions.digest(coalesce(k, ''), 'sha256'), 'hex')
$$;

-- Qui est derrière cette clé, dans ce club ?
create or replace function public.five_who(k text, c text, out player text, out role text, out has_pin boolean)
language sql stable security definer set search_path = public, extensions as $$
  select m.player, m.role, m.pin_hash is not null
  from five_keys x join five_members m on m.club = x.club and m.player = x.player
  where x.key_hash = five_h(k) and x.club = c and not x.revoked and x.kind = 'device' and length(coalesce(k, '')) >= 20
  limit 1
$$;

create or replace function public.five_status(c text, k text) returns json
language plpgsql stable security definer set search_path = public, extensions as $$
declare w record;
begin
  select * into w from five_who(k, c);
  return json_build_object(
    'secured', exists (select 1 from five_members where club = c),
    'player', w.player, 'role', w.role, 'has_pin', coalesce(w.has_pin, false),
    'members', (select coalesce(json_agg(json_build_object('player', player, 'role', role, 'pin', pin_hash is not null)), '[]'::json) from five_members where club = c)
  );
end $$;

create or replace function public.five_can(k text, p text, del boolean default false) returns boolean
language plpgsql stable security definer set search_path = public, extensions as $$
declare c text := split_part(p, '/', 2); w record; seg text := split_part(p, '/', 3);
begin
  if p !~ '^clubs/[A-Za-z0-9_-]+(/(players|matches|votes|meta)/[A-Za-z0-9_-]+)?$' then return false; end if;
  if not exists (select 1 from five_members where club = c) then return true; end if;  -- club pas encore sécurisé
  select * into w from five_who(k, c);
  if w.player is null then return false; end if;
  if w.role = 'admin' then return true; end if;
  if seg = 'votes' then return regexp_replace(split_part(p, '/', 4), '^.*__', '') = w.player; end if;  -- son bulletin uniquement
  if seg = '' or del then return false; end if;  -- réglages du club et suppressions : admin
  return true;
end $$;

create or replace function public.five_put(k text, p text, b jsonb) returns void
language plpgsql volatile security definer set search_path = public, extensions as $$
begin
  if not five_can(k, p) then raise exception 'five26: écriture refusée' using errcode = '42501'; end if;
  insert into docs (path, club, parent, body, updated_at)
  values (p, split_part(p, '/', 2), case when p ~ '^clubs/[^/]+$' then 'clubs' else regexp_replace(p, '/[^/]+$', '') end, b, now())
  on conflict (path) do update set body = excluded.body, updated_at = now();
end $$;

create or replace function public.five_del(k text, p text) returns void
language plpgsql volatile security definer set search_path = public, extensions as $$
begin
  if not five_can(k, p, true) then raise exception 'five26: suppression refusée' using errcode = '42501'; end if;
  delete from docs where path = p;
end $$;

-- Premier admin : revendique un club non sécurisé.
create or replace function public.five_claim(c text, me text, k text) returns json
language plpgsql volatile security definer set search_path = public, extensions as $$
begin
  if length(coalesce(k, '')) < 20 then raise exception 'five26: clé invalide'; end if;
  if exists (select 1 from five_members where club = c) then raise exception 'five26: club déjà sécurisé' using errcode = '42501'; end if;
  if not exists (select 1 from docs where path = 'clubs/' || c) then raise exception 'five26: club inconnu'; end if;
  insert into five_members (club, player, role) values (c, me, 'admin');
  insert into five_keys (key_hash, club, player, kind) values (five_h(k), c, me, 'device');
  return five_status(c, k);
end $$;

-- Admin : crée le lien personnel d'un joueur (usage unique, l'ancien lien est annulé).
create or replace function public.five_issue(k text, c text, target text, link text) returns void
language plpgsql volatile security definer set search_path = public, extensions as $$
declare w record;
begin
  select * into w from five_who(k, c);
  if w.role is distinct from 'admin' then raise exception 'five26: réservé aux admins' using errcode = '42501'; end if;
  if length(coalesce(link, '')) < 20 then raise exception 'five26: clé invalide'; end if;
  insert into five_members (club, player) values (c, target) on conflict do nothing;
  update five_keys set revoked = true where club = c and player = target and kind = 'link';
  insert into five_keys (key_hash, club, player, kind) values (five_h(link), c, target, 'link');
end $$;

-- Joueur : échange son lien contre une clé d'appareil. Le lien ne sert qu'une fois.
create or replace function public.five_join(link text, k text) returns json
language plpgsql volatile security definer set search_path = public, extensions as $$
declare x record;
begin
  if length(coalesce(k, '')) < 20 then raise exception 'five26: clé invalide'; end if;
  select * into x from five_keys where key_hash = five_h(link) and kind = 'link' and not revoked;
  if x.key_hash is null then raise exception 'five26: lien invalide ou déjà utilisé' using errcode = '42501'; end if;
  update five_keys set revoked = true where key_hash = x.key_hash;
  insert into five_keys (key_hash, club, player, kind) values (five_h(k), x.club, x.player, 'device');
  return json_build_object('club', x.club, 'player', x.player);
end $$;

create or replace function public.five_set_pin(k text, c text, pin text) returns void
language plpgsql volatile security definer set search_path = public, extensions as $$
declare w record;
begin
  if pin !~ '^[0-9]{4}$' then raise exception 'five26: le code doit faire 4 chiffres'; end if;
  select * into w from five_who(k, c);
  if w.player is null then raise exception 'five26: non identifié' using errcode = '42501'; end if;
  update five_members set pin_hash = extensions.crypt(pin, extensions.gen_salt('bf')), fails = 0, locked_until = null where club = c and player = w.player;
end $$;

-- Connexion sur un nouvel appareil : joueur + code PIN. 5 erreurs = blocage 15 minutes.
create or replace function public.five_login(c text, target text, pin text, k text) returns json
language plpgsql volatile security definer set search_path = public, extensions as $$
declare m record;
begin
  if length(coalesce(k, '')) < 20 then raise exception 'five26: clé invalide'; end if;
  select * into m from five_members where club = c and player = target;
  if m.player is null or m.pin_hash is null then raise exception 'five26: pas de code pour ce joueur' using errcode = '42501'; end if;
  if m.locked_until is not null and m.locked_until > now() then raise exception 'five26: trop d''essais, réessaie dans quelques minutes' using errcode = '42501'; end if;
  if extensions.crypt(coalesce(pin, ''), m.pin_hash) <> m.pin_hash then
    update five_members set fails = case when fails + 1 >= 5 then 0 else fails + 1 end,
      locked_until = case when fails + 1 >= 5 then now() + interval '15 minutes' else locked_until end
    where club = c and player = target;
    return json_build_object('ok', false);
  end if;
  update five_members set fails = 0, locked_until = null where club = c and player = target;
  insert into five_keys (key_hash, club, player, kind) values (five_h(k), c, target, 'device');
  return json_build_object('ok', true);
end $$;

create or replace function public.five_set_role(k text, c text, target text, r text) returns void
language plpgsql volatile security definer set search_path = public, extensions as $$
declare w record;
begin
  select * into w from five_who(k, c);
  if w.role is distinct from 'admin' then raise exception 'five26: réservé aux admins' using errcode = '42501'; end if;
  if r not in ('joueur', 'admin') then raise exception 'five26: rôle inconnu'; end if;
  if r = 'joueur' and (select count(*) from five_members where club = c and role = 'admin' and player <> target) = 0 then
    raise exception 'five26: il faut garder au moins un admin';
  end if;
  insert into five_members (club, player, role) values (c, target, r) on conflict (club, player) do update set role = r;
end $$;

-- Déconnexion de cet appareil.
create or replace function public.five_logout(k text) returns void
language sql volatile security definer set search_path = public, extensions as $$
  update five_keys set revoked = true where key_hash = five_h(k) and kind = 'device'
$$;

revoke all on function public.five_h(text), public.five_who(text, text), public.five_can(text, text, boolean) from public, anon, authenticated;
grant execute on function public.five_status(text, text), public.five_put(text, text, jsonb), public.five_del(text, text),
  public.five_claim(text, text, text), public.five_issue(text, text, text, text), public.five_join(text, text),
  public.five_set_pin(text, text, text), public.five_login(text, text, text, text), public.five_set_role(text, text, text, text),
  public.five_logout(text) to anon, authenticated;
