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
