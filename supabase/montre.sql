-- FIVE26 · Buts saisis sur Apple Watch (raccourcis), synchronisés après le match.
-- Chaque but est une ligne « Nom|2026-12-08T20:14:33+01:00 ». « ANNULER » annule le but précédent.
-- Les envois sont idempotents : renvoyer les mêmes lignes ne compte jamais deux fois.

create table if not exists public.five_watch_events (
  club text not null,
  mid text not null,
  at timestamptz not null,
  label text not null,
  created_at timestamptz not null default now(),
  primary key (club, mid, at, label)
);
alter table public.five_watch_events enable row level security;
revoke all on public.five_watch_events from anon, authenticated;

-- Club et joueur derrière une clé d'appareil (n'importe quel club).
create or replace function public.five_key_owner(k text, out club text, out player text, out role text)
language sql stable security definer set search_path = public, extensions as $$
  select m.club, m.player, m.role
  from five_keys x join five_members m on m.club = x.club and m.player = x.player
  where x.key_hash = five_h(k) and not x.revoked and x.kind = 'device' and length(coalesce(k, '')) >= 20
  limit 1
$$;

-- Admin : crée une clé dédiée à la montre (à coller dans le raccourci « Envoyer le match »).
create or replace function public.five_watch_key(k text, c text) returns text
language plpgsql volatile security definer set search_path = public, extensions as $$
declare w record; nk text;
begin
  select * into w from five_who(k, c);
  if w.role is distinct from 'admin' then raise exception 'five26: réservé aux admins' using errcode = '42501'; end if;
  nk := 'w' || encode(extensions.gen_random_bytes(24), 'hex');
  insert into five_keys (key_hash, club, player, kind) values (five_h(nk), c, w.player, 'device');
  return nk;
end $$;

-- Recalcule score et buteurs d'un match à partir de tous ses événements montre, et les écrit dans le match.
create or replace function public.five_watch_apply(c text, m text) returns json
language plpgsql volatile security definer set search_path = public, extensions as $$
declare
  doc jsonb; e record; ev jsonb := '[]'::jsonb; lab text; pid text; side text;
  sa int := 0; sb int := 0; goals jsonb := '{}'::jsonb; g record; n int := 0; unknown int := 0;
begin
  select body into doc from docs where path = 'clubs/' || c || '/matches/' || m;
  if doc is null then raise exception 'five26: match introuvable'; end if;
  for e in select * from five_watch_events where club = c and mid = m order by at, created_at loop
    lab := btrim(e.label);
    if upper(lab) in ('ANNULER', 'ANNULÉ', 'UNDO') then
      if jsonb_array_length(ev) > 0 then ev := ev - (jsonb_array_length(ev) - 1); end if;
      continue;
    end if;
    side := null; pid := null;
    if lab ~* '^\?\s*chasubles' then side := 'A';
    elsif lab ~* '^\?\s*t-?shirts?' then side := 'B';
    else
      select p.body->>'id' into pid from docs p
      where p.parent = 'clubs/' || c || '/players'
        and (lower(p.body->>'name') = lower(lab) or lower(coalesce(p.body->>'nick', '')) = lower(lab))
      limit 1;
      if pid is not null then
        if doc->'teams'->'A' ? pid then side := 'A'; elsif doc->'teams'->'B' ? pid then side := 'B'; end if;
      end if;
    end if;
    if side is null then unknown := unknown + 1; continue; end if;
    ev := ev || jsonb_build_array(jsonb_build_object('p', pid, 's', side));
  end loop;
  for g in select x->>'p' as p, x->>'s' as s from jsonb_array_elements(ev) x loop
    n := n + 1;
    if g.s = 'A' then sa := sa + 1; else sb := sb + 1; end if;
    if g.p is not null then goals := jsonb_set(goals, array[g.p], to_jsonb(coalesce((goals->>g.p)::int, 0) + 1)); end if;
  end loop;
  -- Les joueurs du match sans but reçoivent 0 : les buts montre font foi, pas les déclarations.
  for g in select jsonb_array_elements_text(coalesce(doc->'participants', '[]'::jsonb)) as p, null::text as s loop
    if not goals ? g.p then goals := jsonb_set(goals, array[g.p], '0'::jsonb); end if;
  end loop;
  doc := doc || jsonb_build_object('score', jsonb_build_object('A', sa, 'B', sb), 'goalsFix', goals,
    'watch', jsonb_build_object('goals', n, 'unknown', unknown, 'at', now()));
  update docs set body = doc, updated_at = now() where path = 'clubs/' || c || '/matches/' || m;
  return json_build_object('mid', m, 'A', sa, 'B', sb, 'goals', n, 'unknown', unknown, 'scorers', goals);
