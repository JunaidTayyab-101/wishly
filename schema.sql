create table public.wishly_cards (
  id uuid primary key,
  card jsonb not null check (jsonb_typeof(card)='object' and octet_length(card::text)<=4096),
  expires_at timestamptz not null default (now()+interval '30 days')
);
alter table public.wishly_cards enable row level security;
revoke all on public.wishly_cards from public,anon,authenticated;
grant insert(id,card),select(id,card) on public.wishly_cards to anon;
create policy wishly_create on public.wishly_cards for insert to anon
with check (id::text = (select current_setting('request.headers',true)::jsonb->>'x-wishly-link'));
create policy wishly_read on public.wishly_cards for select to anon
using (expires_at>now() and id::text = (select current_setting('request.headers',true)::jsonb->>'x-wishly-link'));

-- CMS storage is limited to the server.
create table public.wishly_cms (
 id integer primary key check(id=1),
 revision integer not null default 0,
 content jsonb
);
alter table public.wishly_cms enable row level security;
revoke all on public.wishly_cms from public,anon,authenticated;
grant select,update on public.wishly_cms to service_role;
grant select,delete on public.wishly_cards to service_role;
insert into public.wishly_cms(id) values(1);

create table public.wishly_admins (
 email text primary key,
 digest text not null
);
alter table public.wishly_admins enable row level security;
revoke all on public.wishly_admins from public,anon,authenticated;
grant select,insert,delete on public.wishly_admins to service_role;