end $$;

-- Raccourci iPhone « Envoyer le match » : reçoit toutes les lignes, choisit le match du jour, renvoie un résumé lisible.
create or replace function public.five_watch_sync(k text, lines text) returns text
language plpgsql volatile security definer set search_path = public, extensions as $$
declare
  o record; l text; lab text; ts timestamptz; d date; m text; cnt int := 0; r json; names text := ''; x record;
begin
  select * into o from five_key_owner(k);
  if o.club is null then raise exception 'five26: clé montre invalide' using errcode = '42501'; end if;
  if o.role is distinct from 'admin' then raise exception 'five26: réservé aux admins' using errcode = '42501'; end if;
  -- Date du premier but (heure de Paris) → match de ce jour, sinon dernier match non clôturé.
  for l in select btrim(t) from regexp_split_to_table(coalesce(lines, ''), E'[\\n\\r]+') t loop
    if l ~ '\|' then
      begin ts := split_part(l, '|', 2)::timestamptz; exception when others then ts := null; end;
      if ts is not null and (d is null or (ts at time zone 'Europe/Paris')::date < d) then d := (ts at time zone 'Europe/Paris')::date; end if;
    end if;
  end loop;
  if d is null then return 'Aucun but à envoyer.'; end if;
  select split_part(path, '/', 4) into m from docs
  where parent = 'clubs/' || o.club || '/matches' and body->>'date' = d::text and coalesce(body->>'status', '') <> 'closed'
  order by path desc limit 1;
  if m is null then
    select split_part(path, '/', 4) into m from docs
    where parent = 'clubs/' || o.club || '/matches' and coalesce(body->>'status', '') <> 'closed' and body->>'date' <= d::text
    order by body->>'date' desc limit 1;
  end if;
  if m is null then raise exception 'five26: aucun match ouvert pour le %', d; end if;
  for l in select btrim(t) from regexp_split_to_table(lines, E'[\\n\\r]+') t loop
    continue when l !~ '\|';
    lab := btrim(split_part(l, '|', 1));
    begin ts := split_part(l, '|', 2)::timestamptz; exception when others then continue; end;
    continue when lab = '' or length(lab) > 60;
    insert into five_watch_events (club, mid, at, label) values (o.club, m, ts, lab) on conflict do nothing;
    cnt := cnt + 1;
  end loop;
  r := five_watch_apply(o.club, m);
  for x in select key, value::int as v from json_each_text(r->'scorers') where value::int > 0 order by value::int desc loop
    select coalesce(names, '') || (case when names = '' then '' else ', ' end) || coalesce(p.body->>'name', x.key) || ' ' || x.v into names
    from docs p where p.path = 'clubs/' || o.club || '/players/' || x.key;
  end loop;
  return format('Chasubles %s – %s T-shirts · %s buts reçus%s%s', r->>'A', r->>'B', r->>'goals',
    case when names <> '' then E'\n' || names else '' end,
    case when (r->>'unknown')::int > 0 then E'\n' || (r->>'unknown') || ' nom(s) non reconnu(s)' else '' end);
end $$;

revoke all on function public.five_key_owner(text), public.five_watch_apply(text, text) from public, anon, authenticated;
grant execute on function public.five_watch_key(text, text), public.five_watch_sync(text, text) to anon, authenticated;
